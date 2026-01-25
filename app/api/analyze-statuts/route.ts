import { NextRequest, NextResponse } from 'next/server';
import { analyzeStatutsWithClaude } from '@/lib/claude';
import { getEntrepriseBySiren } from '@/lib/pappers';
import { saveEmetteur, saveExtraction } from '@/lib/supabase';
import type { AnalyzeStatutsResponse, Emetteur, Extraction } from '@/types';

const PAPPERS_API_KEY = process.env.PAPPERS_API_KEY;
const PAPPERS_BASE_URL = 'https://api.pappers.fr/v2';

async function fetchStatutsPdf(siren: string): Promise<{ buffer: Buffer; url: string } | null> {
  // Use the direct /document/statuts endpoint (same as download-statuts)
  const statutsUrl = `${PAPPERS_BASE_URL}/document/statuts?api_token=${PAPPERS_API_KEY}&siren=${siren}`;
  console.log('[analyze-statuts] Fetching PDF for SIREN:', siren);

  const response = await fetch(statutsUrl);

  if (!response.ok) {
    console.error('[analyze-statuts] Pappers error:', response.status, response.statusText);
    return null;
  }

  const contentType = response.headers.get('content-type');
  if (!contentType?.includes('application/pdf')) {
    console.error('[analyze-statuts] Not a PDF response:', contentType);
    return null;
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  console.log('[analyze-statuts] PDF downloaded, size:', buffer.byteLength, 'bytes');

  return { buffer, url: statutsUrl.replace(PAPPERS_API_KEY || '', '***') };
}

export async function POST(request: NextRequest) {
  console.log('[analyze-statuts] POST request received');

  try {
    const body = await request.json();
    const { siren } = body;
    console.log('[analyze-statuts] SIREN:', siren);

    if (!siren) {
      return NextResponse.json(
        { success: false, error: 'SIREN is required' } as AnalyzeStatutsResponse,
        { status: 400 }
      );
    }

    // Check API keys
    if (!PAPPERS_API_KEY) {
      console.error('[analyze-statuts] PAPPERS_API_KEY not configured');
      return NextResponse.json(
        { success: false, error: 'PAPPERS_API_KEY non configurée' } as AnalyzeStatutsResponse,
        { status: 500 }
      );
    }

    if (!process.env.ANTHROPIC_API_KEY) {
      console.error('[analyze-statuts] ANTHROPIC_API_KEY not configured');
      return NextResponse.json(
        { success: false, error: 'ANTHROPIC_API_KEY non configurée' } as AnalyzeStatutsResponse,
        { status: 500 }
      );
    }

    // 1. Get company info from Pappers
    console.log('[analyze-statuts] Step 1: Getting company info...');
    const pappersData = await getEntrepriseBySiren(siren);
    if (!pappersData) {
      return NextResponse.json(
        { success: false, error: 'Entreprise non trouvée' } as AnalyzeStatutsResponse,
        { status: 404 }
      );
    }
    console.log('[analyze-statuts] Company found:', pappersData.nom_entreprise);

    // 2. Fetch the statuts PDF
    console.log('[analyze-statuts] Step 2: Fetching PDF...');
    const pdfResult = await fetchStatutsPdf(siren);
    if (!pdfResult) {
      return NextResponse.json(
        {
          success: false,
          error: 'Document de statuts non disponible pour cette entreprise'
        } as AnalyzeStatutsResponse,
        { status: 404 }
      );
    }
    console.log('[analyze-statuts] PDF fetched successfully');

    // 3. Analyze with Claude API
    console.log('[analyze-statuts] Step 3: Calling Claude API...');
    const analysis = await analyzeStatutsWithClaude(pdfResult.buffer);
    console.log('[analyze-statuts] Claude analysis complete, confidence:', analysis.confidence_score);

    // 4. Save emetteur to database
    console.log('[analyze-statuts] Step 4: Saving to database...');
    const emetteur: Emetteur = {
      siren: pappersData.siren,
      denomination: pappersData.nom_entreprise,
      pays: pappersData.siege?.pays || 'FR',
      secteur: pappersData.forme_juridique,
    };

    const savedEmetteur = await saveEmetteur(emetteur);

    // 5. Save extraction with Claude analysis data
    const extraction: Extraction = {
      emetteur_id: savedEmetteur?.id,
      capital_social: analysis.capital.montant,
      capital_devise: analysis.capital.devise,
      nombre_actions: analysis.capital.nombre_actions,
      droits_vote_theoriques: analysis.droits_vote.theoriques,
      droits_vote_exercables: analysis.droits_vote.exercables,
      seuils_statutaires: analysis.seuils_franchissement.statutaires.map((s) => ({
        seuil: parseFloat(s.seuil.replace('%', '')),
        type: 'statutaire' as const,
      })),
      source_url: pdfResult.url,
      source_type: 'claude_analysis',
      document_date: analysis.date_document,
      confidence_score: analysis.confidence_score,
      notes: `Analysé via Claude API. Droits doubles: ${analysis.droits_vote.droits_doubles.existe ? 'Oui - ' + analysis.droits_vote.droits_doubles.conditions : 'Non'}`,
      raw_data: {
        // Structured data for UI consumption
        capital: {
          montant: analysis.capital.montant,
          devise: analysis.capital.devise,
          nombre_actions: analysis.capital.nombre_actions,
          valeur_nominale: analysis.capital.valeur_nominale,
          article_reference: '',
        },
        droits_vote: {
          droits_doubles: analysis.droits_vote.droits_doubles,
          principe: '1 action = 1 voix',
          article_reference: '',
        },
        seuils_franchissement: {
          statutaires: analysis.seuils_franchissement.statutaires.map((s) => ({
            seuil: s.seuil,
            type: 'Statutaire',
            obligation: s.obligation,
            delai: '',
            article: s.article_statuts || '',
          })),
          legaux: analysis.seuils_franchissement.legaux,
          sanction: 'Privation des droits de vote pour les actions excédant la fraction non déclarée (art. L. 233-14 C. com.)',
        },
        // Keep original data for reference
        pappers: pappersData,
        claude_analysis: analysis,
      },
    };

    await saveExtraction(extraction);
    console.log('[analyze-statuts] Data saved successfully');

    // 6. Return the analysis
    return NextResponse.json({
      success: true,
      analysis,
      emetteur: savedEmetteur,
      source_url: pdfResult.url,
    } as AnalyzeStatutsResponse);

  } catch (error) {
    console.error('[analyze-statuts] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur lors de l\'analyse'
      } as AnalyzeStatutsResponse,
      { status: 500 }
    );
  }
}

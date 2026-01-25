import { NextRequest, NextResponse } from 'next/server';
import { analyzeStatutsWithClaude } from '@/lib/claude';
import { getEntrepriseBySiren } from '@/lib/pappers';
import { saveEmetteur, saveExtraction } from '@/lib/supabase';
import type { AnalyzeStatutsResponse, Emetteur, Extraction } from '@/types';

const PAPPERS_API_KEY = process.env.PAPPERS_API_KEY;
const PAPPERS_BASE_URL = 'https://api.pappers.fr/v2';

async function fetchStatutsPdf(siren: string): Promise<{ buffer: Buffer; url: string } | null> {
  try {
    // First, get the list of documents to find the statuts
    const listUrl = `${PAPPERS_BASE_URL}/entreprise?api_token=${PAPPERS_API_KEY}&siren=${siren}`;
    const listResponse = await fetch(listUrl);

    if (!listResponse.ok) {
      console.error('Pappers list error:', listResponse.statusText);
      return null;
    }

    const entrepriseData = await listResponse.json();

    // Look for statuts document in actes
    const actesStatuts = entrepriseData.actes?.find(
      (acte: { type_acte?: string }) =>
        acte.type_acte?.toLowerCase().includes('statut')
    );

    if (!actesStatuts?.token) {
      // Try direct document endpoint
      const docUrl = `${PAPPERS_BASE_URL}/document/telechargement?api_token=${PAPPERS_API_KEY}&siren=${siren}&type=statuts`;
      const docResponse = await fetch(docUrl);

      if (docResponse.ok) {
        const buffer = Buffer.from(await docResponse.arrayBuffer());
        return { buffer, url: docUrl };
      }

      console.error('No statuts document found for SIREN:', siren);
      return null;
    }

    // Download the PDF using the token
    const downloadUrl = `${PAPPERS_BASE_URL}/document/telechargement?api_token=${PAPPERS_API_KEY}&token=${actesStatuts.token}`;
    const pdfResponse = await fetch(downloadUrl);

    if (!pdfResponse.ok) {
      console.error('Pappers PDF download error:', pdfResponse.statusText);
      return null;
    }

    const buffer = Buffer.from(await pdfResponse.arrayBuffer());
    return { buffer, url: downloadUrl };
  } catch (error) {
    console.error('Error fetching statuts PDF:', error);
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { siren } = body;

    if (!siren) {
      return NextResponse.json(
        { success: false, error: 'SIREN is required' } as AnalyzeStatutsResponse,
        { status: 400 }
      );
    }

    // 1. Get company info from Pappers
    const pappersData = await getEntrepriseBySiren(siren);
    if (!pappersData) {
      return NextResponse.json(
        { success: false, error: 'Entreprise non trouvée' } as AnalyzeStatutsResponse,
        { status: 404 }
      );
    }

    // 2. Fetch the statuts PDF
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

    // 3. Analyze with Claude API
    const analysis = await analyzeStatutsWithClaude(pdfResult.buffer);

    // 4. Save emetteur to database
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
        pappers: pappersData,
        claude_analysis: analysis,
      },
    };

    await saveExtraction(extraction);

    // 6. Return the analysis
    return NextResponse.json({
      success: true,
      analysis,
      emetteur: savedEmetteur,
      source_url: pdfResult.url,
    } as AnalyzeStatutsResponse);

  } catch (error) {
    console.error('Analyze statuts error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Erreur lors de l\'analyse'
      } as AnalyzeStatutsResponse,
      { status: 500 }
    );
  }
}

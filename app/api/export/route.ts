import { NextResponse } from 'next/server';
import { getExtractionHistory, supabase } from '@/lib/supabase';
import { generateExcel } from '@/lib/excel';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50'); // Reduced default limit
    const sirensParam = searchParams.get('sirens');

    let extractions;

    if (sirensParam) {
      // Export specific SIRENs
      const sirens = sirensParam.split(',').filter(s => s.trim());
      extractions = await getExtractionsBySirens(sirens);
    } else {
      // Export all (default behavior)
      extractions = await getExtractionHistory(limit);
    }

    if (!extractions || extractions.length === 0) {
      return NextResponse.json({
        error: 'Aucune donnee a exporter. Les emetteurs selectionnes n\'ont pas encore ete analyses.',
        hint: 'Analysez d\'abord les emetteurs avant de les exporter.'
      }, { status: 404 });
    }

    // Generate Excel file
    const excelBuffer = generateExcel(extractions);

    // Return Excel file
    return new NextResponse(new Uint8Array(excelBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="extractions-ratios-${new Date().toISOString().split('T')[0]}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Error in export API:', error);
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// Helper function to get extractions by SIRENs
async function getExtractionsBySirens(sirens: string[]) {
  if (!sirens || sirens.length === 0) {
    return [];
  }

  // Limit batch size to avoid timeout
  const batchSize = 20;
  const sirensToProcess = sirens.slice(0, batchSize);

  // First get emetteurs
  const { data: emetteurs, error: emetteurError } = await supabase
    .from('emetteurs')
    .select('id, siren, denomination, isin')
    .in('siren', sirensToProcess);

  if (emetteurError) {
    console.error('Error fetching emetteurs for export:', emetteurError);
    return [];
  }

  if (!emetteurs || emetteurs.length === 0) {
    console.log('No emetteurs found for SIRENs:', sirensToProcess);
    return [];
  }

  const emetteurIds = emetteurs.map(e => e.id);
  const emetteurMap = new Map(emetteurs.map(e => [e.id, e]));

  // Get extractions - only necessary fields to reduce payload
  const { data: extractions, error: extractionError } = await supabase
    .from('extractions')
    .select('id, emetteur_id, capital_social, capital_devise, nombre_actions, droits_vote_theoriques, droits_vote_exercables, seuils_statutaires, source_url, source_type, document_date, extraction_date, confidence_score, notes')
    .in('emetteur_id', emetteurIds)
    .order('extraction_date', { ascending: false });

  if (extractionError) {
    console.error('Error fetching extractions for export:', extractionError);
    return [];
  }

  if (!extractions || extractions.length === 0) {
    console.log('No extractions found for emetteur IDs:', emetteurIds);
    return [];
  }

  // Keep only latest per emetteur and add emetteur info
  const latestByEmetteur = new Map();
  for (const extraction of extractions) {
    const emetteur = emetteurMap.get(extraction.emetteur_id);
    if (emetteur && !latestByEmetteur.has(emetteur.siren)) {
      latestByEmetteur.set(emetteur.siren, {
        ...extraction,
        emetteurs: {
          denomination: emetteur.denomination,
          siren: emetteur.siren,
          isin: emetteur.isin,
        },
      });
    }
  }

  return Array.from(latestByEmetteur.values());
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { sirens } = body;

    // New approach: accept SIRENs and load data server-side
    if (sirens && Array.isArray(sirens) && sirens.length > 0) {
      console.log(`Export requested for ${sirens.length} SIRENs:`, sirens);

      const extractions = await getExtractionsBySirens(sirens);

      if (extractions.length === 0) {
        return NextResponse.json({
          error: 'Aucune donnee a exporter pour les emetteurs selectionnes.',
          hint: 'Les emetteurs doivent etre analyses avant de pouvoir etre exportes. Selectionnez-les et cliquez sur "Analyser".',
          sirens_requested: sirens.length,
          extractions_found: 0
        }, { status: 404 });
      }

      console.log(`Found ${extractions.length} extractions for export`);
      const excelBuffer = generateExcel(extractions);

      return new NextResponse(new Uint8Array(excelBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="extractions-ratios-${new Date().toISOString().split('T')[0]}.xlsx"`,
        },
      });
    }

    // Legacy: accept full extractions (for backward compatibility)
    const { extractions } = body;
    if (!extractions || !Array.isArray(extractions) || extractions.length === 0) {
      return NextResponse.json({
        error: 'Aucun SIREN ou extraction fourni.',
        hint: 'Selectionnez des emetteurs avant d\'exporter.'
      }, { status: 400 });
    }

    // Generate Excel file from provided extractions
    const excelBuffer = generateExcel(extractions);

    // Return Excel file
    return new NextResponse(new Uint8Array(excelBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="extractions-ratios-${new Date().toISOString().split('T')[0]}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Error in export POST API:', error);
    const message = error instanceof Error ? error.message : 'Erreur interne du serveur';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

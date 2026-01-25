import { NextResponse } from 'next/server';
import { getExtractionHistory, supabase } from '@/lib/supabase';
import { generateExcel } from '@/lib/excel';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '100');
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
      return NextResponse.json({ error: 'No data to export' }, { status: 404 });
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
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Helper function to get extractions by SIRENs
async function getExtractionsBySirens(sirens: string[]) {
  // First get emetteurs
  const { data: emetteurs, error: emetteurError } = await supabase
    .from('emetteurs')
    .select('*')
    .in('siren', sirens);

  if (emetteurError || !emetteurs || emetteurs.length === 0) {
    return [];
  }

  const emetteurIds = emetteurs.map(e => e.id);
  const emetteurMap = new Map(emetteurs.map(e => [e.id, e]));

  // Get extractions
  const { data: extractions, error: extractionError } = await supabase
    .from('extractions')
    .select('*')
    .in('emetteur_id', emetteurIds)
    .order('extraction_date', { ascending: false });

  if (extractionError || !extractions) {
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
      const extractions = await getExtractionsBySirens(sirens);

      if (extractions.length === 0) {
        return NextResponse.json({ error: 'No data to export for provided SIRENs' }, { status: 404 });
      }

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
      return NextResponse.json({ error: 'No extractions or SIRENs provided' }, { status: 400 });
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
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

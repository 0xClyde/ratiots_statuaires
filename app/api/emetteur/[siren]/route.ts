import { NextRequest, NextResponse } from 'next/server';
import { getEmetteurBySiren, getLatestExtractionBySiren } from '@/lib/supabase';

// GET /api/emetteur/[siren] - Get emetteur data and latest extraction
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ siren: string }> }
) {
  try {
    const { siren } = await params;

    if (!siren) {
      return NextResponse.json(
        { success: false, error: 'siren is required' },
        { status: 400 }
      );
    }

    // Get emetteur info
    const emetteur = await getEmetteurBySiren(siren);

    // Get latest extraction
    const extraction = await getLatestExtractionBySiren(siren);

    return NextResponse.json({
      success: true,
      emetteur,
      extraction,
    });
  } catch (error) {
    console.error('Error fetching emetteur data:', error);
    return NextResponse.json(
      { success: false, error: 'Erreur lors de la récupération des données' },
      { status: 500 }
    );
  }
}

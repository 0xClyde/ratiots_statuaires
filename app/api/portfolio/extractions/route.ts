import { NextRequest, NextResponse } from 'next/server';
import { getAllEmetteurExtractions } from '@/lib/supabase';

// POST /api/portfolio/extractions - Get extractions for portfolio emetteurs
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sirens } = body;

    if (!sirens || !Array.isArray(sirens)) {
      return NextResponse.json(
        { success: false, error: 'sirens array is required' },
        { status: 400 }
      );
    }

    const results = await getAllEmetteurExtractions(sirens);

    return NextResponse.json({
      success: true,
      data: results,
    });
  } catch (error) {
    console.error('Error fetching portfolio extractions:', error);
    return NextResponse.json(
      { success: false, error: 'Erreur lors de la récupération des extractions' },
      { status: 500 }
    );
  }
}

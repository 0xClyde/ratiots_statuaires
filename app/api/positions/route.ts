import { NextRequest, NextResponse } from 'next/server';
import {
  savePosition,
  getLatestPositions,
  getPositionsByEmetteur,
  getEmetteurBySiren
} from '@/lib/supabase';

// GET /api/positions - Récupérer les positions
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const siren = searchParams.get('siren');

    if (siren) {
      // Get positions for a specific emetteur
      const emetteur = await getEmetteurBySiren(siren);
      if (!emetteur?.id) {
        return NextResponse.json(
          { success: false, error: 'Émetteur non trouvé' },
          { status: 404 }
        );
      }

      const positions = await getPositionsByEmetteur(emetteur.id);
      return NextResponse.json({
        success: true,
        positions,
        emetteur,
      });
    }

    // Get all latest positions
    const positions = await getLatestPositions();

    return NextResponse.json({
      success: true,
      positions,
      count: positions.length,
    });
  } catch (error) {
    console.error('Error fetching positions:', error);
    return NextResponse.json(
      { success: false, error: 'Erreur lors de la récupération des positions' },
      { status: 500 }
    );
  }
}

// POST /api/positions - Créer ou mettre à jour une position
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      siren,
      emetteur_id,
      pourcentage_capital,
      pourcentage_droits_vote,
      nombre_titres,
      date_position,
      source,
      notes
    } = body;

    // Need either siren or emetteur_id
    let finalEmetteurId = emetteur_id;

    if (!finalEmetteurId && siren) {
      const emetteur = await getEmetteurBySiren(siren);
      if (!emetteur?.id) {
        return NextResponse.json(
          { success: false, error: 'Émetteur non trouvé pour ce SIREN' },
          { status: 404 }
        );
      }
      finalEmetteurId = emetteur.id;
    }

    if (!finalEmetteurId) {
      return NextResponse.json(
        { success: false, error: 'Champs requis: siren ou emetteur_id' },
        { status: 400 }
      );
    }

    if (pourcentage_capital === undefined || pourcentage_droits_vote === undefined) {
      return NextResponse.json(
        { success: false, error: 'Champs requis: pourcentage_capital, pourcentage_droits_vote' },
        { status: 400 }
      );
    }

    const position = await savePosition({
      emetteur_id: finalEmetteurId,
      pourcentage_capital,
      pourcentage_droits_vote: pourcentage_droits_vote ?? pourcentage_capital,
      nombre_titres,
      date_position: date_position || new Date().toISOString().split('T')[0],
      source,
      notes,
    });

    if (!position) {
      return NextResponse.json(
        { success: false, error: 'Erreur lors de la sauvegarde de la position' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      position,
    });
  } catch (error) {
    console.error('Error saving position:', error);
    return NextResponse.json(
      { success: false, error: 'Erreur lors de la sauvegarde de la position' },
      { status: 500 }
    );
  }
}

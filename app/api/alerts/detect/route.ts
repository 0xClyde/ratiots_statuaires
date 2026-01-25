import { NextRequest, NextResponse } from 'next/server';
import { detectAndCreateAlerts } from '@/lib/supabase';

// POST /api/alerts/detect - Lancer la détection automatique des alertes
export async function POST(request: NextRequest) {
  try {
    const createdAlerts = await detectAndCreateAlerts();

    return NextResponse.json({
      success: true,
      message: `${createdAlerts.length} nouvelle(s) alerte(s) créée(s)`,
      alerts: createdAlerts,
    });
  } catch (error) {
    console.error('Error detecting alerts:', error);
    return NextResponse.json(
      { success: false, error: 'Erreur lors de la détection des alertes' },
      { status: 500 }
    );
  }
}

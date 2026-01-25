import { NextRequest, NextResponse } from 'next/server';
import {
  getActiveAlerts,
  createAlert,
  updateAlertStatus,
  detectAndCreateAlerts
} from '@/lib/supabase';
import type { AlertStatus } from '@/types';

// GET /api/alerts - Récupérer les alertes actives
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '20');
    const detect = searchParams.get('detect') === 'true';

    // Optionally run detection first
    if (detect) {
      await detectAndCreateAlerts();
    }

    const alerts = await getActiveAlerts(limit);

    return NextResponse.json({
      success: true,
      alerts,
      count: alerts.length,
    });
  } catch (error) {
    console.error('Error fetching alerts:', error);
    return NextResponse.json(
      { success: false, error: 'Erreur lors de la récupération des alertes' },
      { status: 500 }
    );
  }
}

// POST /api/alerts - Créer une nouvelle alerte
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { emetteur_id, type, severity, title, message, data } = body;

    if (!emetteur_id || !type || !title || !message) {
      return NextResponse.json(
        { success: false, error: 'Champs requis manquants: emetteur_id, type, title, message' },
        { status: 400 }
      );
    }

    const alert = await createAlert({
      emetteur_id,
      type,
      severity: severity || 'info',
      status: 'active',
      title,
      message,
      data,
    });

    if (!alert) {
      return NextResponse.json(
        { success: false, error: 'Erreur lors de la création de l\'alerte' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      alert,
    });
  } catch (error) {
    console.error('Error creating alert:', error);
    return NextResponse.json(
      { success: false, error: 'Erreur lors de la création de l\'alerte' },
      { status: 500 }
    );
  }
}

// PATCH /api/alerts - Mettre à jour le statut d'une alerte
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { alertId, status } = body;

    if (!alertId || !status) {
      return NextResponse.json(
        { success: false, error: 'Champs requis manquants: alertId, status' },
        { status: 400 }
      );
    }

    const validStatuses: AlertStatus[] = ['active', 'acknowledged', 'resolved'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json(
        { success: false, error: 'Statut invalide. Valeurs acceptées: active, acknowledged, resolved' },
        { status: 400 }
      );
    }

    const alert = await updateAlertStatus(alertId, status);

    if (!alert) {
      return NextResponse.json(
        { success: false, error: 'Alerte non trouvée ou erreur de mise à jour' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      alert,
    });
  } catch (error) {
    console.error('Error updating alert:', error);
    return NextResponse.json(
      { success: false, error: 'Erreur lors de la mise à jour de l\'alerte' },
      { status: 500 }
    );
  }
}

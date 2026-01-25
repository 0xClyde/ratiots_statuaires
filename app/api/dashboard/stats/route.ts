import { NextRequest, NextResponse } from 'next/server';
import { getDashboardStats, getThresholdProximities } from '@/lib/supabase';

// GET /api/dashboard/stats - Récupérer les statistiques du dashboard
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const includeProximities = searchParams.get('proximities') === 'true';
    const margin = parseFloat(searchParams.get('margin') || '1.0');

    const stats = await getDashboardStats();

    let proximities = null;
    if (includeProximities) {
      proximities = await getThresholdProximities(margin);
    }

    return NextResponse.json({
      success: true,
      stats,
      proximities,
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    return NextResponse.json(
      { success: false, error: 'Erreur lors de la récupération des statistiques' },
      { status: 500 }
    );
  }
}

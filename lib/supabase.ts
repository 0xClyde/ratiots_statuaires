import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type {
  Emetteur,
  Extraction,
  Alert,
  AlertWithEmetteur,
  Position,
  PositionWithEmetteur,
  DashboardStats,
  ThresholdProximity,
  AlertType,
  AlertSeverity,
  AlertStatus
} from '@/types';

// Use server-side environment variables (with fallback to NEXT_PUBLIC_ for backwards compatibility)
const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Lazy initialization to avoid issues during module load
let _supabase: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient {
  if (_supabase) return _supabase;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Missing Supabase environment variables. Please set SUPABASE_URL and SUPABASE_ANON_KEY.');
  }

  _supabase = createClient(supabaseUrl, supabaseAnonKey);
  return _supabase;
}

// Export a getter for backwards compatibility
export const supabase = new Proxy({} as SupabaseClient, {
  get(_, prop) {
    const client = getSupabaseClient();
    const value = (client as unknown as Record<string | symbol, unknown>)[prop];
    if (typeof value === 'function') {
      return value.bind(client);
    }
    return value;
  }
});

// Helper function to get ISO country code (max 2 chars)
function getCountryCode(pays?: string): string {
  if (!pays) return 'FR';
  // If already a 2-char code, use it
  if (pays.length <= 2) return pays.toUpperCase();
  // Map common country names to codes
  const countryMap: Record<string, string> = {
    'france': 'FR',
    'français': 'FR',
    'française': 'FR',
  };
  return countryMap[pays.toLowerCase()] || 'FR';
}

// Helper functions for database operations
export async function saveEmetteur(emetteur: Emetteur): Promise<Emetteur | null> {
  const { data, error } = await supabase
    .from('emetteurs')
    .upsert({
      siren: emetteur.siren,
      denomination: emetteur.denomination,
      isin: emetteur.isin,
      pays: getCountryCode(emetteur.pays),
      secteur: emetteur.secteur,
      updated_at: new Date().toISOString(),
    }, {
      onConflict: 'siren'
    })
    .select()
    .single();

  if (error) {
    console.error('Error saving emetteur:', error);
    return null;
  }

  return data;
}

export async function saveExtraction(extraction: Extraction): Promise<Extraction | null> {
  const { data, error } = await supabase
    .from('extractions')
    .insert({
      emetteur_id: extraction.emetteur_id,
      capital_social: extraction.capital_social,
      capital_devise: extraction.capital_devise || 'EUR',
      nombre_actions: extraction.nombre_actions,
      droits_vote_theoriques: extraction.droits_vote_theoriques,
      droits_vote_exercables: extraction.droits_vote_exercables,
      seuils_statutaires: extraction.seuils_statutaires,
      source_url: extraction.source_url,
      source_type: extraction.source_type,
      document_date: extraction.document_date,
      confidence_score: extraction.confidence_score,
      notes: extraction.notes,
      raw_data: extraction.raw_data,
    })
    .select()
    .single();

  if (error) {
    console.error('Error saving extraction:', error);
    return null;
  }

  return data;
}

export async function getExtractionHistory(limit: number = 10) {
  const { data, error } = await supabase
    .from('extractions')
    .select(`
      *,
      emetteurs (
        denomination,
        siren,
        isin
      )
    `)
    .order('extraction_date', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching extraction history:', error);
    return [];
  }

  return data;
}

export async function getEmetteurBySiren(siren: string): Promise<Emetteur | null> {
  const { data, error } = await supabase
    .from('emetteurs')
    .select('*')
    .eq('siren', siren)
    .maybeSingle();

  if (error) {
    console.error('Error fetching emetteur by siren:', error);
    return null;
  }

  return data;
}

export async function getLatestExtractionBySiren(siren: string) {
  // First get the emetteur to find the id
  const emetteur = await getEmetteurBySiren(siren);
  if (!emetteur?.id) {
    return null;
  }

  const { data, error } = await supabase
    .from('extractions')
    .select('*')
    .eq('emetteur_id', emetteur.id)
    .order('extraction_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error('Error fetching latest extraction:', error);
    return null;
  }

  return data;
}

// Get all emetteurs with their latest extractions for portfolio view
export async function getAllEmetteurExtractions(sirens: string[]) {
  // First, get all emetteurs
  const { data: emetteurs, error: emetteurError } = await supabase
    .from('emetteurs')
    .select('*')
    .in('siren', sirens);

  if (emetteurError) {
    console.error('Error fetching emetteurs:', emetteurError);
    return [];
  }

  if (!emetteurs || emetteurs.length === 0) {
    return [];
  }

  // Get emetteur IDs
  const emetteurIds = emetteurs.map(e => e.id);
  const emetteurMap = new Map(emetteurs.map(e => [e.id, e]));

  // Get all extractions for these emetteurs
  const { data: extractions, error: extractionError } = await supabase
    .from('extractions')
    .select('*')
    .in('emetteur_id', emetteurIds)
    .order('extraction_date', { ascending: false });

  if (extractionError) {
    console.error('Error fetching extractions:', extractionError);
    return [];
  }

  // Group by emetteur and keep only the latest
  const latestByEmetteur = new Map<string, { emetteur: Emetteur; extraction: Extraction }>();

  for (const extraction of extractions || []) {
    const emetteur = emetteurMap.get(extraction.emetteur_id);
    if (emetteur && !latestByEmetteur.has(emetteur.siren)) {
      latestByEmetteur.set(emetteur.siren, { emetteur, extraction });
    }
  }

  return Array.from(latestByEmetteur.values());
}

// ============================================
// COMPLIANCE HUB - Alerts Functions
// ============================================

export async function createAlert(alert: Omit<Alert, 'id' | 'created_at'>): Promise<Alert | null> {
  const { data, error } = await supabase
    .from('alerts')
    .insert({
      emetteur_id: alert.emetteur_id,
      type: alert.type,
      severity: alert.severity,
      status: alert.status || 'active',
      title: alert.title,
      message: alert.message,
      data: alert.data,
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating alert:', error);
    return null;
  }

  return data;
}

export async function getActiveAlerts(limit: number = 20): Promise<AlertWithEmetteur[]> {
  const { data, error } = await supabase
    .from('alerts')
    .select(`
      *,
      emetteurs (
        id,
        siren,
        denomination,
        secteur
      )
    `)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching active alerts:', error);
    return [];
  }

  return (data || []).map(item => ({
    ...item,
    emetteur: item.emetteurs
  }));
}

export async function getAlertsByEmetteur(emetteurId: string): Promise<Alert[]> {
  const { data, error } = await supabase
    .from('alerts')
    .select('*')
    .eq('emetteur_id', emetteurId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching alerts by emetteur:', error);
    return [];
  }

  return data || [];
}

export async function updateAlertStatus(
  alertId: string,
  status: AlertStatus
): Promise<Alert | null> {
  const updates: Partial<Alert> = { status };

  if (status === 'acknowledged') {
    updates.acknowledged_at = new Date().toISOString();
  } else if (status === 'resolved') {
    updates.resolved_at = new Date().toISOString();
  }

  const { data, error } = await supabase
    .from('alerts')
    .update(updates)
    .eq('id', alertId)
    .select()
    .single();

  if (error) {
    console.error('Error updating alert status:', error);
    return null;
  }

  return data;
}

export async function countActiveAlerts(): Promise<number> {
  const { count, error } = await supabase
    .from('alerts')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'active');

  if (error) {
    console.error('Error counting alerts:', error);
    return 0;
  }

  return count || 0;
}

// ============================================
// COMPLIANCE HUB - Positions Functions
// ============================================

export async function savePosition(position: Omit<Position, 'id' | 'created_at' | 'updated_at'>): Promise<Position | null> {
  const { data, error } = await supabase
    .from('positions')
    .upsert({
      emetteur_id: position.emetteur_id,
      pourcentage_capital: position.pourcentage_capital,
      pourcentage_droits_vote: position.pourcentage_droits_vote,
      nombre_titres: position.nombre_titres,
      date_position: position.date_position,
      source: position.source,
      notes: position.notes,
    }, {
      onConflict: 'emetteur_id,date_position'
    })
    .select()
    .single();

  if (error) {
    console.error('Error saving position:', error);
    return null;
  }

  return data;
}

export async function getPositionsByEmetteur(emetteurId: string): Promise<Position[]> {
  const { data, error } = await supabase
    .from('positions')
    .select('*')
    .eq('emetteur_id', emetteurId)
    .order('date_position', { ascending: false });

  if (error) {
    console.error('Error fetching positions:', error);
    return [];
  }

  return data || [];
}

export async function getLatestPositions(): Promise<PositionWithEmetteur[]> {
  const { data, error } = await supabase
    .from('positions')
    .select(`
      *,
      emetteurs (
        id,
        siren,
        denomination,
        secteur
      )
    `)
    .order('date_position', { ascending: false });

  if (error) {
    console.error('Error fetching latest positions:', error);
    return [];
  }

  // Keep only the latest position per emetteur
  const latestByEmetteur = new Map<string, PositionWithEmetteur>();
  for (const pos of data || []) {
    if (!latestByEmetteur.has(pos.emetteur_id)) {
      latestByEmetteur.set(pos.emetteur_id, {
        ...pos,
        emetteur: pos.emetteurs
      });
    }
  }

  return Array.from(latestByEmetteur.values());
}

// ============================================
// COMPLIANCE HUB - Dashboard Stats
// ============================================

export async function getDashboardStats(): Promise<DashboardStats> {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  // Count total emetteurs
  const { count: totalEmetteurs } = await supabase
    .from('emetteurs')
    .select('*', { count: 'exact', head: true });

  // Count active alerts
  const { count: alertesActives } = await supabase
    .from('alerts')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'active');

  // Count alerts of type 'seuil_proche'
  const { count: seuilsProches } = await supabase
    .from('alerts')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'active')
    .eq('type', 'seuil_proche');

  // Get extractions stats
  const { data: extractions } = await supabase
    .from('extractions')
    .select('extraction_date, emetteur_id');

  // Calculate extraction stats
  let extractionsAJour = 0;
  let extractionsCeMois = 0;
  let extractionsObsoletes = 0;
  const latestByEmetteur = new Map<string, string>();

  for (const ext of extractions || []) {
    const existingDate = latestByEmetteur.get(ext.emetteur_id);
    if (!existingDate || new Date(ext.extraction_date) > new Date(existingDate)) {
      latestByEmetteur.set(ext.emetteur_id, ext.extraction_date);
    }
  }

  for (const [, dateStr] of latestByEmetteur) {
    const extractionDate = new Date(dateStr);
    if (extractionDate >= thirtyDaysAgo) {
      extractionsAJour++;
    }
    if (extractionDate >= startOfMonth) {
      extractionsCeMois++;
    }
    if (extractionDate < sixtyDaysAgo) {
      extractionsObsoletes++;
    }
  }

  return {
    total_emetteurs: totalEmetteurs || 0,
    extractions_a_jour: extractionsAJour,
    alertes_actives: alertesActives || 0,
    seuils_proches: seuilsProches || 0,
    extractions_ce_mois: extractionsCeMois,
    extractions_obsoletes: extractionsObsoletes,
  };
}

// ============================================
// COMPLIANCE HUB - Threshold Proximity Analysis
// ============================================

// Seuils légaux en France
const SEUILS_LEGAUX = [5, 10, 15, 20, 25, 30, 33.33, 50, 66.67, 90, 95];

export async function getThresholdProximities(
  margin: number = 1.0 // Distance en % pour considérer "proche"
): Promise<ThresholdProximity[]> {
  // Get all positions with emetteur and extraction data
  const positions = await getLatestPositions();

  // Get extractions for seuils statutaires
  const emetteurIds = positions.map(p => p.emetteur_id);
  const { data: extractions } = await supabase
    .from('extractions')
    .select('emetteur_id, seuils_statutaires')
    .in('emetteur_id', emetteurIds);

  // Map extractions by emetteur_id
  const extractionMap = new Map<string, any>();
  for (const ext of extractions || []) {
    extractionMap.set(ext.emetteur_id, ext);
  }

  const proximities: ThresholdProximity[] = [];

  for (const pos of positions) {
    if (!pos.emetteur) continue;

    const positionPct = pos.pourcentage_capital;
    const extraction = extractionMap.get(pos.emetteur_id);

    // Combine legal and statutory thresholds
    const allThresholds: { value: number; type: 'legal' | 'statutaire' }[] = [];

    // Add legal thresholds
    for (const seuil of SEUILS_LEGAUX) {
      allThresholds.push({ value: seuil, type: 'legal' });
    }

    // Add statutory thresholds if available
    if (extraction?.seuils_statutaires) {
      for (const s of extraction.seuils_statutaires) {
        if (typeof s.seuil === 'number') {
          allThresholds.push({ value: s.seuil, type: 'statutaire' });
        }
      }
    }

    // Find nearest threshold above current position
    let nearestAbove: { value: number; type: 'legal' | 'statutaire' } | null = null;
    let minDistanceAbove = Infinity;

    for (const threshold of allThresholds) {
      if (threshold.value > positionPct) {
        const distance = threshold.value - positionPct;
        if (distance < minDistanceAbove) {
          minDistanceAbove = distance;
          nearestAbove = threshold;
        }
      }
    }

    // If within margin, add to proximities
    if (nearestAbove && minDistanceAbove <= margin) {
      proximities.push({
        emetteur: pos.emetteur,
        position_pct: positionPct,
        nearest_threshold: nearestAbove.value,
        distance_pct: minDistanceAbove,
        type_seuil: nearestAbove.type,
      });
    }
  }

  // Sort by distance (closest first)
  proximities.sort((a, b) => a.distance_pct - b.distance_pct);

  return proximities;
}

// ============================================
// COMPLIANCE HUB - Alert Detection
// ============================================

export async function detectAndCreateAlerts(): Promise<Alert[]> {
  const createdAlerts: Alert[] = [];
  const now = new Date();
  const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);

  // 1. Detect obsolete extractions
  const { data: emetteurs } = await supabase
    .from('emetteurs')
    .select('id, denomination, siren');

  const { data: extractions } = await supabase
    .from('extractions')
    .select('emetteur_id, extraction_date')
    .order('extraction_date', { ascending: false });

  // Get latest extraction per emetteur
  const latestExtractions = new Map<string, string>();
  for (const ext of extractions || []) {
    if (!latestExtractions.has(ext.emetteur_id)) {
      latestExtractions.set(ext.emetteur_id, ext.extraction_date);
    }
  }

  // Check for obsolete extractions
  for (const emetteur of emetteurs || []) {
    const lastExtraction = latestExtractions.get(emetteur.id);

    if (lastExtraction && new Date(lastExtraction) < sixtyDaysAgo) {
      // Check if alert already exists
      const { data: existingAlert } = await supabase
        .from('alerts')
        .select('id')
        .eq('emetteur_id', emetteur.id)
        .eq('type', 'extraction_obsolete')
        .eq('status', 'active')
        .maybeSingle();

      if (!existingAlert) {
        const daysSince = Math.floor(
          (now.getTime() - new Date(lastExtraction).getTime()) / (1000 * 60 * 60 * 24)
        );

        const alert = await createAlert({
          emetteur_id: emetteur.id,
          type: 'extraction_obsolete',
          severity: 'warning',
          status: 'active',
          title: `Extraction obsolète`,
          message: `L'extraction de ${emetteur.denomination} date de plus de ${daysSince} jours`,
          data: {
            last_extraction_date: lastExtraction,
            days_since: daysSince,
          },
        });

        if (alert) createdAlerts.push(alert);
      }
    }
  }

  // 2. Detect positions close to thresholds
  const proximities = await getThresholdProximities(1.0);

  for (const prox of proximities) {
    if (!prox.emetteur?.id) continue;

    // Check if alert already exists
    const { data: existingAlert } = await supabase
      .from('alerts')
      .select('id')
      .eq('emetteur_id', prox.emetteur.id)
      .eq('type', 'seuil_proche')
      .eq('status', 'active')
      .maybeSingle();

    if (!existingAlert) {
      const alert = await createAlert({
        emetteur_id: prox.emetteur.id,
        type: 'seuil_proche',
        severity: prox.distance_pct < 0.5 ? 'critical' : 'warning',
        status: 'active',
        title: `Position proche du seuil ${prox.nearest_threshold}%`,
        message: `Position ${prox.emetteur.denomination} : ${prox.position_pct.toFixed(2)}% → seuil ${prox.nearest_threshold}% dans ${prox.distance_pct.toFixed(2)}%`,
        data: {
          current_position: prox.position_pct,
          threshold: prox.nearest_threshold,
          distance_to_threshold: prox.distance_pct,
          threshold_type: prox.type_seuil,
        },
      });

      if (alert) createdAlerts.push(alert);
    }
  }

  return createdAlerts;
}

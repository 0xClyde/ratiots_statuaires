import { createClient } from '@supabase/supabase-js';
import type { Emetteur, Extraction } from '@/types';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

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

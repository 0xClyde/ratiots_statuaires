import { createClient } from '@supabase/supabase-js';
import type { Emetteur, Extraction } from '@/types';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Helper functions for database operations
export async function saveEmetteur(emetteur: Emetteur): Promise<Emetteur | null> {
  const { data, error } = await supabase
    .from('emetteurs')
    .upsert({
      siren: emetteur.siren,
      denomination: emetteur.denomination,
      isin: emetteur.isin,
      pays: emetteur.pays || 'FR',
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
    .single();

  if (error) {
    return null;
  }

  return data;
}

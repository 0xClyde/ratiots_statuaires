-- Script SQL pour initialiser la base de données Supabase
-- À exécuter dans Supabase SQL Editor

-- Table des émetteurs
CREATE TABLE IF NOT EXISTS emetteurs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  siren VARCHAR(9) UNIQUE NOT NULL,
  denomination TEXT NOT NULL,
  isin VARCHAR(12),
  pays VARCHAR(2) DEFAULT 'FR',
  secteur TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table des extractions (résultats)
CREATE TABLE IF NOT EXISTS extractions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  emetteur_id UUID REFERENCES emetteurs(id) ON DELETE CASCADE,

  -- Données extraites
  capital_social NUMERIC,
  capital_devise VARCHAR(3) DEFAULT 'EUR',
  nombre_actions BIGINT,
  droits_vote_theoriques BIGINT,
  droits_vote_exercables BIGINT,

  -- Seuils statutaires (JSON array)
  seuils_statutaires JSONB,
  -- Exemple: [{"seuil": 1, "type": "statutaire"}, {"seuil": 5, "type": "legal"}]

  -- Métadonnées
  source_url TEXT,
  source_type VARCHAR(50), -- 'pappers', 'site_emetteur', 'amf'
  document_date DATE,
  extraction_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  confidence_score NUMERIC(3,2), -- 0.00 à 1.00
  notes TEXT,

  -- Données brutes pour audit
  raw_data JSONB
);

-- Index pour recherche rapide
CREATE INDEX IF NOT EXISTS idx_emetteurs_siren ON emetteurs(siren);
CREATE INDEX IF NOT EXISTS idx_emetteurs_denomination ON emetteurs(denomination);
CREATE INDEX IF NOT EXISTS idx_extractions_date ON extractions(extraction_date DESC);

-- Activer Row Level Security (requis pour les clés publiques)
ALTER TABLE emetteurs ENABLE ROW LEVEL SECURITY;
ALTER TABLE extractions ENABLE ROW LEVEL SECURITY;

-- Policies pour accès public en lecture/écriture (PoC uniquement)
-- ATTENTION: En production, remplacer par des policies plus restrictives
DROP POLICY IF EXISTS "Allow all operations on emetteurs" ON emetteurs;
CREATE POLICY "Allow all operations on emetteurs" ON emetteurs FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all operations on extractions" ON extractions;
CREATE POLICY "Allow all operations on extractions" ON extractions FOR ALL USING (true) WITH CHECK (true);

-- Message de succès
DO $$
BEGIN
  RAISE NOTICE 'Database schema created successfully!';
  RAISE NOTICE 'Tables: emetteurs, extractions';
  RAISE NOTICE 'WARNING: RLS policies are set to allow all operations. Secure this in production!';
END $$;

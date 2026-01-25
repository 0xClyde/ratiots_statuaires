-- ============================================
-- COMPLIANCE HUB v2 - Schema for Alerts & Positions
-- ============================================

-- Table des alertes
CREATE TABLE IF NOT EXISTS alerts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  emetteur_id UUID NOT NULL REFERENCES emetteurs(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL CHECK (type IN (
    'nouveaux_statuts',
    'seuil_proche',
    'seuil_franchi',
    'extraction_obsolete',
    'changement_seuil',
    'changement_capital'
  )),
  severity VARCHAR(20) NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'acknowledged', 'resolved')),
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  data JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  acknowledged_at TIMESTAMP WITH TIME ZONE,
  resolved_at TIMESTAMP WITH TIME ZONE
);

-- Index pour les requêtes fréquentes sur les alertes
CREATE INDEX IF NOT EXISTS idx_alerts_emetteur_id ON alerts(emetteur_id);
CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status);
CREATE INDEX IF NOT EXISTS idx_alerts_type ON alerts(type);
CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts(severity);
CREATE INDEX IF NOT EXISTS idx_alerts_created_at ON alerts(created_at DESC);

-- Table des positions (participation dans les émetteurs)
CREATE TABLE IF NOT EXISTS positions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  emetteur_id UUID NOT NULL REFERENCES emetteurs(id) ON DELETE CASCADE,
  pourcentage_capital DECIMAL(10, 4) NOT NULL,
  pourcentage_droits_vote DECIMAL(10, 4) NOT NULL,
  nombre_titres BIGINT,
  date_position DATE NOT NULL,
  source VARCHAR(100),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index pour les positions
CREATE INDEX IF NOT EXISTS idx_positions_emetteur_id ON positions(emetteur_id);
CREATE INDEX IF NOT EXISTS idx_positions_date ON positions(date_position DESC);

-- Contrainte unique: une seule position par émetteur par date
CREATE UNIQUE INDEX IF NOT EXISTS idx_positions_emetteur_date
  ON positions(emetteur_id, date_position);

-- Fonction pour mettre à jour updated_at automatiquement
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger pour positions
DROP TRIGGER IF EXISTS update_positions_updated_at ON positions;
CREATE TRIGGER update_positions_updated_at
  BEFORE UPDATE ON positions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Vue pour les alertes avec informations émetteur
CREATE OR REPLACE VIEW alerts_with_emetteurs AS
SELECT
  a.*,
  e.denomination,
  e.siren,
  e.secteur
FROM alerts a
JOIN emetteurs e ON a.emetteur_id = e.id;

-- Vue pour les positions avec informations émetteur et extraction
CREATE OR REPLACE VIEW positions_with_details AS
SELECT
  p.*,
  e.denomination,
  e.siren,
  e.secteur,
  ext.seuils_statutaires,
  ext.extraction_date
FROM positions p
JOIN emetteurs e ON p.emetteur_id = e.id
LEFT JOIN LATERAL (
  SELECT seuils_statutaires, extraction_date
  FROM extractions
  WHERE emetteur_id = p.emetteur_id
  ORDER BY extraction_date DESC
  LIMIT 1
) ext ON true;

-- RLS (Row Level Security) - À activer si authentification nécessaire
-- ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE positions ENABLE ROW LEVEL SECURITY;

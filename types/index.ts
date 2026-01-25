export interface Emetteur {
  id?: string;
  siren: string;
  denomination: string;
  isin?: string;
  pays?: string;
  secteur?: string;
  created_at?: string;
  updated_at?: string;
}

export interface SeuilStatutaire {
  seuil: number;
  type: 'statutaire' | 'legal';
}

export interface Extraction {
  id?: string;
  emetteur_id?: string;
  capital_social?: number;
  capital_devise?: string;
  nombre_actions?: number;
  droits_vote_theoriques?: number;
  droits_vote_exercables?: number;
  seuils_statutaires?: SeuilStatutaire[];
  source_url?: string;
  source_type?: string;
  document_date?: string;
  extraction_date?: string;
  confidence_score?: number;
  notes?: string;
  raw_data?: any;
}

export interface EmetteurWithExtraction extends Emetteur {
  extraction?: Extraction;
}

export interface PappersSearchResult {
  resultats: PappersEntreprise[];
  total: number;
}

export interface PappersEntreprise {
  siren: string;
  nom_entreprise: string;
  siege: {
    code_postal?: string;
    ville?: string;
    pays?: string;
  };
  capital?: number;
  capital_formate?: string;
  date_creation?: string;
  tranche_effectif?: string;
  forme_juridique?: string;
  statut_rcs?: string;
}

export interface PappersEntrepriseComplete extends PappersEntreprise {
  finances?: {
    capital_social?: number;
    devise?: string;
  };
  representants?: Array<{
    nom?: string;
    prenom?: string;
    qualite?: string;
  }>;
}

// Types pour l'analyse des statuts via Claude API
export interface CapitalInfo {
  montant: number;
  devise: string;
  nombre_actions: number;
  valeur_nominale: number;
  date_modification?: string;
}

export interface DroitsDoubles {
  existe: boolean;
  conditions?: string;
}

export interface DroitsVoteInfo {
  theoriques: number;
  exercables: number;
  droits_doubles: DroitsDoubles;
}

export interface SeuilFranchissementStatutaire {
  seuil: string;
  obligation: string;
  article_statuts?: string;
}

export interface SeuilsFranchissement {
  legaux: string[];
  statutaires: SeuilFranchissementStatutaire[];
}

export interface StatutsAnalysis {
  capital: CapitalInfo;
  droits_vote: DroitsVoteInfo;
  seuils_franchissement: SeuilsFranchissement;
  date_document?: string;
  confidence_score: number;
  raw_text?: string;
  error?: string;
}

export interface AnalyzeStatutsResponse {
  success: boolean;
  analysis?: StatutsAnalysis;
  emetteur?: Emetteur;
  source_url?: string;
  error?: string;
}

// ============================================
// COMPLIANCE HUB - Types pour alertes et positions
// ============================================

export type AlertType =
  | 'nouveaux_statuts'      // Nouveaux statuts détectés
  | 'seuil_proche'          // Position proche d'un seuil
  | 'seuil_franchi'         // Seuil franchi
  | 'extraction_obsolete'   // Extraction > 60 jours
  | 'changement_seuil'      // Seuil statutaire modifié
  | 'changement_capital';   // Capital social modifié

export type AlertSeverity = 'info' | 'warning' | 'critical';
export type AlertStatus = 'active' | 'acknowledged' | 'resolved';

export interface Alert {
  id?: string;
  emetteur_id: string;
  type: AlertType;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  message: string;
  data?: {
    old_value?: string | number;
    new_value?: string | number;
    threshold?: number;
    current_position?: number;
    distance_to_threshold?: number;
    [key: string]: any;
  };
  created_at?: string;
  acknowledged_at?: string;
  resolved_at?: string;
}

export interface AlertWithEmetteur extends Alert {
  emetteur?: Emetteur;
}

// Position dans un émetteur (pour le suivi des seuils)
export interface Position {
  id?: string;
  emetteur_id: string;
  pourcentage_capital: number;
  pourcentage_droits_vote: number;
  nombre_titres?: number;
  date_position: string;
  source?: string;
  notes?: string;
  created_at?: string;
  updated_at?: string;
}

export interface PositionWithEmetteur extends Position {
  emetteur?: Emetteur;
  extraction?: Extraction;
  nearest_threshold?: number;
  distance_to_threshold?: number;
}

// Dashboard Stats
export interface DashboardStats {
  total_emetteurs: number;
  extractions_a_jour: number;      // Extractions < 30 jours
  alertes_actives: number;
  seuils_proches: number;          // Positions à moins de 1% d'un seuil
  extractions_ce_mois: number;
  extractions_obsoletes: number;   // > 60 jours
}

// Pour l'affichage du graphique des positions proches des seuils
export interface ThresholdProximity {
  emetteur: Emetteur;
  position_pct: number;
  nearest_threshold: number;
  distance_pct: number;
  type_seuil: 'legal' | 'statutaire';
}

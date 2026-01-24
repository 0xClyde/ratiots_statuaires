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

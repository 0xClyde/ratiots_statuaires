import type { PappersEntrepriseComplete, Extraction, SeuilStatutaire } from '@/types';

/**
 * Extract financial ratios from Pappers data
 * For PoC, we extract basic data from Pappers API
 * In production, this would use Claude API to extract from actual statuts PDFs
 */
export function extractRatiosFromPappers(data: PappersEntrepriseComplete): Partial<Extraction> {
  // Extract capital social
  const capitalSocial = data.capital || data.finances?.capital_social || 0;

  // Calculate nombre d'actions (simplified - would need actual statuts)
  // For now, assuming 1€ par action as a default (this is a placeholder)
  const nombreActions = capitalSocial > 0 ? capitalSocial : undefined;

  // Default statutory thresholds (French law + typical statutory ones)
  const seuilsStatutaires: SeuilStatutaire[] = [
    { seuil: 0.5, type: 'statutaire' },
    { seuil: 1, type: 'statutaire' },
    { seuil: 2, type: 'statutaire' },
    { seuil: 3, type: 'statutaire' },
    { seuil: 5, type: 'legal' },
    { seuil: 10, type: 'legal' },
    { seuil: 15, type: 'legal' },
    { seuil: 20, type: 'legal' },
    { seuil: 25, type: 'legal' },
    { seuil: 30, type: 'legal' },
    { seuil: 33.33, type: 'legal' },
    { seuil: 50, type: 'legal' },
    { seuil: 66.66, type: 'legal' },
    { seuil: 90, type: 'legal' },
    { seuil: 95, type: 'legal' },
  ];

  return {
    capital_social: capitalSocial,
    capital_devise: data.finances?.devise || 'EUR',
    nombre_actions: nombreActions,
    droits_vote_theoriques: nombreActions,
    droits_vote_exercables: nombreActions, // Simplified - would need actual data
    seuils_statutaires: seuilsStatutaires,
    source_type: 'pappers',
    source_url: `https://www.pappers.fr/entreprise/${data.siren}`,
    confidence_score: 0.85, // Confidence score for Pappers data
    notes: 'Données extraites de l\'API Pappers. Les droits de vote et seuils sont des valeurs par défaut.',
    raw_data: data,
  };
}

/**
 * Format number with thousands separator
 */
export function formatNumber(num: number | undefined): string {
  if (num === undefined || num === null) return 'N/A';
  return num.toLocaleString('fr-FR');
}

/**
 * Format currency
 */
export function formatCurrency(amount: number | undefined, devise: string = 'EUR'): string {
  if (amount === undefined || amount === null) return 'N/A';

  if (amount >= 1_000_000_000) {
    return `${(amount / 1_000_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} Mds ${devise}`;
  } else if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} M ${devise}`;
  } else {
    return `${amount.toLocaleString('fr-FR')} ${devise}`;
  }
}

/**
 * Format percentage list from seuils
 */
export function formatSeuils(seuils: SeuilStatutaire[] | undefined): string {
  if (!seuils || seuils.length === 0) return 'N/A';

  const formattedSeuils = seuils
    .map(s => `${s.seuil}%`)
    .join(', ');

  return formattedSeuils;
}

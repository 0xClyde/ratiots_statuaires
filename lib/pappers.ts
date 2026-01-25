import type { PappersSearchResult, PappersEntrepriseComplete } from '@/types';

const PAPPERS_API_KEY = process.env.PAPPERS_API_KEY;
const PAPPERS_BASE_URL = 'https://api.pappers.fr/v2';

export async function searchEntreprise(query: string): Promise<PappersSearchResult | null> {
  try {
    const url = `${PAPPERS_BASE_URL}/recherche?api_token=${PAPPERS_API_KEY}&q=${encodeURIComponent(query)}&page=1&par_page=10`;

    const response = await fetch(url);

    if (!response.ok) {
      console.error('Pappers API error:', response.statusText);
      return null;
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error searching entreprise:', error);
    return null;
  }
}

export async function getEntrepriseBySiren(siren: string): Promise<PappersEntrepriseComplete | null> {
  try {
    const url = `${PAPPERS_BASE_URL}/entreprise?api_token=${PAPPERS_API_KEY}&siren=${siren}`;

    const response = await fetch(url);

    if (!response.ok) {
      console.error('Pappers API error:', response.statusText);
      return null;
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching entreprise:', error);
    return null;
  }
}

export async function getDocuments(siren: string, type: string = 'statuts') {
  try {
    const url = `${PAPPERS_BASE_URL}/document?api_token=${PAPPERS_API_KEY}&siren=${siren}&type=${type}`;

    const response = await fetch(url);

    if (!response.ok) {
      console.error('Pappers API error:', response.statusText);
      return null;
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching documents:', error);
    return null;
  }
}

// Recuperer la date des derniers statuts d'un emetteur
export async function getLatestStatutsDate(siren: string): Promise<string | null> {
  try {
    // Utiliser l'endpoint entreprise qui inclut les infos sur les derniers statuts
    const entreprise = await getEntrepriseBySiren(siren);

    if (!entreprise) {
      return null;
    }

    // Pappers retourne date_derniere_mise_a_jour_statuts ou similar
    // On cherche dans les actes/publications les statuts les plus recents
    const dateStatuts = (entreprise as any).date_depot_statuts
      || (entreprise as any).date_derniere_mise_a_jour_statuts
      || (entreprise as any).derniere_mise_a_jour_statuts;

    if (dateStatuts) {
      return dateStatuts;
    }

    // Sinon, chercher dans les documents
    const docs = await getDocuments(siren, 'statuts');
    if (docs && Array.isArray(docs) && docs.length > 0) {
      // Trier par date et retourner la plus recente
      const sorted = docs.sort((a: any, b: any) => {
        const dateA = new Date(a.date_depot || a.date || '1900-01-01');
        const dateB = new Date(b.date_depot || b.date || '1900-01-01');
        return dateB.getTime() - dateA.getTime();
      });
      return sorted[0].date_depot || sorted[0].date || null;
    }

    return null;
  } catch (error) {
    console.error('Error getting latest statuts date:', error);
    return null;
  }
}

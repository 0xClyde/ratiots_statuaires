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

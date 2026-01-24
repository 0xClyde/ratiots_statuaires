import { NextResponse } from 'next/server';
import { searchEntreprise, getEntrepriseBySiren } from '@/lib/pappers';
import { saveEmetteur, saveExtraction } from '@/lib/supabase';
import { extractRatiosFromPappers } from '@/lib/extraction';
import type { Emetteur } from '@/types';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q');

  if (!query) {
    return NextResponse.json({ error: 'Query parameter is required' }, { status: 400 });
  }

  try {
    // Search for entreprises
    const searchResults = await searchEntreprise(query);

    if (!searchResults || searchResults.resultats.length === 0) {
      return NextResponse.json({ results: [], message: 'Aucun résultat trouvé' });
    }

    // Return search results
    const results = searchResults.resultats.map(entreprise => ({
      siren: entreprise.siren,
      denomination: entreprise.nom_entreprise,
      secteur: entreprise.forme_juridique,
      capital: entreprise.capital,
      ville: entreprise.siege?.ville,
      code_postal: entreprise.siege?.code_postal,
    }));

    return NextResponse.json({ results });
  } catch (error) {
    console.error('Error in search API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { siren } = body;

    if (!siren) {
      return NextResponse.json({ error: 'SIREN is required' }, { status: 400 });
    }

    // Get complete entreprise data from Pappers
    const entrepriseData = await getEntrepriseBySiren(siren);

    if (!entrepriseData) {
      return NextResponse.json({ error: 'Entreprise not found' }, { status: 404 });
    }

    // Prepare emetteur data
    const emetteur: Emetteur = {
      siren: entrepriseData.siren,
      denomination: entrepriseData.nom_entreprise,
      pays: 'FR',
      secteur: entrepriseData.forme_juridique,
    };

    // Save emetteur to database
    const savedEmetteur = await saveEmetteur(emetteur);

    if (!savedEmetteur) {
      return NextResponse.json({ error: 'Failed to save emetteur' }, { status: 500 });
    }

    // Extract ratios from Pappers data
    const extractionData = extractRatiosFromPappers(entrepriseData);

    // Save extraction to database
    const savedExtraction = await saveExtraction({
      ...extractionData,
      emetteur_id: savedEmetteur.id,
    });

    return NextResponse.json({
      emetteur: savedEmetteur,
      extraction: savedExtraction,
    });
  } catch (error) {
    console.error('Error in search POST API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

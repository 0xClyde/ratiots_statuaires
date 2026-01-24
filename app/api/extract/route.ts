import { NextResponse } from 'next/server';
import { getEntrepriseBySiren } from '@/lib/pappers';
import { saveEmetteur, saveExtraction, getEmetteurBySiren } from '@/lib/supabase';
import { extractRatiosFromPappers } from '@/lib/extraction';
import type { Emetteur } from '@/types';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { siren } = body;

    if (!siren) {
      return NextResponse.json({ error: 'SIREN is required' }, { status: 400 });
    }

    // Check if emetteur already exists
    let emetteur = await getEmetteurBySiren(siren);

    if (!emetteur) {
      // Get entreprise data from Pappers
      const entrepriseData = await getEntrepriseBySiren(siren);

      if (!entrepriseData) {
        return NextResponse.json({ error: 'Entreprise not found' }, { status: 404 });
      }

      // Save new emetteur
      const newEmetteur: Emetteur = {
        siren: entrepriseData.siren,
        denomination: entrepriseData.nom_entreprise,
        pays: 'FR',
        secteur: entrepriseData.forme_juridique,
      };

      emetteur = await saveEmetteur(newEmetteur);

      if (!emetteur) {
        return NextResponse.json({ error: 'Failed to save emetteur' }, { status: 500 });
      }

      // Extract and save ratios
      const extractionData = extractRatiosFromPappers(entrepriseData);
      const extraction = await saveExtraction({
        ...extractionData,
        emetteur_id: emetteur.id,
      });

      return NextResponse.json({
        emetteur,
        extraction,
      });
    } else {
      // Emetteur exists, create new extraction
      const entrepriseData = await getEntrepriseBySiren(siren);

      if (!entrepriseData) {
        return NextResponse.json({ error: 'Entreprise not found' }, { status: 404 });
      }

      const extractionData = extractRatiosFromPappers(entrepriseData);
      const extraction = await saveExtraction({
        ...extractionData,
        emetteur_id: emetteur.id,
      });

      return NextResponse.json({
        emetteur,
        extraction,
      });
    }
  } catch (error) {
    console.error('Error in extract API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

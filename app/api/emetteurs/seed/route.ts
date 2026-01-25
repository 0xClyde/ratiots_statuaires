import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

// POST /api/emetteurs/seed - Creer des emetteurs de test pour le Compliance Hub
export async function POST(request: NextRequest) {
  try {
    const emetteursSeed = [
      { siren: '395030844', denomination: 'Sanofi', secteur: 'Sante', pays: 'FR' },
      { siren: '662042449', denomination: 'BNP Paribas', secteur: 'Banque', pays: 'FR' },
      { siren: '542051180', denomination: 'TotalEnergies SE', secteur: 'Energie', pays: 'FR' },
      { siren: '775670417', denomination: 'LVMH', secteur: 'Luxe', pays: 'FR' },
      { siren: '552120222', denomination: 'Societe Generale', secteur: 'Banque', pays: 'FR' },
    ];

    const created = [];
    const errors = [];

    for (const emetteur of emetteursSeed) {
      const { data, error } = await supabase
        .from('emetteurs')
        .upsert(emetteur, { onConflict: 'siren' })
        .select()
        .single();

      if (error) {
        errors.push({ siren: emetteur.siren, error: error.message });
      } else {
        created.push(data);
      }
    }

    return NextResponse.json({
      success: true,
      message: `${created.length} emetteur(s) cree(s)`,
      created,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error('Error seeding emetteurs:', error);
    return NextResponse.json(
      { success: false, error: 'Erreur lors du seed' },
      { status: 500 }
    );
  }
}

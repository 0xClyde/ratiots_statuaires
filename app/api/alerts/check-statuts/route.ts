import { NextRequest, NextResponse } from 'next/server';
import { supabase, createAlert } from '@/lib/supabase';
import { getLatestStatutsDate } from '@/lib/pappers';

// POST /api/alerts/check-statuts - Verifier si de nouveaux statuts sont disponibles
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { sirens } = body; // Optionnel: liste de SIRENs a verifier

    // Recuperer les emetteurs avec leurs dernieres extractions
    let query = supabase
      .from('emetteurs')
      .select('id, siren, denomination');

    if (sirens && Array.isArray(sirens) && sirens.length > 0) {
      query = query.in('siren', sirens);
    }

    const { data: emetteurs, error: emetteurError } = await query;

    if (emetteurError) {
      console.error('Error fetching emetteurs:', emetteurError);
      return NextResponse.json(
        { success: false, error: 'Erreur lors de la recuperation des emetteurs' },
        { status: 500 }
      );
    }

    if (!emetteurs || emetteurs.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Aucun emetteur a verifier',
        checked: 0,
        alerts_created: 0,
      });
    }

    // Recuperer les dernieres extractions
    const { data: extractions } = await supabase
      .from('extractions')
      .select('emetteur_id, document_date')
      .order('extraction_date', { ascending: false });

    // Map des dernieres dates de document par emetteur
    const lastDocumentDates = new Map<string, string>();
    for (const ext of extractions || []) {
      if (!lastDocumentDates.has(ext.emetteur_id) && ext.document_date) {
        lastDocumentDates.set(ext.emetteur_id, ext.document_date);
      }
    }

    const createdAlerts = [];
    const checked = [];
    const errors = [];

    // Verifier chaque emetteur (avec delai pour eviter rate limiting)
    for (let i = 0; i < emetteurs.length; i++) {
      const emetteur = emetteurs[i];

      try {
        // Verifier si une alerte existe deja
        const { data: existingAlert } = await supabase
          .from('alerts')
          .select('id')
          .eq('emetteur_id', emetteur.id)
          .eq('type', 'nouveaux_statuts')
          .eq('status', 'active')
          .maybeSingle();

        if (existingAlert) {
          checked.push({ siren: emetteur.siren, status: 'alert_exists' });
          continue;
        }

        // Recuperer la date des derniers statuts sur Pappers
        const pappersDate = await getLatestStatutsDate(emetteur.siren);

        if (!pappersDate) {
          checked.push({ siren: emetteur.siren, status: 'no_pappers_date' });
          continue;
        }

        const ourDate = lastDocumentDates.get(emetteur.id);

        // Comparer les dates
        if (ourDate) {
          const pappersDateTime = new Date(pappersDate).getTime();
          const ourDateTime = new Date(ourDate).getTime();

          if (pappersDateTime > ourDateTime) {
            // Nouveaux statuts detectes !
            const alert = await createAlert({
              emetteur_id: emetteur.id,
              type: 'nouveaux_statuts',
              severity: 'info',
              status: 'active',
              title: 'Nouveaux statuts disponibles',
              message: `${emetteur.denomination} : nouveaux statuts du ${new Date(pappersDate).toLocaleDateString('fr-FR')} (notre version: ${new Date(ourDate).toLocaleDateString('fr-FR')})`,
              data: {
                pappers_date: pappersDate,
                our_date: ourDate,
              },
            });

            if (alert) {
              createdAlerts.push(alert);
              checked.push({ siren: emetteur.siren, status: 'alert_created' });
            }
          } else {
            checked.push({ siren: emetteur.siren, status: 'up_to_date' });
          }
        } else {
          // Pas d'extraction existante, mais emetteur en base
          checked.push({ siren: emetteur.siren, status: 'no_extraction' });
        }

        // Delai entre les appels Pappers (eviter rate limiting)
        if (i < emetteurs.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      } catch (err) {
        console.error(`Error checking ${emetteur.siren}:`, err);
        errors.push({ siren: emetteur.siren, error: String(err) });
      }
    }

    return NextResponse.json({
      success: true,
      message: `${createdAlerts.length} alerte(s) "nouveaux statuts" creee(s)`,
      checked: checked.length,
      alerts_created: createdAlerts.length,
      details: checked,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error('Error checking statuts:', error);
    return NextResponse.json(
      { success: false, error: 'Erreur lors de la verification des statuts' },
      { status: 500 }
    );
  }
}

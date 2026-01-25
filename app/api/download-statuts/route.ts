import { NextRequest, NextResponse } from 'next/server';

const PAPPERS_API_KEY = process.env.PAPPERS_API_KEY;
const PAPPERS_BASE_URL = 'https://api.pappers.fr/v2';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const siren = searchParams.get('siren');

  if (!siren) {
    return NextResponse.json({ error: 'SIREN requis' }, { status: 400 });
  }

  if (!PAPPERS_API_KEY) {
    return NextResponse.json({ error: 'PAPPERS_API_KEY non configurée' }, { status: 500 });
  }

  try {
    // 1. Get company data to find statuts document
    const entrepriseUrl = `${PAPPERS_BASE_URL}/entreprise?api_token=${PAPPERS_API_KEY}&siren=${siren}`;
    console.log('Fetching entreprise:', entrepriseUrl.replace(PAPPERS_API_KEY, '***'));

    const entrepriseResponse = await fetch(entrepriseUrl);

    if (!entrepriseResponse.ok) {
      return NextResponse.json({
        error: `Erreur Pappers: ${entrepriseResponse.status} ${entrepriseResponse.statusText}`
      }, { status: entrepriseResponse.status });
    }

    const entrepriseData = await entrepriseResponse.json();
    console.log('Entreprise:', entrepriseData.nom_entreprise);
    console.log('Actes disponibles:', entrepriseData.actes?.length || 0);

    // 2. Find statuts in actes
    const actesStatuts = entrepriseData.actes?.find(
      (acte: { type_acte?: string }) =>
        acte.type_acte?.toLowerCase().includes('statut')
    );

    if (!actesStatuts?.token) {
      // List available actes for debugging
      const actesTypes = entrepriseData.actes?.map((a: { type_acte?: string }) => a.type_acte) || [];
      return NextResponse.json({
        error: 'Aucun document de statuts trouvé',
        actes_disponibles: actesTypes,
        entreprise: entrepriseData.nom_entreprise
      }, { status: 404 });
    }

    console.log('Statuts trouvés, token:', actesStatuts.token.substring(0, 20) + '...');

    // 3. Download PDF
    const downloadUrl = `${PAPPERS_BASE_URL}/document/telechargement?api_token=${PAPPERS_API_KEY}&token=${actesStatuts.token}`;
    const pdfResponse = await fetch(downloadUrl);

    if (!pdfResponse.ok) {
      return NextResponse.json({
        error: `Erreur téléchargement PDF: ${pdfResponse.status}`
      }, { status: pdfResponse.status });
    }

    const pdfBuffer = await pdfResponse.arrayBuffer();
    const fileName = `statuts-${siren}-${entrepriseData.nom_entreprise?.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

    // Return PDF file
    return new NextResponse(pdfBuffer, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Content-Length': pdfBuffer.byteLength.toString(),
      },
    });

  } catch (error) {
    console.error('Download error:', error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Erreur inconnue'
    }, { status: 500 });
  }
}

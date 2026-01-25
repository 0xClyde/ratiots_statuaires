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
    // Use the direct /document/statuts endpoint
    const statutsUrl = `${PAPPERS_BASE_URL}/document/statuts?api_token=${PAPPERS_API_KEY}&siren=${siren}`;
    console.log('Fetching statuts for SIREN:', siren);

    const response = await fetch(statutsUrl);

    if (!response.ok) {
      // Try to get error details
      const contentType = response.headers.get('content-type');
      if (contentType?.includes('application/json')) {
        const errorData = await response.json();
        console.error('Pappers error:', errorData);
        return NextResponse.json({
          error: errorData.message || `Erreur Pappers: ${response.status}`,
          details: errorData
        }, { status: response.status });
      }
      return NextResponse.json({
        error: `Erreur Pappers: ${response.status} ${response.statusText}`
      }, { status: response.status });
    }

    // Check if response is PDF
    const contentType = response.headers.get('content-type');
    if (!contentType?.includes('application/pdf')) {
      const text = await response.text();
      console.error('Unexpected response:', text.substring(0, 500));
      return NextResponse.json({
        error: 'Reponse inattendue de Pappers (pas un PDF)',
        contentType
      }, { status: 500 });
    }

    const pdfBuffer = await response.arrayBuffer();
    console.log('PDF downloaded, size:', pdfBuffer.byteLength, 'bytes');

    const fileName = `statuts-${siren}.pdf`;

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

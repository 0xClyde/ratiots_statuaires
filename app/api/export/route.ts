import { NextResponse } from 'next/server';
import { getExtractionHistory } from '@/lib/supabase';
import { generateExcel } from '@/lib/excel';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '100');

    // Get extraction history
    const extractions = await getExtractionHistory(limit);

    if (extractions.length === 0) {
      return NextResponse.json({ error: 'No data to export' }, { status: 404 });
    }

    // Generate Excel file
    const excelBuffer = generateExcel(extractions);

    // Return Excel file
    return new NextResponse(new Uint8Array(excelBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="extractions-ratios-${new Date().toISOString().split('T')[0]}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Error in export API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { extractions } = body;

    if (!extractions || !Array.isArray(extractions) || extractions.length === 0) {
      return NextResponse.json({ error: 'No extractions provided' }, { status: 400 });
    }

    // Generate Excel file from provided extractions
    const excelBuffer = generateExcel(extractions);

    // Return Excel file
    return new NextResponse(new Uint8Array(excelBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="extractions-ratios-${new Date().toISOString().split('T')[0]}.xlsx"`,
      },
    });
  } catch (error) {
    console.error('Error in export POST API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

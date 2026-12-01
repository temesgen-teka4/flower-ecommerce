import { NextRequest, NextResponse } from 'next/server';
import { getDailyStemPrep } from '@/lib/services/getDailyStemPrep';

export async function GET(request: NextRequest) {
  try {
    const dateParam = request.nextUrl.searchParams.get('date')?.trim();

    if (dateParam && !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
      return NextResponse.json(
        { message: 'Invalid date format. Expected YYYY-MM-DD.' },
        { status: 400 }
      );
    }

    const summary = await getDailyStemPrep(dateParam);

    return NextResponse.json(summary, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error
            ? err.message
            : 'Unable to aggregate daily cooler stems.',
      },
      { status: 500 }
    );
  }
}
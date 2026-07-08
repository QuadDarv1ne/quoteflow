import { db } from '@/lib/db';
import { NextResponse } from 'next/server';
import { apiRateLimit } from '@/lib/rate-limit';

// GET /api/quotes/today — quote of the day (deterministic based on date)
export async function GET(request: Request) {
  const ip = request.headers.get('x-forwarded-for') || 'unknown';
  const { allowed, retryAfterMs } = apiRateLimit(ip);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Слишком много запросов' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  try {
    const today = new Date();
    const dayOfYear = Math.floor(
      (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 86400000
    );

    const totalQuotes = await db.quote.count();
    if (totalQuotes === 0) {
      return NextResponse.json({ error: 'Цитаты не найдены' }, { status: 404 });
    }

    const skip = dayOfYear % totalQuotes;

    const quote = await db.quote.findFirst({
      skip,
      include: { category: true },
    });

    if (!quote) {
      return NextResponse.json({ error: 'Цитата дня не найдена' }, { status: 404 });
    }

    return NextResponse.json(quote);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка получения цитаты дня';
    console.error('[GET /api/quotes/today]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
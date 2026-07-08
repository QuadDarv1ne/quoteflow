import { db } from '@/lib/db';
import { NextResponse } from 'next/server';
import { apiRateLimit } from '@/lib/rate-limit';

// GET /api/quotes/batch?count=5&category=slug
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
    const { searchParams } = new URL(request.url);
    const countParam = parseInt(searchParams.get('count') || '5', 10);
    const count = Math.max(1, Math.min(20, countParam || 5));
    const categorySlug = searchParams.get('category');

    const where: Record<string, unknown> = {};
    if (categorySlug) {
      if (!/^[a-z0-9_-]+$/i.test(categorySlug)) {
        return NextResponse.json({ error: 'Некорректная категория' }, { status: 400 });
      }
      where.category = { slug: categorySlug };
    }

    const allQuotes = await db.quote.findMany({
      where,
      include: { category: true },
    });

    // Fisher-Yates shuffle
    for (let i = allQuotes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allQuotes[i], allQuotes[j]] = [allQuotes[j], allQuotes[i]];
    }
    const shuffled = allQuotes.slice(0, count);

    return NextResponse.json(shuffled);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка получения цитат';
    console.error('[GET /api/quotes/batch]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
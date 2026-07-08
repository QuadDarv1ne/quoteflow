import { db } from '@/lib/db';
import { NextResponse } from 'next/server';
import { apiRateLimit } from '@/lib/rate-limit';

// GET /api/quotes — all quotes, optional ?category=slug&search=text&limit=N
export async function GET(request: Request) {
  // Rate limiting by IP
  const ip = request.headers.get('x-forwarded-for') || 'unknown';
  const { allowed, retryAfterMs } = apiRateLimit(ip);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Слишком много запросов. Попробуйте позже.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) } }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const categorySlug = searchParams.get('category');
    const search = searchParams.get('search');
    const limitParam = searchParams.get('limit');
    const limit = Math.max(1, Math.min(100, parseInt(limitParam || '50', 10) || 50));

    const where: Record<string, unknown> = {};

    if (categorySlug) {
      if (!/^[a-z0-9_-]+$/i.test(categorySlug)) {
        return NextResponse.json({ error: 'Некорректная категория' }, { status: 400 });
      }
      where.category = { slug: categorySlug };
    }

    if (search) {
      if (search.length > 200) {
        return NextResponse.json({ error: 'Поисковый запрос слишком длинный' }, { status: 400 });
      }
      where.OR = [
        { text: { contains: search } },
        { author: { contains: search } },
      ];
    }

    const quotes = await db.quote.findMany({
      where,
      include: { category: true },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return NextResponse.json(quotes);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка загрузки цитат';
    console.error('[GET /api/quotes]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
import { db } from '@/lib/db';
import { NextResponse } from 'next/server';
import { apiRateLimit } from '@/lib/rate-limit';

// GET /api/quotes/random?category=slug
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
    const categorySlug = searchParams.get('category');

    const where: Record<string, unknown> = {};
    if (categorySlug) {
      if (!/^[a-z0-9_-]+$/i.test(categorySlug)) {
        return NextResponse.json({ error: 'Некорректная категория' }, { status: 400 });
      }
      where.category = { slug: categorySlug };
    }

    const count = await db.quote.count({ where });
    if (count === 0) {
      return NextResponse.json({ error: 'Цитаты не найдены' }, { status: 404 });
    }

    const skip = Math.floor(Math.random() * count);
    const quote = await db.quote.findFirst({
      skip,
      where,
      include: { category: true },
    });

    if (!quote) {
      return NextResponse.json({ error: 'Цитата не найдена' }, { status: 404 });
    }

    return NextResponse.json(quote);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка получения цитаты';
    console.error('[GET /api/quotes/random]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
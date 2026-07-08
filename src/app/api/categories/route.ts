import { db } from '@/lib/db';
import { NextResponse } from 'next/server';
import { apiRateLimit } from '@/lib/rate-limit';

// GET /api/categories — all categories with quote counts
export async function GET(request: Request) {
  try {
    const ip = request.headers.get('x-forwarded-for') || 'unknown';
    const { allowed, retryAfterMs } = apiRateLimit(ip);
    if (!allowed) {
      return NextResponse.json(
        { error: 'Слишком много запросов' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) } }
      );
    }

    const categories = await db.category.findMany({
      include: {
        _count: { select: { quotes: true } },
      },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json(categories);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка загрузки категорий';
    console.error('[GET /api/categories]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
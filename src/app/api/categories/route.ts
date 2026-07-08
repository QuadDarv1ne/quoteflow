import { db } from '@/lib/db';
import { NextResponse } from 'next/server';

// GET /api/categories — all categories with quote counts
export async function GET() {
  try {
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
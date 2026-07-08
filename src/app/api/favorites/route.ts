import { db } from '@/lib/db';
import { NextResponse } from 'next/server';
import { apiRateLimit } from '@/lib/rate-limit';

// GET /api/favorites?sessionId=xxx&userId=xxx
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');
    const userId = searchParams.get('userId');

    if (!sessionId && !userId) {
      return NextResponse.json({ error: 'sessionId or userId required' }, { status: 400 });
    }

    const where: Record<string, string> = {};
    if (userId) {
      where.userId = userId;
    } else if (sessionId) {
      where.sessionId = sessionId;
    }

    const favorites = await db.favorite.findMany({
      where,
      include: { quote: { include: { category: true } } },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json(favorites);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка загрузки избранного';
    console.error('[GET /api/favorites]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// POST /api/favorites — add to favorites { quoteId, sessionId, userId?, note? }
export async function POST(request: Request) {
  try {
    const ip = request.headers.get('x-forwarded-for') || 'unknown';
    const { allowed, retryAfterMs } = apiRateLimit(ip);
    if (!allowed) {
      return NextResponse.json(
        { error: 'Слишком много запросов' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) } }
      );
    }

    const body = await request.json();
    const { quoteId, sessionId, userId, note } = body;

    if (!quoteId || typeof quoteId !== 'string' || quoteId.length < 5) {
      return NextResponse.json({ error: 'quoteId required' }, { status: 400 });
    }
    if (!sessionId || typeof sessionId !== 'string') {
      return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
    }

    const existing = await db.favorite.findFirst({
      where: { quoteId, sessionId },
    });

    if (existing) {
      return NextResponse.json({ error: 'Уже в избранном' }, { status: 409 });
    }

    const favorite = await db.favorite.create({
      data: {
        quoteId,
        sessionId,
        userId: (userId && typeof userId === 'string') ? userId : null,
        note: (note && typeof note === 'string') ? note.slice(0, 500) : null,
      },
      include: { quote: { include: { category: true } } },
    });

    return NextResponse.json(favorite, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка добавления в избранное';
    console.error('[POST /api/favorites]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// DELETE /api/favorites?id=xxx&sessionId=xxx
export async function DELETE(request: Request) {
  try {
    const ip = request.headers.get('x-forwarded-for') || 'unknown';
    const { allowed, retryAfterMs } = apiRateLimit(ip);
    if (!allowed) {
      return NextResponse.json(
        { error: 'Слишком много запросов' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) } }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const sessionId = searchParams.get('sessionId');

    if (!id || typeof id !== 'string' || !sessionId || typeof sessionId !== 'string') {
      return NextResponse.json({ error: 'id and sessionId required' }, { status: 400 });
    }

    const result = await db.favorite.deleteMany({ where: { id, sessionId } });
    if (result.count === 0) {
      return NextResponse.json({ error: 'Запись не найдена' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка удаления';
    console.error('[DELETE /api/favorites]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
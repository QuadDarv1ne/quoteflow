import { db } from '@/lib/db';
import { NextResponse } from 'next/server';

// GET /api/auth/me?id=xxx
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id || typeof id !== 'string' || id.length < 10) {
      return NextResponse.json({ error: 'id required' }, { status: 400 });
    }

    const user = await db.user.findUnique({
      where: { id },
      select: { id: true, email: true, name: true, createdAt: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'Пользователь не найден' }, { status: 404 });
    }

    return NextResponse.json(user);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка получения пользователя';
    console.error('[GET /api/auth/me]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
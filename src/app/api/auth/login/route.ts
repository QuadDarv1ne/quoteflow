import { db } from '@/lib/db';
import { NextResponse } from 'next/server';
import { authRateLimit } from '@/lib/rate-limit';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request: Request) {
  try {
    const ip = request.headers.get('x-forwarded-for') || 'unknown';
    const { allowed, retryAfterMs } = authRateLimit(ip);
    if (!allowed) {
      return NextResponse.json(
        { error: 'Слишком много попыток. Подождите минуту.' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) } }
      );
    }

    const bcrypt = (await import('bcryptjs')).default;
    const body = await request.json();
    const { email, password } = body;

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Email обязателен' }, { status: 400 });
    }
    if (!EMAIL_RE.test(email.trim())) {
      return NextResponse.json({ error: 'Введите корректный email' }, { status: 400 });
    }
    if (!password || typeof password !== 'string') {
      return NextResponse.json({ error: 'Пароль обязателен' }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await db.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      return NextResponse.json({ error: 'Пользователь не найден' }, { status: 404 });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: 'Неверный пароль' }, { status: 401 });
    }

    return NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка входа';
    console.error('[POST /api/auth/login]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
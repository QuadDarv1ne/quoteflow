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
    const { email, password, name } = body;

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Email обязателен' }, { status: 400 });
    }
    if (!EMAIL_RE.test(email.trim())) {
      return NextResponse.json({ error: 'Введите корректный email' }, { status: 400 });
    }
    if (!password || typeof password !== 'string') {
      return NextResponse.json({ error: 'Пароль обязателен' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Пароль должен быть не менее 6 символов' }, { status: 400 });
    }
    if (password.length > 128) {
      return NextResponse.json({ error: 'Пароль слишком длинный' }, { status: 400 });
    }
    if (name && typeof name === 'string' && name.length > 100) {
      return NextResponse.json({ error: 'Имя слишком длинное' }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await db.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      return NextResponse.json({ error: 'Пользователь с таким email уже существует' }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.user.create({
      data: { email: normalizedEmail, name: name?.trim() || null, passwordHash },
    });

    return NextResponse.json({ id: user.id, email: user.email, name: user.name }, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка регистрации';
    console.error('[POST /api/auth/register]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
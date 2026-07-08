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
    const { email, newPassword, token } = body;

    // Step 1: Request reset token by email
    if (!token && email) {
      if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
        return NextResponse.json({ error: 'Введите корректный email' }, { status: 400 });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const user = await db.user.findUnique({ where: { email: normalizedEmail } });
      if (!user) {
        // Don't reveal whether account exists
        return NextResponse.json({ message: 'Если аккаунт существует, токен сброса отправлен' });
      }
      const resetToken = 'reset_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
      const resetTokenEx = new Date(Date.now() + 3600000);
      await db.user.update({ where: { id: user.id }, data: { resetToken, resetTokenEx } });
      return NextResponse.json({ message: 'Токен сброса сгенерирован', token: resetToken, demo: true });
    }

    // Step 2: Reset password with token
    if (token && newPassword) {
      if (typeof token !== 'string' || token.length < 5) {
        return NextResponse.json({ error: 'Некорректный токен' }, { status: 400 });
      }
      if (typeof newPassword !== 'string' || newPassword.length < 6) {
        return NextResponse.json({ error: 'Пароль должен быть не менее 6 символов' }, { status: 400 });
      }
      if (newPassword.length > 128) {
        return NextResponse.json({ error: 'Пароль слишком длинный' }, { status: 400 });
      }

      const user = await db.user.findFirst({
        where: { resetToken: token, resetTokenEx: { gt: new Date() } },
      });
      if (!user) {
        return NextResponse.json({ error: 'Токен недействителен или истёк' }, { status: 400 });
      }

      const passwordHash = await bcrypt.hash(newPassword, 10);
      await db.user.update({
        where: { id: user.id },
        data: { passwordHash, resetToken: null, resetTokenEx: null },
      });
      return NextResponse.json({ message: 'Пароль успешно изменён' });
    }

    return NextResponse.json({ error: 'Укажите email или token+newPassword' }, { status: 400 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка восстановления';
    console.error('[POST /api/auth/recover]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
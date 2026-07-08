import { db } from '@/lib/db';
import { NextResponse } from 'next/server';
import { apiRateLimit } from '@/lib/rate-limit';

const VALID_FREQUENCIES = ['daily', 'weekly', 'weekdays', 'custom'];

// GET /api/subscription?userId=xxx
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

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId || typeof userId !== 'string' || userId.length < 10) {
      return NextResponse.json({ error: 'userId required' }, { status: 400 });
    }

    const sub = await db.subscription.findFirst({ where: { userId } });
    return NextResponse.json(sub || null);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка загрузки подписки';
    console.error('[GET /api/subscription]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// POST /api/subscription — create or update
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
    const { userId, frequency, timeHour, timeMinute, enabledDays, selectedCats, telegramChatId } = body;

    if (!userId || typeof userId !== 'string') {
      return NextResponse.json({ error: 'userId required' }, { status: 400 });
    }

    const freq = VALID_FREQUENCIES.includes(frequency) ? frequency : 'daily';
    const hour = Math.max(0, Math.min(23, parseInt(timeHour) || 9));
    const minute = Math.max(0, Math.min(59, parseInt(timeMinute) || 0));

    let daysStr: string;
    if (typeof enabledDays === 'string') {
      daysStr = enabledDays;
    } else if (Array.isArray(enabledDays)) {
      daysStr = enabledDays.map(Number).filter((d: number) => d >= 0 && d <= 6).join(',');
    } else {
      daysStr = '1,2,3,4,5,6,0';
    }

    let catsStr: string;
    if (typeof selectedCats === 'string') {
      catsStr = selectedCats.slice(0, 500);
    } else if (Array.isArray(selectedCats)) {
      catsStr = selectedCats.join(',').slice(0, 500);
    } else {
      catsStr = 'all';
    }

    const tgChatId = (telegramChatId && typeof telegramChatId === 'string') ? telegramChatId.slice(0, 100) : null;

    const existing = await db.subscription.findFirst({ where: { userId } });

    if (existing) {
      const sub = await db.subscription.update({
        where: { id: existing.id },
        data: {
          frequency: freq,
          timeHour: hour,
          timeMinute: minute,
          enabledDays: daysStr,
          selectedCats: catsStr,
          telegramChatId: tgChatId ?? existing.telegramChatId,
          active: true,
        },
      });
      return NextResponse.json(sub);
    }

    const sub = await db.subscription.create({
      data: {
        userId,
        frequency: freq,
        timeHour: hour,
        timeMinute: minute,
        enabledDays: daysStr,
        selectedCats: catsStr,
        telegramChatId: tgChatId,
        active: true,
      },
    });
    return NextResponse.json(sub, { status: 201 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка сохранения подписки';
    console.error('[POST /api/subscription]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
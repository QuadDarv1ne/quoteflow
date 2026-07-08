import { db } from '@/lib/db';
import { NextResponse } from 'next/server';
import { apiRateLimit } from '@/lib/rate-limit';

// GET /api/bot/stats — bot statistics for website display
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

    const [totalQuotes, totalCategories, totalFavorites] = await Promise.all([
      db.quote.count(),
      db.category.count(),
      db.favorite.count(),
    ]);

    return NextResponse.json({
      totalQuotes,
      totalCategories,
      totalFavorites,
      botUsername: '@QuoteFlow_bot',
      features: [
        'Ежедневная доставка цитат',
        '8 тематических категорий',
        'Персональные настройки частоты',
        'Избранное с заметками',
        'Экспорт коллекции цитат',
        'Три формата отображения',
        'Полная бесплатность',
      ],
    });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка загрузки статистики бота';
    console.error('[GET /api/bot]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

// POST /api/bot/subscribe — subscribe to bot { chatId, frequency, categories }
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
    const { chatId, frequency, categories } = body;

    if (!chatId || typeof chatId !== 'string') {
      return NextResponse.json({ error: 'chatId required' }, { status: 400 });
    }

    // Use Subscription model for bot subscriptions
    const freq = ['daily', 'weekly', 'weekdays', 'custom'].includes(frequency) ? frequency : 'daily';
    const cats = Array.isArray(categories) ? categories.join(',') : typeof categories === 'string' ? categories : 'all';

    const subscription = await db.subscription.upsert({
      where: { id: chatId },
      update: { frequency: freq, selectedCats: cats, active: true },
      create: {
        id: chatId,
        userId: chatId,
        frequency: freq,
        selectedCats: cats,
        active: true,
      },
    });

    return NextResponse.json(subscription);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Ошибка подписки на бота';
    console.error('[POST /api/bot]', e);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
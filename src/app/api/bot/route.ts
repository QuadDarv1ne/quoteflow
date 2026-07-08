import { db } from '@/lib/db';
import { NextResponse } from 'next/server';

// GET /api/bot/stats — bot statistics for website display
export async function GET() {
  const totalQuotes = await db.quote.count();
  const totalCategories = await db.category.count();
  const totalFavorites = await db.favorite.count();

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
}

// POST /api/bot/subscribe — subscribe to bot { chatId, frequency, timeOfDay, categories }
export async function POST(request: Request) {
  const body = await request.json();
  const { chatId, frequency, timeOfDay, categories } = body;

  if (!chatId) {
    return NextResponse.json({ error: 'chatId required' }, { status: 400 });
  }

  const subscription = await db.botSubscription.upsert({
    where: { chatId },
    update: { frequency, timeOfDay, categories, active: true },
    create: { chatId, frequency, timeOfDay, categories, active: true },
  });

  return NextResponse.json(subscription);
}
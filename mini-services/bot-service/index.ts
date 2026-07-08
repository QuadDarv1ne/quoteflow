import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';

const db = new PrismaClient();

const FALLBACK_QUOTES = [
  { text: 'Путь в тысячу ли начинается с первого шага.', author: 'Лао-цзы', category: 'Философия' },
  { text: 'Единственный способ делать великую работу — любить то, что ты делаешь.', author: 'Стив Джобс', category: 'Мотивация' },
  { text: 'Счастье — это не станция, куда мы прибываем, а способ путешествия.', author: 'Маргарет Ли Ранбек', category: 'Счастье' },
  { text: 'Мы видим вещи не такими, какие они есть, а такими, какие мы сами.', author: 'Анаис Нин', category: 'Мировоззрение' },
  { text: 'Счастлив тот, кто счастлив у себя дома.', author: 'Лев Толстой', category: 'Семья' },
  { text: 'Деньги — это отличный слуга, но ужасный хозяин.', author: 'П.Т. Барнум', category: 'Финансы' },
  { text: 'Воображение важнее знания.', author: 'Альберт Эйнштейн', category: 'Наука' },
  { text: 'Любить — это находить в счастье другого своё собственное.', author: 'Готфрид Лейбниц', category: 'Любовь' },
  { text: 'Я мыслю, следовательно, я существую.', author: 'Рене Декарт', category: 'Философия' },
  { text: 'Будущее принадлежит тем, кто верит в красоту своей мечты.', author: 'Элеонора Рузвельт', category: 'Мотивация' },
  { text: 'Самое важное — быть радостным.', author: 'Лев Толстой', category: 'Счастье' },
  { text: 'Мир — это зеркало, и оно возвращает каждому его собственное отражение.', author: 'Уильям Мейкпис Теккерей', category: 'Мировоззрение' },
  { text: 'Семья — это кристалл общества.', author: 'Василий Сухомлинский', category: 'Семья' },
  { text: 'Инвестируй в себя — это лучшая инвестиция.', author: 'Уоррен Баффет', category: 'Финансы' },
  { text: 'Самая красивая вещь, которую мы можем испытать — это тайна.', author: 'Альберт Эйнштейн', category: 'Наука' },
  { text: 'Любовь — это когда хочется жить вечно.', author: 'Фёдор Достоевский', category: 'Любовь' },
];

let cachedQuotes: { text: string; author: string; category: string }[] = [];

async function loadQuotes() {
  try {
    const quotes = await db.quote.findMany({ include: { category: true } });
    if (quotes.length > 0) {
      cachedQuotes = quotes.map((q) => ({
        text: q.text,
        author: q.author,
        category: q.category.name,
      }));
      console.log(`[BotService] Loaded ${cachedQuotes.length} quotes from DB`);
      return;
    }
  } catch (e) {
    console.log('[BotService] DB not available, using fallback quotes');
  }
  cachedQuotes = FALLBACK_QUOTES;
  console.log(`[BotService] Using ${cachedQuotes.length} fallback quotes`);
}

function getRandomQuote(pool: typeof cachedQuotes) {
  if (pool.length === 0) pool = cachedQuotes;
  return pool[Math.floor(Math.random() * pool.length)];
}

function getFilteredPool(categoryFilter: string | null) {
  if (!categoryFilter || categoryFilter === 'Все темы') return cachedQuotes;
  const filtered = cachedQuotes.filter((q) => q.category === categoryFilter);
  return filtered.length > 0 ? filtered : cachedQuotes;
}

const io = new Server({
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

interface SocketState {
  messageIndex: number;
  selectedCategory: string | null;
  intervalId: ReturnType<typeof setInterval> | null;
}

const INITIAL_MESSAGES = [
  { type: 'text' as const, text: 'Добро пожаловать в QuoteFlow Bot!' },
  { type: 'menu' as const, buttons: ['Цитата дня', 'Случайная цитата', 'Настройки', 'Мои категории'] },
];

io.on('connection', (socket) => {
  console.log('[BotService] Client connected:', socket.id);

  // Per-connection state
  const state: SocketState = {
    messageIndex: 0,
    selectedCategory: null,
    intervalId: null,
  };

  // Send initial bot greeting
  socket.emit('bot:message', {
    id: Date.now(),
    type: 'system',
    text: 'Бот QuoteFlow подключён. Симуляция обмена сообщениями с Telegram.',
    timestamp: new Date().toISOString(),
  });

  // Simulate bot sending initial messages
  state.intervalId = setInterval(() => {
    if (state.messageIndex < INITIAL_MESSAGES.length) {
      socket.emit('bot:message', {
        id: Date.now(),
        ...INITIAL_MESSAGES[state.messageIndex],
        timestamp: new Date().toISOString(),
      });
      state.messageIndex++;
    } else {
      if (state.intervalId) clearInterval(state.intervalId);
      state.intervalId = null;
    }
  }, 800);

  // Handle user messages
  socket.on('user:message', (data: { text: string }) => {
    if (!data || typeof data.text !== 'string' || !data.text.trim()) return;

    const userText = data.text.trim();
    console.log('[BotService] User message:', userText);

    socket.emit('bot:typing', { isTyping: true });

    setTimeout(() => {
      socket.emit('bot:typing', { isTyping: false });

      const lowerText = userText.toLowerCase();
      let response: {
        id: number;
        type: string;
        text?: string;
        author?: string;
        category?: string;
        buttons?: string[];
        categories?: string[];
        frequency?: string;
        time?: string;
        timestamp: string;
      };

      // Check if user clicked a specific category name
      const catNames = [...new Set(cachedQuotes.map((q) => q.category))];
      const matchedCat = catNames.find((c) => c.toLowerCase() === lowerText);
      if (matchedCat) {
        state.selectedCategory = matchedCat;
        const pool = getFilteredPool(state.selectedCategory);
        const q = getRandomQuote(pool);
        response = {
          id: Date.now(),
          type: 'quote',
          author: q.author,
          text: q.text,
          category: q.category,
          timestamp: new Date().toISOString(),
        };
      } else if (lowerText.includes('цитат') || lowerText.includes('quote')) {
        const pool = getFilteredPool(state.selectedCategory);
        const q = getRandomQuote(pool);
        response = {
          id: Date.now(),
          type: 'quote',
          author: q.author,
          text: q.text,
          category: q.category,
          timestamp: new Date().toISOString(),
        };
      } else if (lowerText.includes('настрой') || lowerText.includes('setting')) {
        response = {
          id: Date.now(),
          type: 'settings',
          frequency: 'Ежедневно',
          time: '09:00',
          categories: catNames,
          timestamp: new Date().toISOString(),
        };
      } else if (lowerText.includes('категор')) {
        response = {
          id: Date.now(),
          type: 'categories',
          categories: catNames,
          timestamp: new Date().toISOString(),
        };
      } else if (lowerText.includes('день')) {
        const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
        const q = cachedQuotes[dayOfYear % cachedQuotes.length];
        response = {
          id: Date.now(),
          type: 'quote',
          author: q.author,
          text: q.text,
          category: q.category,
          timestamp: new Date().toISOString(),
        };
      } else if (lowerText.includes('пять') || lowerText.includes('5') || lowerText.includes('паки') || lowerText.includes('batch')) {
        const pool = getFilteredPool(state.selectedCategory);
        const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 5);
        const quotes = shuffled.map((q) => `\u00AB${q.text}\u00BB \u2014 ${q.author} [${q.category}]`);
        response = {
          id: Date.now(),
          type: 'text',
          text: `5 случайных цитат:\n\n${quotes.join('\n\n')}`,
          timestamp: new Date().toISOString(),
        };
      } else {
        response = {
          id: Date.now(),
          type: 'text',
          text: 'Я бот QuoteFlow! Доступные команды:\n\u2022 "Цитата дня" \u2014 цитата по порядку дня\n\u2022 "Случайная цитата" \u2014 случайная цитата\n\u2022 "5 цитат" \u2015 пачка из 5 цитат\n\u2022 "Категории" \u2014 список тематик\n\u2022 "Настройки" \u2014 расписание подписки',
          timestamp: new Date().toISOString(),
        };
      }

      socket.emit('bot:message', response);
    }, 600);
  });

  // Handle subscribe
  socket.on('bot:subscribe', (data: { chatId: string; frequency: string }) => {
    console.log('[BotService] Subscription:', data);
    socket.emit('bot:message', {
      id: Date.now(),
      type: 'subscription_confirmed',
      text: `Отлично! Вы подписаны на цитаты с частотой: ${data?.frequency || 'ежедневно'}. Первая цитата придёт в ближайшее время!`,
      timestamp: new Date().toISOString(),
    });
  });

  socket.on('disconnect', () => {
    console.log('[BotService] Client disconnected:', socket.id);
    if (state.intervalId) clearInterval(state.intervalId);
  });
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('[BotService] Shutting down...');
  io.close();
  db.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', () => {
  io.close();
  db.$disconnect();
  process.exit(0);
});

// Start server
loadQuotes().then(() => {
  io.listen(3002);
  console.log(`[BotService] WebSocket service running on port 3002 with ${cachedQuotes.length} quotes`);
});
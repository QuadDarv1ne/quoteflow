# QuoteFlow v3 — Вдохновляющие цитаты каждый день

## Описание

QuoteFlow — веб-платформа с интеграцией Telegram-бота для ежедневных вдохновляющих цитат.
Проект вдохновлён статьёй iXBT.com о Telegram-боте @Quote42_bot.

## Возможности v3

- **8 тематик**: Философия, Мотивация, Счастье, Мировоззрение, Семья, Финансы, Наука, Любовь
- **96 цитат** великих мыслителей на русском языке
- **Поиск цитат**: полнотекстовый поиск по тексту и автору с debounce
- **Авторизация**: регистрация, вход, восстановление пароля (bcryptjs, email-валидация)
- **Rate limiting**: защита API от злоупотреблений (10 запросов/мин для auth, 120/мин для остальных)
- **Валидация входных данных**: все API-эндпоинты проверяют типы, длину, формат
- **Обработка ошибок**: try-catch на каждом эндпоинте с логированием
- **Настройка расписания**: каждый день, будни, раз в неделю, произвольные дни + любое время
- **Новая цитата / 5 цитат**: получить случайную цитату или сразу 5 по выбранной теме
- **Быстрый выбор темы**: цветные pills с категориями на главной странице
- **Избранное**: сохранение цитат с экспортом в JSON
- **Toast-уведомления**: при авторизации, добавлении/удалении из избранного, сохранении настроек
- **Telegram Bot**: демо чат-бот через WebSocket (Socket.IO), цитаты из БД, кликабельные категории
- **Тёмная/светлая тема**: автоматическое определение системы
- **Динамическая статистика**: реальные счётчики цитат, категорий и избранного

## Технологии

| Компонент | Технология |
|-----------|-----------|
| Frontend | Next.js 16, React 19, TypeScript 5 |
| Стилизация | Tailwind CSS 4, shadcn/ui, Framer Motion |
| База данных | Prisma ORM + SQLite |
| Состояние | Zustand |
| Bot Service | Socket.IO (Bun, порт 3002) |
| Auth | bcryptjs (хеширование паролей) |
| Защита API | In-memory rate limiter |
| Уведомления | shadcn/ui Toast |

## Установка и запуск

### Предварительные требования

- [Bun](https://bun.sh/) v1.0+
- Node.js 18+ (опционально)

### Шаги

```bash
# 1. Распаковать архив
tar xzf quoteflow-v3.tar.gz
cd quoteflow-v3

# 2. Установить зависимости
bun install

# 3. Настроить переменные окружения
cp .env.example .env

# 4. Инициализировать базу данных
bun run db:push
bun run db:generate

# 5. Заполнить базу данных цитатами
bunx tsx scripts/seed.ts

# 6. Запустить основной сервер (порт 3000)
bun run dev

# 7. Запустить WebSocket-бот (порт 3002, в другом терминале)
cd mini-services/bot-service
bun --hot index.ts
```

## Структура проекта

```
├── prisma/
│   └── schema.prisma          # Схема БД (User, Quote, Category, Favorite, Subscription)
├── src/
│   ├── app/
│   │   ├── page.tsx           # Главная страница (SPA, 5 вкладок, ~1070 строк)
│   │   ├── layout.tsx         # Root layout с ThemeProvider
│   │   ├── globals.css        # Тёплая amber-палитра, анимации
│   │   └── api/
│   │       ├── route.ts       # Health endpoint
│   │       ├── auth/          # register, login, recover, me (с валидацией и rate limit)
│   │       ├── quotes/        # list (+search), today, random, batch
│   │       ├── categories/    # список с количеством цитат
│   │       ├── favorites/     # GET/POST/DELETE (с валидацией)
│   │       └── subscription/  # настройки расписания (с валидацией)
│   ├── components/ui/         # shadcn/ui компоненты
│   ├── lib/
│   │   ├── db.ts              # Prisma Client singleton
│   │   ├── utils.ts           # Утилиты
│   │   └── rate-limit.ts      # In-memory rate limiter
│   └── store/app.ts           # Zustand store
├── mini-services/
│   └── bot-service/
│       ├── index.ts           # Socket.IO бот (загружает цитаты из БД, per-connection state)
│       └── package.json
├── scripts/
│   └── seed.ts                # 8 категорий + 96 цитат
└── package.json
```

## API эндпоинты

### Авторизация (rate limit: 10/мин)
- `POST /api/auth/register` — Регистрация `{ email, password, name? }`
- `POST /api/auth/login` — Вход `{ email, password }`
- `POST /api/auth/recover` — Восстановление: `{ email }` или сброс `{ token, newPassword }`
- `GET /api/auth/me?id=xxx` — Данные пользователя

### Цитаты (rate limit: 120/мин)
- `GET /api/quotes` — Все цитаты (опционально `?category=slug&search=text&limit=N`)
- `GET /api/quotes/today` — Цитата дня (детерминированная)
- `GET /api/quotes/random` — Случайная цитата (опционально `?category=slug`)
- `GET /api/quotes/batch?count=5` — Пачка случайных цитат

### Категории
- `GET /api/categories` — Все категории с количеством цитат

### Избранное
- `GET /api/favorites?sessionId=xxx&userId=xxx` — Список избранного
- `POST /api/favorites` — Добавить `{ quoteId, sessionId, userId?, note? }`
- `DELETE /api/favorites?id=xxx&sessionId=xxx` — Удалить

### Подписки
- `GET /api/subscription?userId=xxx` — Настройки подписки
- `POST /api/subscription` — Сохранить `{ userId, frequency, timeHour, timeMinute, enabledDays, selectedCats }`

## Модель данных

- **User**: email (уникальный), name, passwordHash, resetToken, resetTokenEx
- **Quote**: text, author, categoryId → Category
- **Category**: name, slug (уникальный), icon, color
- **Favorite**: quoteId → Quote, sessionId, userId (опционально), note
- **Subscription**: userId → User, frequency (daily/weekly/weekdays/custom), timeHour, timeMinute, enabledDays, selectedCats, active, telegramChatId

## Что улучшено в v3

### Исправления багов
- **Критический**: Бот-сервис — `response` использовался без объявления `let` (ReferenceError)
- **Критический**: Бот-сервис — `selectedCategory` был общим для всех подключений (утечка состояния)
- Добавлена очистка интервала при отключении клиента в боте
- Добавлен graceful shutdown (SIGINT/SIGTERM) для бота
- Исправлены счётчики статистики (были хардкод 64/8, теперь динамические)

### Безопасность
- Добавлен in-memory rate limiter (10/мин для auth, 120/мин для API)
- Валидация email через regex на всех auth-эндпоинтах
- Валидация длины пароля (6–128 символов)
- Валидация типа и длины всех входных параметров
- Проверка category slug через regex (только латиница, цифры, дефис)
- Лимит длины поискового запроса (200 символов)
- Лимит note в избранном (500 символов)

### Качество API
- try-catch на всех API-эндпоинтах (раньше quotes, categories, batch были без)
- Логирование ошибок с console.error для отладки
- Возврат 429 с заголовком Retry-After при превышении лимита
- Возврат 404 при пустых результатах
- Корректная обработка NaN/negative в параметрах limit/count

### UI/UX
- Поиск цитат по тексту и автору (с debounce 300мс)
- Кнопка очистки поиска (X)
- Пустое состояние при отсутствии результатов поиска
- Динамические счётчики на вкладке «Обзор»
- Количество найденных цитат отображается рядом с поиском

### Данные
- Расширен набор цитат с 64 до 96 (по 12 в каждой из 8 категорий)
- Seed-скрипт очищает старые цитаты перед заполнением (idempotent)
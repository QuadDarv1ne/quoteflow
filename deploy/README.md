# Деплой QuoteFlow

Инструкции по деплою на различных платформах.

## Структура

```
deploy/
├── amvera/          # Amvera Cloud
├── docker/          # Docker / Docker Compose
├── vercel/          # Vercel
├── railway/         # Railway
└── render/          # Render
```

## Amvera Cloud

### Подготовка

1. Зарегистрируйтесь на [Amvera Cloud](https://amvera.cloud)
2. Создайте новый проект с типом "Контейнер"
3. Подключите GitHub-репозиторий `QuadDarv1ne/quoteflow`

### Конфигурация

- Конфигурационный файл: `deploy/amvera/amvera.json`
- Dockerfile: `deploy/amvera/Dockerfile`
- Порт: 3000
- Объём хранилища: 1 GiB (для SQLite)

### Деплой

```bash
# Через Amvera CLI
amvera project deploy

# Или через веб-интерфейс
# Projects → New Project → GitHub → QuadDarv1ne/quoteflow
# Build pack: Docker
# Dockerfile: deploy/amvera/Dockerfile
```

### Переменные окружения

| Переменная | Значение |
|-----------|----------|
| `DATABASE_URL` | `file:./db/custom.db` |
| `NODE_ENV` | `production` |

### Особенности

- SQLite хранится в mounted volume (1 GiB)
- Автоматическое масштабирование 1-3 инстанса
- Health check на `/api` каждые 30 секунд

---

## Docker / Docker Compose

### Локальный запуск

```bash
# Собрать и запустить
docker compose -f deploy/docker/docker-compose.yml up -d

# Или вручную
docker build -f deploy/docker/Dockerfile -t quoteflow .
docker run -p 3000:3000 -v quoteflow-db:/app/db quoteflow
```

### С бот-сервисом

```bash
docker compose -f deploy/docker/docker-compose.yml --profile full up -d
```

### Переменные окружения

| Переменная | Значение |
|-----------|----------|
| `DATABASE_URL` | `file:./db/custom.db` |
| `NODE_ENV` | `production` |
| `PORT` | `3000` |

---

## Vercel

### Установка

```bash
# Установить Vercel CLI
npm i -g vercel

# Деплой
vercel --prod
```

### Конфигурация

- Файл: `deploy/vercel/vercel.json`
- Регион: `cdg1` (Париж, ближайший к СНГ)
- Framework: Next.js

### Ограничения

- SQLite не поддерживается (нужно переключиться на PostgreSQL)
- WebSocket (бот-сервис) не работает на Vercel
- Рекомендуется использовать Vercel Postgres или Turso

### Рекомендация

Для Vercel лучше использовать PostgreSQL:

```env
DATABASE_URL=postgresql://user:pass@host:5432/quoteflow
```

---

## Railway

### Установка

```bash
# Установить Railway CLI
npm i -g @railway/cli

# Логин
railway login

# Деплой
railway up
```

### Конфигурация

- Файл: `deploy/railway/railway.toml`
- Билдер: Dockerfile
- Health check: `/api`

### Переменные окружения

```bash
railway variables set NODE_ENV=production
railway variables set DATABASE_URL="postgresql://..."
```

### Особенности

- Railway предоставляет собственную PostgreSQL БД
- Автоматические деплои при пуше в `main`
- Встроенные логи и метрики

---

## Render

### Установка

1. Зарегистрируйтесь на [Render](https://render.com)
2. Создайте "New Web Service"
3. Подключите GitHub-репозиторий

### Конфигурация

- Файл: `deploy/render/render.yaml`
- Runtime: Docker
- Plan: Starter ($7/мес)
- Диск: 1 GB (для SQLite)

### Деплой

```bash
# Render автоматически деплоит при пуше в main
# Или через CLI:
render deploy
```

### Переменные окружения

| Переменная | Значение |
|-----------|----------|
| `DATABASE_URL` | `file:./db/custom.db` |
| `NODE_ENV` | `production` |

---

## Сравнение платформ

| Платформа | SQLite | WebSocket | Бесплатный тариф | Простота |
|-----------|--------|-----------|-------------------|----------|
| Amvera | ✅ | ✅ | ✅ (ограниченный) | ⭐⭐⭐ |
| Docker | ✅ | ✅ | ✅ (свой сервер) | ⭐⭐ |
| Vercel | ❌ | ❌ | ✅ | ⭐⭐⭐⭐ |
| Railway | ⚠️ | ✅ | ⚠️ ($5 кредит) | ⭐⭐⭐⭐ |
| Render | ✅ | ✅ | ⚠️ ($7/мес) | ⭐⭐⭐ |

## Рекомендации

- **Amvera** — лучший выбор для русскоязычных проектов, поддержка SQLite и WebSocket
- **Docker** — для собственных серверов или VPS
- **Railway** — хорош для быстрого старта с PostgreSQL
- **Render** — простой деплой, но платный
- **Vercel** — только если переключиться на PostgreSQL и отказаться от бот-сервиса

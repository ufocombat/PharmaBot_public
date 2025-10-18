# PharmaBot Frontend

Next.js-based frontend для PharmaBot.

## Установка

```bash
# Установка зависимостей
npm install

# Настройка переменных окружения
cp .env.example .env.local
# Отредактируйте .env.local при необходимости
```

## Запуск

```bash
# Development mode
npm run dev

# Production build
npm run build
npm start

# Production через PM2
pm2 start ecosystem.config.js
```

## Доступ

- Development: http://localhost:3500
- Production: http://localhost:3500

## Структура

```
src/
├── app/                 # Next.js App Router
├── components/
│   ├── layout/         # Компоненты макета (Sidebar, Header)
│   ├── chat/           # Компоненты чата
│   ├── documents/      # Компоненты документов
│   ├── questions/      # Компоненты вопросов
│   ├── ui/             # UI компоненты (Button, Input)
│   └── common/         # Общие компоненты
├── lib/                # Утилиты и API клиент
├── types/              # TypeScript типы
├── hooks/              # React hooks
└── context/            # React Context
```

## Фаза 1 - Статический UI

В текущей фазе все компоненты отображают статичный UI:
- ✅ Sidebar с навигацией
- ✅ Chat интерфейс с примерами сообщений
- ✅ Список документов (mock)
- ✅ Наборы вопросов (mock)

API интеграция будет добавлена в следующих фазах.

## Технологии

- Next.js 14+ (App Router)
- React 18+
- TypeScript
- Tailwind CSS
- Axios
- Lucide React (icons)

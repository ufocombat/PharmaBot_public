# PharmaBot - AI-Powered Pharmaceutical Assistant

AI-ассистент для работы с фармацевтическими документами, построенный на базе RAG (Retrieval-Augmented Generation).

## Архитектура

- **Frontend**: Next.js 14+ (TypeScript + Tailwind CSS) - `localhost:3500`
- **Backend**: FastAPI (Python 3.11+) - `localhost:3510`
- **Database**: PostgreSQL 14+ - `localhost:5432`

## Быстрый старт

### Предварительные требования

- Python 3.11+
- Node.js 18+
- PostgreSQL 14+
- PM2 (для production)

### Установка

```bash
# 1. Настройка PostgreSQL
sudo -u postgres psql
\i scripts/init_db.sql
\q

# 2. Настройка Backend
cd backend
python3 -m venv venv
source venv/bin/activate  # Linux/Mac
pip install -r requirements.txt
cp .env.example .env
# Отредактируйте .env с настройками БД

# Применение миграций
alembic upgrade head

# 3. Настройка Frontend
cd ../frontend
npm install
cp .env.example .env.local
npm run build

# 4. Запуск через PM2
cd ..
pm2 start ecosystem.config.js
```

### Разработка

```bash
# Backend (терминал 1)
cd backend
source venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 3510 --reload

# Frontend (терминал 2)
cd frontend
npm run dev
```

## Доступ к сервисам

- Frontend: http://localhost:3500
- Backend API: http://localhost:3510
- API Docs (Swagger): http://localhost:3510/docs

## Управление PM2

```bash
pm2 list          # Список процессов
pm2 logs          # Просмотр логов
pm2 restart all   # Перезапуск
pm2 stop all      # Остановка
```

## Структура проекта

```
pharmabot/
├── frontend/          # Next.js приложение
├── backend/           # FastAPI приложение
├── docs/              # Документация
├── scripts/           # Скрипты развертывания
└── ecosystem.config.js # PM2 конфигурация
```

## Текущая фаза

**Фаза 1** - Инфраструктура и UI (базовая архитектура и статический интерфейс)

## Лицензия

Proprietary

## 🔒 Security & .gitignore

⚠️ **ВАЖНО: API ключи и credentials НЕ коммитятся в Git!**

`.gitignore` настроен для исключения:
- ✅ Всех `.env` файлов (кроме `.env.example`)
- ✅ `node_modules/` и бинарных файлов (`*.node`)
- ✅ Виртуальных окружений (`venv/`, `.venv/`)
- ✅ Артефактов сборки (`.next/`, `__pycache__/`, `dist/`)
- ✅ Загруженных файлов (`uploads/`, `indexes/`)
- ✅ Логов и временных файлов

### Настройка после клонирования:
```bash
# 1. Скопируйте примеры конфигов
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
cp proto/.env.example proto/.env

# 2. Отредактируйте .env файлы своими ключами
nano backend/.env
nano proto/.env

# 3. Убедитесь что .env не в git
git status | grep ".env"  # Не должно быть вывода!
```

Если случайно добавили `.env` в git:
```bash
git rm --cached **/.env
git commit -m "Remove .env files from git"
```

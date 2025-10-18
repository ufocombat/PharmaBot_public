# PharmaBot Backend

FastAPI-based backend для PharmaBot.

## Установка

```bash
# Создание виртуального окружения
python3 -m venv venv
source venv/bin/activate  # Linux/Mac
# venv\Scripts\activate  # Windows

# Установка зависимостей
pip install -r requirements.txt

# Настройка переменных окружения
cp .env.example .env
# Отредактируйте .env с вашими настройками БД
```

## Миграции базы данных

```bash
# Создание миграции
alembic revision --autogenerate -m "Description"

# Применение миграций
alembic upgrade head

# Откат на одну миграцию назад
alembic downgrade -1

# История миграций
alembic history
```

## Запуск

```bash
# Development mode
uvicorn app.main:app --host 0.0.0.0 --port 3510 --reload

# Production mode (через PM2)
pm2 start ecosystem.config.js
```

## API Documentation

После запуска сервера:
- Swagger UI: http://localhost:3510/docs
- ReDoc: http://localhost:3510/redoc

## Структура

```
app/
├── main.py              # FastAPI приложение
├── api/v1/             # API endpoints
├── core/               # Конфигурация
├── db/                 # База данных
├── models/             # SQLAlchemy модели
├── schemas/            # Pydantic схемы
├── crud/               # CRUD операции
└── services/           # Бизнес-логика
```

## Endpoints

### Health
- `GET /api/v1/health` - Health check

### Documents
- `GET /api/v1/documents` - Список документов
- `GET /api/v1/documents/{id}` - Получить документ
- `POST /api/v1/documents` - Создать документ
- `PATCH /api/v1/documents/{id}` - Обновить документ
- `DELETE /api/v1/documents/{id}` - Удалить документ

### Chat
- `GET /api/v1/chat` - Список чатов
- `GET /api/v1/chat/{id}` - Получить чат с сообщениями
- `POST /api/v1/chat` - Создать чат
- `POST /api/v1/chat/{id}/messages` - Добавить сообщение
- `GET /api/v1/chat/{id}/messages` - Получить сообщения чата

### Question Sets
- `GET /api/v1/question-sets` - Список наборов вопросов
- `GET /api/v1/question-sets/{id}` - Получить набор
- `POST /api/v1/question-sets` - Создать набор
- `PATCH /api/v1/question-sets/{id}` - Обновить набор
- `DELETE /api/v1/question-sets/{id}` - Удалить набор

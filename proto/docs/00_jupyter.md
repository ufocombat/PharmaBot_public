# Jupyter Notebook - Руководство

## Что такое Jupyter Notebook

Jupyter Notebook - это интерактивная среда для выполнения кода Python, которая позволяет:
- Выполнять код по частям (ячейками)
- Комбинировать код, текст и визуализации
- Видеть результаты выполнения сразу под кодом

## Расположение файлов

**Notebook файл:** `/proto/pharmabot_hello_world.ipynb`

## Адрес сервера

```
http://localhost:8888/tree?token=<TOKEN>
```

**Где:**
- `localhost:8888` - адрес локального сервера на порту 8888
- `token=<TOKEN>` - токен безопасности для доступа

## Как был запущен сервер

```bash
cd "/Users/ufo/save/Python.tmp/PharmaBot /proto"
jupyter notebook pharmabot_hello_world.ipynb --no-browser --port 8888
```

**Параметры запуска:**
- `--no-browser` - не открывать браузер автоматически
- `--port 8888` - использовать порт 8888

## ⚠️ Важно: Перезапуск после перезагрузки машины

**Jupyter сервер НЕ запускается автоматически!**

После перезагрузки компьютера нужно запустить сервер заново:

```bash
# Перейти в директорию
cd "/Users/ufo/save/Python.tmp/PharmaBot /proto"

# Запустить Jupyter
jupyter notebook pharmabot_hello_world.ipynb --no-browser --port 8888
```

Или запустить в фоновом режиме:

```bash
cd "/Users/ufo/save/Python.tmp/PharmaBot /proto"
nohup jupyter notebook pharmabot_hello_world.ipynb --no-browser --port 8888 > jupyter.log 2>&1 &
```

## Управление сервером

### Остановить сервер

**Если запущен в терминале:**
```bash
Control-C  # нажать дважды для принудительной остановки
```

**Если запущен в фоне:**
```bash
# Найти процесс
ps aux | grep jupyter

# Остановить по PID
kill <PID>
```

### Проверить, работает ли сервер

```bash
# Проверка порта
lsof -i :8888

# Или через curl
curl http://localhost:8888
```

## Как работать с notebook

1. **Открыть в браузере** - скопировать URL с токеном
2. **Выбрать notebook** - pharmabot_hello_world.ipynb
3. **Запустить ячейки** - нажимать Shift+Enter или кнопку "Run"
4. **Выполнять по порядку** - сверху вниз

## Структура PharmaBot Hello World

Notebook содержит 4 основные секции:

1. **Установка зависимостей** - FastAPI, uvicorn, pydantic
2. **Создание API** - простое FastAPI приложение
3. **Тестирование** - автоматические тесты endpoints
4. **Интерактивный чат** - консольный режим общения с ботом

## Токен безопасности

**Текущий токен:** `af858948487c218e12f6ae8fe2642c944c24151173893ebd`

⚠️ **Токен меняется** при каждом новом запуске Jupyter!

### Узнать токен текущей сессии:

```bash
jupyter server list
```

Или посмотреть в выводе при запуске сервера.

## Альтернативные способы запуска

### С автоматическим открытием браузера

```bash
cd "/Users/ufo/save/Python.tmp/PharmaBot /proto"
jupyter notebook pharmabot_hello_world.ipynb
```

### JupyterLab (современный интерфейс)

```bash
cd "/Users/ufo/save/Python.tmp/PharmaBot /proto"
jupyter lab --port 8888
```

## Устранение проблем

### Порт 8888 занят

```bash
# Использовать другой порт
jupyter notebook --port 8889
```

### Забыли токен

```bash
# Показать все запущенные серверы с токенами
jupyter server list
```

### Сервер не отвечает

```bash
# Остановить все Jupyter процессы
pkill -f jupyter

# Запустить заново
jupyter notebook pharmabot_hello_world.ipynb --port 8888
```

## Заметки

- Jupyter сервер - это временный процесс, не сервис
- Каждый раз при запуске генерируется новый токен
- Для постоянной работы рассмотрите использование JupyterHub
- Для production используйте основное приложение (FastAPI на порту 3510)

## Why

Обновить поддерживаемую среду выполнения и совместимые зависимости сайта с проверкой сборки и миграций.

## What Changes

- Перевести локальную среду, CI и контейнер на Node.js 26 LTS.
- Обновить совместимые версии зависимостей и lockfile.
- Проверить Quality Gate, сборку и работу SQLite на новой версии Node.js.

## Capabilities

### New Capabilities

Нет.

### Modified Capabilities

Нет: поведение приложения не меняется.

## Impact

Dockerfile, CI, инструкции разработки, package.json и package-lock.json.

## Non-goals

Не выполнять внедрение в production и не обновлять несовместимые мажорные версии без проверки совместимости.

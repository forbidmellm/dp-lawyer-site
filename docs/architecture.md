# Архитектура

Один Git-репозиторий, один full-stack модульный монолит, один процесс приложения Node.js LTS, один Docker-образ. Nuxt 4 / Vue 3 / TypeScript, Nitro REST API, SSR публичных страниц. Tailwind CSS + собственный CSS, GSAP при необходимости, Lucide, Nuxt Image. SQLite / Drizzle ORM / Drizzle Kit, Zod, Tiptap Core. Собственная админка, без сторонней CMS. Версии зависимостей уточнить при инициализации и зафиксировать lockfile.

## Структура
- `app/pages`, `app/components/{ui,sections,forms,admin}`, `app/layouts`, `app/composables`, `app/middleware`: публичный UI и админка.
- `server/api`, `server/services`, `server/repositories`, `server/middleware`, `server/db`: HTTP-обработчики, логика, доступ к данным, безопасность и миграции.
- `shared/types`, `shared/schemas`: безопасные общие DTO и схемы Zod.
- `data/`: SQLite и uploads, не в Git; в production `/data` через bind mount.
- `infrastructure/`: Caddyfile, backup scripts; `.github/workflows/`: CI; `Dockerfile`, `compose.yml`, `.env.example`.

## Маршруты
`/`, `/practice`, `/practice/[slug]`, `/publications`, `/publications/[slug]`, `/cases`, `/cases/[slug]`, `/about`, `/contacts`, `/privacy`, `/consent`, `/admin/login`, `/admin` и подразделы. Отдельные about/contacts и cases — предложенное расширение исходной главной.

Публичные GET `/api/publications`, `/api/publications/:slug`, `/api/practice`, аналогично cases; POST `/api/inquiries`; POST `/api/auth/login`, `/api/auth/logout`; защищённые CRUD `/api/admin/{publications,practice,cases,media,inquiries,settings}`. Точный контракт уточняется. Только опубликованный контент доступен публично. Динамические страницы не требуют пересборки при публикации.

## Админка
Один администратор, простой функциональный layout. Создание/редактирование/публикация/архивирование статей, практик и дел; порядок практик; загрузка фото; обработка обращений; контакты, биография, слоган, SEO. Tiptap Core как редактор; никакого конструктора страниц. Сессии с HttpOnly/Secure/SameSite cookie, проверка на сервере. Конкретную библиотеку авторизации выбрать на этапе реализации; серверные отзываемые сессии — базовый вариант.

## Предварительная модель данных
- users: id, username, password_hash.
- sessions: id (хранить безопасный хеш токена), user_id, expires_at.
- practice_areas: id, slug, title, description, content, image, sort_order, status, seo_title, seo_description.
- publications: id, slug, title, excerpt, content, cover_image, status, published_at, seo_title, seo_description.
- court_cases: id, slug, title, situation, legal_position, result, status, practice_area_id, published_at.
- inquiries: id, name, contact, message, status, created_at, consent_version, consent_at.
- media: id, filename, path, mime_type, size, created_at.
- site_settings: full_name, slogan, biography, phone, telegram, vk, photo.
Статусы контента DRAFT/PUBLISHED/ARCHIVED, обращения NEW/IN_PROGRESS/CLOSED. Уникальные slug, индексы и FK по необходимости. Не считать схему финальной.

## SEO
SSR, useSeoMeta, sitemap динамических опубликованных страниц, robots.txt, canonical, Open Graph, Schema.org (тип и сведения подтвердить), человекопонятные URL, WebP/AVIF, mobile-first. Админку и черновики не индексировать. Яндекс Метрика и Вебмастер — предложены, подключать после согласования конфиденциальности. Цели LCP ≤2,5 с, CLS ≤0,1, INP ≤200 мс (проверять на реальных устройствах/нагрузке).

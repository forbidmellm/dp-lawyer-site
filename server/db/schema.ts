import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'

export const appMetadata = sqliteTable('app_metadata', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
})

export const practiceAreas = sqliteTable(
  'practice_areas',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    content: text('content').notNull().default(''),
    image: text('image'),
    sortOrder: integer('sort_order').notNull().default(0),
    status: text('status', { enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
      .notNull()
      .default('DRAFT'),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
  },
  (table) => [
    uniqueIndex('practice_slug_unique').on(table.slug),
    index('practice_status_order_idx').on(table.status, table.sortOrder),
  ],
)

export const publications = sqliteTable(
  'publications',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    excerpt: text('excerpt').notNull().default(''),
    content: text('content').notNull().default(''),
    coverImage: text('cover_image'),
    status: text('status', { enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
      .notNull()
      .default('DRAFT'),
    publishedAt: text('published_at'),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
  },
  (table) => [
    uniqueIndex('publication_slug_unique').on(table.slug),
    index('publication_status_date_idx').on(table.status, table.publishedAt),
  ],
)

export const courtCases = sqliteTable(
  'court_cases',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    situation: text('situation').notNull().default(''),
    legalPosition: text('legal_position').notNull().default(''),
    result: text('result').notNull().default(''),
    status: text('status', { enum: ['DRAFT', 'PUBLISHED', 'ARCHIVED'] })
      .notNull()
      .default('DRAFT'),
    practiceAreaId: integer('practice_area_id').references(
      () => practiceAreas.id,
    ),
    publishedAt: text('published_at'),
  },
  (table) => [
    uniqueIndex('case_slug_unique').on(table.slug),
    index('case_status_date_idx').on(table.status, table.publishedAt),
  ],
)

export const adminUsers = sqliteTable(
  'admin_users',
  {
    id: integer('id').primaryKey(),
    username: text('username').notNull(),
    passwordHash: text('password_hash').notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    mustChangePassword: integer('must_change_password', { mode: 'boolean' })
      .notNull()
      .default(false),
    createdAt: integer('created_at').notNull().default(0),
  },
  (table) => [uniqueIndex('admin_users_username_unique').on(table.username)],
)

export const adminSessions = sqliteTable(
  'admin_sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => adminUsers.id, { onDelete: 'cascade' }),
    expiresAt: integer('expires_at').notNull(),
  },
  (table) => [index('admin_sessions_expires_idx').on(table.expiresAt)],
)

export const mediaFiles = sqliteTable('media_files', {
  id: text('id').primaryKey(),
  filename: text('filename').notNull(),
  size: integer('size').notNull(),
  createdAt: text('created_at').notNull(),
})

export const siteSettings = sqliteTable('site_settings', {
  id: integer('id').primaryKey(),
  fullName: text('full_name').notNull().default(''),
  slogan: text('slogan').notNull().default(''),
  biography: text('biography').notNull().default(''),
  phone: text('phone').notNull().default(''),
  telegram: text('telegram').notNull().default(''),
  vk: text('vk').notNull().default(''),
  max: text('max').notNull().default(''),
  instagram: text('instagram').notNull().default(''),
  photoId: text('photo_id').references(() => mediaFiles.id),
  seoTitle: text('seo_title').notNull().default(''),
  seoDescription: text('seo_description').notNull().default(''),
})

export const legalVersions = sqliteTable(
  'legal_versions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    version: text('version').notNull(),
    policy: text('policy').notNull(),
    consent: text('consent').notNull(),
    retentionDays: integer('retention_days').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [uniqueIndex('legal_versions_version_unique').on(table.version)],
)

export const inquiries = sqliteTable(
  'inquiries',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    contact: text('contact').notNull(),
    message: text('message').notNull(),
    status: text('status', { enum: ['NEW', 'IN_PROGRESS', 'CLOSED'] })
      .notNull()
      .default('NEW'),
    legalVersionId: integer('legal_version_id')
      .notNull()
      .references(() => legalVersions.id),
    consentAt: integer('consent_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
  },
  (table) => [index('inquiries_expiry_idx').on(table.expiresAt)],
)

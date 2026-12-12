import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'

export function openDatabase(
  path = process.env.DATABASE_PATH || './data/database.db',
) {
  const file = resolve(path)
  mkdirSync(dirname(file), { recursive: true })
  const sqlite = new Database(file)
  sqlite.pragma('foreign_keys = ON')
  sqlite.pragma('journal_mode = WAL')
  sqlite.pragma('busy_timeout = 5000')
  return { sqlite, db: drizzle(sqlite) }
}

export function applyMigrations(
  db: BetterSQLite3Database,
  migrationsFolder = './server/db/migrations',
): void {
  migrate(db, { migrationsFolder })
}

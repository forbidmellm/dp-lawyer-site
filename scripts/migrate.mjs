import { applyMigrations, openDatabase } from '../server/db/database.ts'

const connection = openDatabase()
try {
  applyMigrations(connection.db)
  console.log('Миграции применены.')
} finally {
  connection.sqlite.close()
}

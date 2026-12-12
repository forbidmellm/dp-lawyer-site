import { openDatabase } from '../server/db/database.ts'
import { createAuthService } from '../server/services/auth-core.ts'
const username = process.env.ADMIN_USERNAME
const password = process.env.ADMIN_PASSWORD
if (!username || !password)
  throw new Error('Set ADMIN_USERNAME and ADMIN_PASSWORD')
const connection = openDatabase()
try {
  await createAuthService(connection.db).createAdministrator(username, password)
  console.log('Администратор создан.')
} finally {
  connection.sqlite.close()
}

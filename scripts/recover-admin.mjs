import { eq } from 'drizzle-orm'
import { openDatabase } from '../server/db/database.ts'
import { adminUsers } from '../server/db/schema.ts'
import { createAuthService } from '../server/services/auth-core.ts'

const username = process.env.ADMIN_USERNAME
const password = process.env.ADMIN_PASSWORD
if (!username || !password)
  throw new Error('Set ADMIN_USERNAME and ADMIN_PASSWORD')
const connection = openDatabase()
try {
  const user = connection.db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(eq(adminUsers.username, username))
    .get()
  if (!user) throw new Error('Administrator does not exist')
  const auth = createAuthService(connection.db)
  await auth.resetPassword(user.id, password)
  auth.setActive(user.id, true)
  console.log('Доступ восстановлен. Требуется смена пароля.')
} finally {
  connection.sqlite.close()
}

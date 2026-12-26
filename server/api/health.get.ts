import { openDatabase } from '../db/database'

let connection: ReturnType<typeof openDatabase> | undefined

export default defineEventHandler(() => {
  connection ??= openDatabase()
  connection.sqlite.prepare('SELECT 1 FROM practice_areas LIMIT 1').get()
  return { ready: true }
})

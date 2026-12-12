import { settingsSchema } from '../../shared/schemas/settings'
import { openDatabase } from '../db/database'
import { createSettingsRepository } from '../repositories/settings'
let repository: ReturnType<typeof createSettingsRepository> | undefined
function getRepository() {
  repository ??= createSettingsRepository(openDatabase().db)
  return repository
}
export function getSettings() {
  return getRepository().get()
}
export function saveSettings(input: unknown) {
  const parsed = settingsSchema.safeParse(input)
  if (
    !parsed.success ||
    (parsed.data.photoId && !getRepository().mediaExists(parsed.data.photoId))
  )
    throw createError({ statusCode: 400, message: 'Invalid settings' })
  getRepository().save(parsed.data)
  return parsed.data
}

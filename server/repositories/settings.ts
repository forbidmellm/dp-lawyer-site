import { eq } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { mediaFiles, siteSettings } from '../db/schema'
import type { z } from 'zod'
import type { settingsSchema } from '../../shared/schemas/settings'
export type SettingsInput = z.infer<typeof settingsSchema>
export const emptySettings: SettingsInput = {
  fullName: '',
  slogan: '',
  biography: '',
  phone: '',
  telegram: '',
  vk: '',
  max: '',
  instagram: '',
  photoId: null,
  seoTitle: '',
  seoDescription: '',
}
export function createSettingsRepository(db: BetterSQLite3Database) {
  function get(): SettingsInput {
    const row = db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.id, 1))
      .get()
    if (!row) return { ...emptySettings }
    const {
      fullName,
      slogan,
      biography,
      phone,
      telegram,
      vk,
      max,
      instagram,
      photoId,
      seoTitle,
      seoDescription,
    } = row
    return {
      fullName,
      slogan,
      biography,
      phone,
      telegram,
      vk,
      max,
      instagram,
      photoId,
      seoTitle,
      seoDescription,
    }
  }
  function save(input: SettingsInput): void {
    db.insert(siteSettings)
      .values({ id: 1, ...input })
      .onConflictDoUpdate({ target: siteSettings.id, set: input })
      .run()
  }
  function mediaExists(id: string): boolean {
    return Boolean(
      db
        .select({ id: mediaFiles.id })
        .from(mediaFiles)
        .where(eq(mediaFiles.id, id))
        .get(),
    )
  }
  return { get, save, mediaExists }
}

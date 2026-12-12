import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { test } from 'vitest'
import { applyMigrations, openDatabase } from '../server/db/database.ts'
import {
  createMediaService,
  maxImageBytes,
} from '../server/services/media-core.ts'
import {
  createSettingsRepository,
  emptySettings,
} from '../server/repositories/settings.ts'
import { settingsSchema } from '../shared/schemas/settings.ts'

test('изображения проверяются и настройки сохраняются без фиктивных значений', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'site-media-'))
  const connection = openDatabase(join(directory, 'db.sqlite'))
  try {
    applyMigrations(connection.db)
    const media = createMediaService(connection.db, join(directory, 'uploads'))
    const settings = createSettingsRepository(connection.db)
    assert.deepEqual(settings.get(), emptySettings)
    await assert.rejects(media.upload(Buffer.from('not an image')))
    await assert.rejects(media.upload(Buffer.alloc(maxImageBytes + 1)))
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
    )
    await assert.rejects(media.upload(svg))
    const image = await sharp({
      create: { width: 10, height: 10, channels: 3, background: '#ffffff' },
    })
      .png()
      .toBuffer()
    const uploaded = await media.upload(image)
    assert.equal(
      (await sharp(await media.read(uploaded.id)).metadata()).format,
      'webp',
    )
    assert.equal(settings.mediaExists(uploaded.id), true)
    const next = {
      ...emptySettings,
      fullName: 'Тестовый юрист',
      phone: '+7 900 000-00-00',
      photoId: uploaded.id,
    }
    assert.equal(settingsSchema.safeParse(next).success, true)
    assert.equal(
      settingsSchema.safeParse({
        ...next,
        telegram: 'https://evil.invalid/test',
      }).success,
      false,
    )
    settings.save(next)
    assert.deepEqual(settings.get(), next)
    assert.equal(media.list().length, 1)
  } finally {
    connection.sqlite.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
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
import { formatPhone, isValidPhone } from '../shared/phone.ts'

test('российские и международные номера форматируются без потери цифр', () => {
  for (const value of [
    '89000000000',
    '79000000000',
    '+7 (900) 000-00-00',
    '9000000000',
  ]) {
    assert.equal(formatPhone(value), '+7 (900) 000-00-00')
  }
  assert.equal(formatPhone('8'), '+7')
  assert.equal(formatPhone('8900'), '+7 (900)')
  assert.equal(formatPhone('+442079460000'), '+442079460000')
  assert.equal(isValidPhone(formatPhone('+442079460000')), true)
  assert.equal(isValidPhone(formatPhone('8900000')), false)
  assert.equal(isValidPhone(formatPhone('890000000001')), false)
  assert.equal(formatPhone('890000000001').replace(/\D/g, ''), '790000000001')
  assert.equal(
    settingsSchema.safeParse({ ...emptySettings, phone: '8900000' }).success,
    false,
  )
})

test('ссылки VK и Instagram с параметрами нормализуются безопасно', () => {
  const parsed = settingsSchema.parse({
    ...emptySettings,
    vk: 'https://vk.ru/example_user?from=share',
    instagram: 'https://www.instagram.com/example.user/?utm_source=qr#profile',
  })
  assert.equal(parsed.vk, 'https://vk.ru/example_user')
  assert.equal(parsed.instagram, 'https://instagram.com/example.user')
  for (const vk of [
    'https://vk.ru.evil.invalid/example',
    'https://vk.ru@evil.invalid/example',
    'https://vk.ru:444/example',
    'https://vk.ru/example/other',
  ]) {
    assert.equal(
      settingsSchema.safeParse({ ...emptySettings, vk }).success,
      false,
    )
  }
  assert.equal(
    settingsSchema.safeParse({
      ...emptySettings,
      instagram: 'https://instagram.com.evil.invalid/example?x=1',
    }).success,
    false,
  )
})

test('миграция сохраняет существующие контакты', () => {
  const directory = mkdtempSync(join(tmpdir(), 'site-migration-'))
  const { sqlite } = openDatabase(join(directory, 'db.sqlite'))
  try {
    sqlite.exec(
      'CREATE TABLE site_settings (id INTEGER PRIMARY KEY, phone TEXT NOT NULL, telegram TEXT NOT NULL, vk TEXT NOT NULL)',
    )
    sqlite
      .prepare('INSERT INTO site_settings VALUES (?, ?, ?, ?)')
      .run(1, '+7 900 000-00-00', 'https://t.me/example_user', '')
    sqlite.exec(
      readFileSync('server/db/migrations/0007_dapper_storm.sql', 'utf8'),
    )
    assert.deepEqual(
      sqlite
        .prepare('SELECT phone, telegram, max, instagram FROM site_settings')
        .get(),
      {
        phone: '+7 900 000-00-00',
        telegram: 'https://t.me/example_user',
        max: '',
        instagram: '',
      },
    )
  } finally {
    sqlite.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

test('контакты нормализуются и недопустимые адреса отклоняются', () => {
  const parsed = settingsSchema.parse({
    ...emptySettings,
    telegram: '@example_user',
    vk: 'example.user',
    max: 'f9LHodD0cOLPNQwmOW7NL01VQKn7hlecf0cHxmw13EarHtpNah2E5B_bo2E',
    instagram: '@example.user',
  })
  assert.equal(parsed.telegram, 'https://t.me/example_user')
  assert.equal(parsed.vk, 'https://vk.com/example.user')
  assert.equal(
    parsed.max,
    'https://max.ru/u/f9LHodD0cOLPNQwmOW7NL01VQKn7hlecf0cHxmw13EarHtpNah2E5B_bo2E',
  )
  assert.equal(parsed.instagram, 'https://instagram.com/example.user')
  assert.equal(
    settingsSchema.parse({ ...emptySettings, max: parsed.max }).max,
    parsed.max,
  )
  assert.equal(
    settingsSchema.safeParse({
      ...emptySettings,
      max: 'https://max.ru/example',
    }).success,
    false,
  )
  assert.equal(
    settingsSchema.safeParse({
      ...emptySettings,
      max: 'https://evil.invalid/u/test',
    }).success,
    false,
  )
  assert.equal(
    settingsSchema.safeParse({
      ...emptySettings,
      instagram: 'javascript:alert(1)',
    }).success,
    false,
  )
})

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

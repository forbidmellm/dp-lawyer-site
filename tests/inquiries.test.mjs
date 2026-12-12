import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'vitest'
import { applyMigrations, openDatabase } from '../server/db/database.ts'
import { createInquiryRepository } from '../server/repositories/inquiries.ts'
import {
  inquirySchema,
  legalVersionSchema,
} from '../shared/schemas/inquiries.ts'

test('версии согласия неизменяемы, обращения удаляются после срока', () => {
  const directory = mkdtempSync(join(tmpdir(), 'site-inquiry-'))
  const connection = openDatabase(join(directory, 'db.sqlite'))
  try {
    applyMigrations(connection.db)
    const repo = createInquiryRepository(connection.db)
    assert.equal(repo.currentLegal(), undefined)
    const legal = legalVersionSchema.parse({
      version: 'v1',
      policy: 'Тестовая политика для проверки работы системы.',
      consent: 'Тестовое согласие для проверки работы системы.',
      retentionDays: 2,
    })
    const first = repo.addLegal(legal, 1000)
    assert.throws(() =>
      repo.addLegal(
        {
          ...legal,
          policy: 'Другая политика для проверки уникальности версии.',
        },
        2000,
      ),
    )
    const second = repo.addLegal({ ...legal, version: 'v2' }, 2000)
    assert.equal(repo.currentLegal().version, 'v2')
    const inquiry = {
      name: 'Тест',
      contact: 'test@example.invalid',
      message: 'Тестовое обращение',
      consent: true,
      version: 'v1',
      website: '',
    }
    assert.equal(
      inquirySchema.safeParse({ ...inquiry, consent: false }).success,
      false,
    )
    assert.equal(
      inquirySchema.safeParse({ ...inquiry, website: 'spam' }).success,
      false,
    )
    repo.create(inquirySchema.parse(inquiry), first, 3000)
    assert.equal(repo.list()[0].legalVersionId, first.id)
    assert.notEqual(first.id, second.id)
    assert.equal(repo.purge(3000 + 2 * 86400000 - 1), 0)
    assert.equal(repo.purge(3000 + 2 * 86400000), 1)
    assert.equal(repo.list().length, 0)
  } finally {
    connection.sqlite.close()
    rmSync(directory, { recursive: true, force: true })
  }
})

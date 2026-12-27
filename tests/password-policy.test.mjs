import assert from 'node:assert/strict'
import { test } from 'vitest'
import { passwordPolicyError } from '../shared/password-policy.ts'

test('политика учитывает кодовые точки и байты, сохраняя пробелы', () => {
  assert.ok(passwordPolicyError('a'.repeat(11)))
  assert.equal(passwordPolicyError('a'.repeat(12)), null)
  assert.equal(passwordPolicyError('я'.repeat(12)), null)
  assert.equal(passwordPolicyError('😀'.repeat(12)), null)
  assert.ok(passwordPolicyError('😀'.repeat(11)))
  assert.equal(passwordPolicyError('я'.repeat(36)), null)
  assert.ok(passwordPolicyError('я'.repeat(37)))
  assert.equal(passwordPolicyError(` ${'a'.repeat(10)} `), null)
})

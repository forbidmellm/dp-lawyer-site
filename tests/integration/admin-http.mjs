import assert from 'node:assert/strict'

const base = 'http://127.0.0.1:3000'
const origin = process.env.APP_ORIGIN || 'http://localhost'
async function request(
  path,
  { method = 'GET', body, cookie, requestOrigin = origin } = {},
) {
  const headers = { origin: requestOrigin }
  if (cookie) headers.cookie = cookie
  if (body) headers['content-type'] = 'application/json'
  return fetch(base + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  })
}
async function login(username, password) {
  const res = await request('/api/auth/login', {
    method: 'POST',
    body: { username, password },
  })
  assert.equal(res.status, 200)
  const data = await res.json()
  const cookie = res.headers.get('set-cookie')?.split(';')[0]
  assert.ok(cookie)
  return { ...data, cookie }
}
assert.equal((await request('/api/admin/users')).status, 401)
const first = await login('integration-admin', 'integration-password-1')
assert.equal(first.mustChangePassword, false)
let res = await request('/api/admin/users', {
  method: 'POST',
  cookie: first.cookie,
  requestOrigin: 'https://other.invalid',
  body: { username: 'second', password: 'integration-password-2' },
})
assert.equal(res.status, 403)
res = await request('/api/admin/users', {
  method: 'POST',
  cookie: first.cookie,
  body: { username: 'second', password: 'integration-password-2' },
})
assert.equal(res.status, 201)
const second = await login('second', 'integration-password-2')
assert.equal(second.mustChangePassword, true)
assert.equal(
  (await (await request('/api/auth/session', { cookie: second.cookie })).json())
    .mustChangePassword,
  true,
)
assert.equal(
  (
    await request('/api/admin/users', {
      method: 'POST',
      cookie: second.cookie,
      body: { username: 'forbidden', password: 'integration-password-4' },
    })
  ).status,
  403,
)
assert.equal(
  (await request('/api/admin/users', { cookie: second.cookie })).status,
  403,
)
res = await request('/admin', { cookie: second.cookie })
assert.equal(res.status, 302)
assert.equal(res.headers.get('location'), '/admin/change-password')
assert.equal(
  (await request('/admin/change-password', { cookie: second.cookie })).status,
  200,
)
res = await request('/api/auth/change-password', {
  method: 'POST',
  cookie: second.cookie,
  body: {
    currentPassword: 'integration-password-2',
    password: 'integration-password-3',
  },
})
assert.equal(res.status, 200)
assert.equal(
  (await request('/api/admin/users', { cookie: second.cookie })).status,
  401,
)
const changed = await login('second', 'integration-password-3')
assert.equal(changed.mustChangePassword, false)
res = await request('/api/admin/users', { cookie: changed.cookie })
assert.equal(res.status, 200)
const list = await res.json()
assert.equal(list.users.length, 2)
assert.equal(
  list.users.some((u) => 'passwordHash' in u),
  false,
)
const secondId = list.users.find((u) => u.username === 'second').id
res = await request(`/api/admin/users/${secondId}`, {
  method: 'PUT',
  cookie: first.cookie,
  body: { isActive: false },
})
assert.equal(res.status, 200)
assert.equal(
  (await request('/api/admin/users', { cookie: changed.cookie })).status,
  401,
)
res = await request('/api/admin/users', { cookie: first.cookie })
const currentId = (await res.json()).currentId
res = await request(`/api/admin/users/${currentId}`, {
  method: 'PUT',
  cookie: first.cookie,
  body: { isActive: false },
})
assert.equal(res.status, 409)
res = await request(`/api/admin/users/${secondId}`, {
  method: 'PUT',
  cookie: first.cookie,
  body: { isActive: true },
})
assert.equal(res.status, 200)
const restored = await login('second', 'integration-password-3')
res = await request(`/api/admin/users/${secondId}/password`, {
  method: 'PUT',
  cookie: first.cookie,
  body: { password: 'integration-password-4' },
})
assert.equal(res.status, 200)
assert.equal(
  (await request('/api/admin/users', { cookie: restored.cookie })).status,
  401,
)
const reset = await login('second', 'integration-password-4')
assert.equal(reset.mustChangePassword, true)
res = await request(`/api/admin/users/${secondId}/password`, {
  method: 'PUT',
  cookie: first.cookie,
  body: { password: 'я'.repeat(37) },
})
assert.equal(res.status, 400)
res = await request(`/api/admin/users/${secondId}/password`, {
  method: 'PUT',
  cookie: first.cookie,
  body: { password: 'я'.repeat(36) },
})
assert.equal(res.status, 200)
assert.equal((await login('second', 'я'.repeat(36))).mustChangePassword, true)
console.log(
  'PASS multiple administrators: HTTP, Origin, temporary password and session revocation',
)

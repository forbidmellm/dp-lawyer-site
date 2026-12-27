import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:https'
import { request as proxyRequest } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { chromium } from 'playwright-core'

const chrome =
  process.env.CHROME_BIN ||
  [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
  ].find(existsSync)
if (!chrome) throw new Error('Chrome/Chromium is required for the browser test')
const directory = mkdtempSync(join(tmpdir(), 'admin-browser-'))
const origin = 'https://127.0.0.1:3443'
const appOrigin = 'http://127.0.0.1:3000'
const env = {
  ...process.env,
  DATABASE_PATH: join(directory, 'db.sqlite'),
  APP_ORIGIN: origin,
  NODE_ENV: 'production',
  HOST: '127.0.0.1',
  PORT: '3000',
}
function run(script, extra = {}) {
  const result = spawnSync(process.execPath, [script], {
    env: { ...env, ...extra },
    encoding: 'utf8',
  })
  if (result.status !== 0) throw new Error(`${script}: ${result.stderr}`)
}
let server
let browser
let proxy
try {
  run('scripts/migrate.mjs')
  run('scripts/create-admin.mjs', {
    ADMIN_USERNAME: 'browser-admin',
    ADMIN_PASSWORD: 'browser-password-1',
  })
  const certificate = spawnSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '1',
      '-subj',
      '/CN=localhost',
      '-keyout',
      join(directory, 'key.pem'),
      '-out',
      join(directory, 'cert.pem'),
    ],
    { stdio: 'ignore' },
  )
  if (certificate.status !== 0)
    throw new Error('Failed to create a test-only TLS certificate')
  server = spawn(process.execPath, ['.output/server/index.mjs'], {
    env,
    stdio: 'ignore',
  })
  let ready = false
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${appOrigin}/api/health`)).ok) {
        ready = true
        break
      }
    } catch {
      /* server is starting */
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  assert.ok(ready, 'server did not start')
  proxy = createServer(
    {
      key: readFileSync(join(directory, 'key.pem')),
      cert: readFileSync(join(directory, 'cert.pem')),
    },
    (req, res) => {
      const upstream = proxyRequest(
        appOrigin + req.url,
        { method: req.method, headers: req.headers },
        (response) => {
          res.writeHead(response.statusCode || 502, response.headers)
          response.pipe(res)
        },
      )
      upstream.on('error', () => {
        if (res.headersSent) {
          res.destroy()
          return
        }
        res.writeHead(502)
        res.end()
      })
      req.pipe(upstream)
    },
  )
  await new Promise((resolve) => proxy.listen(3443, '127.0.0.1', resolve))
  browser = await chromium.launch({
    executablePath: chrome,
    args: ['--no-sandbox'],
  })
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    ignoreHTTPSErrors: true,
  })
  await page.goto(`${origin}/admin/login`)
  await page.waitForLoadState('networkidle')
  await page.locator('[name=username]').fill('browser-admin')
  await page.locator('[name=password]').fill('browser-password-1')
  await page.getByRole('button', { name: 'Войти' }).click()
  await page.waitForURL('**/admin')
  await page.goto(`${origin}/admin/settings`)
  const phone = page.getByLabel('Телефон')
  await phone.pressSequentially('89000000000')
  assert.equal(await phone.inputValue(), '+7 (900) 000-00-00')
  await phone.fill('')
  await phone.pressSequentially('+442079460000')
  assert.equal(await phone.inputValue(), '+442079460000')
  await phone.fill('890000000001')
  await page.getByRole('button', { name: 'Сохранить настройки' }).click()
  await page.getByText('Укажите полный номер телефона.').waitFor()
  await phone.fill('89000000000')
  await page
    .getByLabel('VK', { exact: true })
    .fill('https://vk.ru/example?from=share')
  await page
    .getByLabel('Instagram', { exact: true })
    .fill('https://www.instagram.com/example.user/?utm_source=qr')
  await page.getByRole('button', { name: 'Сохранить настройки' }).click()
  await page.getByText('Настройки сохранены.').waitFor()
  assert.equal(
    await page.getByLabel('VK', { exact: true }).inputValue(),
    'https://vk.ru/example',
  )
  assert.equal(
    await page.getByLabel('Instagram', { exact: true }).inputValue(),
    'https://instagram.com/example.user',
  )
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(`${origin}/`)
    const instagram = page.getByRole('link', { name: 'Instagram', exact: true })
    const disclosure = page.locator('#instagram-disclosure')
    assert.equal(
      await instagram.getAttribute('aria-describedby'),
      'instagram-disclosure',
    )
    assert.equal(await instagram.locator('sup').innerText(), '*')
    assert.equal(await disclosure.isVisible(), true)
    assert.match(await disclosure.innerText(), /Meta Platforms Inc\./)
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
      true,
    )
  }
  await page.goto(`${origin}/admin/settings`)
  await page.getByLabel('Instagram', { exact: true }).fill('')
  await page.getByRole('button', { name: 'Сохранить настройки' }).click()
  await page.getByText('Настройки сохранены.').waitFor()
  await page.goto(`${origin}/`)
  assert.equal(await page.locator('#instagram-disclosure').count(), 0)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${origin}/admin`)
  await page.getByRole('link', { name: 'Администраторы' }).click()
  await page.getByLabel('Логин').fill('browser-second')
  const temporaryPassword = page.getByLabel('Временный пароль', { exact: true })
  await temporaryPassword.fill('я'.repeat(37))
  await page.getByRole('button', { name: 'Добавить' }).click()
  await page.getByText('Пароль не должен превышать 72 байта UTF-8.').waitFor()
  await temporaryPassword.fill('я'.repeat(36))
  await page.getByRole('button', { name: 'Добавить' }).click()
  await page.getByRole('heading', { name: 'browser-second' }).waitFor()
  const mobileOverflow = await page.evaluate(() => {
    const elements = [...document.querySelectorAll('body *')]
      .filter(
        (element) => element.getBoundingClientRect().right > window.innerWidth,
      )
      .slice(0, 20)
      .map((element) => ({
        tag: element.tagName,
        className: element.className,
        right: element.getBoundingClientRect().right,
      }))
    return {
      width: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
      elements,
    }
  })
  assert.ok(
    mobileOverflow.width <= mobileOverflow.viewport,
    `mobile layout overflows: ${JSON.stringify(mobileOverflow)}`,
  )
  await page.goto(`${origin}/admin`)
  await page.getByRole('button', { name: 'Выйти' }).click()
  await page.waitForURL('**/admin/login')
  await page.locator('[name=username]').fill('browser-second')
  await page.locator('[name=password]').fill('я'.repeat(36))
  await page.getByRole('button', { name: 'Войти' }).click()
  await page.waitForURL('**/admin/change-password')
  await page.getByLabel('Текущий пароль').fill('я'.repeat(36))
  await page
    .getByLabel('Новый пароль', { exact: true })
    .fill('browser-password-3')
  await page.getByLabel('Повторите новый пароль').fill('browser-password-3')
  await page.getByRole('button', { name: 'Сохранить' }).click()
  await page.waitForURL('**/admin/login?passwordChanged=1')
  await page.locator('[name=username]').fill('browser-second')
  await page.locator('[name=password]').fill('browser-password-3')
  await page.getByRole('button', { name: 'Войти' }).click()
  await page.waitForURL('**/admin')
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`${origin}/admin/users`)
  await page
    .getByRole('heading', { name: 'Администраторы', exact: true })
    .waitFor()
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
    'desktop layout overflows',
  )
  console.log(
    'PASS browser: create administrator and change temporary password on mobile and desktop',
  )
} finally {
  if (browser) await browser.close()
  if (proxy) await new Promise((resolve) => proxy.close(resolve))
  if (server && server.exitCode === null && server.signalCode === null) {
    server.kill('SIGTERM')
    await new Promise((resolve) => server.once('exit', resolve))
  }
  rmSync(directory, { recursive: true, force: true })
}

import { createHash, randomBytes } from 'node:crypto'
import { compare, hash } from 'bcryptjs'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { createAdminAuthRepository } from '../repositories/admin-auth.ts'
import { passwordPolicyError } from '../../shared/password-policy.ts'
import {
  AdminNotFoundError,
  InvalidCredentialsError,
  RateLimitError,
} from './auth-errors.ts'
export {
  AdminConflictError,
  AdminNotFoundError,
  InvalidCredentialsError,
  RateLimitError,
} from './auth-errors.ts'

const sessionDurationMs = 12 * 60 * 60 * 1000
const attemptWindowMs = 15 * 60 * 1000
const maxAttempts = 5
const maxGlobalAttempts = 100
const maxTrackedLogins = 500
const dummyHash = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5v/4sNOXm7h..W.bVhUlqOe1/OVM.4K'

function tokenHash(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function validateCredentials(username: string, password: string): void {
  if (
    !/^[a-zA-Z0-9._-]{3,64}$/.test(username) ||
    passwordPolicyError(password) !== null
  )
    throw new InvalidCredentialsError('Invalid credentials')
}

type Window = { count: number; started: number }

export function createAuthService(
  db: BetterSQLite3Database,
  now: () => number = Date.now,
) {
  const repository = createAdminAuthRepository(db)
  const loginAttempts = new Map<string, Window>()
  const passwordAttempts = new Map<string, Window>()
  let globalWindow: Window = { count: 0, started: 0 }

  function checkRateLimit(attempts: Map<string, Window>, key: string): void {
    const current = now()
    if (
      !globalWindow.started ||
      current - globalWindow.started >= attemptWindowMs
    )
      globalWindow = { count: 0, started: current }
    for (const [key, entry] of attempts) {
      if (current - entry.started >= attemptWindowMs) attempts.delete(key)
    }
    if (globalWindow.count >= maxGlobalAttempts)
      throw new RateLimitError('Rate limited')
    let entry = attempts.get(key)
    if (!entry) {
      if (attempts.size >= maxTrackedLogins)
        throw new RateLimitError('Rate limited')
      entry = { count: 0, started: current }
      attempts.set(key, entry)
    }
    if (entry.count >= maxAttempts) throw new RateLimitError('Rate limited')
    entry.count++
    globalWindow.count++
  }

  async function createAdministrator(
    username: string,
    password: string,
  ): Promise<void> {
    validateCredentials(username, password)
    const passwordHash = await hash(password, 12)
    repository.create(username, passwordHash, now(), true)
  }

  async function createUser(username: string, password: string): Promise<void> {
    validateCredentials(username, password)
    const passwordHash = await hash(password, 12)
    repository.create(username, passwordHash, now(), false)
  }

  async function login(
    username: string,
    password: string,
  ): Promise<string | null> {
    checkRateLimit(loginAttempts, username)
    const user = repository.findByUsername(username)
    const valid = await compare(password, user?.passwordHash ?? dummyHash)
    if (!user || !user.isActive || !valid) return null
    loginAttempts.delete(username)
    const token = randomBytes(32).toString('base64url')
    const currentTime = now()
    return repository.createSession(
      user.id,
      user.passwordHash,
      tokenHash(token),
      currentTime,
      currentTime + sessionDurationMs,
    )
      ? token
      : null
  }

  function getSession(token: string | undefined) {
    if (!token || !/^[a-zA-Z0-9_-]{43}$/.test(token)) return null
    return repository.getSession(tokenHash(token), now())
  }
  function isAuthenticated(token: string | undefined): boolean {
    return getSession(token) !== null
  }
  function logout(token: string | undefined): void {
    if (token) repository.deleteSession(tokenHash(token))
  }
  const listUsers = repository.listUsers
  const setActive = repository.setActive
  async function resetPassword(id: number, password: string): Promise<void> {
    const target = repository.findById(id)
    if (!target) throw new AdminNotFoundError('Administrator not found')
    validateCredentials(target.username, password)
    const passwordHash = await hash(password, 12)
    repository.resetPassword(id, passwordHash)
  }
  async function recoverAdministrator(
    username: string,
    password: string,
  ): Promise<void> {
    validateCredentials(username, password)
    const user = repository.findByUsername(username)
    if (!user) throw new AdminNotFoundError('Administrator not found')
    const passwordHash = await hash(password, 12)
    repository.recoverAdministrator(user.id, username, passwordHash)
  }
  async function changePassword(
    id: number,
    current: string,
    password: string,
  ): Promise<void> {
    checkRateLimit(passwordAttempts, String(id))
    const target = repository.findById(id)
    if (
      !target ||
      !target.isActive ||
      !(await compare(current, target.passwordHash))
    )
      throw new InvalidCredentialsError('Invalid credentials')
    validateCredentials(target.username, password)
    if (await compare(password, target.passwordHash))
      throw new InvalidCredentialsError('Password must be different')
    const passwordHash = await hash(password, 12)
    repository.changePassword(id, target.passwordHash, passwordHash)
    passwordAttempts.delete(String(id))
  }
  return {
    createAdministrator,
    createUser,
    login,
    getSession,
    isAuthenticated,
    logout,
    listUsers,
    setActive,
    resetPassword,
    recoverAdministrator,
    changePassword,
  }
}

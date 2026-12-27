import { createHash, randomBytes } from 'node:crypto'
import { compare, hash } from 'bcryptjs'
import { and, eq, gt, lte, sql } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { adminSessions, adminUsers } from '../db/schema.ts'

export class RateLimitError extends Error {}
export class AdminConflictError extends Error {}
export class AdminNotFoundError extends Error {}
export class InvalidCredentialsError extends Error {}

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
    Buffer.byteLength(password, 'utf8') < 12 ||
    Buffer.byteLength(password, 'utf8') > 72
  )
    throw new InvalidCredentialsError('Invalid credentials')
}

type Window = { count: number; started: number }

export function createAuthService(
  db: BetterSQLite3Database,
  now: () => number = Date.now,
) {
  const attempts = new Map<string, Window>()
  let globalWindow: Window = { count: 0, started: 0 }

  function checkRateLimit(username: string): void {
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
    let entry = attempts.get(username)
    if (!entry) {
      if (attempts.size >= maxTrackedLogins)
        throw new RateLimitError('Rate limited')
      entry = { count: 0, started: current }
      attempts.set(username, entry)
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
    db.transaction((tx) => {
      if (tx.select({ id: adminUsers.id }).from(adminUsers).get())
        throw new AdminConflictError('Administrator already exists')
      tx.insert(adminUsers)
        .values({ username, passwordHash, createdAt: now() })
        .run()
    })
  }

  async function createUser(username: string, password: string): Promise<void> {
    validateCredentials(username, password)
    const passwordHash = await hash(password, 12)
    db.transaction((tx) => {
      if (
        tx
          .select({ id: adminUsers.id })
          .from(adminUsers)
          .where(eq(adminUsers.username, username))
          .get()
      )
        throw new AdminConflictError('Username already exists')
      tx.insert(adminUsers)
        .values({
          username,
          passwordHash,
          mustChangePassword: true,
          createdAt: now(),
        })
        .run()
    })
  }

  async function login(
    username: string,
    password: string,
  ): Promise<string | null> {
    checkRateLimit(username)
    const user = db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.username, username))
      .get()
    const valid = await compare(password, user?.passwordHash ?? dummyHash)
    if (!user || !user.isActive || !valid) return null
    attempts.delete(username)
    const token = randomBytes(32).toString('base64url')
    return db.transaction((tx) => {
      const currentUser = tx
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.id, user.id))
        .get()
      if (
        !currentUser ||
        !currentUser.isActive ||
        currentUser.passwordHash !== user.passwordHash
      )
        return null
      tx.delete(adminSessions).where(lte(adminSessions.expiresAt, now())).run()
      tx.insert(adminSessions)
        .values({
          tokenHash: tokenHash(token),
          userId: user.id,
          expiresAt: now() + sessionDurationMs,
        })
        .run()
      return token
    })
  }

  function getSession(token: string | undefined) {
    if (!token || !/^[a-zA-Z0-9_-]{43}$/.test(token)) return null
    return (
      db
        .select({
          id: adminUsers.id,
          username: adminUsers.username,
          mustChangePassword: adminUsers.mustChangePassword,
        })
        .from(adminSessions)
        .innerJoin(adminUsers, eq(adminSessions.userId, adminUsers.id))
        .where(
          and(
            eq(adminSessions.tokenHash, tokenHash(token)),
            gt(adminSessions.expiresAt, now()),
            eq(adminUsers.isActive, true),
          ),
        )
        .get() ?? null
    )
  }
  function isAuthenticated(token: string | undefined): boolean {
    return getSession(token) !== null
  }
  function logout(token: string | undefined): void {
    if (token)
      db.delete(adminSessions)
        .where(eq(adminSessions.tokenHash, tokenHash(token)))
        .run()
  }
  function listUsers() {
    return db
      .select({
        id: adminUsers.id,
        username: adminUsers.username,
        isActive: adminUsers.isActive,
        mustChangePassword: adminUsers.mustChangePassword,
        createdAt: adminUsers.createdAt,
      })
      .from(adminUsers)
      .orderBy(adminUsers.id)
      .all()
  }
  function setActive(id: number, active: boolean): void {
    db.transaction((tx) => {
      const target = tx
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.id, id))
        .get()
      if (!target) throw new AdminNotFoundError('Administrator not found')
      if (!active && target.isActive) {
        const result = tx
          .select({ count: sql<number>`count(*)` })
          .from(adminUsers)
          .where(eq(adminUsers.isActive, true))
          .get()
        if (!result || result.count <= 1)
          throw new AdminConflictError('Cannot disable last administrator')
      }
      tx.update(adminUsers)
        .set({ isActive: active })
        .where(eq(adminUsers.id, id))
        .run()
      if (!active)
        tx.delete(adminSessions).where(eq(adminSessions.userId, id)).run()
    })
  }
  async function resetPassword(id: number, password: string): Promise<void> {
    const target = db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.id, id))
      .get()
    if (!target) throw new AdminNotFoundError('Administrator not found')
    validateCredentials(target.username, password)
    const passwordHash = await hash(password, 12)
    db.transaction((tx) => {
      if (
        !tx
          .select({ id: adminUsers.id })
          .from(adminUsers)
          .where(eq(adminUsers.id, id))
          .get()
      )
        throw new AdminNotFoundError('Administrator not found')
      tx.update(adminUsers)
        .set({ passwordHash, mustChangePassword: true })
        .where(eq(adminUsers.id, id))
        .run()
      tx.delete(adminSessions).where(eq(adminSessions.userId, id)).run()
    })
  }
  async function changePassword(
    id: number,
    current: string,
    password: string,
  ): Promise<void> {
    checkRateLimit(`password:${String(id)}`)
    const target = db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.id, id))
      .get()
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
    db.transaction((tx) => {
      const result = tx
        .update(adminUsers)
        .set({ passwordHash, mustChangePassword: false })
        .where(
          and(
            eq(adminUsers.id, id),
            eq(adminUsers.passwordHash, target.passwordHash),
            eq(adminUsers.isActive, true),
          ),
        )
        .run()
      if (result.changes !== 1) throw new AdminConflictError('Account changed')
      tx.delete(adminSessions).where(eq(adminSessions.userId, id)).run()
    })
    attempts.delete(`password:${String(id)}`)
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
    changePassword,
  }
}

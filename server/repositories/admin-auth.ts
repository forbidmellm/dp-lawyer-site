import { and, eq, gt, lte, sql } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { adminSessions, adminUsers } from '../db/schema.ts'
import {
  AdminConflictError,
  AdminNotFoundError,
} from '../services/auth-errors.ts'

export function createAdminAuthRepository(db: BetterSQLite3Database) {
  function findByUsername(username: string) {
    return db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.username, username))
      .get()
  }
  function findById(id: number) {
    return db.select().from(adminUsers).where(eq(adminUsers.id, id)).get()
  }
  function create(
    username: string,
    passwordHash: string,
    createdAt: number,
    initial: boolean,
  ): void {
    db.transaction((tx) => {
      if (
        initial
          ? tx.select({ id: adminUsers.id }).from(adminUsers).get()
          : tx
              .select({ id: adminUsers.id })
              .from(adminUsers)
              .where(eq(adminUsers.username, username))
              .get()
      )
        throw new AdminConflictError(
          initial ? 'Administrator already exists' : 'Username already exists',
        )
      tx.insert(adminUsers)
        .values({
          username,
          passwordHash,
          mustChangePassword: !initial,
          createdAt,
        })
        .run()
    })
  }
  function createSession(
    id: number,
    passwordHash: string,
    tokenHash: string,
    now: number,
    expiresAt: number,
  ): boolean {
    return db.transaction((tx) => {
      const current = tx
        .select()
        .from(adminUsers)
        .where(eq(adminUsers.id, id))
        .get()
      if (
        !current ||
        !current.isActive ||
        current.passwordHash !== passwordHash
      )
        return false
      tx.delete(adminSessions).where(lte(adminSessions.expiresAt, now)).run()
      tx.insert(adminSessions)
        .values({ tokenHash, userId: id, expiresAt })
        .run()
      return true
    })
  }
  function getSession(tokenHash: string, now: number) {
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
            eq(adminSessions.tokenHash, tokenHash),
            gt(adminSessions.expiresAt, now),
            eq(adminUsers.isActive, true),
          ),
        )
        .get() ?? null
    )
  }
  function deleteSession(tokenHash: string): void {
    db.delete(adminSessions).where(eq(adminSessions.tokenHash, tokenHash)).run()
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
  function resetPassword(id: number, passwordHash: string): void {
    db.transaction((tx) => {
      const result = tx
        .update(adminUsers)
        .set({ passwordHash, mustChangePassword: true })
        .where(eq(adminUsers.id, id))
        .run()
      if (result.changes !== 1)
        throw new AdminNotFoundError('Administrator not found')
      tx.delete(adminSessions).where(eq(adminSessions.userId, id)).run()
    })
  }
  function recoverAdministrator(
    id: number,
    username: string,
    passwordHash: string,
  ): void {
    db.transaction((tx) => {
      const result = tx
        .update(adminUsers)
        .set({ passwordHash, isActive: true, mustChangePassword: true })
        .where(and(eq(adminUsers.id, id), eq(adminUsers.username, username)))
        .run()
      if (result.changes !== 1)
        throw new AdminNotFoundError('Administrator not found')
      tx.delete(adminSessions).where(eq(adminSessions.userId, id)).run()
    })
  }
  function changePassword(
    id: number,
    oldPasswordHash: string,
    passwordHash: string,
  ): void {
    db.transaction((tx) => {
      const result = tx
        .update(adminUsers)
        .set({ passwordHash, mustChangePassword: false })
        .where(
          and(
            eq(adminUsers.id, id),
            eq(adminUsers.passwordHash, oldPasswordHash),
            eq(adminUsers.isActive, true),
          ),
        )
        .run()
      if (result.changes !== 1) throw new AdminConflictError('Account changed')
      tx.delete(adminSessions).where(eq(adminSessions.userId, id)).run()
    })
  }
  return {
    findByUsername,
    findById,
    create,
    createSession,
    getSession,
    deleteSession,
    listUsers,
    setActive,
    resetPassword,
    recoverAdministrator,
    changePassword,
  }
}

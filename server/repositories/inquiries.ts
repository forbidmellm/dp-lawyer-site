import { desc, eq, lte } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { inquiries, legalVersions } from '../db/schema'
import type { z } from 'zod'
import type {
  inquirySchema,
  legalVersionSchema,
} from '../../shared/schemas/inquiries'
export type InquiryInput = z.infer<typeof inquirySchema>
export type LegalInput = z.infer<typeof legalVersionSchema>
export function createInquiryRepository(db: BetterSQLite3Database) {
  function currentLegal() {
    return db
      .select()
      .from(legalVersions)
      .orderBy(desc(legalVersions.id))
      .limit(1)
      .get()
  }
  function addLegal(input: LegalInput, now: number) {
    return db
      .insert(legalVersions)
      .values({ ...input, createdAt: now })
      .returning()
      .get()
  }
  function create(
    input: InquiryInput,
    legal: typeof legalVersions.$inferSelect,
    now: number,
  ) {
    return db
      .insert(inquiries)
      .values({
        name: input.name,
        contact: input.contact,
        message: input.message,
        legalVersionId: legal.id,
        consentAt: now,
        expiresAt: now + legal.retentionDays * 86400000,
      })
      .returning({ id: inquiries.id })
      .all()
  }
  function list() {
    return db
      .select()
      .from(inquiries)
      .orderBy(desc(inquiries.id))
      .limit(200)
      .all()
  }
  function update(id: number, status: 'NEW' | 'IN_PROGRESS' | 'CLOSED') {
    return db
      .update(inquiries)
      .set({ status })
      .where(eq(inquiries.id, id))
      .returning({ id: inquiries.id })
      .all()
  }
  function remove(id: number) {
    return db
      .delete(inquiries)
      .where(eq(inquiries.id, id))
      .returning({ id: inquiries.id })
      .all()
  }
  function purge(now: number) {
    return db.delete(inquiries).where(lte(inquiries.expiresAt, now)).run()
      .changes
  }
  return { currentLegal, addLegal, create, list, update, remove, purge }
}

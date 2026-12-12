import { eq } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { courtCases, practiceAreas, publications } from '../db/schema'
import type { ContentKind } from './public-content'

type PracticeInput = typeof practiceAreas.$inferInsert
type PublicationInput = typeof publications.$inferInsert
type CaseInput = typeof courtCases.$inferInsert

export function createAdminContentRepository(db: BetterSQLite3Database) {
  function list(kind: ContentKind) {
    switch (kind) {
      case 'practice':
        return db.select().from(practiceAreas).limit(200).all()
      case 'publications':
        return db.select().from(publications).limit(200).all()
      case 'cases':
        return db.select().from(courtCases).limit(200).all()
    }
  }
  function find(kind: ContentKind, id: number) {
    switch (kind) {
      case 'practice':
        return db
          .select()
          .from(practiceAreas)
          .where(eq(practiceAreas.id, id))
          .get()
      case 'publications':
        return db
          .select()
          .from(publications)
          .where(eq(publications.id, id))
          .get()
      case 'cases':
        return db.select().from(courtCases).where(eq(courtCases.id, id)).get()
    }
  }
  function savePractice(input: PracticeInput, id?: number) {
    return id === undefined
      ? db.insert(practiceAreas).values(input).returning().get()
      : db
          .update(practiceAreas)
          .set(input)
          .where(eq(practiceAreas.id, id))
          .returning()
          .get()
  }
  function savePublication(input: PublicationInput, id?: number) {
    return id === undefined
      ? db.insert(publications).values(input).returning().get()
      : db
          .update(publications)
          .set(input)
          .where(eq(publications.id, id))
          .returning()
          .get()
  }
  function saveCase(input: CaseInput, id?: number) {
    return id === undefined
      ? db.insert(courtCases).values(input).returning().get()
      : db
          .update(courtCases)
          .set(input)
          .where(eq(courtCases.id, id))
          .returning()
          .get()
  }
  return { list, find, savePractice, savePublication, saveCase }
}

import { and, asc, desc, eq } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { courtCases, practiceAreas, publications } from '../db/schema'

export type ContentKind = 'practice' | 'publications' | 'cases'
export type Pagination = { limit: number; offset: number }

export function createPublicContentRepository(db: BetterSQLite3Database) {
  function list(kind: ContentKind, pagination: Pagination) {
    switch (kind) {
      case 'practice':
        return db
          .select({
            slug: practiceAreas.slug,
            title: practiceAreas.title,
            summary: practiceAreas.description,
            image: practiceAreas.image,
          })
          .from(practiceAreas)
          .where(eq(practiceAreas.status, 'PUBLISHED'))
          .orderBy(asc(practiceAreas.sortOrder), asc(practiceAreas.id))
          .limit(pagination.limit)
          .offset(pagination.offset)
          .all()
      case 'publications':
        return db
          .select({
            slug: publications.slug,
            title: publications.title,
            summary: publications.excerpt,
            image: publications.coverImage,
            publishedAt: publications.publishedAt,
          })
          .from(publications)
          .where(eq(publications.status, 'PUBLISHED'))
          .orderBy(desc(publications.publishedAt), desc(publications.id))
          .limit(pagination.limit)
          .offset(pagination.offset)
          .all()
      case 'cases':
        return db
          .select({
            slug: courtCases.slug,
            title: courtCases.title,
            summary: courtCases.situation,
            publishedAt: courtCases.publishedAt,
          })
          .from(courtCases)
          .where(eq(courtCases.status, 'PUBLISHED'))
          .orderBy(desc(courtCases.publishedAt), desc(courtCases.id))
          .limit(pagination.limit)
          .offset(pagination.offset)
          .all()
    }
  }
  function find(kind: ContentKind, slug: string) {
    switch (kind) {
      case 'practice':
        return db
          .select({
            slug: practiceAreas.slug,
            title: practiceAreas.title,
            description: practiceAreas.description,
            content: practiceAreas.content,
            image: practiceAreas.image,
            seoTitle: practiceAreas.seoTitle,
            seoDescription: practiceAreas.seoDescription,
          })
          .from(practiceAreas)
          .where(
            and(
              eq(practiceAreas.status, 'PUBLISHED'),
              eq(practiceAreas.slug, slug),
            ),
          )
          .get()
      case 'publications':
        return db
          .select({
            slug: publications.slug,
            title: publications.title,
            excerpt: publications.excerpt,
            content: publications.content,
            image: publications.coverImage,
            publishedAt: publications.publishedAt,
            seoTitle: publications.seoTitle,
            seoDescription: publications.seoDescription,
          })
          .from(publications)
          .where(
            and(
              eq(publications.status, 'PUBLISHED'),
              eq(publications.slug, slug),
            ),
          )
          .get()
      case 'cases':
        return db
          .select({
            slug: courtCases.slug,
            title: courtCases.title,
            situation: courtCases.situation,
            legalPosition: courtCases.legalPosition,
            result: courtCases.result,
            publishedAt: courtCases.publishedAt,
          })
          .from(courtCases)
          .where(
            and(eq(courtCases.status, 'PUBLISHED'), eq(courtCases.slug, slug)),
          )
          .get()
    }
  }
  return { list, find }
}

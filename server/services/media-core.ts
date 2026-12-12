import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import sharp from 'sharp'
import { desc, eq } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { mediaFiles } from '../db/schema'

export const maxImageBytes = 5 * 1024 * 1024
let processing = false
export function mediaDirectory(): string {
  return resolve(
    dirname(process.env.DATABASE_PATH || './data/database.db'),
    'uploads',
  )
}
export function createMediaService(
  db: BetterSQLite3Database,
  directory: string = mediaDirectory(),
) {
  async function upload(bytes: Buffer) {
    if (bytes.length === 0 || bytes.length > maxImageBytes)
      throw new Error('Invalid image size')
    if (processing) throw new Error('Image processing busy')
    processing = true
    let temporary: string | undefined
    let destination: string | undefined
    try {
      const image = sharp(bytes, {
        limitInputPixels: 16000000,
        failOn: 'warning',
      })
      const metadata = await image.metadata()
      if (
        !['jpeg', 'png', 'webp'].includes(metadata.format) ||
        (metadata.pages ?? 1) !== 1
      )
        throw new Error('Unsupported image')
      const normalized = await image
        .rotate()
        .resize({
          width: 2400,
          height: 2400,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
        .toBuffer()
      await mkdir(directory, { recursive: true })
      const id = randomUUID()
      const filename = `${id}.webp`
      temporary = join(directory, `.${id}.tmp`)
      destination = join(directory, filename)
      await writeFile(temporary, normalized, { flag: 'wx', mode: 0o600 })
      await rename(temporary, destination)
      temporary = undefined
      const row = {
        id,
        filename,
        size: normalized.length,
        createdAt: new Date().toISOString(),
      }
      db.insert(mediaFiles).values(row).run()
      destination = undefined
      return {
        id,
        size: row.size,
        createdAt: row.createdAt,
        url: `/api/media/${id}`,
      }
    } finally {
      if (temporary) await rm(temporary, { force: true })
      if (destination) await rm(destination, { force: true })
      processing = false
    }
  }
  async function read(id: string) {
    const row = db.select().from(mediaFiles).where(eq(mediaFiles.id, id)).get()
    if (!row) return undefined
    return readFile(join(directory, row.filename))
  }
  function list() {
    return db
      .select({
        id: mediaFiles.id,
        size: mediaFiles.size,
        createdAt: mediaFiles.createdAt,
      })
      .from(mediaFiles)
      .orderBy(desc(mediaFiles.createdAt))
      .limit(200)
      .all()
      .map((row) => ({ ...row, url: `/api/media/${row.id}` }))
  }
  function exists(id: string): boolean {
    return Boolean(
      db
        .select({ id: mediaFiles.id })
        .from(mediaFiles)
        .where(eq(mediaFiles.id, id))
        .get(),
    )
  }
  return { upload, read, list, exists }
}

import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import {
  copyFile,
  lstat,
  mkdir,
  readFile,
  realpath,
  writeFile,
} from 'node:fs/promises'
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
} from 'node:path'
import Database from 'better-sqlite3'
import { z } from 'zod'

interface MediaRow {
  filename: string
  size: number
}

async function hash(path: string): Promise<string> {
  const info = await lstat(path)
  if (!info.isFile() || info.isSymbolicLink())
    throw new Error('Ожидался обычный файл')
  return createHash('sha256')
    .update(await readFile(path))
    .digest('hex')
}

function mediaFrom(database: string): MediaRow[] {
  const db = new Database(database, { readonly: true, fileMustExist: true })
  try {
    if (db.pragma('integrity_check', { simple: true }) !== 'ok')
      throw new Error('База повреждена')
    const rows = z
      .array(z.object({ filename: z.string(), size: z.number() }))
      .parse(db.prepare('SELECT filename, size FROM media_files').all())
    for (const row of rows) {
      if (
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/.test(
          row.filename,
        ) ||
        !Number.isSafeInteger(row.size) ||
        row.size < 1
      )
        throw new Error('Недопустимая запись медиа')
    }
    return rows
  } finally {
    db.close()
  }
}

async function targetPath(source: string, target: string): Promise<string> {
  if (!isAbsolute(target))
    throw new Error('Целевой каталог должен быть абсолютным')
  const parent = await realpath(dirname(target))
  const destination = join(parent, basename(target))
  const origin = await realpath(source)
  const between = relative(origin, destination)
  const reverse = relative(destination, origin)
  if (
    !between ||
    (!between.startsWith('..') && !isAbsolute(between)) ||
    (!reverse.startsWith('..') && !isAbsolute(reverse))
  )
    throw new Error('Исходный и целевой каталоги пересекаются')
  return destination
}

async function copyMedia(
  source: string,
  target: string,
  rows: MediaRow[],
  checksums?: Record<string, string>,
): Promise<Record<string, string>> {
  const files: Record<string, string> = {}
  await mkdir(join(target, 'uploads'))
  for (const row of rows) {
    const from = join(source, 'uploads', row.filename)
    const info = await lstat(from)
    if (!info.isFile() || info.isSymbolicLink() || info.size !== row.size)
      throw new Error('Файл медиа отсутствует или повреждён')
    const digest = await hash(from)
    if (checksums && checksums[row.filename] !== digest)
      throw new Error('Контрольная сумма медиа не совпадает')
    await copyFile(
      from,
      join(target, 'uploads', row.filename),
      constants.COPYFILE_EXCL,
    )
    files[row.filename] = digest
  }
  return files
}

export async function createBackup(
  dataDirectory: string,
  target: string,
): Promise<void> {
  const source = await realpath(resolve(dataDirectory))
  const destination = await targetPath(source, target)
  await mkdir(destination, { mode: 0o700 })
  const db = new Database(join(source, 'database.db'), {
    readonly: true,
    fileMustExist: true,
  })
  try {
    await db.backup(join(destination, 'database.db'))
  } finally {
    db.close()
  }
  const rows = mediaFrom(join(destination, 'database.db'))
  const files = await copyMedia(source, destination, rows)
  const manifest = {
    version: 1,
    files: {
      ...files,
      'database.db': await hash(join(destination, 'database.db')),
    },
  }
  await writeFile(
    join(destination, 'manifest.json'),
    JSON.stringify(manifest),
    { mode: 0o600, flag: 'wx' },
  )
}

export async function restoreBackup(
  backupDirectory: string,
  target: string,
): Promise<void> {
  const source = await realpath(resolve(backupDirectory))
  const destination = await targetPath(source, target)
  const parsed: unknown = JSON.parse(
    await readFile(join(source, 'manifest.json'), 'utf8'),
  )
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('version' in parsed) ||
    parsed.version !== 1 ||
    !('files' in parsed) ||
    typeof parsed.files !== 'object' ||
    parsed.files === null
  )
    throw new Error('Недопустимый манифест')
  const files = z.record(z.string(), z.string()).parse(parsed.files)
  if (files['database.db'] !== (await hash(join(source, 'database.db'))))
    throw new Error('Контрольная сумма базы не совпадает')
  const rows = mediaFrom(join(source, 'database.db'))
  for (const row of rows) {
    const path = join(source, 'uploads', row.filename)
    const info = await lstat(path)
    if (info.size !== row.size || files[row.filename] !== (await hash(path)))
      throw new Error('Файл медиа отсутствует или повреждён')
  }
  await mkdir(destination, { mode: 0o700 })
  await copyFile(
    join(source, 'database.db'),
    join(destination, 'database.db'),
    constants.COPYFILE_EXCL,
  )
  await copyMedia(source, destination, rows, files)
}

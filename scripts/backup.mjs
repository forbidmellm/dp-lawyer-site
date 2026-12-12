import { createBackup, restoreBackup } from '../server/services/backup-core.ts'

const [operation, source, target] = process.argv.slice(2)
if (!source || !target || !['create', 'restore'].includes(operation)) {
  throw new Error(
    'Использование: node scripts/backup.mjs create|restore <источник> <абсолютный-целевой-каталог>',
  )
}
if (operation === 'create') await createBackup(source, target)
else await restoreBackup(source, target)
console.log('Операция завершена.')

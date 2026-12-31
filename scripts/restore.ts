// Puts a backup back. Stop the server first.
//   node scripts/restore.ts <backup file> <database to replace>
// A .lock file from the outside store also needs BACKUP_KEY. The old database is kept beside the new one.
import { copyFileSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { testBackup, unlock } from '../server/backup.ts'

const [from, to] = process.argv.slice(2)
if (!from || !to) { console.error('node scripts/restore.ts <backup file> <database to replace>'); process.exit(1) }
const temp = `${to}.restoring`
if (from.endsWith('.lock')) {
  if (!process.env.BACKUP_KEY) { console.error('Set BACKUP_KEY to open a .lock file'); process.exit(1) }
  writeFileSync(temp, unlock(readFileSync(from), process.env.BACKUP_KEY))
} else copyFileSync(from, temp)
const t = testBackup(temp)
if (!t.ok) { rmSync(temp); console.error('That backup is damaged. Nothing was changed.'); process.exit(1) }
if (existsSync(to)) { const old = `${to}.before-${Date.now()}`; renameSync(to, old); for (const x of ['-wal', '-shm']) if (existsSync(`${to}${x}`)) renameSync(`${to}${x}`, `${old}${x}`); console.log(`The old database is now ${old}`) }
renameSync(temp, to)
console.log(`Restored ${t.classes} classes, ${t.students} students and ${t.teachers} teachers.`)

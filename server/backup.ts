import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scryptSync } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { Config } from './config.ts'
import type { Db } from './db.ts'

// A copy of the database every hour: the last 24, then one a day for a week. If somewhere else is set up,
// each copy goes there too, locked with a key that only Glow Group holds. scripts/restore.ts puts one back.

const NAME = /^glow-(\d{4}-\d\d-\d\d)T(\d\d)\.db$/
export function takeBackup(db: Db, dir: string, now = new Date()) {
  mkdirSync(dir, { recursive: true })
  const file = join(dir, `glow-${now.toISOString().slice(0, 13)}.db`)
  rmSync(file, { force: true })
  db.exec(`VACUUM INTO '${file.replaceAll("'", "''")}'`)
  tidy(dir, now)
  return file
}
/** What to keep. A deleted student is gone from every copy within a week. */
export function tidy(dir: string, now = new Date()) {
  const all = readdirSync(dir).filter((f) => NAME.test(f)).sort().reverse(), days = new Set<string>()
  all.forEach((f) => {
    const [, day, hour] = NAME.exec(f)!, age = (now.getTime() - Date.parse(`${day}T${hour}:00:00Z`)) / 3_600_000
    const keep = age < 24 || (age < 7 * 24 && !days.has(day))
    if (keep) days.add(day)
    else rmSync(join(dir, f), { force: true })
  })
}
/** Opens a copy and reads it, because a backup nobody has opened is only a hope. */
export function testBackup(file: string) {
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    const ok = (db.prepare('PRAGMA integrity_check').get() as { integrity_check: string }).integrity_check === 'ok'
    const n = (t: string) => (db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n
    return { ok, students: n('students'), classes: n('classes'), teachers: n('teachers') }
  } finally { db.close() }
}

const keyOf = (pass: string, salt: Buffer) => scryptSync(pass, salt, 32)
export function lock(data: Buffer, pass: string) {
  const salt = randomBytes(16), iv = randomBytes(12), c = createCipheriv('aes-256-gcm', keyOf(pass, salt), iv)
  const body = Buffer.concat([c.update(gzipSync(data)), c.final()])
  return Buffer.concat([Buffer.from('GLOW1'), salt, iv, c.getAuthTag(), body])
}
export function unlock(data: Buffer, pass: string) {
  if (data.subarray(0, 5).toString() !== 'GLOW1') throw new Error('That is not one of our backups')
  const d = createDecipheriv('aes-256-gcm', keyOf(pass, data.subarray(5, 21)), data.subarray(21, 33))
  d.setAuthTag(data.subarray(33, 49))
  return gunzipSync(Buffer.concat([d.update(data.subarray(49)), d.final()]))
}

/** Puts one file in S3-style storage, signed as Amazon describes (Signature Version 4). */
export function signedPut(o: NonNullable<Config['offsite']>, key: string, body: Buffer, now = new Date()) {
  const url = new URL(`${o.endpoint}/${o.bucket}/${key}`), at = now.toISOString().replace(/[-:]|\.\d+/g, ''), day = at.slice(0, 8)
  const sha = (x: string | Buffer) => createHash('sha256').update(x).digest('hex'), mac = (k: string | Buffer, x: string) => createHmac('sha256', k).update(x).digest()
  const headers: Record<string, string> = { host: url.host, 'x-amz-content-sha256': sha(body), 'x-amz-date': at }
  const names = Object.keys(headers).sort().join(';')
  const ask = ['PUT', url.pathname, '', ...Object.keys(headers).sort().map((h) => `${h}:${headers[h]}`), '', names, headers['x-amz-content-sha256']].join('\n')
  const scope = `${day}/${o.region}/s3/aws4_request`
  const sign = createHmac('sha256', mac(mac(mac(mac(`AWS4${o.secret}`, day), o.region), 's3'), 'aws4_request')).update(['AWS4-HMAC-SHA256', at, scope, sha(ask)].join('\n')).digest('hex')
  const { host: _, ...send } = headers
  return { url: url.href, headers: { ...send, authorization: `AWS4-HMAC-SHA256 Credential=${o.id}/${scope}, SignedHeaders=${names}, Signature=${sign}` } }
}

export function startBackups(cfg: Config, db: Db, alarm: (why: string) => void, fetchImpl: typeof fetch = fetch) {
  if (!cfg.backupDir) return null
  const go = async () => {
    try {
      const file = takeBackup(db, cfg.backupDir), t = testBackup(file)
      if (!t.ok) throw new Error('the copy did not open cleanly')
      if (cfg.offsite) {
        // One name for each hour of the week, so the store never holds more than seven days.
        const now = new Date(), body = lock(readFileSync(file), cfg.offsite.lock), key = `glow/day-${now.getUTCDay()}/hour-${String(now.getUTCHours()).padStart(2, '0')}.lock`
        const r = signedPut(cfg.offsite, key, body), res = await fetchImpl(r.url, { method: 'PUT', headers: r.headers, body: new Uint8Array(body), signal: AbortSignal.timeout(60_000) })
        if (!res.ok) throw new Error(`the storage answered ${res.status}`)
      }
      db.prepare("INSERT INTO meta (k, v) VALUES ('backup', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").run(String(Date.now()))
    } catch (e) { console.error('backup', (e as Error).message); alarm((e as Error).message) }
  }
  const t = setInterval(() => void go(), 3_600_000).unref()
  setTimeout(() => void go(), 20_000).unref()
  return { go, stop: () => clearInterval(t) }
}

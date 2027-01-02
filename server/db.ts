import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { KEEP_DAYS } from '../content/matches.ts'

// SQLite keeps this simple: one file, and no database service to pay for.
export type Db = DatabaseSync

export function openDb(path: string): Db {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA secure_delete = ON;
    CREATE TABLE IF NOT EXISTS schools (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, seats INTEGER NOT NULL, starts TEXT NOT NULL, ends TEXT NOT NULL,
      workshop INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY, provider TEXT NOT NULL, sub TEXT NOT NULL, email TEXT, name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', asked_school TEXT, asked_role TEXT,
      school_id TEXT REFERENCES schools(id) ON DELETE SET NULL, created_at INTEGER NOT NULL, UNIQUE (provider, sub)
    );
    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY, teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
      name TEXT NOT NULL, code TEXT NOT NULL UNIQUE, settings TEXT NOT NULL, retain_until TEXT NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      name TEXT NOT NULL, comeback TEXT NOT NULL, progress TEXT, last_seen INTEGER, nudge TEXT, created_at INTEGER NOT NULL,
      UNIQUE (class_id, comeback)
    );
    CREATE TABLE IF NOT EXISTS league (
      id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, week TEXT NOT NULL,
      program TEXT NOT NULL, time REAL NOT NULL, blocks INTEGER NOT NULL, bumps INTEGER NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reactions (
      entry_id TEXT NOT NULL REFERENCES league(id) ON DELETE CASCADE, student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      kind TEXT NOT NULL, PRIMARY KEY (entry_id, student_id)
    );
    CREATE TABLE IF NOT EXISTS league_weeks (
      student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, week TEXT NOT NULL,
      first_time REAL NOT NULL, first_blocks INTEGER NOT NULL, posted INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (student_id, week)
    );
    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      a_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, b_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      games TEXT NOT NULL, seed INTEGER NOT NULL, a TEXT, b TEXT, scores TEXT NOT NULL, ends TEXT, won INTEGER,
      state TEXT NOT NULL DEFAULT 'open', a_cheer TEXT, b_cheer TEXT, a_seen INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, done_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS matches_class ON matches (class_id);
    CREATE TABLE IF NOT EXISTS crews (id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE, start TEXT NOT NULL, name TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS crew_members (crew_id TEXT NOT NULL REFERENCES crews(id) ON DELETE CASCADE, student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, PRIMARY KEY (crew_id, student_id));
    CREATE TABLE IF NOT EXISTS away (student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, week TEXT NOT NULL, PRIMARY KEY (student_id, week));
    CREATE TABLE IF NOT EXISTS beats (student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, week TEXT NOT NULL, level TEXT NOT NULL, PRIMARY KEY (student_id, week, level));
    CREATE TABLE IF NOT EXISTS missions (
      id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      student_id TEXT REFERENCES students(id) ON DELETE CASCADE, mission TEXT NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS live_lessons (class_id TEXT PRIMARY KEY REFERENCES classes(id) ON DELETE CASCADE, live TEXT NOT NULL, until INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS quotes (
      id TEXT PRIMARY KEY, school TEXT NOT NULL, contact TEXT NOT NULL, email TEXT NOT NULL, students INTEGER NOT NULL,
      workshop INTEGER NOT NULL, total REAL NOT NULL, note TEXT NOT NULL, created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, kind TEXT NOT NULL, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS oauth_states (state TEXT PRIMARY KEY, verifier TEXT NOT NULL, provider TEXT NOT NULL, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS invites (email TEXT PRIMARY KEY, school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS class_teachers (
      class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE, teacher_id TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE, PRIMARY KEY (class_id, teacher_id)
    );
    CREATE TABLE IF NOT EXISTS activity (at INTEGER NOT NULL, who TEXT NOT NULL, what TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS crashes (day TEXT NOT NULL, place TEXT NOT NULL, message TEXT NOT NULL, version TEXT NOT NULL, n INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY (day, place, message));
    CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
  `)
  // Columns added since the first version. Nothing is dropped, so an older database opens as it is.
  const add = (table: string, col: string, type: string) => { if (!(db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`) }
  add('students', 'family', 'TEXT') // the code a parent or guardian signs in with
  add('students', 'account', 'TEXT') // a school Google or Microsoft account, as a keyed hash only
  add('oauth_states', 'intent', 'TEXT')
  add('sessions', 'ttl', 'INTEGER') // how long this sign-in may sit unused, in milliseconds. Short on shared devices.
  add('classes', 'old_codes', 'TEXT') // class codes used before. They only work together with a comeback code, so printed cards stay good.
  add('students', 'checked', 'TEXT') // what our own runs of their programs earned. See check.ts
  add('students', 'rev', 'INTEGER NOT NULL DEFAULT 0') // goes up with every change, so a teacher's screen fetches only what is new
  add('students', 'marks', 'TEXT') // the teacher's marks and comments
  add('students', 'no_matches', 'INTEGER NOT NULL DEFAULT 0') // the teacher has paused class matches for this student
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS students_family ON students (family); CREATE UNIQUE INDEX IF NOT EXISTS students_account ON students (class_id, account)')
  db.prepare('INSERT OR IGNORE INTO meta (k, v) VALUES (?, ?)').run('salt', randomBytes(32).toString('hex'))
  return db
}
export const salt = (db: Db) => (db.prepare("SELECT v FROM meta WHERE k = 'salt'").get() as { v: string }).v

/** Deletes each class on 30 September after its school year, and anything else that has run out. */
export function purgeExpired(db: Db, now = new Date()) {
  const day = now.toISOString().slice(0, 10)
  const r = db.prepare('DELETE FROM classes WHERE retain_until <= ?').run(day)
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now.getTime())
  db.prepare("DELETE FROM sessions WHERE kind = 'student' AND user_id NOT IN (SELECT id FROM students)").run()
  db.prepare("DELETE FROM sessions WHERE kind = 'teacher' AND user_id NOT IN (SELECT id FROM teachers)").run()
  db.prepare('DELETE FROM live_lessons WHERE until < ?').run(now.getTime())
  db.prepare('DELETE FROM matches WHERE done_at < ?').run(now.getTime() - KEEP_DAYS * 86_400_000)
  db.prepare('DELETE FROM oauth_states WHERE created_at < ?').run(now.getTime() - 15 * 60_000)
  db.prepare('DELETE FROM invites WHERE created_at < ?').run(now.getTime() - 365 * 86_400_000)
  // Invoice requests are only needed until they are answered.
  db.prepare('DELETE FROM quotes WHERE created_at < ?').run(now.getTime() - 365 * 86_400_000)
  db.prepare('DELETE FROM activity WHERE at < ?').run(now.getTime() - 2 * 365 * 86_400_000)
  db.prepare('DELETE FROM crashes WHERE last < ?').run(now.getTime() - 60 * 86_400_000)
  return Number(r.changes)
}
export function retainUntil(now = new Date()) {
  const y = now.getUTCMonth() >= 7 ? now.getUTCFullYear() + 1 : now.getUTCFullYear()
  return `${y}-09-30`
}

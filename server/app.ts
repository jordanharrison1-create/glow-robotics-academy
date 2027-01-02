import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { goodDate } from '../content/calendar.ts'
import { BADGES, gradeOf, moduleDone, rankOf, totalXp } from '../content/game.ts'
import { around, leagueMission, places, SMALL, validWeek, weekOf, type BoardId, type First, type Run } from '../content/daily.ts'
import { MODULES, stageKey } from '../content/modules.ts'
import { quote } from '../content/pricing.ts'
import { judgeRun, stopEarly } from '../engine/judge.ts'
import { countBlocks, fitsBlocks, validProgram } from '../engine/program.ts'
import { capTimes, cleanProgress, emptyProgress, mergeProgress, type Progress } from '../engine/progress.ts'
import { toPython } from '../engine/python.ts'
import { runAll } from '../engine/sim.ts'
import type { Config } from './config.ts'
import { purgeExpired, retainUntil, type Db } from './db.ts'
import { pageFor, robots, sitemap } from './pages.ts'
import { clientIp, cookies, HttpError, json, limiter, readJson, redirect, setCookie, str } from './http.ts'
import { createSession, DAY_TTL, endAllSessions, endSession, extendSession, finishSignIn, newId, normaliseCode, randomCode, requireAdmin, requireStudent, requireTeacher, SESSION_COOKIE, SHARED_TTL, STATE_COOKIE, startSignIn, upsertTeacher, whoami, type Who } from './auth.ts'
import { cleanMission, problem, solved } from '../content/studio.ts'
import { liveRooms } from './live.ts'
import { checker, honest, type Checked } from './check.ts'
import { crewRooms, noteBeats } from './crews.ts'
import { matchRooms } from './matches.ts'
import { mailer } from './mail.ts'
import { cleanName, nameAllowed, textAllowed } from './names.ts'

/** families: parents may sign in with a code. start and days: the timetable, which gives each lesson a date. */
// join: open to anyone with the code, only with a login card or a school account, or closed to anyone new.
// shared: students in this class pass tablets round, so sign-ins are short unless someone says the device is their own.
/** The day of the week in Ireland, Monday as 1. */
const irishDay = () => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Dublin', weekday: 'short' }).format(new Date())) + 1

type Settings = { league: boolean; /** Class matches: any time, only while a lesson is running, or not at all. */ matches: 'on' | 'lesson' | 'off'; /** Every kind of match is open, whatever has been finished. */ matchAll: boolean; crews: boolean; pace: 'together' | 'own'; open: number; families: boolean; start: string; days: number[]; join: 'open' | 'cards' | 'closed'; shared: boolean; workshop: boolean; course: 'six' | 'twelve' | 'year'; double: boolean; /** The Studio mission the teacher has put at the top this week. */ mission: string }
const DEFAULTS: Settings = { league: true, matches: 'on', matchAll: false, crews: false, pace: 'together', open: 0, families: false, start: '', days: [], join: 'open', shared: true, workshop: false, course: 'twelve', double: false, mission: '' }
const DEVICE_COOKIE = 'glow_dev'
/** After a licence ends, everyone it covered has this long to finish up and keep copies. */
const GRACE_DAYS = 30
const REACTIONS = ['clever', 'fast', 'clean']
const MAX_PROGRESS = 400_000
type ClassRow = { id: string; name: string; code: string; settings: string; retain_until: string; n?: number; teacher_id: string; old_codes: string | null }
type StudentRow = { checked: string | null; rev: number; marks: string | null; family: string | null; account: string | null; id: string; class_id: string; name: string; comeback: string; progress: string | null; last_seen: number | null; nudge: string | null; created_at: number }

const settingsOf = (s: string): Settings => ({ ...DEFAULTS, ...(JSON.parse(s) as Partial<Settings>) })
const classOut = (c: ClassRow) => ({ id: c.id, name: c.name, code: `GLOW-${c.code}`, settings: settingsOf(c.settings), retainUntil: c.retain_until, students: c.n ?? 0, own: true })
const checkedOf = (s: string | null) => (s ? JSON.parse(s) as Checked : {})
const progressOf = (s: string | null): Progress => (s ? cleanProgress(JSON.parse(s)) : emptyProgress())
function changeSettings(s: Settings, x: unknown): Settings {
  const n = (x && typeof x === 'object' ? x : {}) as Partial<Settings>, out = { ...s }
  if (typeof n.league === 'boolean') out.league = n.league
  if (n.matches === 'on' || n.matches === 'lesson' || n.matches === 'off') out.matches = n.matches
  if (typeof n.matchAll === 'boolean') out.matchAll = n.matchAll
  if (typeof n.crews === 'boolean') out.crews = n.crews
  if (typeof n.families === 'boolean') out.families = n.families
  if (typeof n.shared === 'boolean') out.shared = n.shared
  if (typeof n.workshop === 'boolean') out.workshop = n.workshop
  if (typeof n.double === 'boolean') out.double = n.double
  if (n.course === 'six' || n.course === 'twelve' || n.course === 'year') out.course = n.course
  if (n.join === 'open' || n.join === 'cards' || n.join === 'closed') out.join = n.join
  if (n.pace === 'together' || n.pace === 'own') out.pace = n.pace
  if (Number.isInteger(n.open) && n.open! >= 0 && n.open! < MODULES.length) out.open = n.open!
  if (typeof n.mission === 'string' && /^[\w-]{0,40}$/.test(n.mission)) out.mission = n.mission
  if (n.start === '' || goodDate(n.start)) out.start = n.start
  if (Array.isArray(n.days)) out.days = [1, 2, 3, 4, 5].filter((d) => n.days!.includes(d))
  return out
}
/** What a parent sees: where their teenager is in the course. Never anything they wrote, how many tries it took, or other students. */
function familyView(r: { id: string; name: string; class: string; settings: string; progress: string | null; checked: string | null }) {
  const p = honest(progressOf(r.progress), checkedOf(r.checked)), s = settingsOf(r.settings), done = MODULES.filter((m) => moduleDone(p, m.id))
  return {
    id: r.id, name: r.name, class: r.class, done: done.map((m) => m.id), rank: rankOf(totalXp(p)).name, badges: BADGES.filter((b) => b.have(p)).map((b) => b.id), grades: Object.fromEntries(BADGES.map((b) => [b.id, gradeOf(b, p)] as const).filter(([, g]) => g)),
    drives: Object.entries(p.drives).filter(([k]) => !k.includes(':')).map(([kind, time]) => ({ kind, time })), course: s.course, start: s.start, days: s.days,
  }
}
const today = () => new Date().toISOString().slice(0, 10)

/** What a pair finished together since the last save: results only, never reflections or older work. */
export function newWork(before: Progress, after: Progress): Progress {
  const out = emptyProgress()
  for (const [k, d] of Object.entries(after.done)) {
    const old = before.done[k]
    if (old && (old.stars ?? 0) >= (d.stars ?? 0)) continue
    if (k.startsWith('m') && MODULES.some((m) => m.stages.some((s, i) => s.k === 'reflect' && k === stageKey(m, i)))) continue
    out.done[k] = d
    if (after.xp[k]) out.xp[k] = after.xp[k]
    const id = k.slice(2)
    if (k.startsWith('l:') && after.best[id]) out.best[id] = after.best[id]
    if (k.startsWith('l:') && after.tries[id]) out.tries[id] = after.tries[id]
  }
  if (after.plan && after.plan.t > (before.plan?.t ?? 0)) out.plan = after.plan
  if (Object.keys(out.done).length) out.days = after.days.slice(-1)
  return out
}

export function buildApp(cfg: Config, db: Db, fetchImpl?: typeof fetch) {
  const secure = cfg.publicUrl.startsWith('https://')
  if (cfg.devLogin && !/^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(cfg.publicUrl)) throw new Error('DEV_LOGIN lets anyone in as a teacher, so it only works on localhost. Remove it.')
  // Generous, because a whole school can share one address.
  const joinLimit = limiter(600, 10 * 60_000), classLimit = limiter(150, 10 * 60_000), badCode = limiter(300, 10 * 60_000), badHere = limiter(15, 10 * 60_000), badBare = limiter(60, 10 * 60_000), pairLimit = limiter(10, 10 * 60_000)
  const leagueLimit = limiter(12, 60_000), quoteLimit = limiter(5, 60 * 60_000), signInLimit = limiter(60, 10 * 60_000), saveLimit = limiter(120, 60_000), postLimit = limiter(10, 10 * 60_000), matchLimit = limiter(20, 10 * 60_000)
  const FULL = cfg.sessionDays * 86_400_000, crashLimit = limiter(30, 10 * 60_000), pollLimit = limiter(60, 60_000)
  /** A long sign-in is remembered by the browser. A short one goes when the browser is closed. */
  const cookie = (sid: string, ttl = FULL) => setCookie(SESSION_COOKIE, sid, { maxAge: ttl < FULL ? undefined : Math.round(ttl / 1000), secure })
  const signedIn = (kind: Who['kind'], id: string, ttl: number) => cookie(createSession(db, cfg, kind, id, ttl), ttl)
  const mail = mailer(cfg, fetchImpl)
  /** Who approved, deleted or moved what. Staff only: never a student's name. */
  const note = (who: Who | null, what: string) => db.prepare('INSERT INTO activity (at, who, what) VALUES (?, ?, ?)').run(Date.now(), who?.kind === 'teacher' ? who.email ?? who.name : 'the server', what.slice(0, 300))

  let lastRev = (db.prepare('SELECT MAX(rev) AS r FROM students').get() as { r: number | null }).r ?? 0
  const nextRev = () => (lastRev = Math.max(lastRev + 1, Date.now()))
  const touch = (id: string) => db.prepare('UPDATE students SET rev = ? WHERE id = ?').run(nextRev(), id)
  /** Runs saved programs again, so that stars mean something. See check.ts */
  const checks = checker((id) => { const x = db.prepare('SELECT progress, checked FROM students WHERE id = ?').get(id) as { progress: string | null; checked: string | null } | undefined; return x ? { p: progressOf(x.progress), c: checkedOf(x.checked) } : null },
    (id, c) => db.prepare('UPDATE students SET checked = ?, rev = ? WHERE id = ?').run(JSON.stringify(c), nextRev(), id))

  /** Wrong codes are counted for each device first, so one joker cannot lock out the whole school. */
  function wrongCode(req: IncomingMessage, res: ServerResponse, ip: string, say: string): never {
    const dev = cookies(req)[DEVICE_COOKIE]
    if (!dev) res.appendHeader('set-cookie', setCookie(DEVICE_COOKIE, randomCode(16), { maxAge: 86_400, secure }))
    if (!badCode(ip) || !(dev ? badHere(`${ip} ${dev}`) : badBare(ip))) throw new HttpError(429, 'Too many wrong codes from here. Wait a few minutes.')
    throw new HttpError(404, say)
  }

  const live = liveRooms((id) => (db.prepare('SELECT progress, checked FROM students WHERE class_id = ?').all(id) as { progress: string | null; checked: string | null }[]).map((x) => honest(progressOf(x.progress), checkedOf(x.checked))), {
    load: (id) => { const r = db.prepare('SELECT live, until FROM live_lessons WHERE class_id = ?').get(id) as { live: string; until: number } | undefined; return r ? { live: JSON.parse(r.live), until: r.until } : null },
    save: (id, x, until) => {
      if (x) db.prepare('INSERT INTO live_lessons (class_id, live, until) VALUES (?, ?, ?) ON CONFLICT (class_id) DO UPDATE SET live = excluded.live, until = excluded.until').run(id, JSON.stringify(x), until)
      else db.prepare('DELETE FROM live_lessons WHERE class_id = ?').run(id)
    },
  })
  const voteLimit = limiter(30, 60_000)

  function ownClass(who: Who | null, id: string) {
    const t = requireTeacher(who)
    const c = db.prepare('SELECT c.*, (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS n FROM classes c WHERE c.id = ? AND (c.teacher_id = ? OR EXISTS (SELECT 1 FROM class_teachers x WHERE x.class_id = c.id AND x.teacher_id = ?))').get(id, t.id, t.id) as ClassRow | undefined
    if (!c) throw new HttpError(404, 'Class not found')
    return c
  }
  const showClass = (who: Who | null, c: ClassRow) => ({ ...classOut(c), own: who?.kind === 'teacher' && c.teacher_id === who.id })
  /** Deleting, sharing and passing on belong to the teacher who made the class. */
  function mine(who: Who | null, c: ClassRow) { if (who?.kind !== 'teacher' || c.teacher_id !== who.id) throw new HttpError(403, 'Only the teacher who owns this class can do that') }
  function ownStudent(who: Who | null, classId: string, id: string) {
    ownClass(who, classId)
    const s = db.prepare('SELECT * FROM students WHERE id = ? AND class_id = ?').get(id, classId) as StudentRow | undefined
    if (!s) throw new HttpError(404, 'Student not found')
    return s
  }
  const seatsUsed = (school: string) => (db.prepare('SELECT COUNT(*) AS n FROM students s JOIN classes c ON c.id = s.class_id JOIN teachers t ON t.id = c.teacher_id WHERE t.school_id = ?').get(school) as { n: number }).n
  function licence(schoolId: string | null) {
    const s = schoolId ? (db.prepare('SELECT * FROM schools WHERE id = ?').get(schoolId) as { id: string; seats: number; starts: string; ends: string } | undefined) : undefined
    return s && { ...s, live: s.starts <= today() && s.ends >= today() }
  }
  const save = (id: string, p: Progress) => {
    db.prepare('UPDATE students SET progress = ?, last_seen = ?, rev = ? WHERE id = ?').run(JSON.stringify(p), Date.now(), nextRev(), id)
    checks.add(id, p, checkedOf((db.prepare('SELECT checked FROM students WHERE id = ?').get(id) as { checked: string | null }).checked))
  }
  const standing = (id: string) => { const x = db.prepare('SELECT progress, checked FROM students WHERE id = ?').get(id) as { progress: string | null; checked: string | null }, c = checkedOf(x.checked); return { p: honest(progressOf(x.progress), c), c } }
  const matches = matchRooms(db, (id) => standing(id).p), crews = crewRooms(db, standing)
  const settingsFor = (classId: string) => settingsOf((db.prepare('SELECT settings FROM classes WHERE id = ?').get(classId) as { settings: string }).settings)
  const loadProgress = (id: string) => progressOf((db.prepare('SELECT progress FROM students WHERE id = ?').get(id) as { progress: string | null }).progress)

  type Door = { id: string; name: string; school_id: string | null; status: string; email: string | null; settings: string }
  const classBy = (where: 'code' | 'id', v: string) => db.prepare(`SELECT c.id, c.name, c.settings, t.school_id, t.status, t.email FROM classes c JOIN teachers t ON t.id = c.teacher_id WHERE c.${where} = ?`).get(v) as Door | undefined
  /** A code the class used to have. It is only good together with a comeback code. */
  const classByOld = (code: string) => { const r = db.prepare("SELECT id FROM classes WHERE ',' || old_codes || ',' LIKE ?").get(`%,${code},%`) as { id: string } | undefined; return r && classBy('id', r.id) }
  /** Why this class's students can't come in just now, or nothing. */
  function shut(c: Door): string {
    if (c.status !== 'approved' && !cfg.adminEmails.includes(c.email ?? '')) return 'This class is closed. Tell your teacher.'
    const l = licence(c.school_id)
    return l && Date.parse(l.ends) + (GRACE_DAYS + 1) * 86_400_000 < Date.now() ? "Your school's access has ended. Your teacher can still give you a copy of your work." : ''
  }
  /** Is there a place for one more? */
  function room(c: Door) {
    if (c.status !== 'approved' && !cfg.adminEmails.includes(c.email ?? '')) throw new HttpError(403, 'This class is closed. Tell your teacher.')
    const l = licence(c.school_id)
    if (l && !l.live) throw new HttpError(403, "Your school's access has ended or not started yet. Tell your teacher.")
    if (l && seatsUsed(l.id) >= l.seats) throw new HttpError(403, 'Every place your school has is taken. Tell your teacher.')
    if ((db.prepare('SELECT COUNT(*) AS n FROM students WHERE class_id = ?').get(c.id) as { n: number }).n >= 60) throw new HttpError(403, 'This class is full. Tell your teacher.')
  }
  function freshCode() {
    let code = randomCode(5)
    while (db.prepare('SELECT 1 FROM classes WHERE code = ?').get(code) || classByOld(code)) code = randomCode(5)
    return code
  }
  /** Everything we hold about one student, for them or for their teacher. */
  function copyOf(s: StudentRow, className: string) {
    const league = db.prepare('SELECT week, time, blocks, bumps, program, created_at FROM league WHERE student_id = ?').all(s.id) as { program: string }[]
    return { exportedAt: new Date().toISOString(), name: s.name, class: className, comebackCode: s.comeback, familyCode: showFamily(s.family), schoolAccountLinked: !!s.account, joined: new Date(s.created_at).toISOString(), lastSeen: s.last_seen && new Date(s.last_seen).toISOString(), message: s.nudge ? JSON.parse(s.nudge) : null, progress: progressOf(s.progress), league: league.map((l) => ({ ...l, program: toPython(JSON.parse(l.program)).text })), classMatches: matches.copy(s.id), ...crews.copy(s.id), missions: (db.prepare('SELECT mission FROM missions WHERE student_id = ?').all(s.id) as { mission: string }[]).map((r) => JSON.parse(r.mission)) }
  }
  const named = (classId: string, name: string) => (db.prepare('SELECT * FROM students WHERE class_id = ?').all(classId) as StudentRow[]).find((s) => s.name.toLocaleLowerCase('en-IE') === name.toLocaleLowerCase('en-IE'))
  /** `seen` is empty for a student the teacher has added who has not signed in yet. */
  function addStudent(classId: string, name: string, seen: number | null, account: string | null = null) {
    const id = newId()
    db.prepare('INSERT INTO students (id, class_id, name, comeback, family, account, last_seen, created_at, rev) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, classId, name, randomCode(6), randomCode(8), account, seen, Date.now(), nextRev())
    return id
  }
  /** Someone on the teacher's list signs in for the first time. */
  const waiting = (s: StudentRow | undefined) => !!s && s.last_seen === null && s.account === null

  function enrol(code: string, rawName: unknown, comeback: unknown) {
    const back = String(comeback ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (code.length < 4) return null
    const c = classBy('code', code) ?? (back ? classByOld(code) : undefined)
    if (!c) return null
    if (!classLimit(c.id)) throw new HttpError(429, 'Too many people are joining this class at once. Wait a few minutes.')
    const no = shut(c)
    if (no) throw new HttpError(403, no)
    if (back) {
      const s = db.prepare('SELECT id FROM students WHERE class_id = ? AND comeback = ?').get(c.id, back) as { id: string } | undefined
      if (s) db.prepare('UPDATE students SET last_seen = ?, rev = ? WHERE id = ?').run(Date.now(), nextRev(), s.id)
      return s?.id ?? null
    }
    const how = settingsOf(c.settings).join
    if (how === 'closed') throw new HttpError(403, 'Joining is closed for this class. If you joined before, use your comeback code. If not, ask your teacher to open it.')
    if (how === 'cards') throw new HttpError(403, 'This class signs in with login cards. Type the comeback code from your card, or ask your teacher for one.')
    const name = cleanName(rawName)
    if (!name) throw new HttpError(400, 'Type your first name, using letters only')
    if (!nameAllowed(name)) throw new HttpError(400, 'Choose a different name')
    const same = named(c.id, name)
    if (waiting(same)) { db.prepare('UPDATE students SET last_seen = ?, rev = ? WHERE id = ?').run(Date.now(), nextRev(), same!.id); return same!.id }
    // Almost always the same person on a new device. A second record would split their work in two.
    if (same) throw new HttpError(409, `There is already a ${name} in this class. If that is you, use your comeback code. If not, add the first letter of your surname.`)
    room(c)
    return addStudent(c.id, name, Date.now())
  }
  /** A student with a school Google or Microsoft account. */
  function enrolAccount(code: string, x: { account: string; first: string; initial: string }) {
    const c = classBy('code', code)
    if (!c) throw new HttpError(404, 'That class no longer exists. Check the code with your teacher.')
    const no = shut(c)
    if (no) throw new HttpError(403, no)
    const old = db.prepare('SELECT id FROM students WHERE class_id = ? AND account = ?').get(c.id, x.account) as { id: string } | undefined
    if (old) return old.id
    if (settingsOf(c.settings).join === 'closed') throw new HttpError(403, 'Joining is closed for this class. Ask your teacher to open it.')
    const first = cleanName(cleanName(x.first).split(' ')[0]) || 'Student', long = cleanName(`${first} ${x.initial}`)
    for (const n of [first, long]) {
      const s = named(c.id, n)
      if (waiting(s)) { db.prepare('UPDATE students SET account = ?, last_seen = ?, rev = ? WHERE id = ?').run(x.account, Date.now(), nextRev(), s!.id); return s!.id }
    }
    room(c)
    let name = named(c.id, first) ? long : first
    for (const l of 'BCDEFGHJKLMNPRST') if (named(c.id, name)) name = `${first} ${l}`
    return addStudent(c.id, name, Date.now(), x.account)
  }

  // ---------- families ----------
  const normaliseFamily = (x: unknown) => String(x ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^HOME(?=.{8}$)/, '').slice(0, 12)
  const showFamily = (c: string | null) => (c ? `HOME-${c.slice(0, 4)}-${c.slice(4)}` : null)
  /** Looked up afresh every time, so switching families off or changing a code works at once. */
  const kidsOf = (codes: string[]) => codes.flatMap((c) => {
    const r = c.length === 8 ? (db.prepare('SELECT s.id, s.name, s.progress, s.checked, c.name AS class, c.settings FROM students s JOIN classes c ON c.id = s.class_id WHERE s.family = ?').get(c) as { id: string; name: string; progress: string | null; checked: string | null; class: string; settings: string } | undefined) : undefined
    return r && settingsOf(r.settings).families ? [r] : []
  })

  // ---------- the league, as the class board needs it ----------
  function leagueTable(classId: string, week: string) {
    const runs = db.prepare('SELECT l.id, l.student_id AS who, l.time, l.blocks, l.bumps, s.name FROM league l JOIN students s ON s.id = l.student_id WHERE l.class_id = ? AND l.week = ?').all(classId, week) as Run[]
    const w = db.prepare('SELECT w.student_id AS who, w.first_time AS time, w.posted FROM league_weeks w JOIN students s ON s.id = w.student_id WHERE s.class_id = ? AND w.week = ?').all(classId, week) as (First & { posted: number })[]
    return { runs, firsts: w as First[], posted: new Set(w.filter((x) => x.posted).map((x) => x.who)), size: (db.prepare('SELECT COUNT(*) AS n FROM students WHERE class_id = ?').get(classId) as { n: number }).n }
  }

  // ---------- Mission Studio ----------
  type MissionRow = { id: string; student_id: string | null; mission: string; name: string | null }
  const missionsOf = (classId: string, me: string | null) => (db.prepare('SELECT m.id, m.student_id, m.mission, s.name FROM missions m LEFT JOIN students s ON s.id = m.student_id WHERE m.class_id = ? ORDER BY m.student_id IS NOT NULL, m.created_at DESC').all(classId) as MissionRow[]).map((r) => ({ id: r.id, by: r.name ?? 'Teacher', staff: !r.student_id, mine: r.student_id === me, mission: JSON.parse(r.mission) }))
  function postMission(classId: string, studentId: string | null, raw: unknown) {
    const x = cleanMission(raw)
    if (!x || x.title.trim().length < 3) throw new HttpError(400, 'Give the mission a name first')
    if (!textAllowed(x.title) || !textAllowed(x.brief)) throw new HttpError(400, 'Change the words in the name or the brief')
    // As with the league, nothing is taken on trust: the maker's answer has to work here too.
    if (problem(x) || !solved(x)) throw new HttpError(400, 'Solve your own mission first, then post it')
    const n = (db.prepare('SELECT COUNT(*) AS n FROM missions WHERE class_id = ? AND student_id IS ?').get(classId, studentId) as { n: number }).n
    if (n >= (studentId ? 5 : 20)) throw new HttpError(403, 'Take one of your missions down before you post another')
    db.prepare('INSERT INTO missions (id, class_id, student_id, mission, created_at) VALUES (?, ?, ?, ?, ?)').run(newId(), classId, studentId, JSON.stringify(x), Date.now())
  }

  async function api(req: IncomingMessage, res: ServerResponse, path: string, url: URL): Promise<void> {
    const m = req.method ?? 'GET'
    const ip = clientIp(req, cfg.proxies, cfg.ipHeader)
    let who = whoami(db, cfg, req), closed = ''
    if (who?.kind === 'student') { closed = shut(classBy('id', who.classId)!); if (closed) who = null }
    const [, , a, b, c, d] = path.split('/')
    const ok = (x: unknown = { ok: true }) => json(res, 200, x)

    if (path === '/api/health') {
      // Reads and writes, so a full disk or a locked database shows up here and not in front of a class.
      db.prepare("INSERT INTO meta (k, v) VALUES ('health', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").run(String(Date.now()))
      return ok({ ok: true, classes: (db.prepare('SELECT COUNT(*) AS n FROM classes').get() as { n: number }).n })
    }
    if (path === '/api/oops' && m === 'POST') {
      // A screen that crashed. No name, no address, and anything in quotes is taken out in case it is a student's words.
      if (!crashLimit(ip)) return ok()
      const x = await readJson(req), day = today(), plain = (v: unknown, n: number) => str(v, 600).replace(/(["'`“‘]).*?["'`”’]/gs, '$1…$1').slice(0, n), place = plain(x.place, 80).replace(/GLOW-?\w+|HOME[-\w]+|#(join|parent|family|play|teacher-student)-.*/gi, '#$1').slice(0, 60), message = plain(x.message, 200) || 'Unknown'
      if ((db.prepare('SELECT COUNT(*) AS n FROM crashes WHERE day = ?').get(day) as { n: number }).n < 200) db.prepare('INSERT INTO crashes (day, place, message, version, n, last) VALUES (?, ?, ?, ?, 1, ?) ON CONFLICT (day, place, message) DO UPDATE SET n = n + 1, last = excluded.last, version = excluded.version').run(day, place, message, plain(x.version, 20), Date.now())
      const n = (db.prepare('SELECT SUM(n) AS n FROM crashes WHERE day = ?').get(day) as { n: number }).n
      if (n === 10 || n === 100) void mail({ subject: `${n} crashes on the Academy today`, text: `The latest was on ${place || 'the front page'}: ${message}\n\nThe Admin page lists them all.` })
      return ok()
    }
    if (path === '/api/class' && m === 'POST') {
      // The class's name, so a student can see they have the right one before typing anything else
      if (!joinLimit(ip)) throw new HttpError(429, 'Too many tries from here. Wait a few minutes.')
      const code = normaliseCode((await readJson(req)).code), k = code.length >= 4 ? classBy('code', code) : undefined
      if (!k) {
        const old = code.length >= 4 ? classByOld(code) : undefined
        if (old) return ok({ name: old.name, join: 'cards', shared: settingsOf(old.settings).shared, old: true })
        return wrongCode(req, res, ip, "That class code doesn't match a class. Check it with your teacher.")
      }
      const s = settingsOf(k.settings)
      return ok({ name: k.name, join: s.join, shared: s.shared })
    }
    if (path === '/api/family') {
      if (m === 'POST') {
        if (!joinLimit(ip)) throw new HttpError(429, 'Too many tries from here. Wait a few minutes.')
        const code = normaliseFamily((await readJson(req)).code)
        if (!kidsOf([code]).length) {
          return wrongCode(req, res, ip, "That code didn't work. Check it against the card, or ask the teacher if family sign-in is switched on.")
        }
        const codes = [...new Set([...(who?.kind === 'family' ? who.codes : []), code])].slice(-6)
        endSession(db, req)
        return json(res, 200, { ok: true }, { 'set-cookie': signedIn('family', codes.join(','), FULL) })
      }
      if (who?.kind !== 'family') throw new HttpError(401, 'Sign in with the code from school first')
      return ok({ kids: kidsOf(who.codes).map(familyView) })
    }
    if (path === '/api/config') return ok({ google: !!cfg.google, microsoft: !!cfg.microsoft, devLogin: cfg.devLogin })
    if (path === '/api/me') {
      if (!who) return ok({ user: null, ...(closed ? { closed } : {}) })
      const more = extendSession(db, cfg, req)
      if (more) res.setHeader('set-cookie', cookie(more.sid, more.ttl))
      if (who.kind === 'teacher') return ok({ user: { kind: 'teacher', id: who.id, name: who.name, email: who.email, status: who.status, admin: who.admin, school: who.school } })
      if (who.kind === 'family') return ok({ user: { kind: 'family' } })
      db.prepare('UPDATE students SET last_seen = ? WHERE id = ?').run(Date.now(), who.id)
      const r = db.prepare('SELECT s.comeback, s.family, s.nudge, c.name, c.settings FROM students s JOIN classes c ON c.id = s.class_id WHERE s.id = ?').get(who.id) as { comeback: string; family: string | null; nudge: string | null; name: string; settings: string }
      const s = settingsOf(r.settings)
      return ok({ user: who, class: { name: r.name, settings: s }, comeback: r.comeback, family: s.families ? showFamily(r.family) : null, nudge: r.nudge ? JSON.parse(r.nudge) : null })
    }
    if (path === '/api/logout' && m === 'POST') {
      // Everywhere: for a lost phone, or a classroom computer left open.
      if ((await readJson(req)).everywhere === true && who && who.kind !== 'family') endAllSessions(db, who.kind, who.id)
      endSession(db, req)
      return json(res, 200, { ok: true }, { 'set-cookie': setCookie(SESSION_COOKIE, '', { maxAge: 0, secure }) })
    }
    if (path === '/api/join' && m === 'POST') {
      if (!joinLimit(ip)) throw new HttpError(429, 'Too many tries from here. Wait a few minutes.')
      const x = await readJson(req)
      const id = enrol(normaliseCode(x.code), x.name, x.comeback)
      if (!id) {
        return wrongCode(req, res, ip, x.comeback ? "That class code and comeback code don't match. Your teacher can look yours up." : "That class code doesn't match a class. Check it with your teacher.")
      }
      endSession(db, req)
      return json(res, 200, { ok: true }, { 'set-cookie': signedIn('student', id, x.own === true ? FULL : SHARED_TTL) })
    }
    if (path === '/api/dev/teacher' && m === 'POST') {
      if (!cfg.devLogin) throw new HttpError(404, 'Not found')
      const x = await readJson(req)
      const email = str(x.email, 120).toLowerCase() || 'teacher@example.ie'
      const id = upsertTeacher(db, 'dev', email, email, str(x.name, 60) || 'Test Teacher')
      return json(res, 200, { ok: true }, { 'set-cookie': signedIn('teacher', id, x.remember === false ? DAY_TTL : FULL) })
    }
    if (path === '/api/quote' && m === 'POST') {
      if (!quoteLimit(ip)) throw new HttpError(429, 'Too many requests from here. Try again later.')
      const x = await readJson(req)
      const school = str(x.school, 80), contact = str(x.contact, 60), email = str(x.email, 120)
      if (!school || !contact || !/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Fill in the school, your name and an email address')
      const q = quote(Number(x.students), x.workshop === true)
      db.prepare('INSERT INTO quotes (id, school, contact, email, students, workshop, total, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(newId(), school, contact, email, q.n, x.workshop === true ? 1 : 0, q.total, str(x.note, 600), Date.now())
      void mail({ subject: `Invoice request from ${school}`, text: `${contact} at ${school} (${email}) asked for an invoice.\n\n${q.n} students${x.workshop === true ? ', with the workshop discount' : ''}: €${q.total}.\n${str(x.note, 600)}` })
      return ok()
    }
    if (path === '/api/access' && m === 'POST') {
      if (who?.kind !== 'teacher') throw new HttpError(401, 'Sign in first')
      const x = await readJson(req)
      const school = str(x.school, 80), role = str(x.role, 60)
      if (!school || !role) throw new HttpError(400, 'Fill in your school and role')
      db.prepare("UPDATE teachers SET asked_school = ?, asked_role = ? WHERE id = ? AND status = 'pending'").run(school, role, who.id)
      if (who.status === 'pending') void mail({ subject: `${who.name} is waiting for access`, text: `${who.name} (${who.email ?? 'no email'}) signed in and asked for access.\n\nSchool: ${school}\nRole: ${role}\n\nCheck who they are, then approve them on the Admin page: ${cfg.publicUrl}/#teacher-admin` })
      return ok()
    }

    // ---------- student ----------
    if (path === '/api/progress') {
      const s = requireStudent(who)
      if (m === 'GET') return ok({ state: loadProgress(s.id) })
      if (m === 'PUT') {
        if (!saveLimit(s.id)) throw new HttpError(429, 'Saving too often')
        const x = await readJson(req, MAX_PROGRESS)
        const before = loadProgress(s.id)
        const sent = capTimes(cleanProgress(x.state), Date.now() + 60_000), after = mergeProgress(before, sent)
        if (JSON.stringify(after).length > MAX_PROGRESS) throw new HttpError(413, 'That is too large to save')
        save(s.id, after)
        noteBeats(db, s.id, before, after)
        live.tally(s.classId)
        const partner = String(x.partner ?? '')
        if (partner) {
          const p = db.prepare('SELECT id FROM students WHERE class_id = ? AND comeback = ? AND id <> ?').get(s.classId, partner, s.id) as { id: string } | undefined
          if (p) { const was = loadProgress(p.id), is = mergeProgress(was, newWork(before, after)); save(p.id, is); noteBeats(db, p.id, was, is) }
        }
        // Most saves come from one device with everything in it, so there is nothing to send back.
        return ok(isDeepStrictEqual(after, sent) ? { same: true } : { state: after })
      }
    }
    if (path === '/api/mine' && m === 'GET') {
      const s = requireStudent(who), row = db.prepare('SELECT * FROM students WHERE id = ?').get(s.id) as StudentRow
      return json(res, 200, copyOf(row, classBy('id', s.classId)!.name), { 'content-disposition': 'attachment; filename="my-robotics-work.json"' })
    }
    if (path === '/api/live/now' && m === 'GET') { const s = requireStudent(who); if (!pollLimit(s.id)) throw new HttpError(429, 'Asking too often'); return ok(live.look(s.classId, s.id)) }
    if (path === '/api/live' && m === 'GET') { const s = requireStudent(who); return live.open(req, res, s.classId, s.id) }
    if (path === '/api/live/vote' && m === 'POST') {
      const s = requireStudent(who)
      if (!voteLimit(s.id)) throw new HttpError(429, 'One vote at a time')
      if (!live.vote(s.classId, s.id, (await readJson(req)).n)) throw new HttpError(409, 'That vote has closed')
      return ok()
    }
    if (path === '/api/nudge/seen' && m === 'POST') {
      const s = requireStudent(who)
      await readJson(req)
      db.prepare('UPDATE students SET nudge = NULL WHERE id = ?').run(s.id)
      return ok()
    }
    if (path === '/api/pair' && m === 'POST') {
      const s = requireStudent(who)
      if (!pairLimit(s.id)) throw new HttpError(429, 'Too many tries. Wait a few minutes.')
      const code = String((await readJson(req)).comeback ?? '').toUpperCase()
      const p = db.prepare('SELECT id, name FROM students WHERE class_id = ? AND comeback = ?').get(s.classId, code) as { id: string; name: string } | undefined
      if (!p) throw new HttpError(404, 'Nobody in your class has that code')
      if (p.id === s.id) throw new HttpError(400, "That's your own code. Your partner needs to type theirs.")
      return ok({ name: p.name })
    }
    if (path === '/api/class/mission') {
      const s = requireStudent(who)
      const rows = db.prepare('SELECT progress FROM students WHERE class_id = ?').all(s.classId) as { progress: string | null }[]
      const passed = rows.reduce((n, r) => n + Object.keys(progressOf(r.progress).done).filter((k) => k.startsWith('l:')).length, 0)
      // Proving Ground: the class's best on each of the eight trials, added together
      const best: Record<string, number> = {}
      for (const r of rows) for (const [k, n] of Object.entries(progressOf(r.progress).proof)) if (!k.endsWith('+')) best[k] = Math.max(best[k] ?? 0, Math.min(100, n))
      return ok({ passed, goal: Math.max(10, rows.length * 12), students: rows.length, ground: Object.values(best).reduce((a, b) => a + b, 0) })
    }
    if (path === '/api/class/projects') {
      const s = requireStudent(who)
      const rows = db.prepare('SELECT progress FROM students WHERE class_id = ? AND id <> ?').all(s.classId, s.id) as { progress: string | null }[]
      const plans = rows.map((r) => progressOf(r.progress)).filter((p) => p.plan && p.done['m10:0']).map((p) => p.plan!)
      // A team saves the same plan to each member, so show it once.
      const seen = new Set<string>()
      return ok({ projects: plans.filter((p) => { const k = `${p.team}|${p.need}`; return !seen.has(k) && !!seen.add(k) }).map((plan, i) => ({ id: String(i), plan })) })
    }

    if (a === 'studio') {
      const s = requireStudent(who)
      if (!b && m === 'GET') return ok({ missions: missionsOf(s.classId, s.id), week: settingsOf((db.prepare('SELECT settings FROM classes WHERE id = ?').get(s.classId) as { settings: string }).settings).mission })
      if (!b && m === 'POST') {
        if (!postLimit(s.id)) throw new HttpError(429, 'Give it a few minutes before you post another')
        postMission(s.classId, s.id, (await readJson(req, 20_000)).mission)
        return ok()
      }
      if (b && m === 'DELETE') { db.prepare('DELETE FROM missions WHERE id = ? AND student_id = ?').run(b, s.id); return ok() }
    }

    // ---------- league ----------
    if (a === 'league') {
      const s = requireStudent(who)
      if (!settingsFor(s.classId).league) throw new HttpError(403, 'Your teacher has switched the league off')
      if (!b && m === 'GET') {
        const week = url.searchParams.get('week')
        if (!validWeek(week)) throw new HttpError(400, 'Bad week')
        const t = leagueTable(s.classId, week), mine = t.runs.filter((r) => r.who === s.id), posted = t.posted.has(s.id)
        const re = db.prepare('SELECT r.entry_id, r.student_id, r.kind FROM reactions r JOIN league l ON l.id = r.entry_id WHERE l.class_id = ? AND l.week = ?').all(s.classId, week) as { entry_id: string; student_id: string; kind: string }[]
        // One number from everyone else, and only from Wednesday: a time to chase, never whose it is or how it was done.
        const half = week !== weekOf() || irishDay() >= 3
        const best = half ? (db.prepare('SELECT MIN(time) AS t, COUNT(DISTINCT class_id) AS n FROM league WHERE week = ?').get(week) as { t: number | null; n: number }) : null
        const small = t.size < SMALL, shown = small ? [] : t.runs.filter((r) => t.posted.has(r.who))
        // A student is sent the top three and the people beside them. Nobody's device holds the bottom of the list.
        const boards = Object.fromEntries((['time', 'blocks', 'clean', 'better'] as BoardId[]).map((k) => [k, around(places(shown, k, t.firsts), s.id).map((r) => {
          const on = re.filter((x) => x.entry_id === r.id), reacts: Record<string, number> = {}
          for (const x of on) reacts[x.kind] = (reacts[x.kind] ?? 0) + 1
          return { id: r.id, rank: r.rank, name: r.name, time: r.time, blocks: r.blocks, bumps: r.bumps, cut: r.cut, me: r.who === s.id, reacts, mine: on.find((x) => x.student_id === s.id)?.kind ?? null }
        })]))
        const first = t.firsts.find((f) => f.who === s.id)?.time ?? null
        return ok({ total: { done: new Set(t.runs.map((r) => r.who)).size, of: t.size }, best: best && best.n >= 3 ? best.t : null, half, small, boards, you: mine.length ? { posted, first, time: Math.min(...mine.map((r) => r.time)), blocks: Math.min(...mine.map((r) => r.blocks)) } : null })
      }
      if (b === 'post' && m === 'POST') {
        // Whether this week's runs go on the class board is the student's own choice, and can be changed back.
        const on = (await readJson(req)).on === true
        if (!db.prepare('UPDATE league_weeks SET posted = ? WHERE student_id = ? AND week = ?').run(on ? 1 : 0, s.id, weekOf()).changes) throw new HttpError(404, 'Finish the mission first')
        return ok()
      }
      if (!b && m === 'POST') {
        if (!leagueLimit(s.id)) throw new HttpError(429, 'Give it a minute before sending another run')
        const x = await readJson(req, 60_000)
        if (x.week !== weekOf()) throw new HttpError(400, "That is not this week's mission")
        if (!validProgram(x.program) || !fitsBlocks(x.program)) throw new HttpError(400, 'League programs must be made with blocks')
        // The server never believes a score. It runs the program again in the same engine.
        const mission = leagueMission(weekOf())
        const sim = runAll(mission.site, x.program, { maxTime: mission.maxTime }, stopEarly(mission))
        if (!judgeRun(sim, mission).pass) throw new HttpError(400, 'That program does not finish the mission')
        const time = Math.round(sim.t * 100) / 100, bumps = sim.events.filter((e) => e.type === 'bump').length
        db.prepare('INSERT INTO league (id, class_id, student_id, week, program, time, blocks, bumps, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(newId(), s.classId, s.id, weekOf(), JSON.stringify(x.program), time, countBlocks(x.program), bumps, Date.now())
        db.prepare('INSERT OR IGNORE INTO league_weeks (student_id, week, first_time, first_blocks) VALUES (?, ?, ?, ?)').run(s.id, weekOf(), time, countBlocks(x.program))
        // Keep only the runs that hold one of this student's three bests.
        const all = db.prepare('SELECT id, time, blocks, bumps FROM league WHERE student_id = ? AND week = ? ORDER BY created_at').all(s.id, weekOf()) as { id: string; time: number; blocks: number; bumps: number }[]
        const top = (l: typeof all, f: (p: (typeof all)[0], q: (typeof all)[0]) => number) => [...l].sort(f)[0]?.id
        const keep = new Set([top(all, (p, q) => p.time - q.time), top(all, (p, q) => p.blocks - q.blocks || p.time - q.time), top(all.filter((r) => !r.bumps), (p, q) => p.time - q.time)])
        for (const r of all) if (!keep.has(r.id)) db.prepare('DELETE FROM league WHERE id = ?').run(r.id)
        return ok({ ok: true, time, blocks: countBlocks(x.program), bumps })
      }
      const entry = (id: unknown) => {
        const e = db.prepare('SELECT l.id, l.student_id, l.program FROM league l JOIN league_weeks w ON w.student_id = l.student_id AND w.week = l.week AND w.posted = 1 WHERE l.id = ? AND l.class_id = ?').get(String(id ?? ''), s.classId) as { id: string; student_id: string; program: string } | undefined
        if (!e) throw new HttpError(404, 'That run is not on the board any more')
        return e
      }
      if (b === 'run' && c) return ok({ py: toPython(JSON.parse(entry(c).program)).text })
      if (b === 'react' && m === 'POST') {
        const x = await readJson(req)
        const e = entry(x.entry), kind = String(x.kind)
        if (!REACTIONS.includes(kind)) throw new HttpError(400, 'Unknown reaction')
        if (e.student_id === s.id) throw new HttpError(400, 'You cannot react to your own run')
        const old = db.prepare('SELECT kind FROM reactions WHERE entry_id = ? AND student_id = ?').get(e.id, s.id) as { kind: string } | undefined
        db.prepare('DELETE FROM reactions WHERE entry_id = ? AND student_id = ?').run(e.id, s.id)
        if (old?.kind !== kind) db.prepare('INSERT INTO reactions (entry_id, student_id, kind) VALUES (?, ?, ?)').run(e.id, s.id, kind)
        return ok()
      }
    }

    // ---------- class matches and crews ----------
    if (a === 'matches') {
      const s = requireStudent(who), r = settingsFor(s.classId)
      if (!b && m === 'GET') return ok(matches.lobby(s.classId, s.id, r))
      if (b === 'waiting' && m === 'GET') return ok(matches.waiting(s.classId, s.id, r))
      if ((!b || c === 'answer') && m === 'POST') {
        // Each one is a run or three on the server, so they are rationed.
        if (!matchLimit(s.id)) throw new HttpError(429, 'That is a lot of matches. Give it a few minutes.')
        const x = await readJson(req, 400_000)
        return ok(b ? matches.answer(s.classId, s.id, r, b, x) : matches.send(s.classId, s.id, r, x))
      }
      if (b && !c && m === 'GET') return ok(matches.open(s.classId, s.id, b))
      if (b && !c && m === 'DELETE') { matches.drop(s.classId, s.id, b); return ok() }
      if (b && c === 'decline' && m === 'POST') { await readJson(req); matches.decline(s.classId, s.id, b); return ok() }
      if (b && c === 'cheer' && m === 'POST') { matches.cheer(s.classId, s.id, b, (await readJson(req)).kind); return ok() }
    }
    if (path === '/api/crews' && m === 'GET') { const s = requireStudent(who); return ok(crews.view(s.classId, s.id, settingsFor(s.classId).crews)) }

    // ---------- teacher ----------
    if (path === '/api/classes') {
      const t = requireTeacher(who)
      if (m === 'GET') return ok({ classes: (db.prepare('SELECT c.*, (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS n FROM classes c WHERE teacher_id = ? OR EXISTS (SELECT 1 FROM class_teachers x WHERE x.class_id = c.id AND x.teacher_id = ?) ORDER BY created_at').all(t.id, t.id) as ClassRow[]).map((c) => showClass(who, c)) })
      if (m === 'POST') {
        const x = await readJson(req), name = str(x.name, 40)
        if (!name) throw new HttpError(400, 'Give the class a name')
        const l = licence(t.schoolId)
        if (!t.admin && !l) throw new HttpError(403, 'Your school is not set up yet. Contact Glow Group.')
        if (l && !l.live) throw new HttpError(403, "Your school's licence is not active. Contact Glow Group.")
        if ((db.prepare('SELECT COUNT(*) AS n FROM classes WHERE teacher_id = ?').get(t.id) as { n: number }).n >= 20) throw new HttpError(403, 'You have 20 classes, which is the most. Delete one first.')
        const id = newId()
        const code = freshCode()
        db.prepare('INSERT INTO classes (id, teacher_id, name, code, settings, retain_until, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, t.id, name, code, JSON.stringify(changeSettings(DEFAULTS, x.settings)), retainUntil(), Date.now())
        return json(res, 201, { class: showClass(who, ownClass(who, id)) })
      }
    }
    if (a === 'classes' && b) {
      const cls = ownClass(who, b)
      if (!c) {
        if (m === 'GET') return ok({ class: showClass(who, cls) })
        if (m === 'DELETE') { mine(who, cls); note(who, `Deleted a class with ${cls.n ?? 0} students`); db.prepare('DELETE FROM classes WHERE id = ?').run(cls.id); live.close(cls.id); purgeExpired(db); return ok() }
        if (m === 'PATCH') {
          const x = await readJson(req)
          const s = changeSettings(settingsOf(cls.settings), x.settings)
          db.prepare('UPDATE classes SET name = ?, settings = ? WHERE id = ?').run(str(x.name, 40) || cls.name, JSON.stringify(s), cls.id)
          return ok({ class: showClass(who, ownClass(who, b)) })
        }
      }
      if (c === 'code' && m === 'POST') {
        // The old code stops letting anyone new in. Printed cards still work, because they carry a comeback code too.
        await readJson(req)
        const code = freshCode(), old = [cls.code, ...(cls.old_codes ?? '').split(',').filter(Boolean)].slice(0, 5).join(',')
        db.prepare('UPDATE classes SET code = ?, old_codes = ? WHERE id = ?').run(code, old, cls.id)
        return ok({ class: showClass(who, ownClass(who, b)) })
      }
      if (c === 'teachers') {
        // A second teacher for the class, such as a substitute or a team teacher.
        const list = () => ok({ teachers: db.prepare('SELECT t.id, t.name, t.email FROM class_teachers x JOIN teachers t ON t.id = x.teacher_id WHERE x.class_id = ? ORDER BY t.name').all(cls.id) })
        if (!d && m === 'GET') return list()
        mine(who, cls)
        if (!d && m === 'POST') {
          const x = await readJson(req), email = str(x.email, 120).toLowerCase(), me = requireTeacher(who)
          const t = db.prepare("SELECT id FROM teachers WHERE email = ? AND status = 'approved' AND id <> ? AND (school_id IS ? OR ? = 1)").get(email, me.id, me.schoolId, me.admin ? 1 : 0) as { id: string } | undefined
          if (!t) throw new HttpError(404, 'No approved teacher at your school has that email. They need to sign in once first.')
          if (x.give === true) {
            db.prepare('UPDATE classes SET teacher_id = ? WHERE id = ?').run(t.id, cls.id)
            db.prepare('DELETE FROM class_teachers WHERE class_id = ? AND teacher_id = ?').run(cls.id, t.id)
            db.prepare('INSERT OR IGNORE INTO class_teachers (class_id, teacher_id) VALUES (?, ?)').run(cls.id, me.id)
            note(who, `Passed a class to ${email}`)
            return ok()
          }
          db.prepare('INSERT OR IGNORE INTO class_teachers (class_id, teacher_id) VALUES (?, ?)').run(cls.id, t.id)
          note(who, `Shared a class with ${email}`)
          return list()
        }
        if (d && m === 'DELETE') { db.prepare('DELETE FROM class_teachers WHERE class_id = ? AND teacher_id = ?').run(cls.id, d); return list() }
      }
      if (c === 'families' && m === 'POST') {
        await readJson(req)
        for (const s of db.prepare('SELECT id FROM students WHERE class_id = ?').all(cls.id) as { id: string }[]) db.prepare('UPDATE students SET family = ?, rev = ? WHERE id = ?').run(randomCode(8), nextRev(), s.id)
        return ok()
      }
      if (c === 'live' && d === 'now' && m === 'GET') return ok(live.look(cls.id, null))
      if (c === 'live' && !d) {
        if (m === 'GET') return live.open(req, res, cls.id, null)
        if (m === 'PUT') { live.set(cls.id, (await readJson(req)).live); return ok() }
      }
      if (c === 'league' && m === 'GET') {
        // The teacher sees everybody, posted or not.
        const t = leagueTable(cls.id, weekOf())
        return ok({ rows: places(t.runs, 'time').map((r) => ({ id: r.who, name: r.name, time: r.time, blocks: Math.min(...t.runs.filter((x) => x.who === r.who).map((x) => x.blocks)), first: t.firsts.find((f) => f.who === r.who)?.time ?? r.time, posted: t.posted.has(r.who) })), of: t.size })
      }
      if (c === 'crews') {
        const desk = () => ok({ ...crews.desk(cls.id, settingsOf(cls.settings).crews), matches: matches.desk(cls.id) })
        if (m === 'GET') return desk()
        if (m === 'PUT') {
          const x = await readJson(req), id = str(x.student, 60)
          if (x.mix === true) { if (cls.n) crews.shuffle(cls.id); return desk() }
          ownStudent(who, b, id)
          if (typeof x.away === 'boolean') crews.away(id, x.away)
          if (typeof x.paused === 'boolean') db.prepare('UPDATE students SET no_matches = ? WHERE id = ?').run(x.paused ? 1 : 0, id)
          if (typeof x.crew === 'string' && !crews.move(cls.id, id, x.crew)) throw new HttpError(404, 'That crew is not there any more')
          return desk()
        }
      }
      if (c === 'studio') {
        if (!d && m === 'GET') return ok({ missions: missionsOf(cls.id, null), week: settingsOf(cls.settings).mission })
        if (!d && m === 'POST') { postMission(cls.id, null, (await readJson(req, 20_000)).mission); return ok() }
        if (d && m === 'DELETE') { db.prepare('DELETE FROM missions WHERE id = ? AND class_id = ?').run(d, cls.id); return ok() }
      }
      if (c === 'students' && !d && m === 'GET') {
        // since: only the students whose work or details changed after that point, and when everyone was last here.
        const since = Number(url.searchParams.get('since')) || 0
        const rows = db.prepare('SELECT * FROM students WHERE class_id = ? AND (rev > ? OR ? = 0) ORDER BY name COLLATE NOCASE, created_at').all(b, since, since) as StudentRow[]
        const seen = db.prepare('SELECT id, last_seen FROM students WHERE class_id = ?').all(b) as { id: string; last_seen: number | null }[]
        return ok({ rev: lastRev, seen: Object.fromEntries(seen.map((x) => [x.id, x.last_seen])), students: rows.map((r) => { const raw = progressOf(r.progress), c = checkedOf(r.checked); return { id: r.id, name: r.name, comeback: r.comeback, family: showFamily(r.family), account: !!r.account, lastSeen: r.last_seen, state: honest(raw, c), checked: Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.s])), marks: r.marks ? JSON.parse(r.marks) : null } }) })
      }
      if (c === 'students' && !d && m === 'POST') {
        // The teacher's own list, typed or pasted. Each student then signs in with their name or a printed card.
        const raw = (await readJson(req)).names, door = classBy('id', cls.id)!
        if (!Array.isArray(raw) || !raw.length || raw.length > 60) throw new HttpError(400, 'Type between 1 and 60 names')
        const added: string[] = [], skipped: { name: string; why: string }[] = []
        for (const r of raw) {
          const name = cleanName(str(r, 60)), show = str(r, 30)
          if (!show) continue
          if (!name) skipped.push({ name: show, why: 'use letters only' })
          else if (named(cls.id, name)) skipped.push({ name, why: 'already in the class. Add the first letter of a surname' })
          else { try { room(door) } catch (e) { if (!added.length) throw e; skipped.push({ name, why: 'no places left' }); continue } addStudent(cls.id, name, null); added.push(name) }
        }
        return ok({ added, skipped })
      }
      if (c === 'students' && d) {
        const s = ownStudent(who, b, d), act = path.split('/')[6]
        if (act === 'family' && m === 'POST') {
          // A new code. The old one, and anyone signed in with it, stops working at once.
          await readJson(req)
          const code = randomCode(8)
          db.prepare('UPDATE students SET family = ?, rev = ? WHERE id = ?').run(code, nextRev(), s.id)
          return ok({ family: showFamily(code) })
        }
        if (act === 'reset' && m === 'POST') {
          // Someone else got in as this student, or their card was lost. Everyone signed in as them is out, and the work stays.
          await readJson(req)
          let back = randomCode(6)
          while (db.prepare('SELECT 1 FROM students WHERE class_id = ? AND comeback = ?').get(b, back)) back = randomCode(6)
          db.prepare('UPDATE students SET comeback = ? WHERE id = ?').run(back, s.id)
          endAllSessions(db, 'student', s.id); live.close(b, s.id); touch(s.id)
          return ok({ comeback: back })
        }
        if (act === 'marks' && m === 'PUT') {
          const x = await readJson(req, 10_000), marks = JSON.stringify(x.marks ?? null)
          if (marks.length > 6000) throw new HttpError(413, 'That comment is too long')
          db.prepare('UPDATE students SET marks = ?, rev = ? WHERE id = ?').run(marks === 'null' ? null : marks, nextRev(), s.id)
          return ok()
        }
        if (act === 'nudge' && m === 'POST') {
          const text = str((await readJson(req)).text, 200)
          if (!text) throw new HttpError(400, 'Write a message')
          db.prepare('UPDATE students SET nudge = ? WHERE id = ?').run(JSON.stringify({ text, t: Date.now() }), s.id)
          return ok()
        }
        if (act === 'export' && m === 'GET') {
          return json(res, 200, { ...copyOf(s, cls.name), marks: s.marks ? JSON.parse(s.marks) : null }, { 'content-disposition': 'attachment; filename="student-data.json"' })
        }
        if (!act && m === 'DELETE') { db.prepare('DELETE FROM students WHERE id = ?').run(s.id); live.close(b, s.id); purgeExpired(db); return ok() }
        if (!act && m === 'PATCH') {
          const name = cleanName((await readJson(req)).name)
          if (!name) throw new HttpError(400, 'Use letters only')
          const same = named(b, name)
          if (same && same.id !== s.id) throw new HttpError(409, `There is already a ${name} in this class. Add the first letter of a surname.`)
          db.prepare('UPDATE students SET name = ?, rev = ? WHERE id = ?').run(name, nextRev(), s.id)
          return ok()
        }
      }
    }

    // ---------- Glow Group ----------
    if (a === 'admin') {
      requireAdmin(who)
      if (!b && m === 'GET')
        return ok({
          address: ip,
          mail: !!cfg.mail, backup: Number((db.prepare("SELECT v FROM meta WHERE k = 'backup'").get() as { v: string } | undefined)?.v ?? 0),
          activity: db.prepare('SELECT at, who, what FROM activity ORDER BY at DESC LIMIT 100').all(),
          crashes: db.prepare('SELECT day, place, message, version, n FROM crashes ORDER BY last DESC LIMIT 40').all(),
          teachers: (db.prepare('SELECT t.*, (SELECT COUNT(*) FROM classes c WHERE c.teacher_id = t.id) AS n FROM teachers t ORDER BY created_at DESC').all() as Record<string, string | number | null>[]).map((t) => ({ id: t.id, name: t.name, email: t.email, status: cfg.adminEmails.includes(String(t.email)) ? 'approved' : t.status, asked: t.asked_school, role: t.asked_role, schoolId: t.school_id, classes: t.n })),
          schools: (db.prepare('SELECT * FROM schools ORDER BY name').all() as { id: string; name: string; seats: number; starts: string; ends: string; workshop: number }[]).map((s) => ({ id: s.id, name: s.name, seats: s.seats, start: s.starts, end: s.ends, workshop: !!s.workshop, used: seatsUsed(s.id), invited: (db.prepare('SELECT email FROM invites WHERE school_id = ? ORDER BY email').all(s.id) as { email: string }[]).map((x) => x.email) })),
          quotes: (db.prepare('SELECT * FROM quotes ORDER BY created_at DESC').all() as Record<string, unknown>[]).map((q) => ({ ...q, workshop: !!q.workshop, created: q.created_at })),
        })
      if (b === 'teachers' && c && m === 'POST') {
        const x = await readJson(req)
        const status = String(x.status)
        if (!['approved', 'denied'].includes(status)) throw new HttpError(400, 'Unknown status')
        const school = str(x.schoolId, 60)
        if (status === 'approved' && !db.prepare('SELECT 1 FROM schools WHERE id = ?').get(school)) throw new HttpError(400, 'Choose a school first')
        if (status === 'approved') db.prepare('UPDATE teachers SET status = ?, school_id = ? WHERE id = ?').run(status, school, c)
        else db.prepare('UPDATE teachers SET status = ? WHERE id = ?').run(status, c)
        const t = db.prepare('SELECT name, email FROM teachers WHERE id = ?').get(c) as { name: string; email: string | null } | undefined
        note(who, `${status === 'approved' ? 'Approved' : 'Refused'} ${t?.email ?? t?.name ?? 'a teacher'}`)
        if (status === 'approved' && t?.email) void mail({ to: [t.email], subject: 'You can start using the Robotics & Coding Academy', text: `Hello ${t.name},\n\nYour account is ready. Sign in with the same account, make a class and hand out the code: ${cfg.publicUrl}/#teacher` })
        return ok()
      }
      if (b === 'teachers' && c && m === 'DELETE') {
        if (who?.kind === 'teacher' && who.id === c) throw new HttpError(400, 'You cannot delete your own account while you are using it')
        const to = url.searchParams.get('to')
        if (to) {
          // Someone is leaving: their classes go to a colleague first.
          const t = db.prepare("SELECT id, email FROM teachers WHERE id = ? AND id <> ? AND status = 'approved'").get(to, c) as { id: string; email: string | null } | undefined
          if (!t) throw new HttpError(400, 'Choose an approved teacher to take the classes')
          db.prepare('DELETE FROM class_teachers WHERE teacher_id = ? AND class_id IN (SELECT id FROM classes WHERE teacher_id = ?)').run(t.id, c)
          const n = db.prepare('UPDATE classes SET teacher_id = ? WHERE teacher_id = ?').run(t.id, c).changes
          note(who, `Passed ${n} classes to ${t.email ?? 'a colleague'}`)
        }
        const held = db.prepare('SELECT id FROM classes WHERE teacher_id = ?').all(c) as { id: string }[]
        note(who, `Deleted the account of ${(db.prepare('SELECT email FROM teachers WHERE id = ?').get(c) as { email: string | null } | undefined)?.email ?? 'a teacher'} and ${held.length} classes`)
        db.prepare('DELETE FROM teachers WHERE id = ?').run(c) // their classes and students go with them
        for (const x of held) live.close(x.id)
        purgeExpired(db)
        return ok()
      }
      if (b === 'schools' && (m === 'POST' || m === 'PATCH')) {
        const x = await readJson(req)
        const name = str(x.name, 80), seats = Math.round(Number(x.seats)), start = str(x.start, 10), end = str(x.end, 10)
        if (!name || !(seats > 0 && seats <= 2000) || !/^\d{4}-\d\d-\d\d$/.test(start) || !/^\d{4}-\d\d-\d\d$/.test(end) || end < start) throw new HttpError(400, 'Check the name, places and dates')
        if (c) db.prepare('UPDATE schools SET name = ?, seats = ?, starts = ?, ends = ?, workshop = ? WHERE id = ?').run(name, seats, start, end, x.workshop ? 1 : 0, c)
        else db.prepare('INSERT INTO schools (id, name, seats, starts, ends, workshop, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(newId(), name, seats, start, end, x.workshop ? 1 : 0, Date.now())
        note(who, `${c ? 'Changed' : 'Added'} the school ${name}: ${seats} places to ${end}`)
        return ok()
      }
      if (b === 'invites' && c && m === 'PUT') {
        // Teachers we are expecting at this school. They skip the wait when they first sign in with this address.
        if (!db.prepare('SELECT 1 FROM schools WHERE id = ?').get(c)) throw new HttpError(404, 'School not found')
        const list = [...new Set(String((await readJson(req)).emails ?? '').toLowerCase().split(/[\s,;]+/).filter(Boolean))]
        const wrong = list.find((x) => x.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))
        if (wrong) throw new HttpError(400, `${wrong.slice(0, 60)} is not an email address`)
        if (list.length > 100) throw new HttpError(400, 'That is more than 100 addresses')
        db.prepare('DELETE FROM invites WHERE school_id = ?').run(c)
        for (const x of list) {
          const t = db.prepare("SELECT id FROM teachers WHERE email = ? AND status = 'pending'").get(x) as { id: string } | undefined
          if (t) db.prepare("UPDATE teachers SET status = 'approved', school_id = ? WHERE id = ?").run(c, t.id)
          else db.prepare('INSERT OR REPLACE INTO invites (email, school_id, created_at) VALUES (?, ?, ?)').run(x, c, Date.now())
        }
        return ok()
      }
      if (b === 'quotes' && c && m === 'DELETE') { db.prepare('DELETE FROM quotes WHERE id = ?').run(c); note(who, 'Cleared an invoice request'); return ok() }
    }
    throw new HttpError(404, 'Not found')
  }

  async function auth(req: IncomingMessage, res: ServerResponse, path: string, url: URL) {
    const [, , p, step] = path.split('/')
    if (p !== 'google' && p !== 'microsoft') throw new HttpError(404, 'Not found')
    let as: 'teacher' | 'student' = url.searchParams.get('as') === 'student' ? 'student' : 'teacher'
    const back = (msg: string) => redirect(res, `/?signin_error=${encodeURIComponent(msg)}#${as === 'student' ? 'join' : 'teacher'}`)
    try {
      if (!signInLimit(clientIp(req, cfg.proxies, cfg.ipHeader))) return back('Too many tries from here. Wait a few minutes.')
      if (step === 'start') {
        const code = normaliseCode(url.searchParams.get('code'))
        if (as === 'student' && !classBy('code', code)) return back("That class code doesn't match a class. Check it with your teacher.")
        const s = startSignIn(db, cfg, p, as === 'student' ? { as, code, own: url.searchParams.get('own') === '1' } : { as, remember: url.searchParams.get('remember') === '1' })
        return redirect(res, s.url, { 'set-cookie': setCookie(STATE_COOKIE, s.state, { maxAge: 900, secure }) })
      }
      if (step === 'callback') {
        const kept = db.prepare('SELECT intent FROM oauth_states WHERE state = ?').get(url.searchParams.get('state') ?? '') as { intent: string | null } | undefined
        if (kept?.intent && JSON.parse(kept.intent).as === 'student') as = 'student'
        if (url.searchParams.get('error')) return back('Sign-in was cancelled.')
        const r = await finishSignIn(db, cfg, p, url.searchParams.get('code') ?? '', url.searchParams.get('state') ?? '', cookies(req)[STATE_COOKIE], fetchImpl)
        const id = r.as === 'student' ? enrolAccount(r.code, r) : r.id
        endSession(db, req)
        return redirect(res, r.as === 'student' ? '/#home' : '/#teacher', { 'set-cookie': [signedIn(r.as, id, r.as === 'student' ? (r.own ? FULL : SHARED_TTL) : r.remember ? FULL : DAY_TTL), setCookie(STATE_COOKIE, '', { maxAge: 0, secure })] })
      }
    } catch (e) {
      if (!(e instanceof HttpError)) console.error('sign-in', (e as Error).message)
      return back(e instanceof HttpError ? e.message : 'Sign-in failed. Please try again.')
    }
    throw new HttpError(404, 'Not found')
  }

  const root = resolve(cfg.staticDir)
  const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4' }
  const marks = new Map<string, string>()
  async function serveStatic(req: IncomingMessage, res: ServerResponse, path: string) {
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Not allowed')
    let clean: string
    try { clean = decodeURIComponent(path) } catch { throw new HttpError(400, 'Bad address') }
    let file = resolve(join(root, clean))
    if (clean.includes('\0') || (file !== root && !file.startsWith(root + sep))) throw new HttpError(403, 'Forbidden')
    const isFile = await stat(file).then((s) => s.isFile(), () => false)
    if (!isFile) {
      if (clean === '/robots.txt' || clean === '/sitemap.xml') { res.writeHead(200, { 'content-type': clean.endsWith('xml') ? 'application/xml' : 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' }); return void res.end(clean.endsWith('xml') ? sitemap(cfg.publicUrl) : robots(cfg.publicUrl)) }
      if (extname(file)) throw new HttpError(404, 'Not found')
      file = join(root, 'index.html')
    }
    // The pages a search engine or a shared link should find: each has its own title, words and picture.
    if (file === join(root, 'index.html')) {
      const text = await readFile(file, 'utf8').catch(() => { throw new HttpError(404, 'Build the site first: npm run build') }), out = Buffer.from(pageFor(text, clean, cfg.publicUrl))
      const tag = `"${createHash('sha256').update(out).digest('base64url').slice(0, 20)}"`
      if (req.headers['if-none-match'] === tag) { res.writeHead(304, { etag: tag, 'cache-control': 'no-cache' }); return void res.end() }
      res.writeHead(200, { 'content-type': TYPES['.html'], etag: tag, 'cache-control': 'no-cache' })
      return void res.end(req.method === 'HEAD' ? undefined : out)
    }
    // The build makes a small .br copy of each text file, because school Wi-Fi is slow.
    const br = String(req.headers['accept-encoding'] ?? '').includes('br') ? await readFile(`${file}.br`).catch(() => null) : null
    const body = br ?? (await readFile(file).catch(() => { throw new HttpError(404, 'Build the site first: npm run build') }))
    // Safari plays a video only from a server that can send part of a file.
    const part = extname(file) === '.mp4' ? /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? '')) : null
    if (part && (part[1] || part[2])) {
      const from = part[1] ? +part[1] : Math.max(0, body.length - +part[2]), to = part[1] && part[2] ? Math.min(+part[2], body.length - 1) : body.length - 1
      if (from > to) { res.writeHead(416, { 'content-range': `bytes */${body.length}` }); return void res.end() }
      res.writeHead(206, { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${to}/${body.length}`, 'content-length': to - from + 1, 'cache-control': 'public, max-age=3600' })
      return void res.end(req.method === 'HEAD' ? undefined : body.subarray(from, to + 1))
    }
    // A mark for each file, so a tablet that already has it is told so and downloads nothing.
    const at = await stat(file), id = `${file}:${at.size}:${at.mtimeMs}:${br ? 'br' : ''}`, tag = marks.get(id) ?? `"${createHash('sha256').update(body).digest('base64url').slice(0, 20)}"`
    marks.set(id, tag)
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, { etag: tag, vary: 'accept-encoding' }); return void res.end() }
    res.writeHead(200, { etag: tag, ...(extname(file) === '.mp4' ? { 'accept-ranges': 'bytes', 'content-length': body.length } : {}), 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', vary: 'accept-encoding', ...(br ? { 'content-encoding': 'br' } : {}), 'cache-control': clean.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : file.endsWith('.html') || file.endsWith('sw.js') ? 'no-cache' : 'public, max-age=3600' })
    res.end(req.method === 'HEAD' ? undefined : body)
  }

  const csp = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
  const server = createServer(async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff')
    res.setHeader('referrer-policy', 'same-origin')
    res.setHeader('permissions-policy', 'camera=(), microphone=(self), geolocation=()')
    res.setHeader('content-security-policy', csp)
    if (secure) res.setHeader('strict-transport-security', 'max-age=31536000')
    try {
      const url = new URL(req.url ?? '/', 'http://x')
      if (url.pathname.startsWith('/api/')) return await api(req, res, url.pathname, url)
      if (url.pathname.startsWith('/auth/')) return await auth(req, res, url.pathname, url)
      return await serveStatic(req, res, url.pathname)
    } catch (e) {
      if (res.headersSent) return void res.end()
      if (e instanceof HttpError) return json(res, e.status, { error: e.message })
      console.error(e)
      return json(res, 500, { error: 'Something went wrong. Please try again.' })
    }
  })
  purgeExpired(db)
  setInterval(() => purgeExpired(db), 6 * 3_600_000).unref()
  return server
}

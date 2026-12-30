import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { goodDate } from '../content/calendar.ts'
import { BADGES, gradeOf, moduleDone, rankOf, totalXp } from '../content/game.ts'
import { leagueMission, validWeek, weekOf } from '../content/daily.ts'
import { MODULES, stageKey } from '../content/modules.ts'
import { quote } from '../content/pricing.ts'
import { judgeRun, stopEarly } from '../engine/judge.ts'
import { countBlocks, fitsBlocks, validProgram } from '../engine/program.ts'
import { cleanProgress, emptyProgress, mergeProgress, type Progress } from '../engine/progress.ts'
import { toPython } from '../engine/python.ts'
import { runAll } from '../engine/sim.ts'
import type { Config } from './config.ts'
import { purgeExpired, retainUntil, type Db } from './db.ts'
import { clientIp, cookies, HttpError, json, limiter, readJson, redirect, setCookie, str } from './http.ts'
import { createSession, endSession, extendSession, finishSignIn, newId, normaliseCode, randomCode, requireAdmin, requireStudent, requireTeacher, SESSION_COOKIE, STATE_COOKIE, startSignIn, upsertTeacher, whoami, type Who } from './auth.ts'
import { cleanMission, problem, solved } from '../content/studio.ts'
import { liveRooms } from './live.ts'
import { cleanName, nameAllowed, textAllowed } from './names.ts'

/** families: parents may sign in with a code. start and days: the timetable, which gives each lesson a date. */
type Settings = { league: boolean; pace: 'together' | 'own'; open: number; families: boolean; start: string; days: number[] }
const DEFAULTS: Settings = { league: true, pace: 'together', open: 0, families: false, start: '', days: [] }
const REACTIONS = ['clever', 'fast', 'clean']
const MAX_PROGRESS = 400_000
type ClassRow = { id: string; name: string; code: string; settings: string; retain_until: string; n?: number }
type StudentRow = { family: string | null; account: string | null; id: string; class_id: string; name: string; comeback: string; progress: string | null; last_seen: number | null; nudge: string | null; created_at: number }

const settingsOf = (s: string): Settings => ({ ...DEFAULTS, ...(JSON.parse(s) as Partial<Settings>) })
const classOut = (c: ClassRow) => ({ id: c.id, name: c.name, code: `GLOW-${c.code}`, settings: settingsOf(c.settings), retainUntil: c.retain_until, students: c.n ?? 0 })
const progressOf = (s: string | null): Progress => (s ? cleanProgress(JSON.parse(s)) : emptyProgress())
function changeSettings(s: Settings, x: unknown): Settings {
  const n = (x && typeof x === 'object' ? x : {}) as Partial<Settings>, out = { ...s }
  if (typeof n.league === 'boolean') out.league = n.league
  if (typeof n.families === 'boolean') out.families = n.families
  if (n.pace === 'together' || n.pace === 'own') out.pace = n.pace
  if (Number.isInteger(n.open) && n.open! >= 0 && n.open! < MODULES.length) out.open = n.open!
  if (n.start === '' || goodDate(n.start)) out.start = n.start
  if (Array.isArray(n.days)) out.days = [1, 2, 3, 4, 5].filter((d) => n.days!.includes(d))
  return out
}
/** What a parent sees: where their teenager is in the course. Never anything they wrote, how many tries it took, or other students. */
function familyView(r: { id: string; name: string; class: string; settings: string; progress: string | null }) {
  const p = progressOf(r.progress), s = settingsOf(r.settings), done = MODULES.filter((m) => moduleDone(p, m.id))
  return {
    id: r.id, name: r.name, class: r.class, done: done.map((m) => m.id), rank: rankOf(totalXp(p)).name, badges: BADGES.filter((b) => b.have(p)).map((b) => b.id), grades: Object.fromEntries(BADGES.map((b) => [b.id, gradeOf(b, p)] as const).filter(([, g]) => g)),
    drives: Object.entries(p.drives).filter(([k]) => !k.includes(':')).map(([kind, time]) => ({ kind, time })), start: s.start, days: s.days,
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
  const joinLimit = limiter(600, 10 * 60_000), classLimit = limiter(150, 10 * 60_000), badCode = limiter(60, 10 * 60_000), pairLimit = limiter(10, 10 * 60_000)
  const leagueLimit = limiter(12, 60_000), quoteLimit = limiter(5, 60 * 60_000), signInLimit = limiter(60, 10 * 60_000), saveLimit = limiter(120, 60_000), postLimit = limiter(10, 10 * 60_000)
  const cookie = (sid: string) => setCookie(SESSION_COOKIE, sid, { maxAge: cfg.sessionDays * 86_400, secure })

  const live = liveRooms((id) => (db.prepare('SELECT progress FROM students WHERE class_id = ?').all(id) as { progress: string | null }[]).map((x) => progressOf(x.progress)), {
    load: (id) => { const r = db.prepare('SELECT live, until FROM live_lessons WHERE class_id = ?').get(id) as { live: string; until: number } | undefined; return r ? { live: JSON.parse(r.live), until: r.until } : null },
    save: (id, x, until) => {
      if (x) db.prepare('INSERT INTO live_lessons (class_id, live, until) VALUES (?, ?, ?) ON CONFLICT (class_id) DO UPDATE SET live = excluded.live, until = excluded.until').run(id, JSON.stringify(x), until)
      else db.prepare('DELETE FROM live_lessons WHERE class_id = ?').run(id)
    },
  })
  const voteLimit = limiter(30, 60_000)

  function ownClass(who: Who | null, id: string) {
    const t = requireTeacher(who)
    const c = db.prepare('SELECT c.*, (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS n FROM classes c WHERE c.id = ? AND c.teacher_id = ?').get(id, t.id) as ClassRow | undefined
    if (!c) throw new HttpError(404, 'Class not found')
    return c
  }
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
  const save = (id: string, p: Progress) => db.prepare('UPDATE students SET progress = ?, last_seen = ? WHERE id = ?').run(JSON.stringify(p), Date.now(), id)
  const loadProgress = (id: string) => progressOf((db.prepare('SELECT progress FROM students WHERE id = ?').get(id) as { progress: string | null }).progress)

  type Door = { id: string; name: string; school_id: string | null; status: string; email: string | null }
  const classBy = (where: 'code' | 'id', v: string) => db.prepare(`SELECT c.id, c.name, t.school_id, t.status, t.email FROM classes c JOIN teachers t ON t.id = c.teacher_id WHERE c.${where} = ?`).get(v) as Door | undefined
  /** Is there a place for one more? */
  function room(c: Door) {
    if (c.status !== 'approved' && !cfg.adminEmails.includes(c.email ?? '')) throw new HttpError(403, 'This class is closed. Tell your teacher.')
    const l = licence(c.school_id)
    if (l && !l.live) throw new HttpError(403, "Your school's access has ended or not started yet. Tell your teacher.")
    if (l && seatsUsed(l.id) >= l.seats) throw new HttpError(403, 'Every place your school has is taken. Tell your teacher.')
    if ((db.prepare('SELECT COUNT(*) AS n FROM students WHERE class_id = ?').get(c.id) as { n: number }).n >= 60) throw new HttpError(403, 'This class is full. Tell your teacher.')
  }
  const named = (classId: string, name: string) => (db.prepare('SELECT * FROM students WHERE class_id = ?').all(classId) as StudentRow[]).find((s) => s.name.toLocaleLowerCase('en-IE') === name.toLocaleLowerCase('en-IE'))
  /** `seen` is empty for a student the teacher has added who has not signed in yet. */
  function addStudent(classId: string, name: string, seen: number | null, account: string | null = null) {
    const id = newId()
    db.prepare('INSERT INTO students (id, class_id, name, comeback, family, account, last_seen, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, classId, name, randomCode(6), randomCode(8), account, seen, Date.now())
    return id
  }
  /** Someone on the teacher's list signs in for the first time. */
  const waiting = (s: StudentRow | undefined) => !!s && s.last_seen === null && s.account === null

  function enrol(code: string, rawName: unknown, comeback: unknown) {
    const c = classBy('code', code)
    if (!c || code.length < 4) return null
    if (!classLimit(c.id)) throw new HttpError(429, 'Too many people are joining this class at once. Wait a few minutes.')
    const back = String(comeback ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (back) {
      const s = db.prepare('SELECT id FROM students WHERE class_id = ? AND comeback = ?').get(c.id, back) as { id: string } | undefined
      if (s) db.prepare('UPDATE students SET last_seen = ? WHERE id = ?').run(Date.now(), s.id)
      return s?.id ?? null
    }
    const name = cleanName(rawName)
    if (!name) throw new HttpError(400, 'Type your first name, using letters only')
    if (!nameAllowed(name)) throw new HttpError(400, 'Choose a different name')
    const same = named(c.id, name)
    if (waiting(same)) { db.prepare('UPDATE students SET last_seen = ? WHERE id = ?').run(Date.now(), same!.id); return same!.id }
    // Almost always the same person on a new device. A second record would split their work in two.
    if (same) throw new HttpError(409, `There is already a ${name} in this class. If that is you, use your comeback code. If not, add the first letter of your surname.`)
    room(c)
    return addStudent(c.id, name, Date.now())
  }
  /** A student with a school Google or Microsoft account. */
  function enrolAccount(code: string, x: { account: string; first: string; initial: string }) {
    const c = classBy('code', code)
    if (!c) throw new HttpError(404, 'That class no longer exists. Check the code with your teacher.')
    const old = db.prepare('SELECT id FROM students WHERE class_id = ? AND account = ?').get(c.id, x.account) as { id: string } | undefined
    if (old) return old.id
    const first = cleanName(cleanName(x.first).split(' ')[0]) || 'Student', long = cleanName(`${first} ${x.initial}`)
    for (const n of [first, long]) {
      const s = named(c.id, n)
      if (waiting(s)) { db.prepare('UPDATE students SET account = ?, last_seen = ? WHERE id = ?').run(x.account, Date.now(), s!.id); return s!.id }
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
    const r = c.length === 8 ? (db.prepare('SELECT s.id, s.name, s.progress, c.name AS class, c.settings FROM students s JOIN classes c ON c.id = s.class_id WHERE s.family = ?').get(c) as { id: string; name: string; progress: string | null; class: string; settings: string } | undefined) : undefined
    return r && settingsOf(r.settings).families ? [r] : []
  })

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
    const who = whoami(db, cfg, req)
    const [, , a, b, c, d] = path.split('/')
    const ok = (x: unknown = { ok: true }) => json(res, 200, x)

    if (path === '/api/health') return ok()
    if (path === '/api/class' && m === 'POST') {
      // The class's name, so a student can see they have the right one before typing anything else
      if (!joinLimit(ip)) throw new HttpError(429, 'Too many tries from here. Wait a few minutes.')
      const code = normaliseCode((await readJson(req)).code), k = code.length >= 4 ? classBy('code', code) : undefined
      if (!k) {
        if (!badCode(ip)) throw new HttpError(429, 'Too many wrong codes from here. Wait a few minutes.')
        throw new HttpError(404, "That class code doesn't match a class. Check it with your teacher.")
      }
      return ok({ name: k.name })
    }
    if (path === '/api/family') {
      if (m === 'POST') {
        if (!joinLimit(ip)) throw new HttpError(429, 'Too many tries from here. Wait a few minutes.')
        const code = normaliseFamily((await readJson(req)).code)
        if (!kidsOf([code]).length) {
          if (!badCode(ip)) throw new HttpError(429, 'Too many wrong codes from here. Wait a few minutes.')
          throw new HttpError(404, "That code didn't work. Check it against the card, or ask the teacher if family sign-in is switched on.")
        }
        const codes = [...new Set([...(who?.kind === 'family' ? who.codes : []), code])].slice(-6)
        endSession(db, req)
        return json(res, 200, { ok: true }, { 'set-cookie': cookie(createSession(db, cfg, 'family', codes.join(','))) })
      }
      if (who?.kind !== 'family') throw new HttpError(401, 'Sign in with the code from school first')
      return ok({ kids: kidsOf(who.codes).map(familyView) })
    }
    if (path === '/api/config') return ok({ google: !!cfg.google, microsoft: !!cfg.microsoft, devLogin: cfg.devLogin })
    if (path === '/api/me') {
      if (!who) return ok({ user: null })
      const more = extendSession(db, cfg, req)
      if (more) res.setHeader('set-cookie', cookie(more))
      if (who.kind === 'teacher') return ok({ user: { kind: 'teacher', id: who.id, name: who.name, email: who.email, status: who.status, admin: who.admin, school: who.school } })
      if (who.kind === 'family') return ok({ user: { kind: 'family' } })
      db.prepare('UPDATE students SET last_seen = ? WHERE id = ?').run(Date.now(), who.id)
      const r = db.prepare('SELECT s.comeback, s.family, s.nudge, c.name, c.settings FROM students s JOIN classes c ON c.id = s.class_id WHERE s.id = ?').get(who.id) as { comeback: string; family: string | null; nudge: string | null; name: string; settings: string }
      const s = settingsOf(r.settings)
      return ok({ user: who, class: { name: r.name, settings: s }, comeback: r.comeback, family: s.families ? showFamily(r.family) : null, nudge: r.nudge ? JSON.parse(r.nudge) : null })
    }
    if (path === '/api/logout' && m === 'POST') {
      await readJson(req)
      endSession(db, req)
      return json(res, 200, { ok: true }, { 'set-cookie': setCookie(SESSION_COOKIE, '', { maxAge: 0, secure }) })
    }
    if (path === '/api/join' && m === 'POST') {
      if (!joinLimit(ip)) throw new HttpError(429, 'Too many tries from here. Wait a few minutes.')
      const x = await readJson(req)
      const id = enrol(normaliseCode(x.code), x.name, x.comeback)
      if (!id) {
        if (!badCode(ip)) throw new HttpError(429, 'Too many wrong codes from here. Wait a few minutes.')
        throw new HttpError(404, x.comeback ? "That class code and comeback code don't match. Your teacher can look yours up." : "That class code doesn't match a class. Check it with your teacher.")
      }
      endSession(db, req)
      return json(res, 200, { ok: true }, { 'set-cookie': cookie(createSession(db, cfg, 'student', id)) })
    }
    if (path === '/api/dev/teacher' && m === 'POST') {
      if (!cfg.devLogin) throw new HttpError(404, 'Not found')
      const x = await readJson(req)
      const email = str(x.email, 120).toLowerCase() || 'teacher@example.ie'
      const id = upsertTeacher(db, 'dev', email, email, str(x.name, 60) || 'Test Teacher')
      return json(res, 200, { ok: true }, { 'set-cookie': cookie(createSession(db, cfg, 'teacher', id)) })
    }
    if (path === '/api/quote' && m === 'POST') {
      if (!quoteLimit(ip)) throw new HttpError(429, 'Too many requests from here. Try again later.')
      const x = await readJson(req)
      const school = str(x.school, 80), contact = str(x.contact, 60), email = str(x.email, 120)
      if (!school || !contact || !/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Fill in the school, your name and an email address')
      const q = quote(Number(x.students), x.workshop === true)
      db.prepare('INSERT INTO quotes (id, school, contact, email, students, workshop, total, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(newId(), school, contact, email, q.n, x.workshop === true ? 1 : 0, q.total, str(x.note, 600), Date.now())
      return ok()
    }
    if (path === '/api/access' && m === 'POST') {
      if (who?.kind !== 'teacher') throw new HttpError(401, 'Sign in first')
      const x = await readJson(req)
      const school = str(x.school, 80), role = str(x.role, 60)
      if (!school || !role) throw new HttpError(400, 'Fill in your school and role')
      db.prepare("UPDATE teachers SET asked_school = ?, asked_role = ? WHERE id = ? AND status = 'pending'").run(school, role, who.id)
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
        const after = mergeProgress(before, cleanProgress(x.state))
        if (JSON.stringify(after).length > MAX_PROGRESS) throw new HttpError(413, 'That is too large to save')
        save(s.id, after)
        live.tally(s.classId)
        const partner = String(x.partner ?? '')
        if (partner) {
          const p = db.prepare('SELECT id FROM students WHERE class_id = ? AND comeback = ? AND id <> ?').get(s.classId, partner, s.id) as { id: string } | undefined
          if (p) save(p.id, mergeProgress(loadProgress(p.id), newWork(before, after)))
        }
        return ok({ state: after })
      }
    }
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
      return ok({ passed, goal: Math.max(10, rows.length * 12), students: rows.length })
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
      if (!b && m === 'GET') return ok({ missions: missionsOf(s.classId, s.id) })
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
      const cls = db.prepare('SELECT settings FROM classes WHERE id = ?').get(s.classId) as { settings: string }
      if (!settingsOf(cls.settings).league) throw new HttpError(403, 'Your teacher has switched the league off')
      if (!b && m === 'GET') {
        const week = url.searchParams.get('week')
        if (!validWeek(week)) throw new HttpError(400, 'Bad week')
        const rows = db.prepare('SELECT l.id, l.student_id, l.time, l.blocks, l.bumps, s.name FROM league l JOIN students s ON s.id = l.student_id WHERE l.class_id = ? AND l.week = ?').all(s.classId, week) as { id: string; student_id: string; time: number; blocks: number; bumps: number; name: string }[]
        const people = [...new Set(rows.map((r) => r.student_id))]
        const re = db.prepare('SELECT r.entry_id, r.student_id, r.kind FROM reactions r JOIN league l ON l.id = r.entry_id WHERE l.class_id = ? AND l.week = ?').all(s.classId, week) as { entry_id: string; student_id: string; kind: string }[]
        return ok({ rows: rows.map((r) => {
          const mine = re.filter((x) => x.entry_id === r.id), reacts: Record<string, number> = {}
          for (const x of mine) reacts[x.kind] = (reacts[x.kind] ?? 0) + 1
          return { id: r.id, who: people.indexOf(r.student_id), name: r.name, time: r.time, blocks: r.blocks, bumps: r.bumps, me: r.student_id === s.id, reacts, mine: mine.find((x) => x.student_id === s.id)?.kind ?? null }
        }) })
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
        // Keep only the runs that hold one of this student's three bests.
        const all = db.prepare('SELECT id, time, blocks, bumps FROM league WHERE student_id = ? AND week = ? ORDER BY created_at').all(s.id, weekOf()) as { id: string; time: number; blocks: number; bumps: number }[]
        const top = (l: typeof all, f: (p: (typeof all)[0], q: (typeof all)[0]) => number) => [...l].sort(f)[0]?.id
        const keep = new Set([top(all, (p, q) => p.time - q.time), top(all, (p, q) => p.blocks - q.blocks || p.time - q.time), top(all.filter((r) => !r.bumps), (p, q) => p.time - q.time)])
        for (const r of all) if (!keep.has(r.id)) db.prepare('DELETE FROM league WHERE id = ?').run(r.id)
        return ok({ ok: true, time, blocks: countBlocks(x.program), bumps })
      }
      const entry = (id: unknown) => {
        const e = db.prepare('SELECT id, student_id, program FROM league WHERE id = ? AND class_id = ?').get(String(id ?? ''), s.classId) as { id: string; student_id: string; program: string } | undefined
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

    // ---------- teacher ----------
    if (path === '/api/classes') {
      const t = requireTeacher(who)
      if (m === 'GET') return ok({ classes: (db.prepare('SELECT c.*, (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS n FROM classes c WHERE teacher_id = ? ORDER BY created_at').all(t.id) as ClassRow[]).map(classOut) })
      if (m === 'POST') {
        const x = await readJson(req), name = str(x.name, 40)
        if (!name) throw new HttpError(400, 'Give the class a name')
        const l = licence(t.schoolId)
        if (!t.admin && !l) throw new HttpError(403, 'Your school is not set up yet. Contact Glow Group.')
        if (l && !l.live) throw new HttpError(403, "Your school's licence is not active. Contact Glow Group.")
        if ((db.prepare('SELECT COUNT(*) AS n FROM classes WHERE teacher_id = ?').get(t.id) as { n: number }).n >= 20) throw new HttpError(403, 'You have 20 classes, which is the most. Delete one first.')
        const id = newId()
        let code = randomCode(5)
        while (db.prepare('SELECT 1 FROM classes WHERE code = ?').get(code)) code = randomCode(5)
        db.prepare('INSERT INTO classes (id, teacher_id, name, code, settings, retain_until, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, t.id, name, code, JSON.stringify(changeSettings(DEFAULTS, x.settings)), retainUntil(), Date.now())
        return json(res, 201, { class: classOut(ownClass(who, id)) })
      }
    }
    if (a === 'classes' && b) {
      const cls = ownClass(who, b)
      if (!c) {
        if (m === 'GET') return ok({ class: classOut(cls) })
        if (m === 'DELETE') { db.prepare('DELETE FROM classes WHERE id = ?').run(cls.id); live.close(cls.id); purgeExpired(db); return ok() }
        if (m === 'PATCH') {
          const x = await readJson(req)
          const s = changeSettings(settingsOf(cls.settings), x.settings)
          db.prepare('UPDATE classes SET name = ?, settings = ? WHERE id = ?').run(str(x.name, 40) || cls.name, JSON.stringify(s), cls.id)
          return ok({ class: classOut(ownClass(who, b)) })
        }
      }
      if (c === 'live' && !d) {
        if (m === 'GET') return live.open(req, res, cls.id, null)
        if (m === 'PUT') { live.set(cls.id, (await readJson(req)).live); return ok() }
      }
      if (c === 'studio') {
        if (!d && m === 'GET') return ok({ missions: missionsOf(cls.id, null) })
        if (!d && m === 'POST') { postMission(cls.id, null, (await readJson(req, 20_000)).mission); return ok() }
        if (d && m === 'DELETE') { db.prepare('DELETE FROM missions WHERE id = ? AND class_id = ?').run(d, cls.id); return ok() }
      }
      if (c === 'students' && !d && m === 'GET') {
        const rows = db.prepare('SELECT * FROM students WHERE class_id = ? ORDER BY name COLLATE NOCASE, created_at').all(b) as StudentRow[]
        return ok({ students: rows.map((r) => ({ id: r.id, name: r.name, comeback: r.comeback, family: showFamily(r.family), account: !!r.account, lastSeen: r.last_seen, state: progressOf(r.progress) })) })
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
          db.prepare('UPDATE students SET family = ? WHERE id = ?').run(code, s.id)
          return ok({ family: showFamily(code) })
        }
        if (act === 'nudge' && m === 'POST') {
          const text = str((await readJson(req)).text, 200)
          if (!text) throw new HttpError(400, 'Write a message')
          db.prepare('UPDATE students SET nudge = ? WHERE id = ?').run(JSON.stringify({ text, t: Date.now() }), s.id)
          return ok()
        }
        if (act === 'export' && m === 'GET') {
          const league = db.prepare('SELECT week, time, blocks, bumps, program, created_at FROM league WHERE student_id = ?').all(s.id) as { program: string }[]
          return json(res, 200, { exportedAt: new Date().toISOString(), name: s.name, class: cls.name, comebackCode: s.comeback, familyCode: showFamily(s.family), schoolAccountLinked: !!s.account, joined: new Date(s.created_at).toISOString(), lastSeen: s.last_seen && new Date(s.last_seen).toISOString(), message: s.nudge ? JSON.parse(s.nudge) : null, progress: progressOf(s.progress), league: league.map((l) => ({ ...l, program: toPython(JSON.parse(l.program)).text })), missions: (db.prepare('SELECT mission FROM missions WHERE student_id = ?').all(s.id) as { mission: string }[]).map((r) => JSON.parse(r.mission)) }, { 'content-disposition': 'attachment; filename="student-data.json"' })
        }
        if (!act && m === 'DELETE') { db.prepare('DELETE FROM students WHERE id = ?').run(s.id); live.close(b, s.id); purgeExpired(db); return ok() }
        if (!act && m === 'PATCH') {
          const name = cleanName((await readJson(req)).name)
          if (!name) throw new HttpError(400, 'Use letters only')
          const same = named(b, name)
          if (same && same.id !== s.id) throw new HttpError(409, `There is already a ${name} in this class. Add the first letter of a surname.`)
          db.prepare('UPDATE students SET name = ? WHERE id = ?').run(name, s.id)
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
        return ok()
      }
      if (b === 'teachers' && c && m === 'DELETE') {
        if (who?.kind === 'teacher' && who.id === c) throw new HttpError(400, 'You cannot delete your own account while you are using it')
        const held = db.prepare('SELECT id FROM classes WHERE teacher_id = ?').all(c) as { id: string }[]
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
      if (b === 'quotes' && c && m === 'DELETE') { db.prepare('DELETE FROM quotes WHERE id = ?').run(c); return ok() }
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
        const s = startSignIn(db, cfg, p, as === 'student' ? { as, code } : { as })
        return redirect(res, s.url, { 'set-cookie': setCookie(STATE_COOKIE, s.state, { maxAge: 900, secure }) })
      }
      if (step === 'callback') {
        const kept = db.prepare('SELECT intent FROM oauth_states WHERE state = ?').get(url.searchParams.get('state') ?? '') as { intent: string | null } | undefined
        if (kept?.intent && JSON.parse(kept.intent).as === 'student') as = 'student'
        if (url.searchParams.get('error')) return back('Sign-in was cancelled.')
        const r = await finishSignIn(db, cfg, p, url.searchParams.get('code') ?? '', url.searchParams.get('state') ?? '', cookies(req)[STATE_COOKIE], fetchImpl)
        const id = r.as === 'student' ? enrolAccount(r.code, r) : r.id
        endSession(db, req)
        return redirect(res, r.as === 'student' ? '/#home' : '/#teacher', { 'set-cookie': [cookie(createSession(db, cfg, r.as, id)), setCookie(STATE_COOKIE, '', { maxAge: 0, secure })] })
      }
    } catch (e) {
      if (!(e instanceof HttpError)) console.error('sign-in', (e as Error).message)
      return back(e instanceof HttpError ? e.message : 'Sign-in failed. Please try again.')
    }
    throw new HttpError(404, 'Not found')
  }

  const root = resolve(cfg.staticDir)
  const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.mp4': 'video/mp4' }
  async function serveStatic(req: IncomingMessage, res: ServerResponse, path: string) {
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Not allowed')
    let clean: string
    try { clean = decodeURIComponent(path) } catch { throw new HttpError(400, 'Bad address') }
    let file = resolve(join(root, clean))
    if (clean.includes('\0') || (file !== root && !file.startsWith(root + sep))) throw new HttpError(403, 'Forbidden')
    const isFile = await stat(file).then((s) => s.isFile(), () => false)
    if (!isFile) {
      if (extname(file)) throw new HttpError(404, 'Not found')
      file = join(root, 'index.html')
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
    res.writeHead(200, { ...(extname(file) === '.mp4' ? { 'accept-ranges': 'bytes', 'content-length': body.length } : {}), 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', vary: 'accept-encoding', ...(br ? { 'content-encoding': 'br' } : {}), 'cache-control': clean.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : file.endsWith('.html') || file.endsWith('sw.js') ? 'no-cache' : 'public, max-age=3600' })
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

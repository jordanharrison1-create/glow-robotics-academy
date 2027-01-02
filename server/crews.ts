import { randomInt } from 'node:crypto'
import { addWeeks, average, BLOCK, count, CREW_NAMES, finished, mix, weekIn, type CrewRow, type CrewsDesk, type CrewsView, type Got } from '../content/crews.ts'
import { weekOf } from '../content/daily.ts'
import type { Progress } from '../engine/progress.ts'
import { newId } from './auth.ts'
import type { Checked } from './check.ts'
import type { Db } from './db.ts'

// Crews: who is in which, and what each has scored. The three points are worked out here, from results the
// server has run for itself, so nothing a browser says can add one.

type Person = { id: string; name: string; no_matches: number; created_at: number }
type Crew = { id: string; name: string; start: string }
const DAY = 864e5

/** Notes a mission improved on, so that beating yourself counts this week. It only scores once our own run has passed it. */
export function noteBeats(db: Db, id: string, before: Progress, after: Progress) {
  for (const [k, b] of Object.entries(after.best)) {
    const o = before.best[k]
    if (o && o.py !== b.py && !k.startsWith('league') && (b.stars > o.stars || (b.stars === o.stars && (b.time < o.time - 0.05 || b.blocks < o.blocks)))) db.prepare('INSERT OR IGNORE INTO beats (student_id, week, level) VALUES (?, ?, ?)').run(id, weekOf(), k)
  }
}

export function crewRooms(db: Db, standing: (id: string) => { p: Progress; c: Checked }) {
  const people = (cls: string) => db.prepare('SELECT id, name, no_matches, created_at FROM students WHERE class_id = ? ORDER BY name COLLATE NOCASE').all(cls) as Person[]
  const latest = (cls: string) => db.prepare('SELECT * FROM crews WHERE class_id = ? AND start = (SELECT MAX(start) FROM crews WHERE class_id = ?) ORDER BY name').all(cls, cls) as Crew[]
  const inCrew = (id: string) => (db.prepare('SELECT student_id AS s FROM crew_members WHERE crew_id = ?').all(id) as { s: string }[]).map((x) => x.s)

  /** New crews from this week, in place of the old ones. */
  function shuffle(cls: string) {
    const ids = people(cls).map((p) => p.id), week = weekOf()
    const before = latest(cls).map((c) => inCrew(c.id)), groups = mix(ids, before, randomInt(1, 1e9)), names = [...CREW_NAMES]
    db.exec('BEGIN')
    try {
      db.prepare('DELETE FROM crews WHERE class_id = ?').run(cls)
      for (const g of groups) {
        const id = newId()
        db.prepare('INSERT INTO crews (id, class_id, start, name) VALUES (?, ?, ?, ?)').run(id, cls, week, names.splice(randomInt(names.length), 1)[0])
        for (const s of g) db.prepare('INSERT INTO crew_members (crew_id, student_id) VALUES (?, ?)').run(id, s)
      }
      db.exec('COMMIT')
    } catch (e) { db.exec('ROLLBACK'); throw e }
  }
  /** Today's crews. After four weeks they are mixed again, and anybody new joins the smallest. */
  function current(cls: string): { crews: (Crew & { ids: string[] })[]; start: string; week: number } | null {
    const all = people(cls)
    if (!all.length) return null
    let l = latest(cls)
    const w = l[0] ? weekIn(l[0].start, weekOf()) : -1
    if (!l.length || w >= BLOCK || w < 0) { shuffle(cls); l = latest(cls) }
    const crews = l.map((c) => ({ ...c, ids: inCrew(c.id) })), placed = new Set(crews.flatMap((c) => c.ids))
    for (const p of all) if (!placed.has(p.id)) { const c = crews.reduce((a, b) => (b.ids.length < a.ids.length ? b : a)); db.prepare('INSERT OR IGNORE INTO crew_members (crew_id, student_id) VALUES (?, ?)').run(c.id, p.id); c.ids.push(p.id) }
    return { crews, start: l[0].start, week: weekIn(l[0].start, weekOf()) }
  }
  function gotIn(id: string, week: string, s: { p: Progress; c: Checked }): Got {
    const from = Date.parse(week), within = (t: number) => t > from - 2 * DAY && t < from + 9 * DAY && weekOf(new Date(t)) === week
    const runs = db.prepare('SELECT MIN(time) AS t, MIN(blocks) AS b FROM league WHERE student_id = ? AND week = ?').get(id, week) as { t: number | null; b: number }
    const first = db.prepare('SELECT first_time AS t, first_blocks AS b FROM league_weeks WHERE student_id = ? AND week = ?').get(id, week) as { t: number; b: number } | undefined
    const beat = (db.prepare('SELECT level FROM beats WHERE student_id = ? AND week = ?').all(id, week) as { level: string }[]).some((x) => (s.c[x.level]?.s ?? 0) > 0)
    return { module: finished(s.p, within), league: runs.t !== null, better: beat || (!!first && runs.t !== null && (runs.t < first.t - 0.05 || runs.b < first.b)) }
  }
  const isAway = (id: string, week: string) => !!db.prepare('SELECT 1 FROM away WHERE student_id = ? AND week = ?').get(id, week)

  function rows(now: NonNullable<ReturnType<typeof current>>, me: string | null): { rows: CrewRow[]; got: Map<string, Got> } {
    const got = new Map<string, Got>(), last = Math.min(now.week, BLOCK - 1)
    const out = now.crews.map((c) => {
      const s = c.ids.map((id) => ({ id, x: standing(id) }))
      const weeks = Array.from({ length: last + 1 }, (_, k) => { const week = addWeeks(now.start, k); return average(s.flatMap(({ id, x }) => { const g = gotIn(id, week, x); if (k === last) got.set(id, g); return isAway(id, week) ? [] : [count(g)] })) })
      return { id: c.id, name: c.name, weeks: weeks.map((n) => Math.round(n * 10) / 10), total: Math.round(weeks.reduce((a, b) => a + b, 0) * 10) / 10, mine: !!me && c.ids.includes(me) }
    })
    return { rows: out.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)), got }
  }
  return {
    shuffle,
    view(cls: string, me: string, on: boolean): CrewsView {
      const now = on ? current(cls) : null
      if (!now) return { on: false, start: '', week: 0, rows: [], mates: [], got: null, away: false }
      const r = rows(now, me), crew = now.crews.find((c) => c.ids.includes(me)), names = new Map(people(cls).map((p) => [p.id, p.name]))
      return { on, start: now.start, week: now.week, rows: r.rows, mates: crew?.ids.filter((i) => i !== me).map((i) => names.get(i)!) ?? [], got: r.got.get(me) ?? null, away: isAway(me, weekOf()) }
    },
    desk(cls: string, on: boolean): Omit<CrewsDesk, 'matches'> {
      const now = on ? current(cls) : null, r = now && rows(now, null)
      return { on: !!now, start: now?.start ?? '', week: now?.week ?? 0, rows: r?.rows ?? [], people: people(cls).map((p) => ({ id: p.id, name: p.name, crew: now?.crews.find((c) => c.ids.includes(p.id))?.id ?? null, away: isAway(p.id, weekOf()), paused: !!p.no_matches, n: r && r.got.has(p.id) ? count(r.got.get(p.id)!) : 0 })) }
    },
    move(cls: string, student: string, crew: string) {
      const now = current(cls)
      if (!now?.crews.some((c) => c.id === crew)) return false
      for (const c of now.crews) db.prepare('DELETE FROM crew_members WHERE crew_id = ? AND student_id = ?').run(c.id, student)
      db.prepare('INSERT INTO crew_members (crew_id, student_id) VALUES (?, ?)').run(crew, student)
      return true
    },
    away(student: string, on: boolean) {
      if (on) db.prepare('INSERT OR IGNORE INTO away (student_id, week) VALUES (?, ?)').run(student, weekOf())
      else db.prepare('DELETE FROM away WHERE student_id = ? AND week = ?').run(student, weekOf())
    },
    copy: (id: string) => ({ crews: db.prepare('SELECT c.name, c.start FROM crew_members m JOIN crews c ON c.id = m.crew_id WHERE m.student_id = ?').all(id), weeksAway: (db.prepare('SELECT week FROM away WHERE student_id = ?').all(id) as { week: string }[]).map((x) => x.week), improved: db.prepare('SELECT week, level FROM beats WHERE student_id = ?').all(id), leagueFirstRuns: db.prepare('SELECT week, first_time, first_blocks, posted FROM league_weeks WHERE student_id = ?').all(id) }),
  }
}

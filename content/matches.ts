import { playOut, readCode, type Game } from '../engine/arena.ts'
import { Drive } from '../engine/drive.ts'
import { judgeRun, stopEarly } from '../engine/judge.ts'
import { hashText } from '../engine/maths.ts'
import { hands, type Rival } from '../engine/pilot.ts'
import { countBlocks, fitsBlocks, validProgram } from '../engine/program.ts'
import type { Progress } from '../engine/progress.ts'
import { runAll, type Stick } from '../engine/sim.ts'
import type { Program } from '../engine/types.ts'
import { leagueMission, validWeek, type LeagueMission } from './daily.ts'
import { courseFor, MODES, type Mode } from './drive.ts'
import { moduleDone } from './game.ts'
import { MODULES } from './modules.ts'
import { ROBOTS } from './robots.ts'

// Class matches: one student challenges another, and each plays when it suits them. Finishing a module opens a new
// way to play, and never a stronger robot. The browser, the server and the tests all use this file, so a run that
// counts on a phone counts on the server too.

export type OpenId = 'rover' | 'robots' | 'code' | 'series' | 'weather' | 'sumo' | 'football'
export type Opening = { id: OpenId; m: string; name: string; line: string; pic: string }
/** In the order of the modules that open them. */
export const OPENINGS: Opening[] = [
  { id: 'rover', m: 'm0', name: 'Race the rover', line: 'Drive the Quay sprint. Your classmate races the run you recorded.', pic: 'art/unit/rover.webp' },
  { id: 'robots', m: 'm1', name: 'Race any robot', line: 'The same race in any of the nine robots.', pic: 'art/unit/drone.webp' },
  { id: 'code', m: 'm2', name: 'Code race', line: 'One mission and two programs. The quicker one wins.', pic: 'art/unit/courier.webp' },
  { id: 'series', m: 'm3', name: 'Best of three', line: 'Turn any match into three. Two wins take it.', pic: 'art/unit/dog.webp' },
  { id: 'weather', m: 'm4', name: 'Choose the conditions', line: 'Rain, night, wind or the mirror. You pick, and you both face it.', pic: 'art/unit/mower.webp' },
  { id: 'sumo', m: 'm5', name: 'Sumo brains', line: 'Each of you writes the rules. The robots do the pushing.', pic: 'art/arena-sumo.webp' },
  { id: 'football', m: 'm6', name: 'Football brains', line: 'Your brain against theirs, for 90 seconds.', pic: 'art/arena-football.webp' },
]
export const openingFor = (m: string) => OPENINGS.find((o) => o.m === m)
export const opens = (p: Progress): OpenId[] => OPENINGS.filter((o) => moduleDone(p, o.m)).map((o) => o.id)
export const moduleOf = (o: Opening) => MODULES.find((m) => m.id === o.m)!

/** One game in a match: drive:rover, drive:rover:rain, code:2024-01-01, sumo or football. */
export type Spec = string
export const MAX_OPEN = 3, KEEP_DAYS = 14, GOES = 3
export const isArena = (s: Spec): s is Game => s === 'sumo' || s === 'football'
const MONDAY = Date.parse('2024-01-01T12:00:00Z'), WEEKS = 104
const monday = (n: number) => new Date(MONDAY + n * 7 * 864e5).toISOString().slice(0, 10)
/** Code races use missions from weeks long gone, so nobody meets this week's League mission early. */
const old = (w: string) => validWeek(w) && w >= monday(0) && w <= monday(WEEKS - 1)
export function missionOf(s: Spec): LeagueMission | null { const w = s.slice(5); return s.startsWith('code:') && old(w) ? leagueMission(w) : null }
/** Three missions to pick from: two that need only driving and turning, and one that needs a sensor. */
export function codeChoices(seed: number): Spec[] {
  const all = Array.from({ length: WEEKS }, (_, i) => monday((i * 37 + seed) % WEEKS)), named = (r: RegExp) => `code:${all.find((w) => r.test(leagueMission(w).title))!}`
  return [named(/^Four corners/), named(/^Rush order/), named(/^(Find the exit|Obstacle run|Rush hour|Mow|Clean)/)]
}
export function needs(games: Spec[]): OpenId[] {
  const out = new Set<OpenId>()
  for (const s of games) {
    const [k, robot, mode] = s.split(':')
    if (k === 'drive') { out.add(robot === 'rover' ? 'rover' : 'robots'); if (mode) out.add('weather') } else if (k === 'code') out.add('code')
    else if (isArena(s)) out.add(s)
  }
  if (games.length > 1) out.add('series')
  return [...out]
}
export const validSpec = (s: unknown): s is Spec => typeof s === 'string' && s.length < 40 && (isArena(s) || !!missionOf(s) || (s.startsWith('drive:') && s !== 'drive:practice' && !!courseFor(s.slice(6))))
/** One game or three, all of one sort: three different courses or missions, or three rounds of the same arena. */
export function validGames(g: unknown): g is Spec[] {
  if (!Array.isArray(g) || (g.length !== 1 && g.length !== 3) || !g.every(validSpec)) return false
  const sort = new Set(g.map((s) => (s as string).split(':')[0]))
  return sort.size === 1 && (isArena(g[0]) || new Set(g).size === g.length)
}
export function nameOf(s: Spec) {
  if (isArena(s)) return s === 'sumo' ? 'Robot sumo' : 'Robot football'
  const m = missionOf(s)
  if (m) return m.title
  const c = courseFor(s.slice(6)), mode = c?.mode
  return c ? `${c.name}${mode ? `, ${MODES[mode as Mode].name.toLowerCase()}` : ''}` : 'Match'
}
export const robotName = (s: Spec) => { const c = s.startsWith('drive:') ? courseFor(s.slice(6)) : null; return c ? ROBOTS.find((r) => r.kind === c.kind)!.name : '' }
/** People on a course start from the same place for both players. */
export const crowdOf = (seed: number, i: number) => 1 + (hashText(`${seed}:${i}`) % 9999)
export const arenaSeed = (seed: number, i: number) => 1 + (hashText(`${seed}:arena:${i}`) % 999_983)

// ---------- a drive, as text ----------
// What the thumbs did, 50 times a second, in hundredths. The same numbers go into the run on the device, so
// running them again anywhere gives the same time.
const q = (n: number) => Math.round(Math.max(-1, Math.min(1, Number.isFinite(n) ? n : 0)) * 100)
const STANCES = ['walk', 'climb', 'crouch']
export const tidy = (s: Stick): Stick => ({ ...s, go: q(s.go) / 100, turn: q(s.turn) / 100, lift: q(s.lift) / 100 })
const one = (s: Stick) => `${q(s.go)},${q(s.turn)},${q(s.lift)},${(s.act ? 1 : 0) + (s.boost ? 2 : 0) + (s.slide ? 4 : 0) + (s.bell ? 8 : 0) + Math.max(0, STANCES.indexOf(s.stance)) * 16}`
export function packSticks(l: Stick[]): string {
  const out: string[] = []
  let was = '', n = 0
  const put = () => { if (n) out.push(n > 1 ? `${was}x${n}` : was) }
  for (const s of l) { const t = one(s); if (t === was) n++; else { put(); was = t; n = 1 } }
  put()
  return out.join(';')
}
export function readSticks(s: string, most: number): Stick[] | null {
  const out: Stick[] = []
  for (const t of s.split(';')) {
    const r = /^(-?\d{1,3}),(-?\d{1,3}),(-?\d{1,3}),(\d{1,2})(?:x(\d{1,5}))?$/.exec(t)
    if (!r) return null
    const f = +r[4], n = +(r[5] ?? 1), stance = STANCES[f >> 4]
    if (!stance || n < 1 || out.length + n > most || [r[1], r[2], r[3]].some((v) => Math.abs(+v) > 100)) return null
    const stick: Stick = { go: +r[1] / 100, turn: +r[2] / 100, lift: +r[3] / 100, act: !!(f & 1), stance, boost: !!(f & 2), slide: !!(f & 4), bell: !!(f & 8) }
    for (let i = 0; i < n; i++) out.push(stick)
  }
  return out.length ? out : null
}

// ---------- playing it ----------
/** What a student hands in for one game: a drive, a program or a brain. */
export type Entry = { sticks: string } | { program: Program } | { brain: string }
export type Score = { time?: number; blocks?: number; bumps?: number }
/** Runs an entry. Null means it does not finish the job, so it cannot be sent. */
export function score(s: Spec, seed: number, i: number, e: unknown): Score | null {
  const x = (e && typeof e === 'object' ? e : {}) as { sticks?: unknown; program?: unknown; brain?: unknown }
  if (isArena(s)) { const r = typeof x.brain === 'string' && x.brain.length < 60 ? readCode(x.brain) : null; return r?.game === s ? {} : null }
  const m = missionOf(s)
  if (m) {
    if (!validProgram(x.program) || !fitsBlocks(x.program)) return null
    const r = runAll(m.site, x.program, { maxTime: m.maxTime }, stopEarly(m))
    return judgeRun(r, m).pass ? { time: Math.round(r.t * 100) / 100, blocks: countBlocks(x.program), bumps: r.events.filter((v) => v.type === 'bump').length } : null
  }
  if (typeof x.sticks !== 'string') return null
  const d = drove(s, seed, i, x.sticks)
  return d?.over === 'done' ? { time: Math.round(d.time * 100) / 100, bumps: d.bumps } : null
}
/** The drive, driven again. */
export function drove(s: Spec, seed: number, i: number, sticks: string): Drive | null {
  const c = courseFor(s.slice(6)), l = c && readSticks(sticks, c.max * 50 + 50)
  if (!c || !l) return null
  const d = new Drive(c, crowdOf(seed, i))
  for (const k of l) { d.step(k); if (d.over) break }
  return d
}
/** A drive as something to race against. */
export function ghostOf(s: Spec, seed: number, i: number, sticks: string): Rival | null {
  const d = drove(s, seed, i, sticks), r = (v: number) => Math.round(v * 10) / 10
  return d?.over === 'done' ? { time: d.time, splits: d.splits.map(r), trace: d.sim.trace.map((p) => [r(p.t), r(p.x), r(p.y), r(p.h), r(p.z ?? 0)]) } : null
}
/** A run by the careful driver, for the sample class and the tests. */
export function piloted(s: Spec, seed: number, i: number, keen = 1): string | null {
  const c = courseFor(s.slice(6))
  if (!c) return null
  const d = new Drive(c, crowdOf(seed, i)), hand = hands(c, d, keen), l: Stick[] = []
  while (!d.over) { const k = hand(); if (!k) return null; const t = tidy(k); l.push(t); d.step(t) }
  return d.over === 'done' ? packSticks(l) : null
}
/** How one game ended. won: 0 for the one who sent the challenge, 1 for the other, -1 level. */
export type Ended = { a: Score; b: Score; won: -1 | 0 | 1; /** Goals or rounds. */ goals?: [number, number]; seed?: number }
export function settle(s: Spec, seed: number, i: number, a: Entry, b: Entry, sa: Score, sb: Score): Ended {
  if (isArena(s)) {
    const x = readCode((a as { brain: string }).brain)!, y = readCode((b as { brain: string }).brain)!, n = arenaSeed(seed, i), m = playOut(s, x, y, n)
    return { a: sa, b: sb, won: m.over?.won ?? -1, goals: [...m.score], seed: n }
  }
  const d = sa.time! - sb.time!, k = (sa.blocks ?? 0) - (sb.blocks ?? 0)
  return { a: sa, b: sb, won: Math.abs(d) >= 0.005 ? (d < 0 ? 0 : 1) : k ? (k < 0 ? 0 : 1) : -1 }
}
export function overall(l: Ended[]): -1 | 0 | 1 {
  const n = (w: number) => l.filter((x) => x.won === w).length
  return n(0) > n(1) ? 0 : n(1) > n(0) ? 1 : -1
}
// ---------- what goes between the server and the page ----------
export type Mate = { id: string; name: string; opens: OpenId[]; /** Challenges from you they have not answered. */ waiting: number; paused: boolean }
export type Card = {
  id: string; /** You sent it. */ mine: boolean; name: string; who: string; games: Spec[]; seed: number; state: 'open' | 'declined' | 'done'; t: number
  /** Seen from your side: 0 you won, 1 they did. */ won?: -1 | 0 | 1; ends?: { me: Score; them: Score; won: -1 | 0 | 1; goals?: [number, number]; seed?: number }[]
  /** Kudos, from a fixed list. */ cheer?: { mine: string | null; theirs: string | null }; /** The result is new to you. */ fresh?: boolean
}
/** What one of you handed in, ready to race or to read. */
export type Hand = { sticks?: string; ghost?: Rival; py?: string; brain?: string }
/** Theirs is there once yours is in. A drive is the exception, because you race it. */
export type Watch = { card: Card; mine: Hand[] | null; theirs: Hand[] | null }
export type Lobby = { on: 'on' | 'lesson' | 'off'; /** Playing is possible right now. */ now: boolean; paused: boolean; all: boolean; opens: OpenId[]; mates: Mate[]; cards: Card[] }
export const CHEERS: [string, string][] = [['close', 'That was close'], ['clever', 'Clever'], ['again', 'Play me again']]

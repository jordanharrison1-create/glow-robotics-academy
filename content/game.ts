import { now } from '../engine/clock.ts'
import { hashText } from '../engine/maths.ts'
import type { Progress } from '../engine/progress.ts'
import { MODULES, stageKey } from './modules.ts'

// XP, ranks, streaks, quests, badges and unlocks. It should feel like a sports app, not a children's game.

export const XP = { level: 30, star: 10, stretch: 40, predict: 10, recall: 10, idea: 15, trace: 15, exit: 10, world: 5, job: 25, python: 25, watch: 15, build: 20, passport: 10, reflect: 15, case: 40, meet: 20, plan: 30, openrun: 30, present: 30, boss: 150, drive: 10, goal: 5, proof: 15, parts: 10, exp: 25, inquiry: 40 }

export const RANKS = ['Trainee', 'Operator', 'Technician', 'Programmer', 'Specialist', 'Engineer', 'Senior Engineer', 'Lead Engineer', 'Chief Engineer', 'Architect']
export const RANK_XP = [0, 60, 200, 400, 650, 950, 1300, 1700, 2150, 2650]

export const totalXp = (p: Progress) => Object.values(p.xp).reduce((a, b) => a + b, 0)
export function rankOf(xp: number) {
  let i = 0
  while (i < RANK_XP.length - 1 && xp >= RANK_XP[i + 1]) i++
  const from = RANK_XP[i], to = RANK_XP[i + 1] ?? null
  return { level: i + 1, name: RANKS[i], from, to, part: to ? (xp - from) / (to - from) : 1 }
}

export const dayKey = (d = new Date(now())) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin' }).format(d)
const addDays = (k: string, n: number) => {
  const d = new Date(`${k}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const weekday = (k: string) => new Date(`${k}T12:00:00Z`).getUTCDay()
const monday = (k: string) => addDays(k, -((weekday(k) + 6) % 7))

/** School days in a row. Weekends don't count against you, and one missed school day a week is forgiven. */
export function streak(days: string[], today = dayKey()) {
  const have = new Set(days)
  let n = 0
  let k = today
  const missed = new Set<string>()
  if (!have.has(k)) k = addDays(k, -1)
  for (let i = 0; i < 400; i++, k = addDays(k, -1)) {
    if (have.has(k)) n++
    else if (weekday(k) === 0 || weekday(k) === 6) continue
    else if (n > 0 && !missed.has(monday(k))) missed.add(monday(k))
    else break
  }
  return n
}

export type Quest = { id: string; text: string; need: number; count: string; xp: number }
const QUESTS: Quest[] = [
  { id: 'runs', text: 'Run 5 programs', need: 5, count: 'run', xp: 10 },
  { id: 'fix', text: 'Fix a program that failed', need: 1, count: 'fix', xp: 15 },
  { id: 'star', text: 'Earn 2 new stars', need: 2, count: 'star', xp: 15 },
  { id: 'stop', text: 'Play Where Will It Stop?', need: 1, count: 'daily', xp: 10 },
  { id: 'reflect', text: 'Write a reflection', need: 1, count: 'reflect', xp: 10 },
  { id: 'better', text: 'Beat one of your own best runs', need: 1, count: 'better', xp: 15 },
  { id: 'pass', text: 'Pass 2 challenges', need: 2, count: 'pass', xp: 15 },
]
export function questsFor(day: string): Quest[] {
  return QUESTS.map((q) => ({ q, h: hashText(`${day}${q.id}`) })).sort((a, b) => a.h - b.h).slice(0, 3).map((x) => x.q)
}

export const moduleDone = (p: Progress, id: string) => {
  const m = MODULES.find((x) => x.id === id)
  return !!m && m.stages.every((_, i) => p.done[stageKey(m, i)])
}
export const modulesDone = (p: Progress) => MODULES.filter((m) => moduleDone(p, m.id)).length

/** The longest streak there has ever been, so that a badge for one is kept after the streak ends. */
export function bestStreak(days: string[]) {
  const n = days.map((d) => Math.round(Date.parse(`${d}T00:00:00Z`) / 864e5)), have = new Set(n)
  let best = 0
  for (const from of n) {
    let run = 0, missed = -1
    for (let k = from; ; k--) {
      const wd = (((k + 4) % 7) + 7) % 7, week = Math.floor((k + 3) / 7)
      if (have.has(k)) run++
      else if (wd === 0 || wd === 6) continue
      else if (missed !== week) missed = week
      else break
    }
    best = Math.max(best, run)
  }
  return best
}

// ---------- badges ----------
/** A badge is won once and then improved. Each grade asks for more of the same skill. */
export const GRADES = ['Steel', 'Gold', 'Black'] as const
export type Tier = { line: string; need: number; got: (p: Progress) => number }
export type Badge = { id: string; name: string; line: string; tiers: Tier[]; have: (p: Progress) => boolean }
const keys = (o: Record<string, unknown>, r: RegExp) => Object.keys(o).filter((k) => r.test(k)).length
const make = (id: string, name: string, tiers: Tier[]): Badge => ({ id, name, line: tiers[0].line, tiers, have: (p) => tiers[0].got(p) >= tiers[0].need })
/** One count, with a mark to reach for each grade. */
const count = (id: string, name: string, got: Tier['got'], ...steps: [number, string][]) => make(id, name, steps.map(([need, line]) => ({ need, line, got })))
/** Stars kept on a list of challenges, counting no more than `cap` on each. */
const starsOn = (p: Progress, ids: string[], cap: number) => ids.reduce((a, k) => a + Math.min(cap, p.done[k]?.stars ?? 0), 0)
const DRIVES = ['rover', 'mower', 'courier', 'drone', 'cleaner', 'arm', 'dog', 'humanoid', 'worker'].map((k) => `drive:${k}`)
const pathStars = (p: Progress) => Object.entries(p.done).reduce((a, [k, d]) => a + (k.startsWith('l:p-') ? (d.stars ?? 0) : 0), 0)

export const BADGES: Badge[] = [
  ...MODULES.map((m) => {
    const own = m.stages.flatMap((x) => (x.k === 'level' ? [`l:${x.id}`] : [])), all = [...own, ...(m.stretch ? [`l:${m.stretch}`] : [])], two = own.length ? own : all
    return make(m.badge.id, m.badge.name, [
      { line: m.badge.line, need: m.stages.length, got: (p) => m.stages.filter((_, i) => p.done[stageKey(m, i)]).length },
      { line: 'Two stars or better on every challenge in this module', need: two.length * 2, got: (p) => starsOn(p, two, 2) },
      { line: m.stretch ? 'Three stars on every challenge, and on the stretch task' : 'Three stars on every challenge in this module', need: all.length * 3, got: (p) => starsOn(p, all, 3) },
    ])
  }),
  count('comeback', 'Comeback', (p) => Object.entries(p.done).filter(([k, d]) => k.startsWith('l:') && d.stars && (p.tries[k.slice(2)] ?? 0) >= 5).length, [1, 'Passed a challenge after five failed runs'], [3, 'Came back on three challenges'], [6, 'Came back on six. Nothing puts you off']),
  count('perfect', 'Clean Sheet', (p) => Object.values(p.done).filter((d) => d.stars === 3).length, [5, 'Three stars on five challenges'], [15, 'Three stars on 15 challenges'], [30, 'Three stars on 30 challenges']),
  count('stretch', 'Extra Mile', (p) => MODULES.filter((m) => m.stretch && p.done[`l:${m.stretch}`]).length, [4, 'Finished four stretch tasks'], [7, 'Finished seven stretch tasks'], [10, 'Finished every stretch task']),
  count('streak5', 'Five in a Row', (p) => bestStreak(p.days), [5, 'Practised five school days in a row'], [10, 'Ten school days in a row'], [20, 'Twenty school days in a row']),
  count('closer', 'Case Closed', (p) => keys(p.done, /^case:/), [10, 'Solved ten debugging cases'], [12, 'Solved twelve cases'], [14, 'Closed every case in the file']),
  make('fluent', 'Fluent', [{ line: 'Finished the Python path', need: 12, got: (p) => keys(p.done, /^l:p-/) }, { line: 'Collected 24 stars on the Python path', need: 24, got: pathStars }, { line: 'Three stars on every step of the Python path', need: 36, got: pathStars }]),
  make('pilot', 'Test Pilot', [{ line: 'Finished all nine Test Drive courses', need: 9, got: (p) => Object.keys(p.drives).filter((k) => !k.includes(':')).length }, { line: 'Silver or better on all nine courses', need: 18, got: (p) => starsOn(p, DRIVES, 2) }, { line: 'Gold on all nine courses', need: 27, got: (p) => starsOn(p, DRIVES, 3) }]),
  count('weather', 'All Conditions', (p) => keys(p.drives, /:/), [8, 'Finished eight runs in the dark, the rain, the wind or a mirror'], [14, 'Finished 14 runs in hard conditions'], [20, 'Finished 20 runs in hard conditions']),
  count('copilot', 'Co-pilot', (p) => keys(p.done, /^goal:\w+:rule$/), [4, 'Drove four robots with rules you wrote'], [6, 'Drove six robots with your own rules'], [9, 'Drove all nine with your own rules']),
  count('steady', 'Steady Hands', (p) => keys(p.done, /^goal:\w+:clean$/), [6, 'Finished six courses without touching anything'], [8, 'Eight courses without a touch'], [9, 'All nine without a touch']),
  count('duel', 'Hands Against Code', (p) => keys(p.done, /^goal:race:/), [6, 'Beat six of your own programs by hand'], [10, 'Beat ten of your own programs'], [15, 'Beat 15 of your own programs']),
  count('arena', 'Champion', (p) => ['football', 'sumo'].filter((g) => p.done[`goal:arena:${g}:champ:brain`]).length, [2, 'Beat the Champion at football and sumo with brains you wrote']),
  count('mechanic', 'Inside Out', (p) => keys(p.done, /^parts:/), [9, 'Found the parts of all nine robots']),
  count('tester', 'Fair Test', (p) => keys(p.done, /^exp:/), [4, 'Finished all four experiments']),
  count('inquiry', 'Case Heard', (p) => (p.done['inq:corridor'] ? 1 : 0), [1, 'Closed The Inquiry']),
  count('proven', 'Proven', (p) => Object.values(p.proof).filter((n) => n >= 98).length, [1, 'A program that passed on 98 of 100 unseen sites'], [3, 'Three programs that pass on 98 of 100'], [6, 'Six programs that pass on 98 of 100']),
  make('blackout', 'Lights On', [{ line: 'Beat Blackout', need: 1, got: (p) => (p.done['l:boss'] ? 1 : 0) }, { line: 'Beat Blackout with two stars', need: 2, got: (p) => p.done['l:boss']?.stars ?? 0 }, { line: 'Beat Blackout with three stars', need: 3, got: (p) => p.done['l:boss']?.stars ?? 0 }]),
]
/** How far a badge has got: 0 is not yet, then steel, gold and black. */
export function gradeOf(b: Badge, p: Progress) {
  let g = 0
  while (g < b.tiers.length && b.tiers[g].got(p) >= b.tiers[g].need) g++
  return g
}
/** What a badge looks like at a grade. One that can only be won once is black from the start. */
export const lookOf = (b: Badge, grade: number) => (b.tiers.length === 1 ? 3 : Math.min(3, Math.max(1, grade))) as 1 | 2 | 3
export const gradeName = (b: Badge, grade: number) => GRADES[lookOf(b, grade) - 1]
/** The badges and grades nearest to being won, nearest first. Ones not started yet come last, in course order. */
export function nearly(p: Progress, n: number) {
  return BADGES.flatMap((b) => {
    const g = gradeOf(b, p), t = b.tiers[g]
    return t ? [{ b, grade: g + 1, got: Math.min(t.need, t.got(p)), need: t.need, line: t.line }] : []
  }).map((x, i) => ({ ...x, i, part: x.got / x.need })).sort((a, b) => b.part - a.part || a.i - b.i).slice(0, n)
}

export type Finish = { id: string; name: string; hex: string; rank: number }
export const FINISHES: Finish[] = [
  { id: 'coral', name: 'Original', hex: '#d8382c', rank: 1 }, { id: 'teal', name: 'Ice blue', hex: '#4fb6d9', rank: 2 }, { id: 'amber', name: 'Academy yellow', hex: '#fcbf1a', rank: 3 },
  { id: 'cobalt', name: 'Cobalt', hex: '#2f5fc4', rank: 5 }, { id: 'lime', name: 'Signal green', hex: '#5fb84c', rank: 7 }, { id: 'graphite', name: 'Silver', hex: '#c3c8cd', rank: 9 },
  { id: 'carbon', name: 'Carbon black', hex: '#2b2f36', rank: 10 },
]
export const ROBOT_PARTS = [
  { id: 'none', name: 'Standard', rank: 1 }, { id: 'beacon', name: 'Warning beacon', rank: 4 }, { id: 'bars', name: 'Roll bars', rank: 6 }, { id: 'mast', name: 'Sensor mast', rank: 8 },
]
/** What each rank opens for the student's own robot, in words. */
export const opens = (rank: number) => (rank < 2 ? [] : [...FINISHES.filter((x) => x.rank === rank).map((x) => `New colour: ${x.name.toLowerCase()}`), ...ROBOT_PARTS.filter((x) => x.rank === rank).map((x) => `New part: ${x.name.toLowerCase()}`)])

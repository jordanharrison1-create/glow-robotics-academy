import { hashText } from '../engine/maths.ts'
import type { Progress } from '../engine/progress.ts'
import { MODULES, stageKey } from './modules.ts'

// XP, ranks, streaks, quests, badges and unlocks. It should feel like a sports app, not a children's game.

export const XP = { level: 30, star: 10, stretch: 40, predict: 10, watch: 15, build: 20, passport: 10, reflect: 15, case: 40, plan: 30, openrun: 30, present: 30, boss: 150 }

export const RANKS = ['Trainee', 'Operator', 'Technician', 'Programmer', 'Specialist', 'Engineer', 'Senior Engineer', 'Lead Engineer', 'Chief Engineer', 'Architect']
export const RANK_XP = [0, 60, 180, 340, 540, 780, 1060, 1380, 1740, 2150]

export const totalXp = (p: Progress) => Object.values(p.xp).reduce((a, b) => a + b, 0)
export function rankOf(xp: number) {
  let i = 0
  while (i < RANK_XP.length - 1 && xp >= RANK_XP[i + 1]) i++
  const from = RANK_XP[i], to = RANK_XP[i + 1] ?? null
  return { level: i + 1, name: RANKS[i], from, to, part: to ? (xp - from) / (to - from) : 1 }
}

export const dayKey = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin' }).format(d)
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

export type Badge = { id: string; name: string; line: string; have: (p: Progress) => boolean }
export const BADGES: Badge[] = [
  ...MODULES.map((m) => ({ id: m.badge.id, name: m.badge.name, line: m.badge.line, have: (p: Progress) => moduleDone(p, m.id) })),
  { id: 'comeback', name: 'Comeback', line: 'Passed a challenge after five failed runs', have: (p) => Object.entries(p.done).some(([k, d]) => k.startsWith('l:') && d.stars && (p.tries[k.slice(2)] ?? 0) >= 5) },
  { id: 'perfect', name: 'Clean Sheet', line: 'Three stars on five challenges', have: (p) => Object.values(p.done).filter((d) => d.stars === 3).length >= 5 },
  { id: 'stretch', name: 'Extra Mile', line: 'Finished four stretch tasks', have: (p) => MODULES.filter((m) => m.stretch && p.done[`l:${m.stretch}`]).length >= 4 },
  { id: 'streak5', name: 'Five in a Row', line: 'Practised five school days in a row', have: (p) => streak(p.days) >= 5 },
  { id: 'closer', name: 'Case Closed', line: 'Solved every debugging case', have: (p) => Object.keys(p.done).filter((k) => k.startsWith('case:')).length >= 8 },
  { id: 'blackout', name: 'Lights On', line: 'Beat Blackout', have: (p) => !!p.done['l:boss'] },
]

export type Finish = { id: string; name: string; hex: string; rank: number }
export const FINISHES: Finish[] = [
  { id: 'coral', name: 'Coral', hex: '#f0806f', rank: 1 }, { id: 'teal', name: 'Teal', hex: '#3fb9bb', rank: 2 }, { id: 'amber', name: 'Amber', hex: '#f3b541', rank: 3 },
  { id: 'cobalt', name: 'Cobalt', hex: '#3d6ad6', rank: 5 }, { id: 'lime', name: 'Signal green', hex: '#8fcf5a', rank: 7 }, { id: 'graphite', name: 'Graphite', hex: '#39465c', rank: 9 },
]
export const ROBOT_PARTS = [
  { id: 'none', name: 'Standard', rank: 1 }, { id: 'beacon', name: 'Warning beacon', rank: 4 }, { id: 'bars', name: 'Roll bars', rank: 6 }, { id: 'mast', name: 'Sensor mast', rank: 8 },
]
/** Finishing a mission in one place opens the next. */
export const SITE_ORDER = [
  { kind: 'warehouse', needs: null, open: '' },
  { kind: 'garden', needs: 'm0', open: 'Finish Switch On to open the garden' },
  { kind: 'rescue', needs: 'm3', open: 'Finish Robot Mower 1 to open the rescue site' },
] as const

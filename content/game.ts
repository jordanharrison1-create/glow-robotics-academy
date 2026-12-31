import { now } from '../engine/clock.ts'
import { hashText } from '../engine/maths.ts'
import type { Progress } from '../engine/progress.ts'
import { coreOf, MODULES } from './modules.ts'

// XP, ranks, streaks, quests, badges and unlocks. It should feel like a sports app, not a children's game.

export const XP = { level: 30, star: 10, stretch: 40, predict: 10, recall: 10, idea: 15, trace: 15, exit: 10, world: 5, job: 25, contract: 40, python: 25, watch: 15, build: 20, passport: 10, reflect: 15, case: 40, meet: 20, plan: 30, openrun: 30, present: 30, boss: 150, drive: 10, goal: 5, brain: 40, hand: 15, proof: 15, parts: 10, exp: 25, inquiry: 40 }

export const RANKS = ['Trainee', 'Operator', 'Technician', 'Programmer', 'Specialist', 'Engineer', 'Senior Engineer', 'Lead Engineer', 'Chief Engineer', 'Architect']
export const RANK_XP = [0, 60, 200, 400, 650, 950, 1300, 1700, 2150, 2650]

const STRIPE = 500

export const totalXp = (p: Progress) => Object.values(p.xp).reduce((a, b) => a + b, 0)
export function rankOf(xp: number) {
  let i = 0
  while (i < RANK_XP.length - 1 && xp >= RANK_XP[i + 1]) i++
  // Past the top rank there is a service stripe for every 500 XP, so there is always something ahead
  const top = i === RANK_XP.length - 1, stripes = top ? Math.floor((xp - RANK_XP[i]) / STRIPE) : 0
  const from = RANK_XP[i] + stripes * STRIPE, to = top ? from + STRIPE : RANK_XP[i + 1]
  return { level: i + 1, name: RANKS[i], stripes, from, to, next: top ? `stripe ${stripes + 1}` : RANKS[i + 1], part: (xp - from) / (to - from) }
}

export const dayKey = (d = new Date(now())) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin' }).format(d)
/** Which week a day is in, counted from Monday. */
const weekOf = (k: string) => Math.floor((Math.round(Date.parse(`${k}T00:00:00Z`) / 864e5) + 3) / 7)
/**
 * Weeks with some work in them. A week off never takes one away: Transition Year students are out on
 * work experience, trips and exams for weeks at a time, and a count that resets would only punish that.
 */
export const activeWeeks = (days: string[]) => new Set(days.map(weekOf)).size
export const thisWeek = (days: string[], today = dayKey()) => days.some((d) => weekOf(d) === weekOf(today))

export type Quest = { id: string; text: string; need: number; count: string; xp: number }
const QUESTS: Quest[] = [
  { id: 'runs', text: 'Run 5 programs', need: 5, count: 'run', xp: 10 },
  { id: 'fix', text: 'Fix a program that failed', need: 1, count: 'fix', xp: 15 },
  { id: 'star', text: 'Earn 2 new stars', need: 2, count: 'star', xp: 15 },
  { id: 'stop', text: 'Play Where Will It Stop?', need: 1, count: 'daily', xp: 10 },
  { id: 'reflect', text: 'Write a reflection', need: 1, count: 'reflect', xp: 10 },
  { id: 'better', text: 'Beat one of your own best runs', need: 1, count: 'better', xp: 15 },
  { id: 'pass', text: 'Pass 2 challenges', need: 2, count: 'pass', xp: 15 },
  { id: 'match', text: 'Play 2 matches in the Arena', need: 2, count: 'match', xp: 10 },
  { id: 'course', text: 'Finish a Test Drive course', need: 1, count: 'course', xp: 10 },
]
export function questsFor(day: string): Quest[] {
  return QUESTS.map((q) => ({ q, h: hashText(`${day}${q.id}`) })).sort((a, b) => a.h - b.h).slice(0, 3).map((x) => x.q)
}

export const moduleDone = (p: Progress, id: string) => {
  const m = MODULES.find((x) => x.id === id)
  return !!m && coreOf(m).every((s) => p.done[s.key!])
}
export const modulesDone = (p: Progress) => MODULES.filter((m) => moduleDone(p, m.id)).length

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
      { line: m.badge.line, need: coreOf(m).length, got: (p) => coreOf(m).filter((s) => p.done[s.key!]).length },
      { line: 'Two stars or better on every challenge in this module', need: two.length * 2, got: (p) => starsOn(p, two, 2) },
      { line: m.stretch ? 'Three stars on every challenge, and on the stretch task' : 'Three stars on every challenge in this module', need: all.length * 3, got: (p) => starsOn(p, all, 3) },
    ])
  }),
  count('comeback', 'Comeback', (p) => Object.entries(p.done).filter(([k, d]) => k.startsWith('l:') && d.stars && (p.tries[k.slice(2)] ?? 0) >= 5).length, [1, 'Passed a challenge after five failed runs'], [3, 'Came back on three challenges'], [6, 'Came back on six. Nothing puts you off']),
  count('perfect', 'Clean Sheet', (p) => Object.values(p.done).filter((d) => d.stars === 3).length, [5, 'Three stars on five challenges'], [15, 'Three stars on 15 challenges'], [30, 'Three stars on 30 challenges']),
  count('stretch', 'Extra Mile', (p) => MODULES.filter((m) => m.stretch && p.done[`l:${m.stretch}`]).length, [4, 'Finished four stretch tasks'], [7, 'Finished seven stretch tasks'], [10, 'Finished every stretch task']),
  count('streak5', 'Regular', (p) => activeWeeks(p.days), [4, 'Worked on it in four different weeks'], [8, 'Eight different weeks'], [12, 'Twelve different weeks']),
  count('closer', 'Case Closed', (p) => keys(p.done, /^case:/), [10, 'Solved ten debugging cases'], [12, 'Solved twelve cases'], [17, 'Closed every case in the file']),
  make('fluent', 'Fluent', [{ line: 'Finished the Python path', need: 12, got: (p) => keys(p.done, /^l:p-/) }, { line: 'Collected 24 stars on the Python path', need: 24, got: pathStars }, { line: 'Three stars on every step of the Python path', need: 36, got: pathStars }]),
  make('pilot', 'Test Pilot', [{ line: 'Finished all nine Test Drive courses', need: 9, got: (p) => Object.keys(p.drives).filter((k) => !k.includes(':')).length }, { line: 'Silver or better on all nine courses', need: 18, got: (p) => starsOn(p, DRIVES, 2) }, { line: 'Gold on all nine courses', need: 27, got: (p) => starsOn(p, DRIVES, 3) }]),
  count('weather', 'All Conditions', (p) => keys(p.drives, /:/), [8, 'Finished eight runs in the dark, the rain, the wind or a mirror'], [14, 'Finished 14 runs in hard conditions'], [20, 'Finished 20 runs in hard conditions']),
  count('copilot', 'Co-pilot', (p) => keys(p.done, /^goal:\w+:rule$/), [4, 'Drove four robots with rules you wrote'], [6, 'Drove six robots with your own rules'], [9, 'Drove all nine with your own rules']),
  count('steady', 'Steady Hands', (p) => keys(p.done, /^goal:\w+:clean$/), [6, 'Finished six courses without touching anything'], [8, 'Eight courses without a touch'], [9, 'All nine without a touch']),
  count('duel', 'Hands Against Code', (p) => keys(p.done, /^goal:race:/), [6, 'Beat six of your own programs by hand'], [10, 'Beat ten of your own programs'], [15, 'Beat 15 of your own programs']),
  make('arena', 'Champion', [
    { line: 'Beat the Champion at football and sumo with brains you wrote', need: 2, got: (p) => ['football', 'sumo'].filter((g) => p.done[`goal:arena:${g}:champ:brain`]).length },
    { line: 'Won 12 of 20 against one Champion. One win can be luck, and this is not', need: 1, got: (p) => ['football', 'sumo'].filter((g) => p.done[`goal:arena:${g}:champ:proven`]).length },
    { line: 'Won 12 of 20 against both Champions', need: 2, got: (p) => ['football', 'sumo'].filter((g) => p.done[`goal:arena:${g}:champ:proven`]).length },
  ]),
  make('mechanic', 'Inside Out', [
    { line: 'Found the parts of all nine robots', need: 9, got: (p) => keys(p.done, /^parts:/) },
    { line: 'Fixed 12 broken robots', need: 12, got: (p) => keys(p.done, /^fix:/) },
    { line: 'Fixed all 18 faults, by reading the evidence', need: 18, got: (p) => keys(p.done, /^fix:/) },
  ]),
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
/** The badges and grades a week or so of work could reach: fewest things left first, and ones not started yet last. */
export function nearly(p: Progress, n: number) {
  return BADGES.flatMap((b) => {
    const g = gradeOf(b, p), t = b.tiers[g]
    return t ? [{ b, grade: g + 1, got: Math.min(t.need, t.got(p)), need: t.need, line: t.line }] : []
  }).map((x, i) => ({ ...x, i, part: x.got / x.need, left: x.got ? x.need - x.got : 1000 })).sort((a, b) => a.left - b.left || b.part - a.part || a.i - b.i).slice(0, n)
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
/** What a student brings to the Arena with their robot. Nothing here changes how it plays. */
export type KitPart = 'horn' | 'floor' | 'win' | 'plate'
export type Kit = Partial<Record<KitPart, string>>
type KitItem = { id: string; name: string; rank: number; hex?: string }
export const KIT: Record<KitPart, { name: string; one: string; list: KitItem[] }> = {
  horn: { name: 'Goal horn', one: 'goal horn', list: [{ id: 'none', name: 'Crowd only', rank: 1 }, { id: 'air', name: 'Air horn', rank: 2 }, { id: 'siren', name: 'Siren', rank: 5 }, { id: 'ship', name: 'Ship\'s horn', rank: 8 }] },
  floor: { name: 'Arena floor', one: 'arena floor', list: [{ id: 'slate', name: 'Slate', rank: 1, hex: '#2a2f35' }, { id: 'blue', name: 'Court blue', rank: 3, hex: '#1b4470' }, { id: 'clay', name: 'Clay', rank: 6, hex: '#6d3326' }, { id: 'green', name: 'Pine green', rank: 7, hex: '#1f4a38' }, { id: 'black', name: 'Blackout', rank: 10, hex: '#101113' }] },
  win: { name: 'When you win', one: 'win move', list: [{ id: 'none', name: 'Stand still', rank: 1 }, { id: 'spin', name: 'Two spins', rank: 4 }, { id: 'hop', name: 'Three hops', rank: 7 }, { id: 'sway', name: 'Side to side', rank: 9 }] },
  plate: { name: 'Number', one: 'number', list: [] },
}
/** A number to race under, from 1 to 99. */
export const PLATE_RANK = 2
const KITS = (Object.keys(KIT) as KitPart[]).flatMap((k) => KIT[k].list.map((x) => ({ ...x, part: k })))
/** The kit somebody has picked, with anything their rank has not opened left out. */
export function kitOf(kit: Kit | undefined, rank: number) {
  const pick = (k: KitPart) => KIT[k].list.find((x) => x.id === kit?.[k] && x.rank <= rank) ?? KIT[k].list[0], n = Number(kit?.plate)
  return { horn: pick('horn').id, floor: pick('floor').hex!, win: pick('win').id, plate: rank >= PLATE_RANK && Number.isInteger(n) && n > 0 && n < 100 ? n : 0 }
}
/** Everything that opens at a rank, with a short name for each. */
export const newAt = (rank: number) => [
  ...FINISHES.filter((x) => x.rank === rank).map((x) => x.name), ...ROBOT_PARTS.filter((x) => x.rank === rank).map((x) => x.name),
  ...KITS.filter((x) => x.rank === rank).map((x) => `${x.name} (${KIT[x.part].one})`), ...(rank === PLATE_RANK ? ['Your own number'] : []),
]
/** What each rank opens for the student's own robot, in words. */
export const opens = (rank: number) => (rank < 2 ? [] : [...FINISHES.filter((x) => x.rank === rank).map((x) => `New colour: ${x.name.toLowerCase()}`), ...ROBOT_PARTS.filter((x) => x.rank === rank).map((x) => `New part: ${x.name.toLowerCase()}`), ...KITS.filter((x) => x.rank === rank).map((x) => `${KIT[x.part].one[0].toUpperCase()}${KIT[x.part].one.slice(1)}: ${x.name.toLowerCase()}`), ...(rank === PLATE_RANK ? ['Your own number'] : [])])

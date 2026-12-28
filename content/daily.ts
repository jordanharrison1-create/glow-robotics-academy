import { hashText, rng } from '../engine/maths.ts'
import { runAll } from '../engine/sim.ts'
import type { Site } from '../engine/types.ts'
import type { Goal } from '../engine/judge.ts'
import { programOf, type BlockId } from './levels.ts'
import * as S from './sites.ts'

// ---------- Where Will It Stop? Five new rounds each school day, the same for everyone. ----------
export type Round = { site: Site; code: string; x: number; y: number }
const START: Site[] = [S.trackOpen, S.mowerOpen, S.mowerCentre, S.whFirst]

export function dailyRounds(day: string, n = 5): Round[] {
  const R = rng(hashText(`stop:${day}`))
  const pick = <T,>(a: T[]) => a[Math.floor(R() * a.length)]
  const len = (a: number, b: number) => a + Math.floor((R() * (b - a)) / 5) * 5
  const out: Round[] = []
  for (let tries = 0; out.length < n && tries < 4000; tries++) {
    const lv = out.length
    const site = pick(START)
    const t = () => pick(lv < 2 ? [90, -90] : [90, -90, 45, -45, 180])
    const code =
      lv === 0 ? `robot.drive(${len(20, 60)})\nrobot.turn(${t()})\nrobot.drive(${len(15, 50)})`
      : lv === 1 ? `robot.turn(${t()})\nrobot.drive(${len(15, 45)})\nrobot.turn(${t()})\nrobot.drive(${len(15, 45)})`
      : lv === 2 ? `for i in range(${2 + Math.floor(R() * 2)}):\n    robot.drive(${len(15, 40)})\n    robot.turn(${t()})`
      : lv === 3 ? `robot.drive(${len(20, 45)})\nfor i in range(2):\n    robot.turn(${t()})\n    robot.drive(${len(10, 30)})\nrobot.drive(-${len(5, 20)})`
      : `side = ${len(10, 20)}\nfor i in range(3):\n    robot.drive(side)\n    robot.turn(${pick([90, -90])})\n    side += ${pick([5, 10])}`
    const s = runAll(site, programOf(code))
    const moved = Math.sqrt((s.x - site.start.x) ** 2 + (s.y - site.start.y) ** 2)
    if (s.status !== 'done' || s.events.some((e) => e.type === 'bump') || moved < 14 || s.x < 6 || s.y < 6 || s.x > site.w - 6 || s.y > site.h - 6) continue
    out.push({ site, code, x: s.x, y: s.y })
  }
  return out
}
/** 100 for a bullseye, falling to 0 at 40 cm. */
export const closeness = (cm: number) => Math.max(0, Math.round(100 - Math.max(0, cm - 2) * 2.6))

// ---------- The Robot League: one mission a week, the same for everyone ----------
export type LeagueMission = Goal & { week: string; title: string; brief: string; site: Site; blocks: BlockId[]; model: string }
const BLOCKS: BlockId[] = ['drive', 'back', 'right', 'left', 'go', 'stop', 'waitUntil', 'speed', 'repeat', 'until', 'forever', 'if', 'ifelse', 'set', 'change', 'light', 'beep', 'def']

/** Monday of the week, as yyyy-mm-dd, in Irish time. */
export function weekOf(d = new Date()) {
  const local = new Date(`${new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin' }).format(d)}T12:00:00Z`)
  local.setUTCDate(local.getUTCDate() - ((local.getUTCDay() + 6) % 7))
  return local.toISOString().slice(0, 10)
}
export const validWeek = (w: unknown): w is string => typeof w === 'string' && /^\d{4}-\d\d-\d\d$/.test(w) && !Number.isNaN(Date.parse(w)) && new Date(w).getUTCDay() === 1

export function leagueMission(week: string): LeagueMission {
  const R = rng(hashText(`league:${week}`))
  const type = Math.floor(Date.parse(week) / 604_800_000) % 4
  const r5 = (a: number, b: number) => a + Math.floor(R() * ((b - a) / 5 + 1)) * 5
  if (type === 0) {
    const kind = (['rescue', 'warehouse', 'garden'] as const)[Math.floor(R() * 3)]
    return {
      week, title: 'Find the exit', brief: 'A site nobody has mapped. Reach the exit.', blocks: BLOCKS, maxTime: 120, early: true, checks: [{ k: 'end', zone: 'exit' }],
      site: S.maze(`league-${week}`, kind, S.mazePath(hashText(week), 5, 4, 8), 0, S.SITE_KINDS[kind].name, kind !== 'garden'),
      model: 'while not robot.at("exit"):\n    robot.forward()\n    while not (robot.distance() < 10 or robot.at("exit")):\n        pass\n    robot.stop()\n    if not robot.at("exit"):\n        robot.turn(90)\n        if robot.distance() < 20:\n            robot.turn(180)',
    }
  }
  if (type === 1) {
    const min = r5(65, 75)
    return {
      week, title: `Mow ${min}%`, brief: `Mow ${min}% of the grass and stay out of the pool. The clock stops when you get there.`, blocks: BLOCKS, maxTime: 180, early: true, checks: [{ k: 'cover', min }],
      site: { ...S.mower3, id: `league-${week}` },
      model: 'while True:\n    robot.forward()\n    while not robot.colour() != "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(110)',
    }
  }
  if (type === 2) {
    const n = 1 + Math.floor(R() * 2) * 2
    return {
      week, title: 'Rush order', brief: 'Visit bay 4, then finish in bay 2. A crate has been left somewhere awkward.', blocks: BLOCKS, maxTime: 60, checks: [{ k: 'visit', zones: ['bay 4', 'bay 2'] }, { k: 'end', zone: 'bay 2' }],
      site: { ...S.whTwoBays, id: `league-${week}`, start: { x: 100, y: 144, h: n * 90 }, obstacles: [...S.whTwoBays.obstacles, S.ob('crate', 30 + r5(0, 20), 146, 12, 10)] },
      model: `robot.turn(${n === 1 ? -90 : 90})\nrobot.drive(48)\nrobot.turn(90)\nrobot.drive(84)\nrobot.drive(-168)`,
    }
  }
  const s = r5(25, 40)
  const z = (name: string, x: number, y: number, role: 'mark' | 'goal') => ({ name, x: x - 8, y: y - 8, w: 16, h: 16, role, colour: 'yellow' as const, label: name.slice(-1) })
  return {
    week, title: 'Four corners', brief: 'Visit all four marks in order, then stop on the last one.', blocks: BLOCKS, maxTime: 60, checks: [{ k: 'visit', zones: ['mark 1', 'mark 2', 'mark 3', 'mark 4'] }, { k: 'end', zone: 'mark 4' }],
    site: { ...S.trackOpen, id: `league-${week}`, start: { x: 50 - s, y: 50 + s, h: 0 }, zones: [z('mark 1', 50 - s, 50 - s, 'mark'), z('mark 2', 50 + s, 50 - s, 'mark'), z('mark 3', 50 + s, 50 + s, 'mark'), z('mark 4', 50, 50 + s, 'goal')], obstacles: [S.ob('crate', 42, 42, 16, 16)] },
    model: `for i in range(3):\n    robot.drive(${s * 2})\n    robot.turn(90)\nrobot.drive(${s})`,
  }
}

import { allStmts } from '../engine/program.ts'
import { hashText, rng } from '../engine/maths.ts'
import { runAll } from '../engine/sim.ts'
import type { RobotKind, Site } from '../engine/types.ts'
import type { Goal } from '../engine/judge.ts'
import { ARM, CLEAN, DATA, FLY, GO, WALK, dogLane } from './fleet.ts'
import * as F from './fleet-sites.ts'
import { programOf, type BlockId } from './levels.ts'
import * as S from './sites.ts'

// ---------- Where Will It Stop? Five new rounds each school day, the same for everyone. ----------
export type Round = { site: Site; code: string; x: number; y: number }
const as = (s: Site, robot: RobotKind): Site => ({ ...s, id: `${s.id}-${robot}`, robot })
const START: Site[] = [S.trackOpen, S.mowerOpen, S.mowerCentre, S.whFirst, as(S.trackOpen, 'courier'), as(S.mowerOpen, 'dog'), as(S.trackOpen, 'cleaner'), as(S.whFirst, 'courier')]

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
/** The question changes with the day, so it stays a puzzle and not a habit. */
export type Ask = 'stop' | 'turn' | 'python'
export const askOf = (day: string, python: boolean): Ask => { const d = new Date(`${day.slice(0, 10)}T12:00:00Z`).getUTCDay(); return d === 2 || d === 4 ? 'turn' : python && (d === 3 || d === 5) ? 'python' : 'stop' }
/** Where the robot was when it made its last turn. */
export function lastTurn(site: Site, code: string) {
  const prog = programOf(code), s = runAll(site, prog), ids = new Set(allStmts(prog).filter((x) => x.t === 'turn').map((x) => x.id))
  for (let i = s.trace.length - 1; i >= 0; i--) if (ids.has(s.trace[i].id)) return { x: s.trace[i].x, y: s.trace[i].y }
  return { x: s.x, y: s.y }
}
/** Five squares to send to a friend. They give away how it went and nothing about the answers. */
export const squares = (scores: number[]) => scores.map((s) => (s >= 85 ? '🟩' : s >= 50 ? '🟨' : '⬛')).join('')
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

/** Every other week the rover has the job. In between it is somebody else's turn. */
const TURNS = ['cleaner', 'corners', 'courier', 'drone', 'exit', 'dog', 'mow', 'arm', 'rush'] as const
export function leagueMission(week: string): LeagueMission {
  const R = rng(hashText(`league:${week}`))
  const type = TURNS[Math.floor(Date.parse(week) / 604_800_000) % TURNS.length]
  const r5 = (a: number, b: number) => a + Math.floor(R() * ((b - a) / 5 + 1)) * 5
  if (type === 'exit') {
    const kind = (['rescue', 'warehouse', 'garden'] as const)[Math.floor(R() * 3)]
    return {
      week, title: 'Find the exit', brief: 'A site nobody has mapped. Reach the exit.', blocks: BLOCKS, maxTime: 120, early: true, checks: [{ k: 'end', zone: 'exit' }],
      site: S.maze(`league-${week}`, kind, S.mazePath(hashText(week), 5, 4, 8), 0, S.SITE_KINDS[kind].name, kind !== 'garden'),
      model: 'while not robot.at("exit"):\n    robot.forward()\n    while not (robot.distance() < 10 or robot.at("exit")):\n        pass\n    robot.stop()\n    if not robot.at("exit"):\n        robot.turn(90)\n        if robot.distance() < 20:\n            robot.turn(180)',
    }
  }
  if (type === 'mow') {
    const min = r5(65, 75)
    return {
      week, title: `Mow ${min}%`, brief: `Mow ${min}% of the grass and stay out of the pool. The clock stops when you get there.`, blocks: BLOCKS, maxTime: 180, early: true, checks: [{ k: 'cover', min }],
      site: { ...S.mower3, id: `league-${week}` },
      model: 'while True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(110)',
    }
  }
  if (type === 'rush') {
    const n = 1 + Math.floor(R() * 2) * 2
    return {
      week, title: 'Rush order', brief: 'Visit bay 4, then finish in bay 2. A crate has been left somewhere awkward.', blocks: BLOCKS, maxTime: 60, checks: [{ k: 'visit', zones: ['bay 4', 'bay 2'] }, { k: 'end', zone: 'bay 2' }],
      site: { ...S.whTwoBays, id: `league-${week}`, start: { x: 100, y: 144, h: n * 90 }, obstacles: [...S.whTwoBays.obstacles, S.ob('crate', 30 + r5(0, 20), 146, 12, 10)] },
      model: `robot.turn(${n === 1 ? -90 : 90})\nrobot.drive(48)\nrobot.turn(90)\nrobot.drive(84)\nrobot.drive(-168)`,
    }
  }
  const own = (s: Site): Site => ({ ...s, id: `league-${week}` })
  if (type === 'drone') {
    const pick = r5(35, 50), roof = r5(85, 105)
    return {
      week, title: 'Air drop', brief: 'Collect the medicine and set it down on the clinic roof, 40 cm up. The drone carries it underneath, so leave room.', blocks: [...FLY, 'grab', 'drop', ...GO, ...DATA], maxTime: 60, checks: [{ k: 'placed', zone: 'roof', high: 40 }],
      site: own(F.windDrop(pick, roof)),
      model: `robot.up(30)\nrobot.drive(${pick})\nrobot.down(15)\nrobot.grab()\nrobot.up(45)\nrobot.drive(${80 - pick})\nrobot.turn(90)\nrobot.drive(${roof - 8})\nrobot.release()`,
    }
  }
  if (type === 'dog') {
    const n = 3 + Math.floor(R() * 3), order = Array.from({ length: n }, () => (R() < 0.5 ? 'step' : 'pipe') as 'step' | 'pipe')
    if (new Set(order).size === 1) order[1] = order[0] === 'step' ? 'pipe' : 'step'
    return {
      week, title: 'Obstacle run', brief: `${['Three', 'Four', 'Five'][n - 3]} obstacles between the robot dog and the control room. Climb the steps, crouch under the pipes, and do not lose time.`, blocks: [...WALK, ...GO, ...DATA], maxTime: 90, checks: [{ k: 'end', zone: 'control room' }],
      site: own(F.plantLane(order)), model: dogLane(n, 'climb', 'crouch'),
    }
  }
  if (type === 'arm') {
    const order = Array.from({ length: 4 }, () => (R() < 0.5 ? 'red' : 'blue') as 'red' | 'blue')
    if (new Set(order).size === 1) order[2] = order[0] === 'red' ? 'blue' : 'red'
    const red = order.filter((c) => c === 'red').length
    return {
      week, title: 'Sorting shift', brief: 'Four parts, two trays. Red goes left and blue goes right. The arm that finishes first is not always the one with the shortest program.', blocks: [...ARM, ...DATA], maxTime: 120, checks: [{ k: 'placed', zone: 'red tray', colour: 'red', n: red }, { k: 'placed', zone: 'blue tray', colour: 'blue', n: 4 - red }],
      site: own(F.armSort(order)), model: 'for i in range(4):\n    robot.down(robot.distance())\n    robot.grab()\n    robot.up(60)\n    side = 90\n    if robot.colour() == "red":\n        side = -90\n    robot.turn(side)\n    robot.down(robot.distance())\n    robot.release()\n    robot.up(60)\n    robot.turn(0 - side)',
    }
  }
  if (type === 'cleaner') {
    const min = r5(50, 60), x = r5(45, 70), y = r5(50, 60)
    return {
      week, title: `Clean ${min}%`, brief: `Clean ${min}% of a lived-in room. The furniture has moved again. The clock stops when you get there.`, blocks: ['drive', 'back', 'right', 'left', ...GO, ...DATA], maxTime: 180, early: true, checks: [{ k: 'cover', min, verb: 'Clean' }],
      site: own({ ...F.homeRoom, obstacles: F.homeRoom.obstacles.map((o) => (o.name === 'table' ? { ...o, x, y } : o)) }), model: CLEAN,
    }
  }
  if (type === 'courier') {
    const a = 3 + Math.floor(R() * 3), b = 3 + Math.floor(R() * 5), quick = 1.4 + Math.floor(R() * 4) * 0.3, street = F.streetBusy(a, b)
    return {
      week, title: 'Rush hour', brief: 'Two crossings and two people in a hurry. Reach the door without making anybody jump.', blocks: ['drive', 'back', 'right', 'left', ...GO, ...DATA], maxTime: 60, checks: [{ k: 'end', zone: 'front door' }, { k: 'nobump' }],
      site: own({ ...street, obstacles: street.obstacles.map((o, i) => (o.move && i === 1 ? { ...o, move: { ...o.move, every: quick } } : o)) }), model: 'robot.drive(22)\nfor i in range(2):\n    while robot.distance() <= 40:\n        pass\n    robot.drive(52)',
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

// ---------- the class board ----------
/** Below this many students everybody can work out who came last, so there is no board. */
export const SMALL = 8
export type BoardId = 'time' | 'blocks' | 'clean' | 'better'
export type Run = { id: string; who: string; name: string; time: number; blocks: number; bumps: number }
export type First = { who: string; time: number }
/** Places on one board: everybody's best for it. `cut` is how much of a first time has gone, as a percentage. */
export function places(runs: Run[], board: BoardId, firsts: First[] = []): (Run & { rank: number; cut?: number })[] {
  const best = new Map<string, Run>(), less = (a: Run, b: Run) => (board === 'blocks' ? a.blocks - b.blocks || a.time - b.time : a.time - b.time || a.blocks - b.blocks)
  for (const r of runs) { if (board === 'clean' && r.bumps) continue; const o = best.get(r.who); if (!o || less(r, o) < 0) best.set(r.who, r) }
  let l: (Run & { cut?: number })[] = [...best.values()]
  if (board === 'better') {
    l = l.flatMap((r) => { const f = firsts.find((x) => x.who === r.who), cut = f ? Math.round(((f.time - r.time) / f.time) * 100) : 0; return cut > 0 ? [{ ...r, cut }] : [] }).sort((a, b) => b.cut! - a.cut! || less(a, b))
  } else l.sort(less)
  return l.map((r, i) => ({ ...r, rank: i + 1 }))
}
/** What one student is shown: the top three, themselves, and the person on either side. */
export const around = <T extends { rank: number; who: string }>(l: T[], me: string): T[] => { const i = l.findIndex((r) => r.who === me); return l.filter((_, k) => k < 3 || (i >= 0 && Math.abs(k - i) <= 1)) }

import type { Cell, Gate, Track } from '../engine/drive.ts'
import type { Obstacle, RobotKind, Site, Zone } from '../engine/types.ts'
import * as F from './fleet-sites.ts'
import type { BlockId, Level } from './levels.ts'
import { mower3, ob, zone } from './sites.ts'

// Test Drive: one course for each robot, driven by hand. The same course can then be done in code, so
// students feel what a robot can do before they have to describe it. tests/drive.test.ts drives every one.

export type Course = Track & {
  kind: RobotKind
  name: string
  line: string
  /** What the person does, in the words on the buttons. */
  how: string
  /** Seconds for gold, silver and bronze. A bump adds two. */
  times: [number, number, number]
  /** The mission to open when the drive becomes a program. */
  level?: string
  /** What times are kept under: the robot on its own, or with the conditions after a colon. */
  key: string
  mode?: Mode
  /** A short first go: no medals, nothing recorded. */
  practice?: boolean
}
export type Mode = 'mirror' | 'night' | 'rain' | 'wind'
const tall = (o: Obstacle, t: number, under?: number): Obstacle => ({ ...o, tall: t, ...(under === undefined ? {} : { under }) })
const box = (x: number, y: number, w: number, h: number, n: number, t = 26): Obstacle => tall(ob('container', x, y, w, h, `container ${n}`), t)
const walker = (x: number, y: number, dx: number, dy: number, every: number, wait: number, name = 'person'): Obstacle => ({ ...ob('person', x, y, 12, 12, name), move: { dx, dy, every, wait } })
const gate = (x: number, y: number, r = 17, z?: number): Gate => ({ x, y, r, ...(z === undefined ? {} : { z }) })
const pad = (name: string, x: number, y: number, label: string, r = 14): Zone => zone(name, x - r, y - r, r * 2, r * 2, { role: 'goal', label })

const port: Site = {
  id: 'drive-port', name: 'Port', kind: 'port', w: 320, h: 230, floor: 'grey', start: { x: 34, y: 200, h: 0 }, walled: false, rail: true, zones: [],
  obstacles: [box(58, 64, 24, 120, 1, 28), box(92, 62, 24, 60, 2, 26), box(96, 184, 60, 22, 3, 16), box(150, 60, 24, 78, 4, 26), box(206, 120, 24, 62, 5, 18), box(196, 40, 60, 22, 6, 34), box(264, 94, 24, 60, 7, 22), box(230, 196, 40, 20, 8, 15)],
}
const wind: Site = {
  id: 'drive-wind', name: 'Wind farm', kind: 'wind', robot: 'drone', w: 300, h: 240, floor: 'green', start: { x: 34, y: 206, h: 0 }, walled: false, rail: true, zones: [pad('landing pad', 262, 206, 'H', 18)],
  obstacles: [tall(ob('hedge', 0, 150, 110, 9), 24), ob('turbine', 138, 104, 20, 20, 'tower'), tall(ob('tree', 60, 40, 14, 14, 'tree'), 50), ob('house', 196, 128, 44, 34, 'house'), tall(ob('hedge', 176, 74, 124, 9), 34), tall(ob('tree', 104, 196, 14, 14, 'tree'), 44)],
}
const street: Site = {
  id: 'drive-street', name: 'Street', kind: 'street', robot: 'courier', w: 280, h: 200, floor: 'grey', start: { x: 24, y: 172, h: 0 }, walled: false, rail: true,
  zones: [zone('road', 0, 86, 280, 40, { colour: 'black' })],
  obstacles: [ob('house', 40, 8, 44, 30, 'house'), ob('house', 118, 8, 44, 30, 'house'), ob('house', 196, 8, 44, 30, 'house'), ob('car', 150, 90, 44, 18, 'parked car'), ob('tree', 100, 146, 14, 14, 'tree'), ob('bench', 196, 176, 30, 10, 'bench'), ob('tree', 240, 142, 14, 14, 'tree'),
walker(95, 14, 0, 62, 2.4, 1.6), walker(112, 98, 0, 60, 2.6, 1.2, 'cyclist'), walker(174, 110, 0, 48, 2.2, 1.6)],
}
const step = (x: number, y: number, h: number, t: number) => tall(ob('step', x, y, 44, h, 'step'), t)
const pipe = (x: number, y: number) => tall(ob('pipe', x, y, 44, 8, 'pipe'), 30, 17)
const plant: Site = {
  id: 'drive-plant', name: 'Power plant', kind: 'plant', robot: 'dog', w: 240, h: 230, floor: 'grey', start: { x: 58, y: 212, h: 0 }, walled: true, zones: [],
  obstacles: [tall(ob('tank', 2, 60, 34, 124, 'tank'), 30), tall(ob('tank', 80, 56, 34, 132, 'tank'), 30), tall(ob('tank', 126, 56, 34, 132, 'tank'), 26), tall(ob('tank', 204, 60, 34, 124, 'tank'), 24), step(36, 150, 10, 14), pipe(36, 106), step(36, 62, 12, 20), pipe(160, 70), step(160, 104, 10, 14), pipe(160, 150)],
}
const c = (x: number, y: number, z?: number): Cell => ({ x, y, ...(z === undefined ? {} : { z }) })
const orderly = F.armSort(['red', 'blue', 'red', 'blue'])

/** Cells lie off the quickest line on purpose: is the detour worth the charge? */
const CELLS: Record<RobotKind, Cell[]> = {
  rover: [c(100, 152), c(178, 206), c(226, 24), c(290, 72)], drone: [c(76, 180, 18), c(22, 62, 82), c(266, 112, 50), c(230, 182, 62)], dog: [c(16, 24), c(120, 12), c(224, 24), c(100, 212)], courier: [c(24, 24), c(262, 62), c(60, 150), c(180, 160)],
  worker: [c(150, 100), c(20, 24), c(90, 104)], humanoid: [c(154, 24), c(152, 124), c(90, 62)], arm: [c(140, 45, 40), c(60, 45, 40), c(100, 140, 50)], mower: [c(12, 88), c(88, 88), c(60, 38)], cleaner: [c(106, 14), c(12, 14), c(108, 98)],
}
const course = (o: Omit<Course, 'key' | 'cells'>): Course => ({ ...o, key: o.kind, cells: CELLS[o.kind] })
export const COURSES: Course[] = ([
  { kind: 'rover', name: 'Quay sprint', line: 'Weave through the container stacks.', how: 'Twelve gates. Lift off before the corners, because it slides.', site: port, max: 180, times: [22.5, 29, 46], level: 'd-rover',
    gates: [gate(34, 120), gate(34, 38), gate(108, 32), gate(133, 70), gate(133, 146), gate(184, 164), gate(190, 90), gate(247, 90), gate(247, 174), gate(304, 174), gate(304, 112), gate(304, 44)] },
  { kind: 'drone', name: 'Turbine run', line: 'Eight rings, up and round the tower.', how: 'Climb before you go. Each ring is at its own height, and the drone drifts after you let go.', site: wind, max: 180, times: [13.5, 19, 36], level: 'd-drone',
    gates: [gate(34, 170, 16, 45), gate(44, 100, 16, 60), gate(104, 56, 16, 80), gate(180, 40, 16, 95), gate(250, 60, 16, 70), gate(194, 102, 16, 60), gate(152, 170, 16, 45), gate(190, 200, 16, 30)] },
  { kind: 'dog', name: 'Pipe gallery', line: 'Up, over, under and back.', how: 'Hold Climb for the steps and Crouch for the pipes. It is quicker when it walks.', site: plant, max: 180, times: [15, 21, 36], level: 'd-dog',
    gates: [gate(58, 132, 18), gate(58, 88, 18), gate(58, 34, 18), gate(120, 32, 18), gate(182, 34, 18), gate(182, 92, 18), gate(182, 132, 18), gate(182, 200, 18)] },
  { kind: 'courier', name: 'Lunch rush', line: 'Three doors on a busy street.', how: 'People set off at a different moment every time. Ring the bell and the ones near you wait. Driving into somebody costs five seconds.', site: street, max: 180, times: [15.5, 21, 40], level: 'd-courier',
    gates: [gate(24, 106), gate(62, 52), gate(140, 52), gate(218, 52), gate(220, 134), gate(140, 134), gate(140, 176)] },
  { kind: 'worker', name: 'Stack the pallet', line: 'Three crates, one pallet, your hands.', how: 'Face a crate and press Grab. Face the pallet and press it again to let go.', site: F.bayStack, gates: [], job: { checks: [{ k: 'placed', zone: 'pallet', n: 3 }] }, max: 240, times: [21, 30, 60], level: 'f-worker-stack' },
  { kind: 'humanoid', name: 'Ten-minute tidy', line: 'Every toy in the box.', how: 'Pick up each toy, then drop it anywhere in the yellow box.', site: F.homeTidy, gates: [], job: { checks: [{ k: 'placed', zone: 'toy box', n: 3 }] }, max: 240, times: [20.5, 29, 58], level: 'f-home-tidy' },
  { kind: 'arm', name: 'Hand sorting', line: 'Red to the left, blue to the right.', how: 'Turn, reach and lower, then press Grab. Lift before you turn, or you knock the pile.', site: orderly, gates: [], job: { checks: [{ k: 'placed', zone: 'red tray', colour: 'red', n: 2 }, { k: 'placed', zone: 'blue tray', colour: 'blue', n: 2 }] }, max: 240, times: [26, 38, 72] },
  { kind: 'mower', name: 'Beat the rain', line: 'Cut 80% of the lawn. Mind the pool.', how: 'Whatever you drive over is cut. Overlap your rows a little.', site: { ...mower3, id: 'drive-lawn', walled: false, rail: true }, gates: [], job: { checks: [{ k: 'cover', min: 80 }] }, max: 180, times: [34, 48, 80] },
  { kind: 'cleaner', name: 'Before they get home', line: 'Clean half of the room.', how: 'It turns on the spot. Work in rows, then go back for the corners.', site: { ...F.homeRoom, id: 'drive-room' }, gates: [], job: { checks: [{ k: 'cover', min: 50, verb: 'Clean' }] }, max: 180, times: [26, 38, 75] },
] satisfies Omit<Course, 'key' | 'cells'>[]).map(course)
/** The first five gates of the Quay sprint, for somebody who has never held the controls. */
export const PRACTICE: Course = { ...COURSES[0], key: 'practice', practice: true, name: 'Five gates', line: 'A short first go.', how: 'Five gates and no clock to worry about. Push forward, steer, and lift off before the corners.', gates: COURSES[0].gates.slice(0, 5), cells: COURSES[0].cells?.slice(0, 1), times: [10, 16, 30] }
delete PRACTICE.level
/** Where the rain gathers: just where you would like to brake. */
const PUDDLES: Partial<Record<RobotKind, [number, number, number][]>> = {
  rover: [[36, 74, 13], [122, 46, 12], [134, 118, 13], [184, 138, 12], [247, 128, 13], [303, 142, 12]], courier: [[40, 66, 12], [104, 54, 13], [190, 54, 12], [218, 100, 14], [164, 132, 12]], mower: [[30, 40, 12], [80, 74, 10]],
}
export const courseOf = (k: string) => COURSES.find((c) => c.kind === k)
export const MEDALS = ['Gold', 'Silver', 'Bronze'] as const
/** 3 for gold, 2 for silver, 1 for finishing. */
export const starsFor = (c: Course, time: number) => (time <= c.times[0] ? 3 : time <= c.times[1] ? 2 : 1)

// ---------- the same courses, in other conditions ----------
export const MODES: Record<Mode, { name: string; line: string; slower: number }> = {
  mirror: { name: 'Mirror', line: 'Left is right. Your thumbs only learned one way round.', slower: 1 },
  night: { name: 'Night', line: 'The lights are off. You see what the lamp sees.', slower: 1.05 },
  rain: { name: 'Rain', line: 'Half the grip, and next to none in the puddles. Brake twice as early.', slower: 1.18 },
  wind: { name: 'Gale', line: 'The wind swings and gusts. Lean into it.', slower: 1.2 },
}
/** The conditions a robot can meet. Wheels mind the rain and rotors mind the wind. Indoors there is neither. */
export const modesFor = (k: RobotKind): Mode[] => ['mirror', 'night', ...(k === 'rover' || k === 'courier' || k === 'mower' ? ['rain' as const] : k === 'drone' ? ['wind' as const] : [])]
const flip = (s: Site): Site => ({
  ...s, start: { ...s.start, x: s.w - s.start.x, h: s.start.h ? 360 - s.start.h : 0 }, zones: s.zones.map((z) => ({ ...z, x: s.w - z.x - z.w })), items: s.items?.map((i) => ({ ...i, x: s.w - i.x })),
  obstacles: s.obstacles.map((o) => ({ ...o, x: s.w - o.x - o.w, ...(o.move ? { move: { ...o.move, dx: -o.move.dx } } : {}) })),
})
const made = new Map<string, Course>()
/** A course by its key, such as rover or rover:rain. Always the same object, so nothing is built twice. */
export function courseFor(key: string): Course | undefined {
  const [kind, m] = key.split(':'), c = courseOf(kind)
  if (key === 'practice') return PRACTICE
  if (!c || !m) return c
  const mode = m as Mode
  if (!modesFor(c.kind).includes(mode)) return undefined
  const old = made.get(key)
  if (old) return old
  const k = MODES[mode].slower, id = `${c.site.id}-${mode}`, turn = (q: number) => (mode === 'mirror' ? c.site.w - q : q)
  const site: Site = { ...(mode === 'mirror' ? flip(c.site) : c.site), id, ...(mode === 'night' ? { dark: true } : mode === 'rain' ? { wet: true, puddles: PUDDLES[c.kind]?.map(([x, y, r]) => ({ x, y, r })) } : {}) }
  const next: Course = { ...c, key, mode, site, gates: c.gates.map((g) => ({ ...g, x: turn(g.x) })), cells: c.cells?.map((q) => ({ ...q, x: turn(q.x) })), times: c.times.map((t) => Math.round(t * k * 2) / 2) as Course['times'], ...(mode === 'rain' ? { grip: 0.5 } : mode === 'wind' ? { wind: 18 } : {}) }
  delete next.level // the program belongs to the plain course
  made.set(key, next)
  return next
}
/** The run of the day: the same for everybody, and different tomorrow. */
export function todaysRun(day: string): Course {
  const all = COURSES.flatMap((c) => modesFor(c.kind).map((m) => `${c.kind}:${m}`)), n = Math.floor(Date.parse(`${day}T00:00:00Z`) / 864e5)
  return courseFor(all[(((n * 11) % all.length) + all.length) % all.length])!
}
/** What else to go for on a course, besides the clock. */
export const GOALS = [{ id: 'clean', name: 'Touch nothing' }, { id: 'cells', name: 'Pick up every cell' }, { id: 'rule', name: 'Finish with a co-pilot rule' }] as const
export type GoalId = (typeof GOALS)[number]['id']
export const goalKey = (kind: string, g: GoalId) => `goal:${kind}:${g}`
export const goalsFor = (k: RobotKind) => GOALS.filter((g) => g.id !== 'rule' || k !== 'arm')

// ---------- the same courses, in code ----------
const marked = (c: Course): Site => ({ ...c.site, id: `${c.site.id}-code`, quick: true, zones: [...c.site.zones.filter((z) => z.role !== 'goal'), ...c.gates.map((g, i) => zone(`gate ${i + 1}`, Math.round(g.x - g.r * 0.8), Math.round(g.y - g.r * 0.8), Math.round(g.r * 1.6), Math.round(g.r * 1.6), { role: i === c.gates.length - 1 && c.kind !== 'drone' ? 'goal' : 'mark', label: String(i + 1) })), ...c.site.zones.filter((z) => z.role === 'goal')] })
const code = (kind: RobotKind, o: Pick<Level, 'title' | 'brief' | 'hints'> & { blocks: BlockId[]; model: string; secs: number }): Level => {
  const c = courseOf(kind)!, { secs, ...rest } = o
  return {
    ...rest, id: `d-${kind}`, module: 4, sites: [marked(c)], python: true, wrong: ['robot.wait(1)', 'robot.beep()', 'robot.turn(90)'],
    checks: [{ k: 'visit', zones: c.gates.map((_, i) => `gate ${i + 1}`) }, ...(kind === 'drone' ? [{ k: 'did' as const, what: 'land' as const }] : [])], maxTime: 150, stars: [{ k: 'nobump' }, { k: 'maxTime', s: secs }],
  }
}
/** The course as its program will meet it. The four courses in code let programs use the robot's full speed. */
export const inCode = (c: Course): Course => (c.level?.startsWith('d-') ? { ...c, site: { ...c.site, quick: true } } : c)
const GO: BlockId[] = ['drive', 'back', 'right', 'left', 'speed', 'repeat', 'go', 'stop', 'waitUntil', 'wait', 'def']
export const DRIVE_LEVELS: Level[] = [
  code('rover', { title: 'Quay sprint, in code', brief: 'The same gates, with no hands. Pass all of them in order. Out here a program may go as fast as your hands did, up to 110 cm/s.', blocks: GO, secs: 22.5, model: 'robot.speed(90)\nrobot.drive(168)\nrobot.turn(90)\nrobot.drive(99)\nrobot.turn(90)\nrobot.drive(132)\nrobot.turn(-90)\nrobot.drive(57)\nrobot.turn(-90)\nrobot.drive(74)\nrobot.turn(90)\nrobot.drive(57)\nrobot.turn(90)\nrobot.drive(84)\nrobot.turn(-90)\nrobot.drive(57)\nrobot.turn(-90)\nrobot.drive(130)', hints: ['Which corners in your drive were really needed?', 'Set the speed first: this robot can do 90 and still stop in time. Then join two short drives in the same direction into one.', 'The blue readings give the distance to the next container. Drive, turn 90, drive is often enough.'] }),
  code('drone', { title: 'Turbine run, in code', brief: 'Fly over all eight markers in order, then land. The hedges are 24 and 34 cm tall, and the tower is taller than you can fly. The speed can go up to 125 cm/s here.', blocks: ['up', 'down', ...GO], secs: 19, model: 'robot.speed(90)\nrobot.up(60)\nrobot.drive(156)\nrobot.turn(90)\nrobot.drive(216)\nrobot.turn(90)\nrobot.drive(52)\nrobot.turn(90)\nrobot.drive(56)\nrobot.turn(-90)\nrobot.drive(68)\nrobot.turn(90)\nrobot.drive(42)\nrobot.turn(-90)\nrobot.drive(30)\nrobot.turn(-90)\nrobot.drive(38)\nrobot.down(60)', hints: ['How high do you have to be to clear everything except the tower and the trees?', 'Climb once at the start and stay there. Changing height takes time, and the landing alone is about three seconds.', 'At 60 cm you clear both hedges, the house and both trees. Go up 60 first and come down 60 last.'] }),
  code('dog', { title: 'Pipe gallery, in code', brief: 'The same gallery on its own. Pass every gate in order, with the right legs for each obstacle. The dog can walk at up to 100 cm/s here.', blocks: ['stance', ...GO, 'if', 'ifelse'], secs: 16, model: 'robot.speed(90)\nrobot.stance("climb")\nrobot.drive(72)\nrobot.stance("crouch")\nrobot.drive(48)\nrobot.stance("climb")\nrobot.drive(58)\nrobot.stance("walk")\nrobot.turn(90)\nrobot.drive(124)\nrobot.turn(90)\nrobot.stance("crouch")\nrobot.drive(54)\nrobot.stance("climb")\nrobot.drive(42)\nrobot.stance("crouch")\nrobot.drive(70)', hints: ['What does the dog have to do before it reaches each obstacle?', 'Change stance, walk past the obstacle, change back. That is one pattern, used six times.', 'height ahead is 20 or less for a step and 30 for a pipe, so the dog can choose for itself.'] }),
  code('courier', { title: 'Lunch rush, in code', brief: 'Visit all seven stops in order without touching anybody. People move, so the safest program looks before it goes. The speed can go up to 90 cm/s.', blocks: [...GO, 'if', 'ifelse', 'beep'], secs: 21, model: 'def let_them_pass():\n    while robot.distance() > 30:\n        pass\n    while robot.distance() < 30:\n        pass\n\nrobot.speed(90)\nrobot.drive(120)\nrobot.turn(90)\nrobot.drive(56)\nlet_them_pass()\nrobot.drive(138)\nrobot.turn(90)\nrobot.drive(82)\nrobot.turn(90)\nlet_them_pass()\nrobot.drive(78)\nrobot.turn(-90)\nrobot.drive(42)', hints: ['What did you do by hand when somebody walked in front of you?', 'An empty path is not proof. Somebody may be about to step out, so stop close to where they cross and let one person go by first.', 'Stop just before the crossing. Wait until distance < 30, then wait until distance > 30, and go at once.'] }),
]

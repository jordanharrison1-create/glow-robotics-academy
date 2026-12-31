import type { Progress } from '../engine/progress.ts'
import { rng } from '../engine/maths.ts'
import { Sim } from '../engine/sim.ts'
import type { Site } from '../engine/types.ts'
import { programOf } from './levels.ts'
import * as S from './sites.ts'

// Experiments. The student makes a guess, changes one thing, collects results from the simulator and says what
// they show. Nothing is made up: every point on the graph is a real run. tests/experiments.test.ts checks that
// each one has something to find.

export type Point = { x: number; y: number; /** Which of the two conditions. */ s: number }
export type Experiment = {
  id: string; title: string; ask: string; art: string; opens: string
  x: { name: string; unit: string; values: number[] }
  y: { name: string; unit: string; max: number }
  /** A second condition to compare, once the first line is drawn. */
  also?: { name: string; options: [string, string] }
  /** Things that must not change, or the test is not fair. */
  same: string[]
  guess: { q: string; options: string[]; right: number }
  site: (x: number, s: number) => Site
  code: (x: number, s: number) => string
  /** Results differ from run to run, as they would with a real robot, so more than one is needed. */
  noisy?: boolean; /** Runs of each value before the averages can be trusted. */ each?: number; maxTime?: number; hold?: (s: number) => number
  /** `brake` is how far it rolled after it last held its top speed. */
  read: (s: Sim, x: number, brake: number) => number
  /** Enough results to say something: this many different values. */
  need: number
  claims: string[]; best: number
  reply: string[]
  why: string
  real: string
  subject: string
}
const stop = (v: number) => `robot.speed(${v})\nrobot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.stop()`
const brakeTrack: Site = { ...S.trackMark, id: 'exp-brake', name: 'Braking track', h: 130, start: { x: 50, y: 116, h: 0 }, zones: [S.zone('line', 6, 6, 88, 60, { colour: 'blue', role: 'mark', label: 'Brake here' })] }
const lap = (n: number) => `for i in range(${n * 4}):\n    robot.drive(50)\n    robot.turn(90)`
const mow = (t: string) => `from random import randint\nwhile True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(${t})`

export const EXPERIMENTS: Experiment[] = [
  {
    id: 'brake', title: 'Twice as fast, how much further?', art: 'm5', opens: 'Goes with week 6',
    ask: 'This robot carries a full load and brakes the moment it sees blue. How far does it travel before it stops, and what does speed do to that?',
    x: { name: 'Speed', unit: 'cm/s', values: [10, 15, 20, 25, 30, 35, 40, 45, 50] }, y: { name: 'Braking distance', unit: 'cm', max: 28 },
    also: { name: 'Floor', options: ['Dry', 'Wet'] }, same: ['The robot and its load', 'Where it starts braking', 'The program, apart from one number'],
    guess: { q: 'You double the speed. What happens to the braking distance?', options: ['It stays about the same', 'It doubles', 'It gets about four times longer'], right: 2 },
    site: () => brakeTrack, code: (x) => stop(x), hold: (s) => (s ? 0.13 : 0.3),
    read: (_, __, brake) => brake, need: 5,
    claims: ['Speed makes no real difference', 'Double the speed, double the distance', 'Double the speed, about four times the distance'], best: 2,
    reply: ['Look at the first and the last point. They are a long way apart.', 'If that were true, the points would lie on a straight line. Compare 20 with 40.', 'Yes. The line curves upwards. Compare 20 with 40, or 25 with 50.'],
    why: 'A moving robot has to get rid of its energy to stop, and that energy grows with the square of the speed. Twice the speed is four times the energy, so it needs four times the distance.',
    real: 'The same is true of cars. It is why a small cut in speed limits near schools makes a large difference.', subject: 'Physics: motion and energy. Maths: squares and graphs that curve',
  },
  {
    id: 'cover', title: 'The best turn for a mower', art: 'm9', opens: 'Goes with week 10',
    ask: 'A mower turns by the same angle at every edge. How much of the lawn does each angle cut in one minute?',
    x: { name: 'Turn', unit: '°', values: [90, 95, 100, 105, 110, 115, 120, 125, 130, 135, 140, 145, 150, 155, 160, 170, 180] }, y: { name: 'Lawn mowed', unit: '%', max: 100 },
    also: { name: 'Turn is', options: ['Always the same', 'Up to 20° either way'] }, same: ['The lawn', 'The time, one minute', 'The speed'],
    guess: { q: 'What will the graph look like?', options: ['A smooth curve with one best angle', 'It jumps up and down', 'A flat line'], right: 1 },
    site: () => S.mower3, code: (x, s) => mow(s ? `randint(${x - 20}, ${x + 20})` : `${x}`), maxTime: 60, noisy: true, read: (s) => s.coverage, need: 7,
    claims: ['Bigger turns always cut more', 'One angle can do well and the next one badly', 'Every angle does about the same'], best: 1,
    reply: ['Look at 180. It is the biggest turn and one of the worst.', 'Yes. Some angles fall into a loop and others don\'t, and you can\'t tell which by looking at the number.', 'Compare your highest point with your lowest.'],
    why: 'Some angles lead the mower back onto its own lines. A tiny change can break that loop or start a new one, so neighbours on the graph can be far apart. A random turn takes the edge off both: rarely the best, rarely stuck.',
    real: 'This is why engineers test many settings and do not trust the one that happened to work first.', subject: 'Maths: angles and patterns. Science: fair testing',
  },
  {
    id: 'drift', title: 'Small errors add up', art: 'm3', opens: 'Goes with week 4',
    ask: 'Real wheels slip a little. After several laps of a square, how far is the robot from where it began?',
    x: { name: 'Laps', unit: '', values: [1, 2, 3, 4, 6, 8] }, y: { name: 'Distance from the start', unit: 'cm', max: 16 }, same: ['The size of the square', 'The program, apart from one number', 'The floor'],
    guess: { q: 'What happens as it does more laps?', options: ['It stays about as accurate', 'It tends to finish further away', 'It gets better with practice'], right: 1 },
    site: () => ({ ...S.trackMark, id: 'exp-drift', name: 'Test floor', w: 140, h: 140, zones: [S.zone('start', 37, 87, 16, 16, { colour: 'white', role: 'mark', label: 'Start' })], start: { x: 45, y: 95, h: 0 } }), code: (x) => lap(x), noisy: true, each: 10, maxTime: 150,
    read: (s) => Math.hypot(s.x - s.site.start.x, s.y - s.site.start.y), need: 5,
    claims: ['More laps, usually further from the start', 'The number of laps makes no difference', 'It is exactly the same every time'], best: 0,
    reply: ['Yes. No single run proves it, and three runs of each can still fool you. With ten, the averages climb.', 'Run each one ten times and compare the averages for 1 and 8.', 'Run the same number of laps twice. The dots don\'t land on each other.'],
    why: 'Each slip is tiny, but the robot never finds out about it, so the next lap starts from the wrong place. The errors pile up. A sensor that checks for a line or a wall each lap would stop that.',
    real: 'Self-driving cars and ships have the same problem, so they keep checking against landmarks or satellites.', subject: 'Science: random error and averages. Geography: navigation',
  },
  {
    id: 'cut', title: 'How close is too close?', art: 'm6', opens: 'Goes with week 6',
    ask: 'The robot has to stop near a crate without touching it, on a wet floor and with a sensor that wobbles. Which cut-off leaves the best gap?',
    x: { name: 'Stop when distance is under', unit: 'cm', values: [2, 4, 6, 8, 10, 12, 15, 18, 22, 26] }, y: { name: 'Gap left', unit: 'cm', max: 26 },
    also: { name: 'Speed', options: ['20 cm/s', '45 cm/s'] }, same: ['The crate', 'The wet floor', 'The sensor'],
    guess: { q: 'The program says "stop when it is under 10". What gap will be left?', options: ['Exactly 10 cm', 'Less than 10 cm', 'More than 10 cm'], right: 1 },
    site: () => S.whStop(40), code: (x, s) => `robot.speed(${s ? 45 : 20})\nrobot.forward()\nwhile robot.distance() >= ${x}:\n    pass\nrobot.stop()`, noisy: true, hold: () => 0.25, read: (s) => s.distance, need: 5,
    claims: ['The gap is the same as the cut-off', 'The gap is always smaller than the cut-off, more so at speed', 'The gap has nothing to do with the cut-off'], best: 1,
    reply: ['Pick any point and compare the two numbers.', 'Yes. The robot is still moving when it decides to stop, so some of the gap is used up by braking.', 'The points climb from left to right, so there is a link.'],
    why: 'The cut-off is where braking begins, not where it ends. So the right cut-off is the gap you want, plus the braking distance, plus a little for a sensor that is not perfect.',
    real: 'A driver\'s safe gap works the same way: time to react, plus distance to brake, plus something to spare.', subject: 'Maths: linear graphs. Road safety',
  },
]
export const experiment = (id: string) => EXPERIMENTS.find((e) => e.id === id)
/** One trial. The same trial number always gives the same result, so a class can check each other's work. */
export function trialOf(e: Experiment, x: number, s: number, n: number) {
  const seed = 1 + Math.floor(rng(n * 977 + x * 31 + s * 7)() * 1e6)
  const sim = new Sim(e.site(x, s), programOf(e.code(x, s)), { maxTime: e.maxTime ?? 60, real: !steady(e, s), seed, hold: e.hold?.(s) })
  let top = 0, bx = sim.x, by = sim.y
  while (sim.status === 'running') { sim.step(); const v = Math.abs(sim.v); if (v >= top) { top = v; bx = sim.x; by = sim.y } }
  return { sim, y: Math.round(e.read(sim, x, Math.hypot(sim.x - bx, sim.y - by)) * 10) / 10 }
}
/** The same setting always gives the same answer, so running it twice adds nothing. */
export const steady = (e: Experiment, s: number) => !e.noisy || (e.id === 'cover' && s === 0)
export const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / (l.length || 1)

// ---------- what is kept ----------
export const pack = (l: Point[]) => l.map((p) => `${p.x},${p.y},${p.s}`).join(';')
export const unpack = (t = ''): Point[] => t.split(';').flatMap((r) => { const [x, y, s] = r.split(',').map(Number); return r && [x, y, s].every(Number.isFinite) ? [{ x, y, s }] : [] })
export const MOST = 90
/** A finished experiment: a claim, the results behind it, and a sentence that uses them. */
export const finished = (p: Progress, id: string) => (p.folder[`exp:${id}`]?.text ?? '').trim().split(/\s+/).filter(Boolean).length >= 8 && !!p.folder[`exp:${id}`]?.a
export const experimentsDone = (p: Progress) => EXPERIMENTS.filter((e) => finished(p, e.id)).length

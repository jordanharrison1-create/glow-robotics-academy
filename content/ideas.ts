import type { Sim } from '../engine/sim.ts'
import type { Site } from '../engine/types.ts'
import * as S from './sites.ts'

// One idea per module, felt before it is explained: drag a number and the whole run redraws at once.
// tests/ideas.test.ts checks that each goal can be reached, and isn't already met at the start.

export type Vals = Record<string, number>
export type Knob = { id: string; label: string; start: number } & ({ min: number; max: number; step: number; unit: string } | { options: [number, string][] })
export type Idea = {
  title: string
  ask: string
  knobs: Knob[]
  site: (v: Vals) => Site
  code: (v: Vals) => string
  ok: (s: Sim, v: Vals) => boolean
  /** The goal has to be met with each option of this knob, so students try them all. */
  every?: string
  read?: (s: Sim, v: Vals) => [string, string][]
  learn: string
  answer: Vals[]
  maxTime?: number
}
const home = (s: Sim) => Math.hypot(s.x - s.site.start.x, s.y - s.site.start.y)
const slide = (id: string, label: string, start: number, min: number, max: number, step: number, unit: string): Knob => ({ id, label, start, min, max, step, unit })
const cm = (n: number) => `${Math.round(n)} cm`
const orders = S.trackOrders
const poly: Site = { ...S.trackMark, id: 'idea-poly', zones: [], start: { x: 30, y: 72, h: 0 } }

export const IDEAS: Record<string, Idea> = {
  m0: {
    title: 'Steer it with numbers', ask: 'Drag the numbers until the path ends on the mark.', site: () => S.trackCorner,
    knobs: [slide('a', 'First drive', 30, 0, 80, 5, ' cm'), slide('t', 'Turn', 45, 0, 180, 15, '°'), slide('b', 'Second drive', 30, 0, 80, 5, ' cm')],
    code: (v) => `robot.drive(${v.a})\nrobot.turn(${v.t})\nrobot.drive(${v.b})`, ok: (s) => s.inZone('mark'),
    learn: 'The robot did exactly what the numbers said. It has no idea where the mark is. You do.', answer: [{ a: 60, t: 90, b: 60 }],
  },
  m2: {
    title: 'Same blocks, new order', ask: 'You have the same three blocks every time. Which order reaches the square?', site: () => orders,
    knobs: [{ id: 'o', label: 'Order', start: 0, options: [[0, 'Drive 45, turn, drive 20'], [1, 'Turn, drive 45, drive 20'], [2, 'Drive 20, turn, drive 45']] }],
    code: (v) => [['robot.drive(45)', 'robot.turn(90)', 'robot.drive(20)'], ['robot.turn(90)', 'robot.drive(45)', 'robot.drive(20)'], ['robot.drive(20)', 'robot.turn(90)', 'robot.drive(45)']][v.o].join('\n'), ok: (s) => s.inZone('square'),
    learn: 'Nothing changed except the order, and the robot finished somewhere else. A program is a list, not a pile.', answer: [{ o: 2 }],
  },
  m3: {
    title: 'Close the shape', ask: 'Change the loop and the turn until the robot ends where it started. Then try a different number of sides.', site: () => poly,
    knobs: [slide('n', 'Times round the loop', 5, 3, 8, 1, ''), slide('t', 'Turn', 60, 30, 150, 1, '°')],
    code: (v) => `for i in range(${v.n}):\n    robot.drive(${Math.round(110 / v.n)})\n    robot.turn(${v.t})`, ok: (s, v) => home(s) < 3 && v.n * v.t >= 355 && v.n * v.t <= 365,
    read: (s, v) => [['Total turn', `${v.n * v.t}°`], ['Gap to the start', cm(home(s))]],
    learn: 'It closes when the turns add up to 360°. So the turn is 360 divided by the number of sides.', answer: [{ n: 4, t: 90 }, { n: 5, t: 72 }],
  },
  m4: {
    title: 'One leg at a time', ask: 'Get to the last checkpoint without touching the pool. Set the first leg, then the second, then the third.', site: () => S.mower2b,
    knobs: [slide('a', 'Leg 1', 30, 10, 74, 2, ' cm'), slide('b', 'Leg 2', 30, 10, 70, 2, ' cm'), slide('c', 'Leg 3', 10, 0, 40, 2, ' cm')],
    code: (v) => `robot.drive(${v.a})\nrobot.turn(90)\nrobot.drive(${v.b})\nrobot.turn(90)\nrobot.drive(${v.c})`, ok: (s) => s.inZone('checkpoint 3') && s.status === 'done',
    learn: 'You solved three small problems, not one big one. Engineers call it decomposition.', answer: [{ a: 66, b: 64, c: 22 }],
  },
  m5: {
    title: 'Move the crate', ask: 'Set the sensor number so the robot stops 6 to 14 cm away. Then move the crate. Does the gap change?', site: (v) => S.whStop(v.y),
    knobs: [slide('d', 'Stop when distance is under', 50, 6, 60, 2, ' cm'), slide('y', 'Crate position', 40, 24, 84, 4, '')],
    code: (v) => `robot.forward()\nwhile robot.distance() >= ${v.d}:\n    pass\nrobot.stop()`, ok: (s, v) => v.y !== 40 && s.distance >= 6 && s.distance <= 14,
    read: (s) => [['Gap', cm(s.distance)], ['Drove', cm(s.site.start.y - s.y)]],
    learn: 'The distance driven changes, but the gap stays the same. A sensor lets one program handle things you did not plan for.', answer: [{ d: 12, y: 60 }],
  },
  m6: {
    title: 'Pick the cut-off', ask: 'The robot looks left and compares the reading with your number. Find a number that works in both buildings.', site: (v) => S.junction(v.side ? 'right' : 'left', `idea-junction-${v.side}`),
    knobs: [slide('d', 'Blocked if distance is under', 6, 2, 120, 2, ' cm'), { id: 'side', label: 'Building', start: 0, options: [[0, 'Left blocked'], [1, 'Right blocked']] }],
    code: (v) => `robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < ${v.d}:\n    robot.turn(180)\nrobot.drive(58)`, ok: (s) => s.inZone('survivor'), every: 'side',
    learn: 'Too low and it never sees the rubble. Too high and it thinks everything is rubble. Every decision needs a sensible cut-off.', answer: [{ d: 40, side: 0 }, { d: 40, side: 1 }],
  },
  m7: {
    title: 'One number is wrong', ask: 'This should drive a square and finish at the start. One number is wrong. Change one, look, and put it back if it did not help.', site: () => S.mower1,
    knobs: [slide('n', 'Times round the loop', 4, 2, 6, 1, ''), slide('d', 'Drive', 70, 40, 80, 5, ' cm'), slide('t', 'Turn', 80, 60, 120, 5, '°')],
    code: (v) => `for i in range(${v.n}):\n    robot.drive(${v.d})\n    robot.turn(${v.t})`, ok: (s, v) => home(s) < 4 && v.n === 4 && v.d === 70,
    learn: 'Changing one thing at a time tells you what mattered. If you change three, you never find out which one fixed it.', answer: [{ n: 4, d: 70, t: 90 }],
  },
  m8: {
    title: 'A number that grows', ask: 'The side gets longer each time round. Mow at least 45% of the lawn without leaving it.', site: () => S.mowerCentre,
    knobs: [slide('a', 'First side', 10, 4, 30, 2, ' cm'), slide('g', 'Grows by', 0, 0, 12, 1, ' cm')],
    code: (v) => `side = ${v.a}\n\nfor i in range(12):\n    robot.drive(side)\n    robot.turn(90)\n    side += ${v.g}`, ok: (s) => s.coverage >= 45 && s.status === 'done',
    read: (s) => [['Mowed', `${Math.floor(s.coverage)}%`]],
    learn: 'With growth at 0, side never changes and the robot goes round one small square. A variable is useful because it can change while the program runs.', answer: [{ a: 10, g: 6 }],
  },
  m9: {
    title: 'The best bounce', ask: 'The mower reverses and turns whenever it leaves the grass. Which turn covers at least 80% in one minute?', site: () => S.mower3, maxTime: 60,
    knobs: [slide('t', 'Turn at each edge', 180, 60, 180, 5, '°')],
    code: (v) => `while True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(${v.t})`, ok: (s) => s.coverage >= 80 && s.status !== 'water',
    read: (s) => [['Mowed', `${Math.floor(s.coverage)}%`], ['Pool', s.status === 'water' ? 'Touched it' : 'Dry']],
    learn: 'Turn straight round and it goes over the same strip. At 90 it settles into a loop. Some angles escape and others find a loop of their own, and two that are 5 apart can behave very differently. You only find out by testing.', answer: [{ t: 115 }],
  },
}

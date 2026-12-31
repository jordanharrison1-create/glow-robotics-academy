import { stopEarly, judgeRun, type Goal } from '../engine/judge.ts'
import { hashText, rng } from '../engine/maths.ts'
import { Sim } from '../engine/sim.ts'
import type { Check, Colour, Program, Site } from '../engine/types.ts'
import { ARM, CLEAN, DATA, dogLane, FLY, GO, HANDS, WALK } from './fleet.ts'
import * as F from './fleet-sites.ts'
import { programOf, type BlockId, type Level } from './levels.ts'
import * as S from './sites.ts'

// The Proving Ground: missions that are never the same twice. A program is written against three sites, then
// has to face a hundred it has never seen. The score is how many it gets through, which is how real robot
// software is tested. Every site is checked with our own answer first, so none is impossible.

type R = () => number
export type Trial = {
  id: string; title: string; robot: string; line: string; brief: string
  blocks: BlockId[]; checks: Check[]; maxTime: number; early?: boolean
  make: (r: R) => Site
  model: string
  /** Works on some sites only. Used to check that the score means something. */
  naive: string
  hints: [string, string, string]
  star: Check
}
const int = (r: R, a: number, b: number) => a + Math.floor(r() * (b - a + 1))
const mix = <T,>(r: R, a: T[]) => { const o = [...a]; for (let i = o.length - 1; i > 0; i--) { const j = int(r, 0, i); [o[i], o[j]] = [o[j], o[i]] } return o }
const MOVE: BlockId[] = ['drive', 'back', 'right', 'left', ...GO, ...DATA]
const EXIT = 'while not robot.at("exit"):\n    robot.forward()\n    while not (robot.distance() < 10 or robot.at("exit")):\n        pass\n    robot.stop()\n    if not robot.at("exit"):\n        robot.turn(90)\n        if robot.distance() < 20:\n            robot.turn(180)'

export const TRIALS: Trial[] = [
  {
    id: 'stop', title: 'Stop short', robot: 'rover', line: 'A crate, somewhere ahead.', brief: 'There is a crate somewhere down this aisle, and it is never in the same place twice. Stop 5 to 15 cm from it.',
    blocks: MOVE, checks: [{ k: 'gap', min: 5, max: 15 }], maxTime: 40, star: { k: 'maxBlocks', n: 3 },
    make: (r) => S.whStop(int(r, 8, 100)), model: 'robot.forward()\nwhile robot.distance() >= 12:\n    pass\nrobot.stop()', naive: 'robot.drive(60)',
    hints: ['Can any fixed distance work for a crate that moves?', 'Start driving, then wait for a reading to change.', 'Start driving, wait until distance < 12, stop.'],
  },
  {
    id: 'wall', title: 'Over the wall', robot: 'drone', line: 'It could be knee high or roof high.', brief: 'A wall stands between the drone and the pad. You do not know how high it is. Get over it and land on the pad.',
    blocks: [...FLY, ...GO, ...DATA], checks: [{ k: 'did', what: 'land', zone: 'landing pad' }], maxTime: 60, star: { k: 'nobump' },
    make: (r) => F.windWall(int(r, 14, 104)), model: 'robot.up(10)\nwhile robot.distance() <= 100:\n    robot.up(10)\nrobot.up(8)\nrobot.drive(92)\nrobot.down(150)', naive: 'robot.up(60)\nrobot.drive(92)\nrobot.down(150)',
    hints: ['What does the distance reading say while the wall is still in front?', 'Keep climbing until the way ahead is clear, then a little more for safety.', 'Repeat until distance > 100: up 10. Then up 10, forward 92, down 150.'],
  },
  {
    id: 'lane', title: 'Long lane', robot: 'dog', line: 'Four obstacles, any order.', brief: 'Four obstacles stand between the dog and the control room. Each one is a step or a pipe, and the order changes every time.',
    blocks: [...WALK, ...GO, ...DATA], checks: [{ k: 'end', zone: 'control room' }], maxTime: 90, star: { k: 'nobump' },
    make: (r) => { const n = mix(r, ['step', 'pipe', r() < 0.5 ? 'step' : 'pipe', r() < 0.5 ? 'step' : 'pipe'] as ('step' | 'pipe')[]); return F.plantLane(n) }, model: dogLane(4, 'climb', 'crouch', undefined, 37), naive: dogLane(4, 'climb', 'climb', undefined, 37),
    hints: ['Which reading tells a step from a pipe?', 'height ahead is 20 or less for a step, and 30 for a pipe.', 'Four times: walk up to the obstacle, read the height, choose the legs, go 37 cm so the back legs are clear too, stand up again.'],
  },
  {
    id: 'sort', title: 'Mixed tray', robot: 'arm', line: 'Four parts in a pile nobody sorted.', brief: 'Two red parts and two blue parts, stacked in any order. Red goes to the left tray and blue to the right.',
    blocks: [...ARM, ...DATA], checks: [{ k: 'placed', zone: 'red tray', colour: 'red', n: 2 }, { k: 'placed', zone: 'blue tray', colour: 'blue', n: 2 }], maxTime: 120, star: { k: 'maxBlocks', n: 15 },
    make: (r) => F.armSort(mix(r, ['red', 'red', 'blue', 'blue'] as Colour[])), naive: 'for i in range(2):\n    robot.down(robot.distance())\n    robot.grab()\n    robot.up(60)\n    robot.turn(-90)\n    robot.down(robot.distance())\n    robot.release()\n    robot.up(60)\n    robot.turn(90)\n    robot.down(robot.distance())\n    robot.grab()\n    robot.up(60)\n    robot.turn(90)\n    robot.down(robot.distance())\n    robot.release()\n    robot.up(60)\n    robot.turn(-90)',
    model: 'for i in range(4):\n    robot.down(robot.distance())\n    robot.grab()\n    robot.up(60)\n    side = 90\n    if robot.colour() == "red":\n        side = -90\n    robot.turn(side)\n    robot.down(robot.distance())\n    robot.release()\n    robot.up(60)\n    robot.turn(0 - side)',
    hints: ['When can the arm tell what colour a part is?', 'Pick up first, then decide which way to turn. Remember the way, so you can turn back.', 'Set side to 90. If colour is red, set side to -90. Turn by side, put the part down, turn back.'],
  },
  {
    id: 'cross', title: 'Rush hour', robot: 'courier', line: 'Two people, two crossings, no timetable.', brief: 'Reach the front door. Two people cross in front of the robot, and their timing changes every time. Nobody gets touched.',
    blocks: MOVE, checks: [{ k: 'end', zone: 'front door' }, { k: 'nobump' }], maxTime: 60, star: { k: 'maxTime', s: 14 },
    make: (r) => F.streetBusy(2 + int(r, 0, 12) / 2, 2 + int(r, 0, 12) / 2), model: 'robot.drive(22)\nfor i in range(2):\n    while robot.distance() <= 40:\n        pass\n    robot.drive(52)', naive: 'robot.wait(2)\nrobot.drive(126)',
    hints: ['How does the robot know that somebody is in the way?', 'Stop before each crossing and look. Go only when the way ahead is clear.', 'Drive 22. Then twice: wait until distance > 40, drive 52.'],
  },
  {
    id: 'meds', title: 'The red box', robot: 'humanoid', line: 'Somebody moved the medicine.', brief: 'Four boxes stand on the counter in any order. Bring the red one to the armchair.',
    blocks: [...HANDS, ...GO, ...DATA], checks: [{ k: 'placed', zone: 'armchair', colour: 'red' }], maxTime: 90, star: { k: 'nobump' },
    make: (r) => { const o = F.homeMeds(mix(r, ['red', 'blue', 'green', 'yellow'] as Colour[])); return o }, naive: 'robot.turn(90)\nrobot.drive(36)\nrobot.turn(-90)\nrobot.grab()\nrobot.turn(180)\nrobot.drive(46)\nrobot.release()',
    model: 'while robot.colour() != "red":\n    robot.turn(90)\n    robot.drive(36)\n    robot.turn(-90)\nrobot.grab()\nrobot.turn(180)\nrobot.drive(46)\nrobot.release()',
    hints: ['Where might the red box be?', 'Look at the colour. If it is not red, step along to the next box and look again.', 'Repeat until colour is red: turn right, walk 36, turn left. Then pick up, turn round, walk 46, put down.'],
  },
  {
    id: 'exit', title: 'No map', robot: 'rover', line: 'A new building every time.', brief: 'A dark building that nobody has mapped. Find the way out.',
    blocks: MOVE, checks: [{ k: 'end', zone: 'exit' }], maxTime: 150, early: true, star: { k: 'nobump' },
    make: (r) => S.maze('maze', 'rescue', S.mazePath(int(r, 1, 1e9), 5, 4, int(r, 6, 10)), 0, 'Search and rescue'), model: EXIT, naive: 'robot.drive(108)\nrobot.turn(90)\nrobot.drive(72)',
    hints: ['What can the robot check when it comes to a wall?', 'Turn right and look. If that way is blocked, the way out must be on the other side.', 'Until it is at the exit: drive to the wall, stop, turn right 90, and if distance < 20 turn right 180.'],
  },
  {
    id: 'clean', title: 'Someone moved the table', robot: 'cleaner', line: 'The same room, rearranged.', brief: 'Clean 50% of the room. The furniture is somewhere new each time.',
    blocks: MOVE, checks: [{ k: 'cover', min: 50, verb: 'Clean' }], maxTime: 150, early: true, star: { k: 'maxTime', s: 80 },
    make: (r) => ({ ...F.homeRoom, obstacles: [{ ...F.homeRoom.obstacles[0], x: int(r, 24, 58) }, { ...F.homeRoom.obstacles[1], x: int(r, 38, 74), y: int(r, 48, 68) }] }), model: CLEAN, naive: 'for i in range(6):\n    robot.drive(80)\n    robot.turn(90)\n    robot.drive(12)\n    robot.turn(90)',
    hints: ['Can you plan a route when you do not know where things are?', 'Drive until something touches the bumper, back off, turn and go again.', 'Forever: start driving, wait until touching, stop, back 5, turn by a random amount.'],
  },
]
export const trial = (id: string) => TRIALS.find((t) => t.id === id)
const goalOf = (t: Trial): Goal => ({ checks: t.checks, maxTime: t.maxTime, early: t.early }) as Goal

/** One run on one site, with the wheels slipping and the sensors wobbling as they do on a real robot. */
export function attempt(t: Trial, site: Site, p: Program, seed: number, real: boolean | number = true) {
  const g = goalOf(t), s = new Sim(site, p, { maxTime: t.maxTime, real, seed }), stop = stopEarly(g)
  let n = 0
  while (s.status === 'running') { s.step(); if (stop && ++n % 25 === 0 && stop(s)) break }
  return { ok: judgeRun(s, g).pass, sim: s }
}
const models = new Map<string, Program>()
/** A site our own answer can do, so nobody is ever asked for the impossible. */
export function siteFor(t: Trial, seed: number, real: boolean | number = true): Site {
  const model = models.get(t.id) ?? programOf(t.model)
  models.set(t.id, model)
  for (let k = 0; ; k++) {
    const site = { ...t.make(rng(hashText(`${t.id}:${seed}:${k}`))), id: `ground-${t.id}-${seed}` }
    if (k > 30 || attempt(t, site, model, seed, real).ok) return site
  }
}
/** The day's three sites to write the program against. */
export function groundLevel(id: string, day: string): Level | undefined {
  const t = trial(id)
  if (!t) return
  const seed = hashText(`${day}:${id}`) % 1e6
  return {
    id: `g-${id}`, module: 9, title: t.title, brief: t.brief, sites: [0, 1, 2].map((i) => siteFor(t, seed + i, false)), blocks: t.blocks, python: true, checks: t.checks, maxTime: t.maxTime, early: t.early,
    stars: [t.star, { k: 'maxBlocks', n: 20 }], hints: t.hints, model: t.model, wrong: [t.naive, 'robot.wait(1)', 'robot.beep()'],
  }
}
export const GROUND_SITES = 100
/** The long game: each round of a hundred has more wobble than the last. Every site can still be done, because ours does it first. */
export const ROUGH = [1, 1.4, 1.8, 2.3, 3]
/** 3 for 98 or more, 2 for 85, 1 for 60. */
export const groundStars = (n: number) => (n >= 98 ? 3 : n >= 85 ? 2 : n >= 60 ? 1 : 0)

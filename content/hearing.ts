import { Sim } from '../engine/sim.ts'
import type { Site } from '../engine/types.ts'
import { DRY, WET } from './inquiry.ts'
import { programOf, type Level } from './levels.ts'
import { ob } from './sites.ts'

// The evidence for the robot hearing, and the mission that comes out of it. A made-up town. The stopping
// distances and times are what the simulator gives, on a footpath one tenth of full size.

export const footpath = (y: number): Site => ({ id: `path-${y}`, name: 'Footpath, one tenth size', kind: 'street', robot: 'courier', w: 100, h: 220, floor: 'grey', walled: false, start: { x: 50, y: 204, h: 0 }, zones: [], obstacles: [ob('person', 43, y, 14, 14, 'person'), ob('tree', 10, 140, 12, 12, 'tree'), ob('bench', 74, 80, 20, 10, 'bench')] })
export type PathRule = { speed: number; room: number }
export const SPEEDS = [15, 20, 30, 45], ROOMS = [10, 20, 30, 40]
export type Shown = { gap: number; time: number; hit: boolean }
export function tryRule(r: PathRule, wet: boolean): Shown {
  const s = new Sim(footpath(40), programOf(`robot.speed(${r.speed})\nrobot.forward()\nwhile robot.distance() > ${r.room}:\n    pass\nrobot.stop()`), { maxTime: 60, hold: wet ? WET : DRY, real: wet, seed: 3 })
  let t = 0
  while (s.status === 'running') { s.step(); if (Math.abs(s.v) > 0.01) t = s.t }
  const hit = s.events.some((e) => e.type === 'bump')
  return { gap: hit ? 0 : Math.max(0, Math.round((s.y - 8 - 54) * 10) / 10), time: Math.round(t * 10) / 10, hit }
}
/** The rule a group agreed, as a mission: nothing in the editor, and three footpaths to prove it on. */
export const ruleLevel = (r: PathRule): Level => ({
  id: 'x-hearing', module: 6, title: 'Keep the rule', sites: [footpath(40), footpath(90), footpath(120)], blocks: ['speed', 'go', 'stop', 'waitUntil', 'drive', 'beep', 'light', 'until', 'if'],
  brief: `Your group agreed: no faster than ${r.speed} cm a second, and stop at least ${r.room} cm from a person. Write a program that keeps that rule wherever the person is standing.`,
  checks: [{ k: 'nobump' }, { k: 'limit', max: r.speed }, { k: 'gap', min: r.room, max: r.room + 25 }],
  stars: [{ k: 'did', what: 'beep' }, { k: 'real' }],
  hints: ['The person is in a different place each time, so a fixed distance won\'t do. Which sensor tells you how far?', 'Set the speed. Start driving. Wait until distance is less than a number. Stop.', `The robot needs room to brake, so start stopping before ${r.room}. Try ${r.room + 6}.`],
  model: `robot.speed(${Math.min(r.speed, 30)})\nrobot.forward()\nwhile robot.distance() >= ${r.room + 6}:\n    pass\nrobot.stop()\nrobot.beep()`,
  wrong: [`robot.speed(${r.speed})\nrobot.drive(${150 - r.room})\nrobot.beep()`, 'robot.speed(60)\nrobot.forward()\nwhile robot.distance() >= 40:\n    pass\nrobot.stop()', 'robot.forward()'],
})

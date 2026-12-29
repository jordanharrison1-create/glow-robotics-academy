import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PROJECT_SITES } from '../content/projects.ts'
import { judgeRun, type Goal } from '../engine/judge.ts'
import { parsePython } from '../engine/python.ts'
import { runAll } from '../engine/sim.ts'

// Every place a team can choose must be possible to finish. One way to reach each place:
const WAY: Record<string, Record<string, string>> = {
  flat: { armchair: 'robot.grab()\nrobot.drive(-8)\nrobot.turn(90)\nrobot.drive(30)\nrobot.turn(90)\nrobot.drive(48)\nrobot.turn(-90)\nrobot.drive(64)', 'front door': 'robot.grab()\nrobot.turn(180)\nrobot.drive(62)' },
  wind: { 'far field': 'robot.up(90)\nrobot.drive(92)\nrobot.turn(90)\nrobot.drive(98)\nrobot.down(90)', 'back door': 'robot.up(70)\nrobot.turn(90)\nrobot.drive(103)\nrobot.down(70)' },
  plant: { 'control room': 'robot.stance("climb")\nrobot.drive(56)\nrobot.stance("crouch")\nrobot.drive(30)\nrobot.stance("walk")\nrobot.drive(14)' },
  street: { 'front door': 'robot.forward()\nwhile robot.colour() != "yellow":\n    pass\nrobot.stop()\nwhile robot.distance() <= 60:\n    pass\nrobot.drive(80)' },
  factory: { tray: 'robot.turn(-90)\nrobot.down(37)\nrobot.grab()\nrobot.up(37)\nrobot.turn(90)\nrobot.reach(12)\nrobot.down(37)\nrobot.release()' },
}
for (const [k, p] of Object.entries(PROJECT_SITES)) for (const zone of p.zones) if (p.robot !== 'rover') test(`project: ${k} can finish at ${zone}`, () => {
  const s = runAll(p.site, parsePython(WAY[k][zone]), { maxTime: 120 })
  const v = judgeRun(s, { checks: [p.check(zone)] } as unknown as Goal)
  assert.ok(v.pass, `${v.headline} ${v.detail} at ${s.x.toFixed()}, ${s.y.toFixed()}`)
})

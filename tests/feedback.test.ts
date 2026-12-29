import test from 'node:test'
import assert from 'node:assert/strict'
import { LEVELS } from '../content/levels.ts'
import { JOBS } from '../content/jobs.ts'
import { parsePython, toPython } from '../engine/python.ts'
import { runAll } from '../engine/sim.ts'
import { judgeRun } from '../engine/judge.ts'

const all = [...LEVELS, ...JOBS]
/** What a student is told, at the first site that does not pass. */
function told(id: string, change: (code: string) => string) {
  const level = all.find((l) => l.id === id)!, program = parsePython(change(level.model))
  for (const site of level.sites) {
    const s = runAll(site, program, { })
    const v = judgeRun(s, level)
    if (!v.pass) return `${v.headline}. ${v.detail}`
  }
  return 'pass'
}

test('leaving the floor says which kind of mistake it was', () => {
  const back = told('f-drone-tower', (c) => c.replace('drive(60)', 'drive(-60)'))
  assert.match(back, /edge|left the area/i)
  assert.match(back, /different way|not heading for|too far/)
})
test('four beeps in one spot do not count as four sides', () => {
  assert.match(told('f-drone-tower', (c) => c.replace(/\n\s*robot\.drive\(60\)/, '')), /only one place/)
})
test('a wrong count on the screen is caught', () => {
  assert.match(told('j-wh-counter', (c) => c.replace('steps += 1', 'steps += 2')), /steps of 10 cm/)
  assert.match(told('j-wh-counter', (c) => c.replace(/\n\s*steps \+= 1/, '')), /shows 0/)
})
test('feedback never shows a broken sentence', () => {
  for (const l of all) for (const w of l.wrong) {
    let t = ''
    try { t = told(l.id, () => w) } catch { continue }
    assert.doesNotMatch(t, /undefined|NaN|null|the the|\.\.|  /, `${l.id}: ${t}`)
  }
})

test('common typing mistakes in Python get advice that fits them', () => {
  const site = all.find((l) => l.id === 'm8-edit')!.sites[0]
  const says = (code: string) => { try { return runAll(site, parsePython(code), {}).error } catch (e) { return (e as Error).message } }
  const loop = '\n    robot.stop()'
  for (const [code, want] of [
    [`if robot.distance() = 20:${loop}`, /Use ==/], [`if robot.distance() => 20:${loop}`, />=/], [`if robot.touching():${loop}\nelse if robot.touching():${loop}`, /elif/],
    [`for i range(3):${loop}`, /word in/], [`for i in range 3:${loop}`, /range\(3\)/], [`while true:${loop}`, /True/], [`repeat 3:${loop}`, /for i in range/], [`def go:${loop}`, /def go\(\):/],
    ['robot.drive 20', /robot\.drive\(20\)/], ['robot.drive(20))', /too many/], ['robot.drive(20cm)', /without "cm"/], ['robot.drive("20")', /quotes off/], ['robot.drive(20', /never closed/],
    ['robot.turn(left)', /-90/], ['robot.turn("left")', /-90/], ['robot.light(green)', /"green"/], ['robot.light("purple")', /can be red/], ['robot.speed = 30', /robot\.speed\(30\)/],
    ['steps = 3\nrobot.drive(Steps)', /mean "steps"/], ['steps = 3\nrobot.drive(step)', /mean "steps"/], ['my steps = 3', /my_steps/], ['x = 1\nx++', /x \+= 1/], ['x = 1\nx =+ 1', /x \+= 1/], ['robot.drive(5) robot.stop()', /own line/],
  ] as const) assert.match(says(code), want, code)
  assert.throws(() => parsePython('robot.drive(20\nrobot.stop()\nrobot.beep()'), (e: { line: number }) => e.line === 1)
})
test('quotes and dashes from a tablet keyboard still work', () => {
  assert.deepEqual(parsePython('robot.light(“green”)\nrobot.drive(–20)\nrobot.light(‘red’)'), parsePython('robot.light("green")\nrobot.drive(-20)\nrobot.light("red")'))
})
test('Python that real Python would refuse is refused here too', () => {
  for (const [code, want] of [
    ['robot.turn(randint(1, 6))', /from random import randint/], ['go()\ndef go():\n    robot.stop()', /above here/], ['break', /inside a loop/], ['for i in range(2):\n    robot.beep()\ncontinue', /inside a loop/], ['return', /function/],
  ] as const) assert.throws(() => parsePython(code), want, code)
  for (const ok of ['import random\nrobot.turn(random.randint(1, 6))', 'from random import randint\nx = randint(1, 6)', 'def a():\n    b()\ndef b():\n    robot.beep()\na()', 'for i in range(3):\n    if i == 1:\n        break'])
    assert.doesNotThrow(() => parsePython(ok), ok)
  const p = parsePython('import random\nrobot.turn(random.randint(1, 6))')
  assert.match(toPython(p).text, /^from random import randint\n\nrobot\.turn/)
  assert.deepEqual(toPython(parsePython(toPython(p).text)).text, toPython(p).text)
})

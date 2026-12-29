import test from 'node:test'
import assert from 'node:assert/strict'
import { LEVELS } from '../content/levels.ts'
import { JOBS } from '../content/jobs.ts'
import { parsePython } from '../engine/python.ts'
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

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyBreak, breaksFor, openBug, packBug } from '../content/sabotage.ts'
import { leagueMission } from '../content/daily.ts'
import { findLevel } from '../content/find.ts'
import { judgeRun, stopEarly } from '../engine/judge.ts'
import { parsePython } from '../engine/python.ts'
import { runAll } from '../engine/sim.ts'

test('every break really breaks it, and survives the trip in a link', () => {
  for (const id of ['j-ward-round', 'j-farm-dry', 'f-drone-tower', 'f-worker-check']) {
    const l = findLevel(id)!, all = breaksFor(l, l.model)
    assert.ok(all.length >= 4, `${id} ${all.length}`)
    for (const b of all.slice(0, 6)) { const py = applyBreak(l.model, b), o = openBug(`https://x.ie/#bug-${packBug(id, py)}`); assert.equal(o?.py, py, `${id}: ${b.now}`) }
  }
})
test('a case that works, or is not ours, does not open', () => {
  const l = findLevel('j-ward-round')!
  assert.equal(openBug(packBug('j-ward-round', l.model)), null)
  assert.equal(openBug(packBug('nothing', 'robot.drive(5)')), null)
  assert.equal(openBug(packBug('j-ward-round', 'import os')), null)
  assert.equal(openBug('hello'), null)
  assert.deepEqual(breaksFor(l, 'robot.drive(5)'), [], 'only a program that works can be broken')
})
test('forty weeks of the league can all be won', () => {
  for (let i = 0; i < 40; i++) {
    const w = new Date(Date.UTC(2026, 8, 7) + i * 6048e5).toISOString().slice(0, 10), m = leagueMission(w)
    assert.ok(judgeRun(runAll(m.site, parsePython(m.model), { maxTime: m.maxTime }, stopEarly(m)), m).pass, `${w} ${m.title}`)
  }
})

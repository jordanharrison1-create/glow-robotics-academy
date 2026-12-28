import assert from 'node:assert/strict'
import { test } from 'node:test'
import { JOBS } from '../content/jobs.ts'
import { gapOf } from '../engine/judge.ts'
import { parsePython } from '../engine/python.ts'
import { runAll } from '../engine/sim.ts'

test('a miss is measured from where the robot stopped, and a pass or an empty program is not', () => {
  const l = JOBS.find((x) => x.id === 'm2-corner')!
  const go = (py: string) => gapOf(runAll(l.sites[0], parsePython(py), {}), l)
  const g = go('robot.drive(20)')!
  assert.equal(g.cm, Math.round(Math.hypot(g.x - g.tx, g.y - g.ty)))
  assert.ok(g.cm > 20)
  assert.equal(go(l.model), null)
  assert.equal(go(''), null)
})

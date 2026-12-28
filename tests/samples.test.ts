import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findLevel } from '../content/find.ts'
import { programOf } from '../content/levels.ts'
import { judgeRun, stopEarly } from '../engine/judge.ts'
import { runAll } from '../engine/sim.ts'
import { BAD, GOOD } from '../src/teacher/samples.ts'

test('sample class programs do what the demo says they do', () => {
  for (const [set, want] of [[GOOD, true], [BAD, false]] as const) for (const [id, list] of Object.entries(set)) list.forEach((src, i) => {
    const l = findLevel(id)!
    const pass = l.sites.every((s) => judgeRun(runAll(s, programOf(src), { maxTime: l.maxTime }, stopEarly(l)), l).pass)
    assert.equal(pass, want, `${id} ${i}`)
  })
})

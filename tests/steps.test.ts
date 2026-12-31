import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findLevel } from '../content/find.ts'
import { minutesFor, SETTLE, SPARE, TIMES } from '../content/lessons.ts'
import { programOf } from '../content/levels.ts'
import { coreOf, MODULES } from '../content/modules.ts'
import { NEXT_JOBS, PLANTS, PRINTS, STRIPS, VOTES } from '../content/steps.ts'
import { trackOpen } from '../content/sites.ts'
import { judgeRun } from '../engine/judge.ts'
import { runAll } from '../engine/sim.ts'

test('a lesson is four steps or fewer, ends with a quick check, and fits the bell', () => {
  for (const m of MODULES) {
    const core = coreOf(m)
    assert.ok(core.length <= (m.classes ?? 1) * 4, `${m.id} has ${core.length} class steps`)
    assert.equal(core[core.length - 1].k, 'exit')
    assert.ok(m.stages.findIndex((s) => s.when !== 'class') >= core.length, 'extras come after')
  }
  const taught = TIMES.reduce((a, t) => a + t[2], 0)
  assert.equal(taught, 30)
  assert.equal(taught + SETTLE.min + SPARE.min, 40)
  assert.ok(TIMES.reduce((a, t) => a + minutesFor(t[0], true), 0) <= 70)
})
test('read it aloud: the answers are what the programs show', () => { for (const x of PRINTS) assert.equal(runAll(trackOpen, programOf(x.code)).screen, x.answer) })
test('every offered job exists, has its real name and starts empty', () => {
  for (const [m, list] of Object.entries(NEXT_JOBS)) for (const [id, t] of list) { const l = findLevel(id)!; assert.equal(l?.title, t, `${m} ${id}`); assert.ok(!l.start, id) }
})
test('hide a fault: every program works before anyone touches it', () => {
  for (const x of PLANTS) { const l = findLevel(x.level)!; assert.ok(l.sites.every((s) => judgeRun(runAll(s, programOf(l.model)), l).pass), x.level) }
  assert.ok(VOTES.length === 5 && STRIPS.every((s) => s.parts.length === 4))
})

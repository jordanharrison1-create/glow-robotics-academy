import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanLive, guide, stageOf, voteOf } from '../content/live.ts'
import { TIMES } from '../content/lessons.ts'
import { MODULES } from '../content/modules.ts'

test('every part of every lesson points students at a real step, and never backwards', () => {
  for (const m of MODULES) {
    let last = -1
    for (const [k] of TIMES) {
      const g = guide(cleanLive({ m: m.id, k })!)
      assert.ok(m.stages[g.stage], `${m.id} ${k}`)
      assert.ok(g.stage >= last, `${m.id} ${k} goes back from ${last} to ${g.stage}`)
      last = g.stage
    }
    assert.equal(m.stages[stageOf(m, 'reflect')].k, 'reflect')
    assert.equal(m.stages[stageOf(m, 'share')].k, 'world')
    assert.ok(voteOf(m.id).options.length > 1)
  }
  assert.equal(cleanLive({ m: 'm99', k: 'main' }), null)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findLevel } from '../content/find.ts'
import { stageOf } from '../content/live.ts'
import { LESSONS, openNext, TIMES } from '../content/lessons.ts'
import { moduleById, STAGE_NAME } from '../content/modules.ts'
import { ASKS, PEOPLE } from '../content/people.ts'
import { PROJECT_SITES } from '../content/projects.ts'

for (const l of LESSONS)
  test(`${l.id}: a cover teacher has what they need`, () => {
    assert.equal(l.share.ask.length, l.share.listen.length, 'every discussion question has a model answer')
    assert.ok(l.brief.length > 40 && l.brief.length < 170 && l.short)
    for (const a of l.answers) assert.ok(findLevel(a), a)
    const m = moduleById(l.id)!
    // Every challenge in the module has an answer the teacher can run
    for (const s of m.stages) if (s.k === 'level') assert.ok(l.answers.includes(s.id), `${s.id} has no answer button`)
    // "Open ..." names the step that live lessons send students to
    for (const [k] of TIMES) {
      const to = /^Open (Warm-up|Explore|Investigate|Interview|Take it apart|Talk and vote|Read it aloud|Step through|Quick check)/.exec(openNext(l.id, k))?.[1]
      if (to) assert.equal(STAGE_NAME[m.stages[stageOf(m, k)].k], to, `${l.id} ${k}`)
    }
  })

test('interviews: enough good questions, one right need, and a place to test it', () => {
  for (const p of PEOPLE) {
    assert.equal(p.asks.length, 6)
    assert.ok(p.asks.filter((a) => a.good).length >= ASKS)
    assert.ok(p.needs[p.answer].reply.startsWith('Yes'))
    assert.ok(PROJECT_SITES[p.site].zones.includes(p.zone))
  }
})

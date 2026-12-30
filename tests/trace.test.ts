import { test } from 'node:test'
import assert from 'node:assert/strict'
import { programOf } from '../content/levels.ts'
import { TRACES } from '../content/traces.ts'
import { traceOf } from '../engine/trace.ts'
import { allStmts } from '../engine/program.ts'
import { runAll } from '../engine/sim.ts'

for (const [id, t] of Object.entries(TRACES))
  test(`${id}: stepping through asks fair questions with one right answer`, () => {
    for (const [n, r] of t.rounds.entries()) {
      const prog = programOf(r.code), x = traceOf(r.site, prog, 7, 40, !n), end = runAll(r.site, prog, { maxTime: 40 })
      if (process.env.V) for (const a of x.asks) console.log(id, a.at, a.from, a.ask, '=>', a.answer, a.k === 'value' ? [a.options, a.wrong] : '', '|', a.why)
      assert.equal(end.status, 'done')
      assert.deepEqual([x.end.x, x.end.y], [end.x, end.y])
      assert.ok(x.asks.length >= 2 && x.asks.length <= 7, `${x.asks.length} questions`)
      const ids = new Set(allStmts(prog).map((s) => s.id))
      for (const a of x.asks) {
        assert.ok(ids.has(a.from) && a.why)
        if (a.k === 'next') assert.ok(ids.has(a.answer) && a.answer === x.visits[a.at + 1].id)
        else { assert.ok(a.options.length >= 3 && a.options.includes(a.answer)); for (const o of a.options) if (o !== a.answer) assert.ok(a.wrong[o], `${o} has no explanation`) }
      }
    }
  })

test('a loop is asked about both when it goes round and when it stops', () => {
  const r = TRACES.m3.rounds[0], x = traceOf(r.site, programOf(r.code))
  const why = x.asks.map((a) => a.why).join(' ')
  assert.match(why, /not finished yet/)
  assert.match(why, /the last one/)
})
test('two buildings, two different paths through the same if', () => {
  const [a, b] = TRACES.m6.rounds.map((r, n) => traceOf(r.site, programOf(r.code), 7, 40, !n).asks.find((x) => x.ask.includes('the if'))!)
  assert.notEqual(a.answer, b.answer)
})

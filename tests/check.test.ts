import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CHECK, checkKey, growth } from '../content/check.ts'
import { cleanProgress, emptyProgress } from '../engine/progress.ts'

test('every check question has one answer in range, no repeats, and the answer moves about', () => {
  for (const part of ['start', 'end'] as const) {
    const spots = [0, 0, 0]
    for (const s of CHECK) { const q = s[part]; assert.equal(q.options.length, 3); assert.equal(new Set(q.options).size, 3); assert.ok(q.options[q.answer]); assert.ok(q.why); spots[q.answer]++ }
    assert.ok(spots.every((n) => n >= 2 && n <= 5), `${part}: ${spots}`)
  }
  assert.ok(CHECK.every((s) => s.start.q !== s.end.q || s.start.code !== s.end.code))
})
test('growth compares only students who did both checks, and answers survive saving', () => {
  const make = (a: number, b: number | null) => { const p = emptyProgress(); CHECK.forEach((s, i) => { p.quiz[checkKey('start', s.id)] = { ok: i < a, t: 1 }; if (b !== null) p.quiz[checkKey('end', s.id)] = { ok: i < b, t: 2 } }); return cleanProgress(p) }
  const g = growth([make(2, 6), make(4, 8), make(10, null)])
  assert.deepEqual([g.began, g.both, g.start, g.end], [3, 2, 3, 7])
  assert.equal(growth([make(5, null)]).end, null)
  assert.equal(growth([emptyProgress()]).began, 0)
})

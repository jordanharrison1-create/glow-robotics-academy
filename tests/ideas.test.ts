import { test } from 'node:test'
import assert from 'node:assert/strict'
import { IDEAS } from '../content/ideas.ts'
import { programOf } from '../content/levels.ts'
import { MODULES } from '../content/modules.ts'
import { BANK, recallFor } from '../content/recall.ts'
import { WORLD } from '../content/world.ts'
import { emptyProgress } from '../engine/progress.ts'
import { runAll } from '../engine/sim.ts'

for (const [id, d] of Object.entries(IDEAS))
  test(`explorer ${id}: starts unsolved and can be solved`, () => {
    const run = (v: Record<string, number>) => runAll(d.site(v), programOf(d.code(v)), { maxTime: d.maxTime ?? 60 })
    const start = Object.fromEntries(d.knobs.map((k) => [k.id, k.start]))
    assert.ok(!d.ok(run(start), start), 'not solved at the start')
    for (const v of d.answer) { const s = run(v); assert.ok(d.ok(s, v), `${JSON.stringify(v)} ${s.status} ${s.x.toFixed(0)},${s.y.toFixed(0)} cover ${s.coverage.toFixed(0)} gap ${s.distance.toFixed(0)}`) }
  })
test('every module has a real-world page, and warm-ups only ask about earlier modules', () => {
  for (const m of MODULES) {
    assert.ok(WORLD[m.id])
    if (m.n) { const l = recallFor(m.n, emptyProgress()); assert.equal(l.length, 2); assert.ok(l.every((q) => q.m < m.n)) }
  }
  assert.equal(new Set(BANK.map((q) => q.id)).size, BANK.length)
  for (const q of BANK) { assert.ok(q.options[q.answer]); if (q.code && q.id !== 'i3') programOf(q.code) }
})

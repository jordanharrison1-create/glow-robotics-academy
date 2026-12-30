import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LADDER } from '../content/ladder.ts'
import { lastLesson, pairs, place3, PRACTICE, taskFor } from '../content/groups.ts'
import { findLevel } from '../content/find.ts'
import { MODULES } from '../content/modules.ts'
import { emptyProgress } from '../engine/progress.ts'

const SAMPLE = Array.from({ length: 13 }, (_, i) => { const p = structuredClone(emptyProgress()); if (i % 4) { p.quiz['exit:m2'] = { ok: i % 2 === 0, t: 1, a: i % 3, c: i % 3 }; p.done['m2:exit'] = { t: 1 } } return { id: `s${i}`, name: `S${i}`, p } }) as never as Parameters<typeof lastLesson>[0]

test('every lesson has help, a core and a stretch', () => { for (const m of MODULES) { const r = LADDER[m.id]; assert.ok(r && r.support.length >= 2 && r.stretch.length >= 2 && r.core && r.link.task.length > 40, m.id) } })
test('extra practice points at real missions', () => { for (const l of Object.values(PRACTICE).flat()) for (const id of [l].flat()) assert.ok(findLevel(String(id)), String(id)) })
test('groups and pairs place every student once', () => {
  const m = lastLesson(SAMPLE)!, g = place3(SAMPLE, m), ids = Object.values(g).flat().map((x) => x.s.id)
  assert.equal(ids.length, SAMPLE.length); assert.equal(new Set(ids).size, ids.length)
  const two = pairs(SAMPLE, m).flat().map((x) => x.s.id); assert.equal(new Set(two).size, SAMPLE.length)
  for (const mod of MODULES) for (const n of ['again', 'practise', 'on'] as const) assert.ok(taskFor(n, mod).href.startsWith('#'))
})

import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { BADGES, bestStreak, gradeOf, lookOf, nearly, opens, RANKS, streak } from '../content/game.ts'
import { MODULES, stageKey } from '../content/modules.ts'
import { emptyProgress, type Progress } from '../engine/progress.ts'

const art = (f: string) => existsSync(new URL(`../public/art/badge/${f}.webp`, import.meta.url)), of = (id: string) => BADGES.find((b) => b.id === id)!
test('every badge has a picture for each grade and a drawing, and every rank has both', () => {
  for (const b of BADGES) { assert.ok(art(`${b.id}-line`), b.id); b.tiers.forEach((_, i) => assert.ok(art(`${b.id}-${lookOf(b, i + 1)}`), b.id)) }
  RANKS.forEach((_, i) => { assert.ok(art(`rank-${i + 1}`)); assert.ok(art(`rank-${i + 1}-line`)) })
})
test('nobody starts with a badge, and a grade never falls as work is added', () => {
  const p: Progress = emptyProgress()
  for (const b of BADGES) assert.equal(gradeOf(b, p), 0, b.id)
  const m = MODULES[0], keys = m.stages.flatMap((s) => (s.k === 'level' ? [`l:${s.id}`] : []))
  const before = () => gradeOf(of(m.badge.id), p)
  m.stages.forEach((s, i) => { p.done[stageKey(m, i)] = { t: 1, ...(s.k === 'level' ? { stars: 1 } : {}) } })
  assert.equal(before(), 1)
  for (const k of keys) p.done[k] = { t: 1, stars: 2 }
  assert.equal(before(), 2)
  for (const k of [...keys, `l:${m.stretch}`]) p.done[k] = { t: 1, stars: 3 }
  assert.equal(before(), 3)
})
test('every grade asks for more than the one before, and can be reached', () => {
  const p = emptyProgress(), most: Record<string, number> = { stretch: MODULES.filter((m) => m.stretch).length, closer: 14, weather: 22, copilot: 9, steady: 9, mechanic: 9, tester: 4 }
  for (const b of BADGES) {
    b.tiers.forEach((t, i) => { if (i && b.tiers[i - 1].got === t.got) assert.ok(t.need > b.tiers[i - 1].need, b.id); assert.equal(t.got(p), 0, b.id) })
    if (most[b.id]) assert.ok(b.tiers.at(-1)!.need <= most[b.id], b.id)
  }
})
test('the best streak is kept after it ends, and agrees with the running one', () => {
  const days = ['2026-09-07', '2026-09-08', '2026-09-09', '2026-09-10', '2026-09-11']
  assert.equal(bestStreak(days), 5)
  assert.equal(bestStreak([...days, '2026-10-20']), 5)
  assert.equal(bestStreak([]), 0)
  const some = ['2026-09-01', '2026-09-02', '2026-09-04', '2026-09-07', '2026-09-10', '2026-09-11']
  assert.equal(bestStreak(some), Math.max(...some.map((d) => streak(some, d))))
})
test('the nearest badge comes first, and every rank but the first opens something', () => {
  const p = emptyProgress()
  for (let i = 0; i < 9; i++) p.done[`case:x${i}`] = { t: 1 }
  assert.equal(nearly(p, 3)[0].b.id, 'closer')
  RANKS.forEach((_, i) => assert.equal(opens(i + 1).length > 0, i > 0))
})

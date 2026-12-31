import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findLevel } from '../content/find.ts'
import { LEGS, legTime, litRooms, openLeg, packLeg, ROOMS, TEAM_LEVELS } from '../content/team.ts'
import { starsFor } from '../server/check.ts'

test('every room and every leg can be solved, and near misses fail', () => {
  assert.equal(ROOMS.length, 12)
  for (const l of TEAM_LEVELS) { assert.equal(starsFor(l, l.model), 3, l.id); for (const w of l.wrong) assert.equal(starsFor(l, w), 0, `${l.id}: ${w}`); assert.equal(findLevel(l.id)?.title, l.title) }
})
test('a room lights only for work done after the night began', () => {
  const l = litRooms([{ 'l:night-roof': { t: 50 } }, { 'l:night-roof': { t: 150 }, 'l:night-lab': { t: 160 } }], 100)
  assert.deepEqual(l.filter((x) => x.n).map((x) => [x.id, x.n, x.first]), [['roof', 1, 150], ['lab', 1, 160]])
})
test('a leg code is run again, never believed', () => {
  for (const l of LEGS) { const o = openLeg(packLeg(l.id, l.level.model))!; assert.equal(o.time, legTime(l, l.level.model)); assert.ok(o.time > 3); assert.equal(openLeg(packLeg(l.id, l.level.wrong[0])), null) }
  for (const bad of ['', 'air.', 'air.!!!!', 'sea.abcd', packLeg('air', 'import os')]) assert.equal(openLeg(bad), null)
})

test('every fault can be found from what the robot says about itself', async () => {
  const { FAULTS } = await import('../content/faults.ts'), { PARTS } = await import('../content/parts.ts')
  for (const [k, l] of Object.entries(FAULTS)) {
    assert.ok(l.length >= 2, k)
    for (const f of l) { const parts = PARTS[k as 'rover']; assert.ok(f.tests[f.part], f.id); assert.ok(Object.keys(f.tests).length >= 3, f.id); for (const p of Object.keys(f.tests)) assert.ok(parts[p], `${k} ${f.id} ${p}`) }
  }
})

test('each brief can be met, not by every build, and by no one build for all', async () => {
  const { allBuilds, BRIEFS, buildStars, sendOut } = await import('../content/build.ts'), all = allBuilds()
  for (const j of BRIEFS) { const ok = all.filter((b) => sendOut(b, j).ok); assert.ok(ok.length >= 1 && ok.length <= 6, `${j.id} ${ok.length}`); assert.ok(ok.some((b) => buildStars(b, j, 9) === 3)) }
  assert.ok(!all.some((b) => BRIEFS.every((j) => sendOut(b, j).ok)))
  for (const end of ['heavy', 'cost', 'stuck', 'slid', 'hit', 'flat']) assert.ok(BRIEFS.some((j) => all.some((b) => sendOut(b, j).end === end)), end)
})

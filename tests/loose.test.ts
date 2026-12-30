import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COURSES, courseFor } from '../content/drive.ts'
import { BODY } from '../engine/sim.ts'
import { Loose } from '../src/three/loose.ts'
import { U } from '../src/three/units.ts'

const all = [...COURSES, ...['mirror', 'night', 'rain'].map((m) => courseFor(`rover:${m}`)!)].filter((c) => c.site.robot !== 'arm' && c.site.robot !== 'drone')
type Q = { b: { p: number[]; awake: boolean }; at: number[] }
const list = (l: Loose) => (l as unknown as { list: Q[] }).list
test('loose things stand beside every course and never in the way of the best line', () => {
  for (const c of all) {
    const s = c.site, l = new Loose(s, (s.robot ?? 'rover'), c.gates, c.cells ?? [], false), q = list(l)
    assert.ok(q.length >= 4, `${s.id} has ${q.length}`)
    for (const t of q) {
      const x = t.at[0] / U + s.w / 2, y = t.at[2] / U + s.h / 2
      assert.ok(!s.obstacles.some((o) => x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h), `${s.id}: one is inside something`)
      const line = [s.start, ...c.gates]
      for (let i = 1; i < line.length; i++) for (let k = 0; k <= 40; k++) assert.ok(Math.hypot(x - line[i - 1].x - ((line[i].x - line[i - 1].x) * k) / 40, y - line[i - 1].y - ((line[i].y - line[i - 1].y) * k) / 40) > BODY[(s.robot ?? 'rover')].r - 1, `${s.id}: one is on the line at ${x | 0},${y | 0}`)
    }
  }
})
test('driving into one knocks it, everything comes to rest, and a restart puts it back', () => {
  const c = COURSES.find((x) => x.kind === 'rover')!, l = new Loose(c.site, 'rover', c.gates, c.cells ?? [], false), t = list(l)[0], [x, , z] = t.at
  let hits = 0
  for (let i = 0; i < 60; i++) hits += l.tick(1 / 60, x - 1.5 + i * 0.045, z, 0, 0).filter((k) => k.by === 'robot').length
  assert.ok(hits > 0 && l.hits > 0)
  for (let i = 0; i < 900 && l.busy; i++) l.tick(1 / 60, x + 1.2, z, 0, 0)
  assert.ok(!l.busy, 'still moving after 15 seconds')
  assert.ok(list(l).every((q) => q.b.p.every(Number.isFinite) && q.b.p[1] > -0.02 && q.b.p[1] < 1))
  l.reset()
  assert.equal(l.hits, 0)
  assert.deepEqual(list(l)[0].b.p, t.at)
})

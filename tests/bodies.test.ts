import { test } from 'node:test'
import assert from 'node:assert/strict'
import { body, settle, standing, turnBy, type Body, type Shape } from '../engine/bodies.ts'

const run = (l: Body[], s: number, post?: (t: number) => Parameters<typeof settle>[2], walls = [] as Parameters<typeof settle>[3]) => { let knocks = 0; for (let t = 0; t < s; t += 1 / 100) knocks += settle(l, 1 / 100, post?.(t) ?? null, walls).length; return knocks }
const up = (b: Body) => turnBy(b.q, [0, 1, 0])[1]
const SHAPES: Shape[] = [{ k: 'box', half: [0.15, 0.12, 0.1] }, { k: 'cyl', r: 0.12, half: 0.18 }, { k: 'cone', r: 0.14, h: 0.4 }, { k: 'ball', r: 0.12 }]

test('things fall, land and go to sleep the right height off the ground', () => {
  for (const s of SHAPES) { const b = body(s, [0, 0.8, 0]); b.awake = true; run([b], 5); assert.ok(Math.abs(b.p[1] - standing(s)) < 0.02, `${s.k} ${b.p[1]}`); assert.equal(b.awake, false, s.k); assert.ok(up(b) > 0.98 || s.k === 'ball') }
})
test('a robot knocks a box over and away, and things it misses do not move', () => {
  for (const s of SHAPES) {
    const b = body(s, [0, standing(s), 0]), c = body(s, [2, standing(s), 0])
    const n = run([b, c], 9, (t) => (t < 1.2 ? { x: 0, z: 1.2 - t * 2.4, r: 0.2, y0: 0, y1: 0.4, vx: 0, vz: -2.4, spin: 0 } : null))
    assert.ok(b.p[2] < -0.8, `${s.k} moved ${b.p[2]}`); assert.ok(n > 0); assert.deepEqual(c.p, [2, standing(s), 0])
    assert.ok(b.p.every(Number.isFinite) && Math.hypot(...b.p) < 12 && b.p[1] > 0, `${s.k} ${b.p}`); assert.equal(b.awake, false, `${s.k} settles`)
  }
})
test('a cone rights itself from a nudge and goes over from a hit', () => {
  const s = SHAPES[2], tip = (w: number) => { const b = body(s, [0, standing(s), 0]); b.awake = true; b.w = [w, 0, 0]; run([b], 5); return up(b) }
  assert.ok(tip(1.2) > 0.97, `${tip(1.2)}`); const b = body(s, [0, standing(s), 0]); run([b], 6, (t) => (t < 1.2 ? { x: 0, z: 1.2 - t * 2.4, r: 0.2, y0: 0, y1: 0.4, vx: 0, vz: -2.4, spin: 0 } : null)); assert.ok(up(b) < 0.6, `${up(b)}`)
})
test('a stack falls when its bottom box is taken, and walls stop things', () => {
  const s = SHAPES[0], l = [0, 1, 2].map((i) => body(s, [0, 0.12 + i * 0.245, 0]))
  run(l, 5, (t) => (t < 0.95 ? { x: 1 - t * 2, z: 0, r: 0.2, y0: 0, y1: 0.3, vx: -2, vz: 0, spin: 0 } : null), [{ x0: -1.6, x1: -1.4, z0: -3, z1: 3, top: 1 }])
  assert.ok(l.some((b) => b.p[0] < -0.4)); assert.ok(l.every((b) => b.p[0] > -1.45 && b.p[1] < 0.5), l.map((b) => b.p.map((v) => v.toFixed(2)).join()).join(' '))
})
test('thirty awake props cost little', () => {
  const l = Array.from({ length: 30 }, (_, i) => body(SHAPES[i % 4], [(i % 6) * 0.3, 0.5 + i * 0.05, Math.floor(i / 6) * 0.3])); l.forEach((b) => (b.awake = true))
  const t = performance.now(); run(l, 1); assert.ok(performance.now() - t < 700)
})

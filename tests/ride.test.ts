import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Spring } from '../src/three/ride.ts'
test('a spring overshoots, settles, and behaves the same at any frame rate', () => {
  const end = (dt: number) => { const s = new Spring(2.6, 0.32); let top = 0; for (let t = 0; t < 3; t += dt) top = Math.max(top, s.step(1, dt)); return [s.x, top] }
  const a = end(1 / 60), b = end(1 / 20)
  assert.ok(Math.abs(a[0] - 1) < 0.01 && a[1] > 1.15 && a[1] < 1.6); assert.ok(Math.abs(b[0] - 1) < 0.01)
})

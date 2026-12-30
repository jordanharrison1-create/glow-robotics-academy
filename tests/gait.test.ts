import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { Feet, Travel } from '../src/three/gait.ts'
import { makeFamily } from '../src/three/family.ts'
import { U } from '../src/three/units.ts'

// The promise of walking robots: a foot that is on the ground does not move.

const RUNS: Record<string, (t: number) => [number, number]> = {
  'walks and stops': (t) => [t < 0.4 ? 0 : t < 3 ? Math.min(35, (t - 0.4) * 110) : Math.max(0, 35 - (t - 3) * 420), 0],
  'turns on the spot': (t) => [0, t > 0.4 && t < 1.1 ? 130 : 0],
  'runs round a bend': (t) => [Math.min(68, t * 110), t > 1 ? 80 : 0],
  'walks backwards': (t) => [-Math.min(25, t * 90), 0],
}
for (const kind of ['dog', 'worker', 'humanoid'] as const) for (const [name, run] of Object.entries(RUNS)) test(`${kind} ${name} without sliding a foot`, () => {
  const m = makeFamily(kind, true), ankles: T.Object3D[] = []
  // The last joint on each leg
  m.root.traverse((o) => { if (o.userData.foot) ankles.push(o) })
  assert.equal(ankles.length, kind === 'dog' ? 4 : 2)
  let x = 0, z = 0, a = 0
  const was = ankles.map(() => new T.Vector3()), now = new T.Vector3(), slip: number[] = [], low: number[] = []
  let maxStep = 0
  for (let i = 0; i < 60 * 4.5; i++) {
    const dt = 1 / 60, [v, w] = run(i * dt), s = kind === 'dog' ? 1 : 0.62
    a -= (w * Math.PI * dt) / 180; x -= Math.sin(a) * v * s * U * dt; z -= Math.cos(a) * v * s * U * dt
    m.root.position.set(x, 0, z); m.root.rotation.y = a
    m.tick!({ dt, t: i * dt, busy: true, v: v * s, w, z: 0, reach: 45, stance: 'walk', hold: 0, held: 0, at: [x, z, a], ground: () => 0 })
    m.root.updateMatrixWorld(true)
    ankles.forEach((g, k) => {
      g.getWorldPosition(now)
      const d = now.distanceTo(was[k])
      if (i > 2) { maxStep = Math.max(maxStep, d); if (g.userData.down > 0.2 && g.userData.down < 0.68) slip.push(d * 60) ; if (g.userData.down >= 0) low.push(now.y) }
      was[k].copy(now)
    })
  }
  const worst = Math.max(...slip)
  assert.ok(slip.length > 30, `only ${slip.length} frames with a foot down`)
  assert.ok(worst < 0.02, `a foot on the ground moved at ${worst.toFixed(3)} a second`)
  assert.ok(maxStep < 0.16, `a foot jumped ${maxStep.toFixed(3)} in one frame`)
  if (name === 'walks and stops') {
    // It ends standing square
    const home = ankles.map((g) => m.root.worldToLocal(g.getWorldPosition(new T.Vector3())))
    assert.ok(Math.abs(home[0].z - home[1].z) < 0.06, 'the feet end side by side')
  }
})
test('a robot put somewhere else stands there at once', () => {
  const b = new Travel(), f = new Feet([[0.1, 0, 0], [-0.1, 0, 0.5]], { hz: () => 1, duty: () => 0.6, long: 0.6, lift: 0.1 })
  assert.equal(b.move(0.02, { v: 0, w: 0, at: [0, 0, 0] }), true); f.stand(b, () => 0)
  assert.equal(b.move(0.02, { v: 0, w: 0, at: [0.01, 0, 0] }), false)
  assert.equal(b.move(0.02, { v: 0, w: 0, at: [5, 2, 1] }), true)
})

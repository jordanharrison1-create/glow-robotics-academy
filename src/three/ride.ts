import type * as T from 'three'
import type { SiteKind } from '../../engine/types.ts'

// How a robot on wheels sits on its springs. Each wheel follows the ground under it, and the body follows the wheels
// through a spring and a damper, so it squats to pull away, dives to stop, leans out of a bend and settles once, without
// bouncing.
// Only the picture moves: the simulator still says exactly where the robot is.

const ROUGH: Partial<Record<SiteKind, number>> = { garden: 0.006, farm: 0.01, rescue: 0.009, wind: 0.006, street: 0.0015, port: 0.0015, plant: 0.001 }
const hash = (x: number, z: number) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s) }
export function bumps(x: number, z: number) {
  const u = x * 4.2, v = z * 4.2, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b)
  return (hash(i, j) * (1 - p) + hash(i + 1, j) * p) * (1 - q) + (hash(i, j + 1) * (1 - p) + hash(i + 1, j + 1) * p) * q
}
/** One spring: where it is, how fast it moves. `hz` is how often it would bob, `damp` how soon it stops (1 is no bounce). */
export class Spring {
  x = 0
  v = 0
  hz: number
  damp: number
  constructor(hz: number, damp: number) { this.hz = hz; this.damp = damp }
  step(to: number, dt: number) {
    const w = this.hz * Math.PI * 2
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120)
      this.v += (w * w * (to - this.x) - 2 * this.damp * w * this.v) * h
      this.x += this.v * h
    }
    return this.x
  }
  rest() { this.x = this.v = 0 }
}
export class Ride {
  private pitch = new Spring(2.4, 0.66)
  private roll = new Spring(2.2, 0.68)
  private heave = new Spring(3, 0.7)
  private rough: number
  private wheels: { g: T.Object3D; x: number; y: number; z: number; k: number }[]
  // An aerial is light and stiff: it leans back as the robot pulls away and quivers for a moment after a jolt
  private whipF = new Spring(4.6, 0.13)
  private whipS = new Spring(4.6, 0.13)
  private whip?: T.Object3D
  private root: T.Object3D
  constructor(root: T.Object3D, wheels: T.Object3D[], kind: SiteKind) {
    this.root = root
    this.rough = ROUGH[kind] ?? 0
    this.wheels = wheels.map((g) => {
      // One that belongs to a robot drawn facing the other way, in smaller units, says so by the size of what it hangs from
      const k = g.parent && g.parent.scale.x < 0.1 ? -g.parent.scale.x : 1
      return { g, x: g.position.x * k, y: g.position.y, z: g.position.z * k, k: Math.abs(k) }
    })
    this.whip = root.userData.whip
  }
  /** Speeding up and slowing down in cm/s², turning speed in degrees a second, forward speed in cm/s. */
  tick(dt: number, x: number, z: number, turn: number, acc: number, spin: number, v: number) {
    const s = Math.sin(turn), c = Math.cos(turn), n = this.wheels.length || 1
    const high = this.wheels.map((w) => (this.rough ? bumps(x + w.x * c + w.z * s, z - w.x * s + w.z * c) * this.rough : 0))
    const mean = high.reduce((a, b) => a + b, 0) / n
    const far = Math.max(...this.wheels.map((w) => Math.abs(w.z)), 0.1), wide = Math.max(...this.wheels.map((w) => Math.abs(w.x)), 0.1)
    // Front wheels are at minus z. Higher there tips the nose up
    const nose = this.wheels.reduce((a, w, i) => a - (high[i] - mean) * Math.sign(w.z), 0) / n / far, side = this.wheels.reduce((a, w, i) => a + (high[i] - mean) * Math.sign(w.x), 0) / n / wide
    const lim = (q: number, m: number) => Math.max(-m, Math.min(m, q))
    const p = this.pitch.step(nose + lim(acc * 0.00034, 0.062), dt), r = this.roll.step(side + lim(spin * v * 0.0000105, 0.062), dt), h = this.heave.step(mean, dt)
    this.root.rotation.x = p
    this.root.rotation.z = r
    this.root.position.y = h
    // The wheels stay on the ground while the body moves over them, as far as the springs allow
    this.wheels.forEach((w, i) => {
      const up = lim(high[i] - (h - w.z * p + w.x * r), 0.035), link = w.g.userData.link as { g: T.Object3D; side: number; reach: number } | undefined
      w.g.position.y = w.y + up / w.k
      // and the arm that carries each one swings with it
      if (link) link.g.rotation.z = Math.atan(up / link.reach) * link.side
    })
    if (this.whip) this.whip.rotation.set(-lim(this.whipF.step(lim(acc * 0.00045, 0.09), dt), 0.2), 0, -lim(this.whipS.step(lim(spin * v * 0.000014, 0.08), dt), 0.2))
  }
  /** A knock from the front, or anything else that jolts the body. */
  jolt(k: number, side = 0) { this.pitch.v -= k * 1.1; this.heave.v += k * 0.14; this.roll.v += side * k; this.whipF.v -= k * 2.4; this.whipS.v += side * k * 2 }
  rest() { for (const s of [this.pitch, this.roll, this.heave, this.whipF, this.whipS]) s.rest(); this.wheels.forEach((w) => { w.g.position.y = w.y; w.g.userData.link?.g.rotation.set(0, 0, 0) }); this.whip?.rotation.set(0, 0, 0); this.root.rotation.x = this.root.rotation.z = 0 }
}

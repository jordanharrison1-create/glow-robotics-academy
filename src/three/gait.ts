import { Spring } from './ride.ts'
import { U } from './units.ts'

// How robots with legs walk. A foot that is down stays exactly where it landed on the ground until it is picked up
// again, whatever the body does, and a foot in the air heads for where the body is going to be. Starting, stopping,
// turning on the spot, walking backwards and being pushed sideways all come out of that one rule. Nothing slides.

const PI = Math.PI, clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v)), frac = (v: number) => v - Math.floor(v)
export const turnBy = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** Where the body is and how it is moving, in scene units, worked out from where the simulator puts it. */
export class Travel {
  x = 0; z = 0; a = 0
  /** Along the way it faces, to its right, and turning (radians a second, right is positive). */
  fore = 0; side = 0; w = 0
  /** The same for speeding up, smoothed. */
  pushF = 0; pushS = 0
  private on = false
  /** Returns true when it was put somewhere else, not moved there. */
  move(dt: number, m: { v: number; w: number; at?: [number, number, number] }) {
    let { x, z, a } = this
    if (m.at) [x, z, a] = m.at
    else if (this.on) { a -= (m.w * PI * dt) / 180; x -= Math.sin(a) * m.v * U * dt; z -= Math.cos(a) * m.v * U * dt }
    const dx = x - this.x, dz = z - this.z, da = turnBy(a - this.a), jump = !this.on || Math.hypot(dx, dz) > 0.5 || Math.abs(da) > 0.8
    this.x = x; this.z = z; this.a = a; this.on = true
    if (jump) { this.fore = this.side = this.w = this.pushF = this.pushS = 0; return true }
    if (dt < 0.002) return false
    const k = 1 - Math.exp(-dt * 26), s = Math.sin(a), c = Math.cos(a), f = (-dx * s - dz * c) / dt, r = (dx * c - dz * s) / dt, f0 = this.fore, s0 = this.side, q = 1 - Math.exp(-dt * 15)
    this.fore += (f - f0) * k; this.side += (r - s0) * k; this.w += (-da / dt - this.w) * k
    this.pushF += ((this.fore - f0) / dt - this.pushF) * q
    // Going round a bend pushes sideways too, even at a steady speed
    this.pushS += ((this.side - s0) / dt + this.fore * this.w - this.pushS) * q
    return false
  }
  /** A place given to its right and ahead of it, in the scene. */
  out(r: number, f: number, x = this.x, z = this.z, a = this.a): [number, number] { return [x + r * Math.cos(a) - f * Math.sin(a), z - r * Math.sin(a) - f * Math.cos(a)] }
  /** And back again. */
  into(x: number, z: number): [number, number] { const dx = x - this.x, dz = z - this.z, s = Math.sin(this.a), c = Math.cos(this.a); return [dx * c - dz * s, -dx * s - dz * c] }
}

export type Foot = {
  /** Where it stands at rest, to the right and ahead, and when in the stride it lifts, 0 to 1. */
  r: number; f: number; o: number
  /** Where it is now, in the scene. `h` is how high the ground under it was when it was put down. */
  x: number; z: number; y: number; a: number
  /** How far through its step in the air, or -1 when it is down. Then `down` is how far through its time on the ground. */
  q: number; down: number
  from: [number, number, number, number]
}
export type Walk = {
  /** Strides a second at a speed (turning adds to it), the part of a stride each foot is down for, and the longest it may stay behind. */
  hz(v: number): number; duty(v: number): number; long: number
  lift: number
}
export class Feet {
  list: Foot[]
  private p = 0
  private going = false
  private last = 0
  private reach: number
  walk: Walk
  /** Told about each foot as it comes down, and how fast the body was going. */
  land?: (x: number, z: number, v: number) => void
  constructor(at: [number, number, number][], walk: Walk) {
    this.walk = walk
    this.list = at.map(([r, f, o]) => ({ r, f, o, x: 0, z: 0, y: 0, a: 0, q: -1, down: 1, from: [0, 0, 0, 0] }))
    this.reach = Math.max(...at.map(([r, f]) => Math.hypot(r, f)))
  }
  /** All feet flat under the body. */
  stand(b: Travel, ground: (x: number, z: number) => number) {
    for (const g of this.list) { [g.x, g.z] = b.out(g.r, g.f); g.y = ground(g.x, g.z); g.a = b.a; g.q = -1; g.down = 1 }
    this.going = false
  }
  /** `ground` takes a place in the scene. `lift` overrides how high the feet go. */
  step(dt: number, b: Travel, ground: (x: number, z: number) => number, lift = this.walk.lift) {
    const v = Math.hypot(b.fore, b.side), m = v + Math.abs(b.w) * this.reach * 1.25, moving = m > 0.06
    const off = (g: Foot) => { const [x, z] = b.out(g.r, g.f); return Math.hypot(g.x - x, g.z - z) + Math.abs(turnBy(g.a - b.a)) * 0.12 }
    const need = moving || this.list.some((g) => g.q < 0 && off(g) > 0.035)
    const D = this.walk.duty(v), hz = Math.max(moving ? this.walk.hz(m) + Math.abs(b.w) * 0.3 : 1.35, (D * v) / this.walk.long)
    if (need && !this.going) {
      // The first step is taken by the foot on the side it is turning to, or by the one that didn't start last time
      const first = Math.abs(b.w) > 0.3 ? this.list.findIndex((g) => g.r * b.w > 0) : (this.last = (this.last + 1) % 2)
      this.p = -this.list[Math.max(0, first)].o
      this.going = true
    } else if (need) this.p += hz * dt
    else if (this.list.every((g) => g.q < 0)) this.going = false
    const air = (hz / (1 - D)) * dt, inAir = this.list.filter((g) => g.q >= 0).length
    for (const g of this.list) {
      if (g.q < 0) {
        g.down = Math.min(1, g.down + (hz / D) * dt)
        const c = frac(this.p + g.o), far = off(g)
        // Its turn has come, or it has been left too far behind to wait for it
        if ((need && c < (1 - D) * 0.5 && g.down > 0.5 && (moving || far > 0.035)) || (far > this.walk.long * 0.8 && inAir < this.list.length / 2)) { g.q = 0; g.from = [g.x, g.z, g.y, g.a] }
        else continue
      }
      g.q = Math.min(1, g.q + air)
      // Where the body will be when this foot lands, and half a stride on from there so it spends as long ahead as behind
      const left = (1 - g.q) / (hz / (1 - D)), soon = left + (D / hz) / 2
      const slow = (now: number, push: number) => { const n = now + clamp(push, 6) * left; return n * now <= 0 ? 0 : Math.abs(n) > Math.abs(now) * 1.3 ? now * 1.3 : n }
      const f = slow(b.fore, b.pushF), s = slow(b.side, b.pushS - b.fore * b.w), a = b.a - b.w * soon * 0.9, mid = b.a - (b.w * soon) / 2
      const [cx, cz] = b.out(s * soon, f * soon, b.x, b.z, mid), [tx, tz] = b.out(g.r, g.f, cx, cz, a), ty = ground(tx, tz)
      const e = g.q * g.q * (3 - 2 * g.q), da = turnBy(a - g.from[3]), rise = Math.sin(PI * Math.min(1, g.q * 1.08) ** 0.85)
      g.x = g.from[0] + (tx - g.from[0]) * e
      g.z = g.from[1] + (tz - g.from[1]) * e
      g.a = g.from[3] + da * e
      const step = Math.abs(ty - g.from[2]), up = lift * Math.min(1, 0.35 + m * 0.75) + step * 0.35
      g.y = Math.max(g.from[2] + (ty - g.from[2]) * Math.min(1, e * (ty > g.from[2] ? 1.7 : 0.8 + e * 0.2)) + Math.max(0, rise) * up, g.q < 0.98 ? ground(g.x, g.z) : ty)
      if (g.q >= 1) { g.q = -1; g.down = 0; g.x = tx; g.z = tz; g.y = ty; g.a = a; if (moving) this.land?.(tx, tz, v) }
    }
  }
}
/** Several springs at once, each going after its own value. */
export const springs = <K extends string>(of: Record<K, [number, number]>) => {
  const s = Object.fromEntries(Object.entries<[number, number]>(of).map(([k, [hz, d]]) => [k, new Spring(hz, d)])) as Record<K, Spring>
  return Object.assign(s, { rest: () => { for (const k in of) s[k].rest() } })
}
export { clamp }

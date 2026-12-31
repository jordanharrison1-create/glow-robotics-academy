import { Drive, type Track } from './drive.ts'
import { HANDS_OFF, type Stick } from './sim.ts'
import { wrap } from './maths.ts'
import { twoLegs, type RobotKind } from './types.ts'

// A simple driver for the Test Drive courses. It steers at the next thing and lifts off for corners, as a
// careful person would. The tests use it to show that every course can be finished, and roughly how fast. Students race it.

type Driven = Track & { kind: RobotKind }
const clamp = (v: number, a = -1, b = 1) => Math.max(a, Math.min(b, v))
export function pilot(c: Driven, keen = 1): Drive {
  const d = new Drive(c), hand = hands(c, d, keen)
  while (!d.over) { const k = hand(); if (!k) return d; d.step(k) }
  return d
}
/** The driver on its own: call it before each step to get the stick. Null when it has nothing left to do. */
export function hands(c: Driven, d: Drive, keen = 1, /** Never lifts off for a corner or a person, as a first-timer does. */ rash = false): () => Stick | null {
  const s = d.sim
  let press = 0, back = 0, still = 0, away = 0, at = 0
  const aim = (x: number, y: number, slow = 0): Stick => {
    const e = wrap((Math.atan2(x - s.x, s.y - y) * 180) / Math.PI - s.h), far = Math.hypot(x - s.x, y - s.y)
    return { ...HANDS_OFF, turn: clamp(e / 28), go: Math.abs(e) > 50 ? 0 : clamp((1 - Math.abs(e) / 70) * (slow ? clamp(far / slow, 0.15) : 1) * keen, 0, 1) }
  }
  /** The way to the nearest place that still needs doing, one 3 cm square at a time. */
  const G = 3, W = Math.floor(s.site.w / G), H = Math.floor(s.site.h / G)
  const free = (i: number, j: number) => {
    const x = (i + 0.5) * G, y = (j + 0.5) * G
    return x > 8 && y > 8 && x < s.site.w - 8 && y < s.site.h - 8 && !s.site.obstacles.some((o) => x > o.x - 9 && x < o.x + o.w + 9 && y > o.y - 9 && y < o.y + o.h + 9) && !s.site.zones.some((o) => o.role === 'water' && x > o.x - 9 && x < o.x + o.w + 9 && y > o.y - 9 && y < o.y + o.h + 9)
  }
  let todo: [number, number][] = []
  const route = () => {
    const at = Math.floor(s.y / G) * W + Math.floor(s.x / G), from = new Int32Array(W * H).fill(-1), q = [at]
    from[at] = at
    for (let n = 0; n < q.length; n++) {
      const k = q[n], i = k % W, j = Math.floor(k / W)
      if (n && s.lawn[Math.floor((j + 0.5) * G) * s.site.w + Math.floor((i + 0.5) * G)] === 1) {
        const out: [number, number][] = []
        for (let p = k; p !== at; p = from[p]) out.unshift([((p % W) + 0.5) * G, (Math.floor(p / W) + 0.5) * G])
        return out
      }
      const f = Math.round(s.h / 90), D = [[0, -1], [1, 0], [0, 1], [-1, 0]]
      for (const t of [0, 1, 3, 2]) {
        const [a, b] = D[(((f + t) % 4) + 4) % 4], x = i + a, y = j + b
        if (x >= 0 && y >= 0 && x < W && y < H && from[y * W + x] < 0 && free(x, y)) { from[y * W + x] = k; q.push(y * W + x) }
      }
    }
    return []
  }
  return () => {
    let k: Stick = { ...HANDS_OFF }
    const blocked = s.solids.some((o) => o.move && Math.hypot(o.x + 6 - s.x, o.y + 6 - s.y) < 34 && Math.abs(wrap((Math.atan2(o.x + 6 - s.x, s.y - o.y - 6) * 180) / Math.PI - s.h)) < 60)
    if (c.gates.length) {
      if (d.next > at && Math.hypot(c.gates[at].x - s.x, c.gates[at].y - s.y) < 9) at++
      const g = c.gates[Math.min(at, c.gates.length - 1)], n = c.gates[at + 1]
      const turn = n ? Math.abs(wrap(((Math.atan2(n.x - g.x, g.y - n.y) - Math.atan2(g.x - s.x, s.y - g.y)) * 180) / Math.PI)) : 0
      k = aim(g.x, g.y, turn > 40 && !rash ? 60 : 0)
      if (g.z !== undefined) {
        k.lift = clamp((g.z - 5 - s.z) / 8)
        if (Math.abs(g.z - 5 - s.z) > 22) k.go *= 0.15
        k.go *= 0.8
      }
      if (c.kind === 'dog') {
        const o = s.solids.find((x) => (x.kind === 'step' || x.kind === 'pipe') && Math.abs(x.x + 22 - s.x) < 24 && s.y > x.y - 14 && s.y < x.y + x.h + 14)
        k.stance = !o ? 'walk' : o.under === undefined ? 'climb' : 'crouch'
      }
      if (blocked && !rash) k.go = 0
    } else if (c.job!.checks[0].k === 'cover') {
      if (todo.length && Math.hypot(todo[0][0] - s.x, todo[0][1] - s.y) < 3) todo.shift()
      if (!todo.length) todo = route()
      if (!todo.length) return null
      const [x, y] = todo[0]
      k = aim(x, y)
      k.go = Math.abs(wrap((Math.atan2(x - s.x, s.y - y) * 180) / Math.PI - s.h)) > 14 ? 0 : 0.8
    } else {
      const legs = twoLegs(c.kind), left = s.items.filter((i) => i !== s.held && !s.site.zones.some((z) => z.role === 'goal' && i.x > z.x && i.x < z.x + z.w && i.y > z.y && i.y < z.y + z.h))
      const it = [...left].sort((a, b) => (c.kind === 'arm' ? b.z - a.z : a.x - b.x))[0]
      const z = s.held && s.site.zones.find((q) => q.role === 'goal' && (!q.colour || c.kind !== 'arm' || q.colour === s.held!.colour))
      const tx = z ? (c.kind === 'humanoid' ? clamp(s.x, z.x + 4, z.x + z.w - 4) : z.x + z.w / 2) : it?.x ?? 0, ty = z ? z.y + z.h / 2 : it?.y ?? 0
      if (press > 0) { press--; k.act = press > 6; s.stick = k } else if (c.kind === 'arm') {
        const b = s.site.start, e = wrap((Math.atan2(tx - b.x, b.y - ty) * 180) / Math.PI - s.h), r = Math.hypot(tx - b.x, ty - b.y) - s.reach
        const top = Math.max(0, ...s.items.filter((i) => i !== s.held).map((i) => i.z + i.size)), low = z ? s.held!.size + 2 + Math.max(0, ...s.items.filter((i) => i !== s.held && Math.hypot(i.x - tx, i.y - ty) < 14).map((i) => i.z + i.size)) : it.z + it.size, up = Math.min(72, top + 18)
        const there = Math.abs(e) < 2 && Math.abs(r) < 2
        k.turn = s.z > up - 6 || there || Math.abs(e) < 2 ? clamp(e / 12) : 0
        k.go = clamp(r / 6)
        k.lift = there ? clamp((low - s.z) / 6) : clamp((up - s.z) / 6)
        if (there && Math.abs(s.z - low) < 3 && Math.abs(s.w) < 5) press = 30
      } else {
        const gap = Math.hypot(tx - s.x, ty - s.y), e = wrap((Math.atan2(tx - s.x, s.y - ty) * 180) / Math.PI - s.h)
        k = aim(tx, ty)
        if (back > 0) { back--; k = { ...HANDS_OFF, go: -1 } } else if (gap < 13) back = 10
        else k.go = Math.abs(e) > 12 ? 0 : clamp((gap - 14) / 14, 0, 1)
        if (gap < 17 && Math.abs(e) < 8 && Math.abs(s.v) < 8 && legs) press = 30
      }
    }
    // Nose against something: back off a little and try again.
    if (c.kind !== 'arm') {
      still = k.go > 0.2 && Math.abs(s.v) < 3 ? still + 1 : 0
      if (still > 25) { away = 22; still = 0 }
      if (away > 0) { away--; k = { ...k, go: -0.8, turn: 0 } }
    }
    return k
  }
}

/** A rival to race: the careful driver's whole run, played back so that it finishes in `secs`. Null if it could not get round. */
export type Rival = { time: number; trace: number[][]; splits: number[] }
export function rival(c: Driven, secs: number): Rival | null {
  const d = pilot(c)
  if (d.over !== 'done') return null
  const k = secs / d.sim.t
  return { time: secs, splits: d.splits.map((t) => t * k), trace: d.sim.trace.map((s) => [s.t * k, s.x, s.y, s.h, s.z ?? 0]) }
}

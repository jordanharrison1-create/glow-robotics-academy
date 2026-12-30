// Loose things that fall, tip, roll and get knocked about: a small rigid-body solver for props a robot can hit.
// Not used to judge anything. The robot is never pushed back, so a program or a drive scores the same with or
// without them. Units are the picture's own, about a metre to eight, with a lighter gravity that suits the scale.

export type V3 = [number, number, number]
export type Shape = { k: 'box'; half: V3 } | { k: 'cyl'; r: number; half: number } | { k: 'cone'; r: number; h: number } | { k: 'ball'; r: number }
export type Body = {
  shape: Shape; m: number; /** Position of the centre of mass. */ p: V3; /** Turn, as x y z w. */ q: [number, number, number, number]; v: V3; w: V3
  /** One over the turning inertia, along its own axes. */ i: V3; pts: V3[]; size: number; grip: number; bounce: number; still: number; awake: boolean
}
export type Block = { x0: number; x1: number; z0: number; z1: number; top: number }
/** The robot, as an upright post that shoves. */
export type Post = { x: number; z: number; r: number; y0: number; y1: number; vx: number; vz: number; spin: number }

const G = 7.5
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export function turnBy(q: Body['q'], p: V3): V3 {
  const u: V3 = [q[0], q[1], q[2]], t = cross(u, p).map((x) => x * 2) as V3, c = cross(u, t)
  return [p[0] + q[3] * t[0] + c[0], p[1] + q[3] * t[1] + c[1], p[2] + q[3] * t[2] + c[2]]
}
const back = (q: Body['q'], p: V3) => turnBy([-q[0], -q[1], -q[2], q[3]], p)
const ring = (r: number, y: number, n = 8): V3[] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, y, Math.sin((i / n) * Math.PI * 2) * r])

export function body(shape: Shape, at: V3, o: { m?: number; turn?: number; grip?: number; bounce?: number } = {}): Body {
  const m = o.m ?? 1, a = (o.turn ?? 0) / 2
  let pts: V3[], in3: V3, size: number
  if (shape.k === 'box') {
    const [x, y, z] = shape.half
    pts = [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k): V3 => [i * x, j * y, k * z])))
    in3 = [(m * (y * y + z * z)) / 3, (m * (x * x + z * z)) / 3, (m * (x * x + y * y)) / 3]; size = Math.hypot(x, y, z)
  } else if (shape.k === 'cyl') {
    const { r, half: h } = shape
    pts = [...ring(r, -h), ...ring(r, h)]; const s = (m * (3 * r * r + 4 * h * h)) / 12; in3 = [s, (m * r * r) / 2, s]; size = Math.hypot(r, h)
  } else if (shape.k === 'cone') {
    // The weight sits low, so a cone rights itself from a nudge and only goes over when it is really hit
    const { r, h } = shape, low = h * 0.2
    pts = [...ring(r, -low), ...ring(r * 0.18, h - low, 4)]; const s = m * (0.12 * r * r + 0.06 * h * h); in3 = [s, m * 0.3 * r * r, s]; size = h * 0.8
  } else { pts = []; const s = 0.55 * m * shape.r ** 2; in3 = [s, s, s]; size = shape.r }
  return { shape, m, p: [...at], q: [0, Math.sin(a), 0, Math.cos(a)], v: [0, 0, 0], w: [0, 0, 0], i: in3.map((x) => 1 / x) as V3, pts, size, grip: o.grip ?? 0.5, bounce: o.bounce ?? 0.15, still: 0, awake: false }
}
/** How high the centre is when it stands on the ground. */
export const standing = (s: Shape) => (s.k === 'box' ? s.half[1] : s.k === 'cyl' ? s.half : s.k === 'cone' ? s.h * 0.2 : s.r)

const turned = (b: Body, t: V3): V3 => { const l = back(b.q, t); return turnBy(b.q, [l[0] * b.i[0], l[1] * b.i[1], l[2] * b.i[2]]) }
const velAt = (b: Body, r: V3): V3 => { const c = cross(b.w, r); return [b.v[0] + c[0], b.v[1] + c[1], b.v[2] + c[2]] }
const push = (b: Body, r: V3, j: V3) => { const t = turned(b, cross(r, j)); for (let k = 0; k < 3; k++) { b.v[k] += j[k] / b.m; b.w[k] += t[k] } }
const ease = (b: Body, r: V3, n: V3) => { const t = cross(turned(b, cross(r, n)), r); return 1 / b.m + dot(t, n) }
/** Stops a point sinking into something moving at `u`, with grip along the surface. Returns how hard it was hit. */
function touch(b: Body, r: V3, n: V3, deep: number, u: V3, dt: number, grip: number, bounce: number, share = 1, seen: Pick<Body, 'v' | 'w'> = b) {
  const q = velAt({ ...b, v: seen.v, w: seen.w }, r), rel: V3 = [q[0] - u[0], q[1] - u[1], q[2] - u[2]], vn = dot(rel, n)
  const want = Math.min(1.2, (Math.max(0, deep - 0.002) * 0.18) / dt) + (vn < -0.6 ? -vn * bounce : 0)
  const j = ((want - vn) / ease(b, r, n)) * share
  if (j <= 0) return 0
  push(b, r, [n[0] * j, n[1] * j, n[2] * j])
  const s = velAt(b, r), d: V3 = [s[0] - u[0], s[1] - u[1], s[2] - u[2]], dn = dot(d, n), t: V3 = [d[0] - n[0] * dn, d[1] - n[1] * dn, d[2] - n[2] * dn], l = Math.hypot(...t)
  if (l > 1e-5) { const tn: V3 = [t[0] / l, t[1] / l, t[2] / l], f = Math.min(l / ease(b, r, tn), j * grip); push(b, r, [-tn[0] * f, -tn[1] * f, -tn[2] * f]) }
  return j / b.m
}
const wake = (b: Body) => { b.awake = true; b.still = 0 }

export type Clatter = { p: V3; hard: number; i: number; by: 'robot' | 'thing' | 'ground' }
/** One small step for everything. Returns the knocks worth hearing. */
export function settle(list: Body[], dt: number, robot: Post | null, walls: Block[] = []): Clatter[] {
  const out: Clatter[] = []
  if (robot) for (const b of list) if (!b.awake && Math.hypot(b.p[0] - robot.x, b.p[2] - robot.z) < robot.r + b.size && b.p[1] - b.size < robot.y1) wake(b)
  const live = list.filter((b) => b.awake)
  for (const b of live) {
    b.v[1] -= G * dt
    const d = Math.exp(-dt * 0.25), e = Math.exp(-dt * (b.shape.k === 'ball' ? 0.5 : 0.9))
    for (let k = 0; k < 3; k++) { b.v[k] *= d; b.w[k] = Math.max(-18, Math.min(18, b.w[k] * e)) }
  }
  for (let round = 0; round < 6; round++) for (const b of live) {
    let hit = 0
    // The ground, or the top of something it landed on
    const low = b.shape.k === 'ball' ? [[0, -b.shape.r, 0] as V3] : b.pts.map((p) => turnBy(b.q, p))
    // Every corner that touches is worked out from the same moment and shares the load, so a flat landing stays flat
    const down = low.filter((r) => b.p[1] + r[1] < 0).length, seen = { v: [...b.v] as V3, w: [...b.w] as V3 }, share = Math.min(1, 1.5 / Math.max(1, down))
    for (const r of low) {
      const x = b.p[0] + r[0], y = b.p[1] + r[1], z = b.p[2] + r[2]
      if (y < 0) { hit = Math.max(hit, touch(b, r, [0, 1, 0], -y, [0, 0, 0], dt, b.grip, b.bounce, share, seen)); continue }
      for (const w of walls) if (y < w.top && x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1) {
        const ways: [number, V3][] = [[x - w.x0, [-1, 0, 0]], [w.x1 - x, [1, 0, 0]], [z - w.z0, [0, 0, -1]], [w.z1 - z, [0, 0, 1]], [w.top - y, [0, 1, 0]]]
        const [deep, n] = ways.reduce((a, c) => (c[0] < a[0] ? c : a))
        hit = Math.max(hit, touch(b, r, n, deep, [0, 0, 0], dt, b.grip, b.bounce))
      }
    }
    if (robot) {
      // The nearest point of the prop to the robot's upright middle, at the height where they meet
      const dx = robot.x - b.p[0], dz = robot.z - b.p[2], far = Math.hypot(dx, dz)
      if (far < robot.r + b.size && far > 1e-4) {
        const y = Math.max(robot.y0, Math.min(robot.y1, b.p[1] + b.size * (b.shape.k === 'cone' ? 0.45 : 0.2))), l = back(b.q, [dx, y - b.p[1], dz])
        const s = b.shape, c: V3 = s.k === 'box' ? [Math.max(-s.half[0], Math.min(s.half[0], l[0])), Math.max(-s.half[1], Math.min(s.half[1], l[1])), Math.max(-s.half[2], Math.min(s.half[2], l[2]))]
          : s.k === 'ball' ? (l.map((v) => (v / Math.max(1e-4, Math.hypot(...l))) * s.r) as V3) : (() => { const up = s.k === 'cyl' ? Math.max(-s.half, Math.min(s.half, l[1])) : Math.max(-s.h * 0.2, Math.min(s.h * 0.8, l[1])), R = s.k === 'cyl' ? s.r : s.r * (1 - ((up + s.h * 0.2) / s.h) * 0.82), q = Math.hypot(l[0], l[2]) || 1, k = Math.min(1, R / q); return [l[0] * k, up, l[2] * k] as V3 })()
        const r = turnBy(b.q, c), gx = b.p[0] + r[0] - robot.x, gz = b.p[2] + r[2] - robot.z, g = Math.hypot(gx, gz), high = b.p[1] + r[1]
        if (g < robot.r && high < robot.y1 && high > robot.y0 - 0.05) {
          const n: V3 = g > 1e-3 ? [gx / g, 0.12, gz / g] : [-dx / far, 0.12, -dz / far]
          // The robot's own turning carries things round with it
          const h = touch(b, r, n, robot.r - g, [robot.vx + robot.spin * gz, 0, robot.vz - robot.spin * gx], dt, 0.35, 0.25)
          if (h > 0.35 && !round) out.push({ p: [b.p[0] + r[0], high, b.p[2] + r[2]], hard: h, i: list.indexOf(b), by: 'robot' })
        }
      }
    }
    if (hit && !round && b.shape.k === 'ball') { const d = Math.exp(-dt * 1.1); b.v[0] *= d; b.v[2] *= d; for (let k = 0; k < 3; k++) b.w[k] *= d }
    if (hit > 0.9 && !round) out.push({ p: [...b.p], hard: hit, i: list.indexOf(b), by: 'ground' })
  }
  for (let i = 0; i < live.length; i++) for (const c of list) {
    const b = live[i]
    if (c === b || (c.awake && live.indexOf(c) < i)) continue
    const dx = b.p[0] - c.p[0], dy = b.p[1] - c.p[1], dz = b.p[2] - c.p[2], d = Math.hypot(dx, dy, dz), R = (b.size + c.size) * 0.72
    if (d >= R || d < 1e-4) continue
    const n: V3 = [dx / d, dy / d, dz / d], rel = dot([b.v[0] - c.v[0], b.v[1] - c.v[1], b.v[2] - c.v[2]], n), want = Math.min(1, ((R - d) * 0.12) / dt) - rel
    if (want <= 0) continue
    if (!c.awake) { if (rel > -0.05) continue; wake(c) }
    const j = want / (1 / b.m + 1 / c.m), at: V3 = [n[0] * -b.size * 0.6, b.size * 0.15, n[2] * -b.size * 0.6]
    push(b, at, [n[0] * j, n[1] * j, n[2] * j]); push(c, [n[0] * c.size * 0.6, c.size * 0.15, n[2] * c.size * 0.6], [-n[0] * j, -n[1] * j, -n[2] * j])
    if (want > 0.5) out.push({ p: [b.p[0] - n[0] * b.size, b.p[1], b.p[2] - n[2] * b.size], hard: want, i: list.indexOf(b), by: 'thing' })
  }
  for (const b of live) {
    for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * dt
    const [x, y, z, w] = b.q, [a, c, d] = b.w.map((v) => v * dt * 0.5) as V3
    const q: Body['q'] = [x + a * w + c * z - d * y, y - a * z + c * w + d * x, z + a * y - c * x + d * w, w - a * x - c * y - d * z], l = Math.hypot(...q)
    b.q = q.map((v) => v / l) as Body['q']
    // At rest it costs nothing
    const quiet = Math.hypot(...b.v) < 0.07 && Math.hypot(...b.w) < 0.25
    b.still = quiet ? b.still + dt : 0
    if (b.still > 0.4) { b.awake = false; b.v = [0, 0, 0]; b.w = [0, 0, 0] }
  }
  return out
}

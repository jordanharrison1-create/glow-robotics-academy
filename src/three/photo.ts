import * as T from 'three'
import type { Geo, P2 } from './kit.ts'

// Robots that wear their own picture. Jordan's spec sheets show a robot square on from the front and from the side, and
// the model is built over those two views, so each face of it can take its surface straight from the view that sees it
// best: every panel line, screw, scratch and label is the one in the picture. What neither view shows, such as the
// back, keeps the ordinary paint from skin.ts. scripts/pictures/skin.py makes the pictures.

/**
 * Which views a shape may use. F: faces that look forwards take the front view. S: faces that look outwards take the
 * side view. I: faces that look inwards do too. B: faces that look back take the front view, for bands that go all the
 * way round. A and Z: every face takes the front, or the side, whatever way it looks.
 */
export type Wear = { how: string; side?: [number, number, number, number]; front?: [number, number, number, number]; tilt?: [number, number]; arch?: [number, number]; from?: string; about?: [number, number, number] }
export type Photo = {
  file: string
  /** Where a point of the model, before it is posed, is in the picture: 0 to 1 across and up. */
  front(x: number, y: number): P2; side(z: number, y: number): P2; back?(x: number, y: number): P2; more?: Record<string, (z: number, y: number) => P2>
  /** Other copies of the front view, by the name in `from`. */
  fronts?: Record<string, (x: number, y: number) => P2>
  /** Whether its pale parts are bare metal, or white plastic. */
  metal: boolean
}
/** `side` and `front` move part of a view up or down: model heights a and b are found at picture heights c and d. `tilt` slants the side view, about
 * a place along the model, by so much for each unit forwards, so that a band meets the front view of itself at the corner.
 * `arch` straightens a band drawn as a curve in the front view: its middle, and how far it drops for each unit to a side.
 * `from` names a second copy of the side view, for something that is painted out of the first.
 * `about` looks a turning part up from its own middle, z and y, and at another size. */
export const wear = (how: string, geos: Geo[], more: Omit<Wear, 'how'> = {}) => { for (const g of geos) g.userData = { ...g.userData, wear: { how, ...more } satisfies Wear }; return geos }

const at = (y: number, m?: [number, number, number, number]) => (m ? m[2] + ((y - m[0]) * (m[3] - m[2])) / (m[1] - m[0]) : y)
/** Gives a shape its place in the picture: across, up, and 1 where it wears the picture, 0 where it is just painted. */
export function dressIn(g: Geo, p: Photo, off: T.Vector3) {
  const a = g.getAttribute('position').array, n = a.length / 3, out = new Float32Array(a.length), w = g.userData.wear as Wear | undefined, facet = g.userData.facet as string | undefined
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9
  for (let i = 0; i < a.length; i += 3) { x0 = Math.min(x0, a[i]); x1 = Math.max(x1, a[i]); z0 = Math.min(z0, a[i + 2]); z1 = Math.max(z1, a[i + 2]) }
  if (w) for (let t = 0; t < n; t += 3) {
    const i = t * 3, ux = a[i + 3] - a[i], uy = a[i + 4] - a[i + 1], uz = a[i + 5] - a[i + 2], vx = a[i + 6] - a[i], vy = a[i + 7] - a[i + 1], vz = a[i + 8] - a[i + 2]
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    const l = Math.hypot(x, y, z) || 1, cx = (a[i] + a[i + 3] + a[i + 6]) / 3 + off.x
    x /= l; y /= l; z /= l
    const has = (k: string) => w.how.includes(k), outer = x * cx > 0
    // A carved shape knows which of its faces are its front, sides and back. Its corners go with the front, as drawn
    const k = facet?.[t / 3] ?? '?', sure = (l: string, v: number) => (k === l ? 5 : k === '?' || v > 0.9 ? v : v * 0.2)
    const f = has('A') ? 9 : Math.max(has('F') ? sure('f', z) : 0, has('B') ? sure('b', -z) : 0), s = has('Z') ? 9 : has(outer ? 'S' : 'I') ? sure('s', Math.abs(x)) : 0, r = has('R') ? sure('b', -z) : 0
    const best = Math.max(f, s, r)
    if (best < 0.12) continue
    // Carried round a side, the front view is folded back on itself there, so that it doesn't smear
    const fold = has('A') && (k === 's' || Math.abs(z) < 0.3) ? Math.sign(a[i] - (x0 + x1) / 2) * 0.32 : 0
    for (let j = 0; j < 3; j++) {
      const q = i + j * 3, px = a[q] + off.x, py = a[q + 1] + off.y, pz = a[q + 2] + off.z
      const [u, v] = best === r && p.back ? p.back(px, py) : best === f ? (p.fronts?.[w.from!] ?? p.front)(px - fold * (z1 - a[q + 2]), at(py, w.front) - (w.arch ? Math.abs(Math.abs(px) - w.arch[0]) * w.arch[1] : 0)) : w.about ? p.more![w.from!]((pz - w.about[0]) * w.about[2], (py - w.about[1]) * w.about[2]) : (p.more?.[w.from!] ?? p.side)(pz, at(py, w.side) + (w.tilt ? (pz - w.tilt[0]) * w.tilt[1] : 0))
      out[q] = u; out[q + 1] = v; out[q + 2] = 1
    }
  }
  g.setAttribute('pic', new T.BufferAttribute(out, 3))
}

// The tests build robots outside the browser, where there is no such thing
const BASE = (import.meta as unknown as { env?: { BASE_URL: string } }).env?.BASE_URL ?? ''
const got = new Map<string, T.Texture>(), done = new Map<string, { value: number }>(), wait = new Set<() => void>()
/** 0 until a picture has loaded, then 1. Shared by everything that wears it. */
export const ready = (file: string) => { let r = done.get(file); if (!r) done.set(file, (r = { value: 0 })); return r }
/** Calls back whenever a picture arrives, for scenes that only draw when something changes. Returns the way to stop. */
export const onPicture = (f: () => void) => { wait.add(f); return () => void wait.delete(f) }
/** One copy of each picture for the whole site. It is grey until it has loaded. */
export function picture(file: string) {
  let t = got.get(file)
  if (!t) {
    t = typeof document === 'undefined' ? new T.Texture() : new T.TextureLoader().load(`${BASE}art/skin/${file}.webp`, () => { ready(file).value = 1; wait.forEach((f) => f()) })
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 8
    got.set(file, t)
  }
  return t
}

/**
 * A solid from its outline in two views. Each outline is a list of heights with the two sides there: [y, from, to].
 * Going up or down the list makes no difference. `cut` is how much of the width and of the depth its corners lose, and
 * `rim` how much its two ends are cut back.
 */
export type Line = [number, number, number][]
const read = (l: Line, y: number): [number, number] => {
  let i = 1
  while (i < l.length - 1 && y > l[i][0]) i++
  const a = l[i - 1], b = l[i], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0] || 1)))
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}
export function carve(front: Line, side: Line, cut: P2 = [0.3, 0.3], rim = 2): Geo {
  const up = (l: Line) => (l[0][0] > l[l.length - 1][0] ? [...l].reverse() : l), f = up(front), s = up(side)
  const lo = Math.max(f[0][0], s[0][0]), hi = Math.min(f[f.length - 1][0], s[s.length - 1][0])
  const ys = [...new Set([lo, lo + rim, ...[...f, ...s].map((r) => r[0]).filter((y) => y > lo + rim * 1.6 && y < hi - rim * 1.6), hi - rim, hi])].sort((a, b) => a - b).filter((y, i, l) => !i || y - l[i - 1] > 0.8)
  const rows = ys.map((y, i) => {
    let [x0, x1] = read(f, y), [z0, z1] = read(s, y)
    if (i === 0 || i === ys.length - 1) { const b = Math.min(rim, (x1 - x0) * 0.4, (z1 - z0) * 0.4); x0 += b; x1 -= b; z0 += b; z1 -= b }
    const w = (x1 - x0) * cut[0], d = (z1 - z0) * cut[1]
    return [[x0 + w, z0], [x1 - w, z0], [x1, z0 + d], [x1, z1 - d], [x1 - w, z1], [x0 + w, z1], [x0, z1 - d], [x0, z0 + d]].map(([x, z]) => [x, y, z])
  })
  const out: number[] = [], tri = (...v: number[][]) => v.forEach((q) => out.push(q[0], q[1], q[2]))
  for (let i = 1; i < rows.length; i++) for (let j = 0; j < 8; j++) { const a = rows[i - 1][j], b = rows[i - 1][(j + 1) % 8], c = rows[i][j], d = rows[i][(j + 1) % 8]; tri(a, c, b); tri(b, c, d) }
  const e = rows[rows.length - 1]
  for (let j = 1; j < 7; j++) { tri(rows[0][0], rows[0][j], rows[0][j + 1]); tri(e[0], e[j + 1], e[j]) }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(out, 3))
  g.computeVertexNormals()
  g.userData.facet = Array.from({ length: rows.length - 1 }, () => 'bbbbssffffffssbb').join('')
  return g
}
/** The same for a shape with no hard corners: `n` sides, and `p` from 2, an oval, up towards a box. */
export function round(front: Line, side: Line, n = 20, p = 2.5): Geo {
  const up = (l: Line) => (l[0][0] > l[l.length - 1][0] ? [...l].reverse() : l), f = up(front), s = up(side), lo = Math.max(f[0][0], s[0][0]), hi = Math.min(f[f.length - 1][0], s[s.length - 1][0])
  // A curve through the outline, one that never swings past its own points
  const curve = (l: Line, y: number, k: 1 | 2) => {
    let i = 1
    while (i < l.length - 1 && y > l[i][0]) i++
    const g = (a: number) => (l[a][k] - l[a - 1][k]) / (l[a][0] - l[a - 1][0] || 1), m = (a: number) => { if (a <= 0) return g(1); if (a >= l.length - 1) return g(l.length - 1); const u = g(a), v = g(a + 1); return u * v <= 0 ? 0 : (2 * u * v) / (u + v) }
    const h = l[i][0] - l[i - 1][0] || 1, t = Math.max(0, Math.min(1, (y - l[i - 1][0]) / h)), t2 = t * t, t3 = t2 * t
    return l[i - 1][k] * (2 * t3 - 3 * t2 + 1) + m(i - 1) * h * (t3 - 2 * t2 + t) + l[i][k] * (3 * t2 - 2 * t3) + m(i) * h * (t3 - t2)
  }
  const marks = [...new Set([lo, hi, ...[...f, ...s].map((r) => r[0]).filter((y) => y > lo + 1 && y < hi - 1)])].sort((a, b) => a - b), ys: number[] = []
  marks.forEach((y, i) => { if (!i) return void ys.push(y); const a = marks[i - 1], c = Math.max(1, Math.round((y - a) / 14)); for (let j = 1; j <= c; j++) if (j === c || y - a > 3) ys.push(a + ((y - a) * j) / c) })
  const rows = ys.map((y) => {
    const x0 = curve(f, y, 1), x1 = curve(f, y, 2), z0 = curve(s, y, 1), z1 = curve(s, y, 2), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = Math.max(0.2, (x1 - x0) / 2), d = Math.max(0.2, (z1 - z0) / 2)
    return Array.from({ length: n }, (_, j) => { const a = ((j + 0.5) / n) * Math.PI * 2, u = Math.sin(a), v = -Math.cos(a), k = 1 / (Math.abs(u) ** p + Math.abs(v) ** p) ** (1 / p); return [cx + u * k * w, y, cz + v * k * d] })
  })
  const out: number[] = [], tri = (...v: number[][]) => v.forEach((q) => out.push(q[0], q[1], q[2]))
  for (let i = 1; i < rows.length; i++) for (let j = 0; j < n; j++) { const a = rows[i - 1][j], b = rows[i - 1][(j + 1) % n], c = rows[i][j], d = rows[i][(j + 1) % n]; tri(a, c, b); tri(b, c, d) }
  const e = rows[rows.length - 1], mid = (r: number[][]) => [0, 1, 2].map((k) => r.reduce((q, v) => q + v[k], 0) / n), m0 = mid(rows[0]), m1 = mid(e)
  for (let j = 0; j < n; j++) { tri(m0, rows[0][j], rows[0][(j + 1) % n]); tri(m1, e[(j + 1) % n], e[j]) }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(out, 3))
  g.computeVertexNormals()
  const ring = Array.from({ length: n }, (_, j) => { const a = Math.abs((((j + 1) / n) * 360) % 360 - 180); return (a < 57 ? 'f' : a > 123 ? 'b' : 's').repeat(2) }).join('')
  g.userData.facet = ring.repeat(rows.length - 1)
  return g
}

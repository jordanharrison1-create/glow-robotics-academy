import * as T from 'three'
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dress, FINISH, skin, type Finish } from './skin.ts'

// The workshop for the robots: flat armour plates with their edges cut back, wheels, joints and light strips.
// Everything of one group that keeps its own colour goes into a single mesh, so nine detailed robots
// stay cheap to draw on a school tablet.

export type Geo = T.BufferGeometry
export type P2 = [number, number]
const PI = Math.PI
export const plain = (g: Geo) => {
  const n = g.index ? g.toNonIndexed() : g
  n.deleteAttribute('uv')
  return n
}
export const hull = (pts: number[][]) => plain(new ConvexGeometry(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))))
/** A plate: an outline pulled from a to b, with both outer rims cut back like machined armour. */
function prism(pts: P2[], a: number, b: number, cut: number, at: (u: number, v: number, w: number) => number[]) {
  const cu = pts.reduce((s, p) => s + p[0], 0) / pts.length, cv = pts.reduce((s, p) => s + p[1], 0) / pts.length
  const c = Math.min(cut, Math.abs(b - a) * 0.45), s = Math.sign(b - a), out: number[][] = []
  for (const [u, v] of pts) {
    const d = Math.hypot(cu - u, cv - v) || 1, k = Math.min(0.6, cut / d), iu = u + (cu - u) * k, iv = v + (cv - v) * k
    out.push(at(iu, iv, a), at(u, v, a + s * c), at(u, v, b - s * c), at(iu, iv, b))
  }
  return hull(out)
}
/** Outline seen from the side, as [z, y]. */
export const slab = (pts: P2[], x0: number, x1: number, cut = 0.012) => prism(pts, x0, x1, cut, (z, y, x) => [x, y, z])
/** Outline seen from the front, as [x, y]. */
export const slabZ = (pts: P2[], z0: number, z1: number, cut = 0.008) => prism(pts, z0, z1, cut, (x, y, z) => [x, y, z])
/** Outline seen from above, as [x, z]. */
export const slabY = (pts: P2[], y0: number, y1: number, cut = 0.01) => prism(pts, y0, y1, cut, (x, z, y) => [x, y, z])
/** The same plate on the left and on the right. */
export const both = (f: (e: 1 | -1) => Geo | Geo[]) => ([-1, 1] as const).flatMap(f)
/** [height, half width, half depth, centre z, centre x] */
export type Ring = [number, number, number, number?, number?]
const ringPts = ([y, w, d, z = 0, x = 0]: Ring, c: number) => { const a = Math.min(w, d) * c; return [[-w + a, -d], [w - a, -d], [w, -d + a], [w, d - a], [w - a, d], [-w + a, d], [-w, d - a], [-w, -d + a]].map(([i, j]) => [x + i, y, z + j]) }
/** Armour round a limb: eight-sided rings joined up. */
export const loft = (rings: Ring[], chamfer = 0.45): Geo[] => {
  const up = rings[0][0] < rings[rings.length - 1][0] ? rings : [...rings].reverse(), p = up.map((r) => ringPts(r, chamfer)), out: number[] = []
  const tri = (...v: number[][]) => v.forEach((q) => out.push(q[0], q[1], q[2]))
  for (let i = 1; i < p.length; i++) for (let j = 0; j < 8; j++) { const a = p[i - 1][j], b = p[i - 1][(j + 1) % 8], c = p[i][j], d = p[i][(j + 1) % 8]; tri(a, c, b); tri(b, c, d) }
  for (let j = 1; j < 7; j++) { tri(p[0][0], p[0][j], p[0][j + 1]); const t = p[p.length - 1]; tri(t[0], t[j + 1], t[j]) }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(out, 3))
  g.computeVertexNormals()
  return [g]
}
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => plain(new T.BoxGeometry(w, h, d).rotateZ(rz).rotateX(rx).rotateY(ry).translate(x, y, z))
export const cyl = (r: number, h: number, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', seg = 24, r2 = r) => {
  const g = new T.CylinderGeometry(r2, r, h, seg)
  if (axis === 'x') g.rotateZ(PI / 2)
  if (axis === 'z') g.rotateX(PI / 2)
  return plain(g.translate(x, y, z))
}
export const ring = (r: number, t: number, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', seg = 32) => {
  const g = new T.TorusGeometry(r, t, 6, seg)
  if (axis === 'x') g.rotateY(PI / 2)
  if (axis === 'y') g.rotateX(PI / 2)
  return plain(g.translate(x, y, z))
}
/** A rod between two points. */
export const rod = (a: number[], b: number[], r: number, seg = 10, r2 = r) => {
  const p = new T.Vector3(...(a as [number, number, number])), q = new T.Vector3(...(b as [number, number, number])), d = q.clone().sub(p)
  return plain(new T.CylinderGeometry(r2, r, d.length(), seg).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2))
}
export const tube = (pts: number[][], r: number, seg = 26) => plain(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2]))), seg, r, 8))
/** The three offset bars every unit carries. Drawn facing the front, then turned to lie on its panel. */
export const mark = (s: number, place: (g: Geo) => Geo) => [box(s * 0.44, s * 0.17, 0.004, s * 0.07, s * 0.26, 0), box(s, s * 0.17, 0.004, 0, 0, 0), box(s * 0.44, s * 0.17, 0.004, -s * 0.07, -s * 0.26, 0)].map(place)
/** Small angled hazard bars. */
export const slashes = (n: number, s: number, place: (g: Geo) => Geo) => Array.from({ length: n }, (_, i) => place(plain(new ConvexGeometry([[0, 0], [0.55, 0], [1.15, 1], [0.6, 1]].flatMap(([x, y]) => [-0.002, 0.002].map((z) => new T.Vector3((x + (i - n / 2) * 1.05) * s, (y - 0.5) * s, z)))))))
export const onX = (x: number, y: number, z: number, tilt = 0) => (g: Geo) => g.rotateX(tilt).rotateY(x > 0 ? PI / 2 : -PI / 2).translate(x, y, z)
export const onY = (x: number, y: number, z: number, tilt = 0) => (g: Geo) => g.rotateX(-PI / 2 + tilt).translate(x, y, z)
export const onZ = (x: number, y: number, z: number, tilt = 0) => (g: Geo) => g.rotateX(tilt).translate(x, y, z)

/** Colours that belong to the robot itself. The accent can be repainted, and lamps glow. */
export const TINT = { shell: '#dcdad5', pale: '#b6babe', mid: '#646a72', dark: '#464b52', black: '#23262b', metal: '#a9aeb4', silver: '#c9ced3', bone: '#ebe3d6', white: '#f7f7f5', rubber: '#2b2e33', wood: '#c39a63' }
/** What each colour is made of: painted plate, cast metal, rubber and so on. */
const MADE: Record<keyof typeof TINT | 'accent', Finish> = { shell: FINISH.gloss, bone: FINISH.gloss, pale: FINISH.satin, mid: FINISH.cast, dark: FINISH.satin, black: FINISH.plastic, metal: FINISH.metal, silver: [0.34, 0.6, 0.1, 0.3], white: FINISH.decal, rubber: FINISH.rubber, wood: FINISH.plastic, accent: FINISH.paint }
export type Tint = keyof typeof TINT
type Key = Tint | 'accent' | 'glow' | 'led'
const INK = new T.Color('#0d0f12'), WHITE = new T.Color('#ffffff')

export function kit(low: boolean, accent: string, glow = '#dff1ff', unit = 0.042, photo?: { file: string; metal: boolean }) {
  const mat = (color: string, roughness: number, metalness: number, x: object = {}) => low
    ? new T.MeshLambertMaterial({ color, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...x })
    : new T.MeshStandardMaterial({ color, roughness, metalness, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...x })
  // White lamps can burn bright. Coloured ones wash out if they do.
  const soft = new T.Color(glow).getHSL({ h: 0, s: 0, l: 0 }).l > 0.85 ? 1.5 : 1.15, hot = soft > 1.4 ? glow : new T.Color(glow).multiplyScalar(0.12).getStyle()
  const mine = skin(unit, { color: accent }, low), own = [skin(unit, {}, low, photo ? { ...photo, paint: mine.color, was: accent } : undefined), mine]
  const m = { body: own[0], accent: own[1], glow: mat(hot, 0.3, 0, { emissive: glow, emissiveIntensity: soft }), led: mat(glow, 0.3, 0, { emissive: glow, emissiveIntensity: 1.2 }) }
  const lines = new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.42 })
  const pile = new Map<T.Object3D, Partial<Record<keyof typeof m, Geo[]>>>()
  const edge = new Map<T.Object3D, Geo[]>()
  const tinted = (g: Geo, c: T.Color) => {
    const n = g.getAttribute('position').count, a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.toArray(a, i * 3)
    g.setAttribute('color', new T.BufferAttribute(a, 3))
    return g
  }
  const add = (to: T.Object3D, k: Key, ...geos: Geo[]) => {
    const own = k in TINT, slot = (own ? 'body' : k) as keyof typeof m
    let p = pile.get(to)
    if (!p) pile.set(to, (p = {}))
    if (!low && k !== 'glow' && k !== 'led' && k !== 'rubber') {
      const e = edge.get(to) ?? []
      for (const g of geos) e.push(tinted(new T.EdgesGeometry(g, 32), INK))
      edge.set(to, e)
    }
    for (const g of geos) {
      if (own || k === 'accent') dress(g, MADE[k as Tint])
      ;(p[slot] ??= []).push(own || k === 'accent' ? tinted(g, own ? new T.Color(TINT[k as Tint]) : WHITE) : g)
    }
  }
  const group = (p: T.Object3D, x = 0, y = 0, z = 0) => {
    const g = new T.Group()
    g.position.set(x, y, z)
    p.add(g)
    return g
  }
  /** Turns everything added so far into as few meshes as possible. */
  const build = () => {
    for (const [g, p] of pile) for (const [k, l] of Object.entries(p) as [keyof typeof m, Geo[]][]) { const o = new T.Mesh(l.length > 1 ? mergeGeometries(l) : l[0], m[k]); o.castShadow = true; g.add(o); if (l.length > 1) l.forEach((x) => x.dispose()) }
    for (const [g, l] of edge) if (l.length) { const o = new T.LineSegments(mergeGeometries(l), lines); g.add(o); l.forEach((x) => x.dispose()) }
    pile.clear(); edge.clear()
  }
  return { m, add, group, build, root: new T.Group(), low }
}
export type Kit = ReturnType<typeof kit>

/** An off-road wheel about its own axle, lying across the robot. */
export function wheel(k: Kit, g: T.Object3D, r: number, w: number, e: 1 | -1, rim: 'accent' | 'white' | 'metal', lugs = 18) {
  k.add(g, 'rubber', cyl(r * 0.9, w * 0.96, 0, 0, 0, 'x', 28), ...Array.from({ length: lugs * 2 }, (_, i) => { const s = i % 2 ? 1 : -1; return plain(new T.BoxGeometry(w * 0.5, r * 0.16, (r * 5.2) / lugs / 1.5).translate(s * w * 0.255, r * 0.92, 0).rotateX((i / (lugs * 2)) * PI * 2)) }))
  k.add(g, 'black', cyl(r * 0.7, w * 1.0, 0, 0, 0, 'x', 28))
  k.add(g, rim, ring(r * 0.62, r * 0.045, e * w * 0.5, 0, 0, 'x', 36))
  k.add(g, 'dark', cyl(r * 0.52, w * 1.06, 0, 0, 0, 'x', 28))
  k.add(g, 'mid', cyl(r * 0.26, w * 1.16, 0, 0, 0, 'x', 20), ...[0, 1, 2, 3, 4].map((i) => cyl(r * 0.035, w * 1.09, 0, Math.cos((i * PI * 2) / 5) * r * 0.4, Math.sin((i * PI * 2) / 5) * r * 0.4, 'x', 6)))
}

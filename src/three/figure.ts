import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dress, FINISH } from './skin.ts'
import { cyl, hull, plain, type Geo, type Kit, type P2 } from './kit.ts'
import { dressIn, type Photo } from './photo.ts'

// The tools for modelling a robot straight off a working drawing. One unit is one pixel of the drawing: x from the
// centre line, y up from the floor, facing +Z. Parts are named, hang from joints, and know which way they come off.

export type Part = {
  id: string; name: string
  /** Hangs from this joint, and is moved by it. */
  joint: T.Group
  /** All the shapes, already in the joint's own space, with colours, and with `out_`, the way the outline grows. */
  solid: Geo; trim: Geo | null; lamp: Geo | null; sign: Geo | null; edges: Float32Array
  /** The edges of the shapes that don't wear a picture, which has its own lines. */
  bare: Float32Array
  /** Middle of the part in the joint's space, and the way it leaves the body when it comes apart. */
  mid: T.Vector3; away: T.Vector3
}
export type Figure = { root: T.Group; parts: Part[]; joints: Record<string, T.Group>; at: Record<string, T.Vector3> }

export type Hues = Record<string, [string, keyof typeof FINISH]>
/** A colour name and the shapes painted with it. 'lamp' glows, and 'sign' is the light a program can change. */
export type Row = [string, ...Geo[]]
export type V = [number, number, number]
const PI = Math.PI

/** A plate seen from the front whose face curves away to the sides, cut back all round. */
export const shield = (pts: P2[], z0: number, z1: number, cut: number, curve = 0, tip = 0) => {
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, out: number[][] = []
  for (const [x, y] of pts) {
    const d = Math.hypot(cx - x, cy - y) || 1, k = Math.min(0.5, cut / d), ix = x + (cx - x) * k, iy = y + (cy - y) * k
    const b = (u: number, v: number) => -curve * u * u + tip * (v - cy)
    out.push([x, y, z0 + b(x, y)], [x, y, z1 - cut * 0.8 + b(x, y)], [ix, iy, z1 + b(ix, iy)])
  }
  return hull(out)
}
/** The same, seen from the side: outline as [z, y], between two values of x. */
export const flank = (pts: P2[], x0: number, x1: number, cut: number, inner = false) => {
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length, cz = pts.reduce((s, p) => s + p[0], 0) / pts.length, s = Math.sign(x1 - x0), out: number[][] = []
  for (const [z, y] of pts) {
    const d = Math.hypot(cz - z, cy - y) || 1, k = Math.min(0.5, cut / d), iz = z + (cz - z) * k, iy = y + (cy - y) * k
    out.push([x0 + (inner ? s * cut * 0.8 : 0), y, z], [x1 - s * cut * 0.8, y, z], [x1, iy, iz])
    if (inner) out.push([x0, iy, iz])
  }
  return hull(out)
}
export const bolt = (x: number, y: number, z: number, axis: 'x' | 'z' = 'z', r = 2.6) => cyl(r, 2.4, x, y, z, axis, 10)
/** Left-hand copy of a right-hand shape. */
export const flip = (g: Geo) => {
  const n = plain(g.clone()), p = n.getAttribute('position') as T.BufferAttribute, a = p.array as Float32Array
  for (let i = 0; i < a.length; i += 3) a[i] = -a[i]
  for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) { const t = a[i + 3 + j]; a[i + 3 + j] = a[i + 6 + j]; a[i + 6 + j] = t }
  return n
}
/** Lays a shape modelled hanging down from the origin along the line from a to b. */
export const lay = (a: V, b: V) => {
  const p = new T.Vector3(...a), d = new T.Vector3(...b).sub(p).normalize(), z = new T.Vector3(0, 0, 1)
  const y = d.clone().negate(), x = y.clone().cross(z).normalize(), m = new T.Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(p)
  return (g: Geo) => g.applyMatrix4(m)
}
export const span = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** The same shapes on both sides of the centre line. */
export const twin = (...g: Geo[]) => g.flatMap((q) => [q, flip(q)])

/** Height, half width, half depth, centre z, centre x. */
type Hoop = [number, number, number, number?, number?]
const around = ([y, w, d, z = 0, x = 0]: Hoop, a: number, out = 0): V => { const s = Math.sin(a), c = Math.cos(a), k = 1 / (Math.abs(s) ** 2.6 + Math.abs(c) ** 2.6) ** (1 / 2.6); return [x + s * k * (w + out), y, z + c * k * (d + out)] }
export const sheet = (rows: V[][], shut: boolean) => {
  const out: number[] = [], tri = (...v: V[]) => v.forEach((q) => out.push(...q))
  for (let i = 1; i < rows.length; i++) for (let j = 1; j < rows[0].length; j++) { const a = rows[i - 1][j - 1], b = rows[i - 1][j], c = rows[i][j - 1], d = rows[i][j]; tri(a, c, b); tri(b, c, d) }
  if (shut) for (const [r, up] of [[rows[0], true], [rows[rows.length - 1], false]] as const) { const m = r.slice(1).reduce((s, v) => [s[0] + v[0] / (r.length - 1), s[1] + v[1] / (r.length - 1), s[2] + v[2] / (r.length - 1)] as V, [0, 0, 0] as V); for (let j = 1; j < r.length; j++) if (up) tri(m, r[j - 1], r[j]); else tri(m, r[j], r[j - 1]) }
  return new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(out, 3)) as Geo
}
/** Fills in between hoops with a smooth curve, so a limb bulges rather than bends. */
const ease = (h: number[][], n: number) => {
  if (h.length < 3 || n < 2) return h
  const out: number[][] = []
  for (let i = 0; i < h.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = h[Math.max(0, i - 1)], b = h[i], c = h[i + 1], d = h[Math.min(h.length - 1, i + 2)], t = j / n
    out.push(b.map((_, k) => { const [p, q, r, s] = [a[k], b[k], c[k], d[k]]; return k === 0 ? q + (r - q) * t : q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p))) }))
  }
  return [...out, h[h.length - 1]]
}
/** A smooth limb or body, from hoops listed from the top down. */
export const tubeOf = (hoops: Hoop[], seg = 20) => sheet((ease(hoops.map(([y, w, d, z = 0, x = 0]) => [y, w, d, z, x]), 3) as Hoop[]).map((h) => Array.from({ length: seg + 1 }, (_, j) => around(h, (j / seg) * PI * 2))), true)
/**
 * A shell lying on part of such a limb: each hoop also says where it starts and ends, in degrees from the front, going
 * towards +x. It stands `thick` proud, with its rim sloping back down, so it reads as a separate plate.
 */
export const shellOf = (hoops: [...Required<Hoop>, number, number][], thick = 3, seg = 10) => {
  hoops = ease(hoops, 3) as typeof hoops
  const rad = PI / 180, n = hoops.length, y0 = hoops[0][0], y1 = hoops[n - 1][0], dir = Math.sign(y0 - y1)
  const line = (h: (typeof hoops)[number], up: number, dy: number): V[] => {
    const [y, w, d, z, x, a, b] = h, base: Hoop = [y + dy, w, d, z, x], lip = Math.min(((thick * 1.1) / Math.max(w, d)), ((b - a) * rad) / 3)
    return [around(base, a * rad, -1), ...Array.from({ length: seg + 1 }, (_, j) => around(base, a * rad + lip + (((b - a) * rad - lip * 2) * j) / seg, up)), around(base, b * rad, -1)]
  }
  const rows = [line(hoops[0], -1, 0), ...hoops.map((h, i) => line(h, thick, i === 0 ? -dir * thick * 0.8 : i === n - 1 ? dir * thick * 0.8 : 0)), line(hoops[n - 1], -1, 0)]
  return sheet(rows, false)
}

/** Turns a closed shape the right way out. */
const outward = (g: Geo) => {
  const a = plain(g).getAttribute('position').array as Float32Array
  let v = 0
  for (let i = 0; i < a.length; i += 9) v += a[i] * (a[i + 4] * a[i + 8] - a[i + 5] * a[i + 7]) - a[i + 1] * (a[i + 3] * a[i + 8] - a[i + 5] * a[i + 6]) + a[i + 2] * (a[i + 3] * a[i + 7] - a[i + 4] * a[i + 6])
  if (v < 0) for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) { const t = a[i + 3 + j]; a[i + 3 + j] = a[i + 6 + j]; a[i + 6 + j] = t }
  return g
}
/** A plate of any outline, notches included, seen from the side as [z, y] and lying between two values of x. `arc` rounds nothing: give the points. */
export const cutX = (pts: P2[], x0: number, x1: number, bevel = 2, holes: P2[][] = []) => {
  const sh = new T.Shape(pts.map(([u, v]) => new T.Vector2(u, v))), lo = Math.min(x0, x1), w = Math.abs(x1 - x0), b = Math.min(bevel, w * 0.45)
  sh.holes.push(...holes.map((h) => new T.Path(h.map(([u, v]) => new T.Vector2(u, v)))))
  const g = plain(new T.ExtrudeGeometry(sh, { depth: w - b * 2, bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 1, curveSegments: 1 })), a = g.getAttribute('position').array as Float32Array
  for (let i = 0; i < a.length; i += 3) { const u = a[i]; a[i] = lo + b + a[i + 2]; a[i + 2] = u }
  return outward(g)
}
/** Part of a flat ring about an axle, as an outline [z, y]. Angles in degrees from the top, going forwards. */
export const bow = (z: number, y: number, r: number, a: number, b: number, n = 16): P2[] => Array.from({ length: n + 1 }, (_, i) => { const t = ((a + ((b - a) * i) / n) * PI) / 180; return [z + Math.sin(t) * r, y + Math.cos(t) * r] })
/** A flat panel lying on any facet: corners in order, how far it stands proud, and how much its rim is cut back. */
export const panel = (pts: V[], up: number, cut: number, away: V = [0, 0, 0], sink = 4) => {
  const p = pts.map((v) => new T.Vector3(...v)), c = p.reduce((s, v) => s.add(v), new T.Vector3()).divideScalar(p.length), n = new T.Vector3()
  p.forEach((v, i) => n.add(v.clone().sub(c).cross(p[(i + 1) % p.length].clone().sub(c))))
  n.normalize()
  if (n.dot(c.clone().sub(new T.Vector3(...away))) < 0) n.negate()
  return hull(p.flatMap((v) => { const d = c.clone().sub(v), inn = v.clone().addScaledVector(d, Math.min(0.5, cut / d.length())); return [v.clone().addScaledVector(n, -sink), v.clone().addScaledVector(n, Math.max(0, up - cut * 0.7)), inn.addScaledVector(n, up)].map((q) => [q.x, q.y, q.z]) }))
}
/** Leaves out triangles with no area, which a turned part has where it closes on its axle. */
const whole = (g: Geo) => {
  const a = g.getAttribute('position').array, out: number[] = [], p = [new T.Vector3(), new T.Vector3(), new T.Vector3()], near = (v: number) => (Math.abs(v) < 1e-6 ? 0 : v)
  for (let i = 0; i < a.length; i += 9) {
    p.forEach((v, j) => v.set(near(a[i + j * 3]), near(a[i + j * 3 + 1]), near(a[i + j * 3 + 2])))
    if (p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).length() > 1e-5) p.forEach((v) => out.push(v.x, v.y, v.z))
  }
  return new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(out, 3)) as Geo
}
/** A turned part: outline as [radius, distance along the axle]. */
export const spin = (line: P2[], x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', seg = 28, from = 0, sweep = PI * 2) => {
  const g = new T.LatheGeometry(line.map(([r, h]) => new T.Vector2(r, h)), seg, from, sweep)
  if (axis === 'x') g.rotateZ(-PI / 2)
  if (axis === 'z') g.rotateX(PI / 2)
  return outward(whole(plain(g))).translate(x, y, z)
}
/** A blade with a twist in it: distance out, chord in front, chord behind, thickness, twist in radians. */
export const wing = (st: [number, number, number, number, number][]) => outward(sheet(st.map(([r, f, b, t, w]) => {
  const c = Math.cos(w), s = Math.sin(w), sec: P2[] = [[f, 0], [f * 0.5, t], [-b * 0.4, t * 0.8], [-b, 0], [-b * 0.4, -t * 0.3], [f * 0.5, -t * 0.5], [f, 0]]
  return sec.map(([u, v]): V => [r, u * s + v * c, u * c - v * s])
}), true))

/** Finds where straight lines from given points meet a shape, with the way the surface faces there. */
const meet = (on: Geo, dir: V) => {
  const m = new T.Mesh(on, new T.MeshBasicMaterial({ side: T.DoubleSide })), ray = new T.Raycaster(), d = new T.Vector3(...dir).normalize()
  return (p: V) => {
    ray.set(new T.Vector3(...p).addScaledVector(d, -1000), d)
    const h = ray.intersectObject(m)[0]
    if (!h) return null
    const n = h.face!.normal.clone()
    return { p: h.point, n: n.dot(d) > 0 ? n.negate() : n }
  }
}
/** The gap between two body panels: a fine dark line drawn over a shape, as seen along `dir`. */
export const seam = (on: Geo, dir: V, ...paths: V[][]) => paths.flatMap((path) => {
  const at = meet(on, dir), out: Geo[] = [], pts: { p: T.Vector3; n: T.Vector3 }[] = []
  path.forEach((a, i) => { if (!i) return; const b = path[i - 1], n = Math.max(2, Math.round(span(a, b) / 24)); for (let j = i > 1 ? 1 : 0; j <= n; j++) { const h = at([0, 1, 2].map((q) => b[q] + ((a[q] - b[q]) * j) / n) as V); if (h) pts.push(h) } })
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], w = b.p.clone().sub(a.p)
    if (w.length() > 60 || w.length() < 0.01) continue
    const side = w.normalize().cross(a.n).normalize().multiplyScalar(1.3)
    out.push(hull([a, b].flatMap(({ p, n }) => [-1, 1].flatMap((e) => [-1.5, 0.7].map((u) => { const q = p.clone().addScaledVector(side, e).addScaledVector(n, u); return [q.x, q.y, q.z] })))))
  }
  return out
})
/** Countersunk screws set flush in a shape. */
export const stud = (on: Geo, dir: V, r: number, ...pts: V[]) => pts.flatMap((v) => {
  const h = meet(on, dir)(v)
  return h ? [plain(new T.CylinderGeometry(r, r * 1.15, 3, 10).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), h.n)).translate(h.p.x + h.n.x * 0.6, h.p.y + h.n.y * 0.6, h.p.z + h.n.z * 0.6))] : []
})
/** Lays a flat shape, drawn face up in x and z, on the surface below a point. */
export const lie = (on: Geo, dir: V, v: V, up: number): ((g: Geo) => Geo) => {
  const h = meet(on, dir)(v) ?? { p: new T.Vector3(...v), n: new T.Vector3(0, 1, 0) }
  const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), h.n), p = h.p.clone().addScaledVector(h.n, up)
  return (g) => g.applyQuaternion(q).translate(p.x, p.y, p.z)
}

/** Collects parts. `photo` is the picture they wear. `own` names the colour a student may repaint, which is kept as shapes of its own. */
export function figure(hues: Hues, low = false, own = '', crease = 24, photo?: Photo) {
  const root = new T.Group(), joints: Record<string, T.Group> = {}, at: Record<string, T.Vector3> = {}, parts: Part[] = []
  const joint = (id: string, up: string | null, p: V) => {
    const g = (joints[id] = new T.Group()), v = (at[id] = new T.Vector3(...p))
    g.position.copy(v)
    if (up) { g.position.sub(at[up]); joints[up].add(g) } else root.add(g)
  }
  const make = (id: string, name: string, on: string, list: Row[], away: V) => {
    const solid: Geo[] = [], trim: Geo[] = [], lamp: Geo[] = [], sign: Geo[] = [], lines: number[] = [], bare: number[] = [], o = at[on], c = new T.Color(), box3 = new T.Box3()
    for (const [hue, ...geos] of list) for (const raw of geos) {
      const g = plain(raw.clone().translate(-o.x, -o.y, -o.z))
      g.computeVertexNormals()
      // Paint has no thickness, so it is not outlined
      const flat = hues[hue]?.[1] === 'decal'
      const e = low ? [] : new T.EdgesGeometry(g, crease).getAttribute('position').array
      for (let i = 0; i < e.length; i++) { lines.push(e[i]); if (photo && !g.userData.wear) bare.push(e[i]) }
      if (hue === 'lamp' || hue === 'sign') { (hue === 'lamp' ? lamp : sign).push(g); continue }
      dress(g, FINISH[hues[hue][1]], 0.88, 1)
      if (flat) (g.getAttribute('out_').array as Float32Array).fill(0)
      const p = g.getAttribute('position') as T.BufferAttribute, col = new Float32Array(p.count * 3)
      g.computeBoundingBox()
      const bb = g.boundingBox!, tall = Math.max(1, bb.max.y - bb.min.y)
      box3.union(bb)
      c.set(hue === own ? '#ffffff' : hues[hue][0])
      for (let i = 0; i < p.count; i++) {
        // Painted shading: each plate is a little darker towards its lower edge
        const k = 0.74 + 0.3 * ((p.getY(i) - bb.min.y) / tall)
        col.set([c.r * k, c.g * k, c.b * k], i * 3)
      }
      g.setAttribute('color', new T.BufferAttribute(col, 3))
      if (photo) dressIn(g, photo, o)
      ;(hue === own ? trim : solid).push(g)
    }
    parts.push({ id, name, joint: joints[on], solid: solid.length ? mergeGeometries(solid) : new T.BufferGeometry(), trim: trim.length ? mergeGeometries(trim) : null, lamp: lamp.length ? mergeGeometries(lamp) : null, sign: sign.length ? mergeGeometries(sign) : null, edges: new Float32Array(lines), bare: new Float32Array(photo ? bare : lines), mid: box3.getCenter(new T.Vector3()), away: new T.Vector3(...away).normalize() })
  }
  /** One part for each side, modelled once. */
  const pair = (id: string, name: string, on: string, list: Row[], [x, y, z]: V) => {
    const to = (e: string) => (joints[on] ? on : on + e)
    make(`${id}R`, name, to('R'), list, [x, y, z])
    make(`${id}L`, name, to('L'), list.map(([h, ...g]) => [h, ...g.map(flip)]), [-x, y, z])
  }
  return { root, joints, parts, joint, make, pair, at }
}

/** Puts a figure into a kit: everything on one joint becomes as few meshes as possible. No scale: the caller places the joints. */
export function mount(k: Kit, x: Figure, scale: number) {
  type Slot = 'body' | 'accent' | 'glow' | 'led'
  const slots = new Map<T.Object3D, Partial<Record<Slot, Geo[]>>>(), lines = new Map<T.Object3D, Float32Array[]>()
  for (const p of x.parts) {
    const l = slots.get(p.joint) ?? {}
    if (p.solid.getAttribute('position')) (l.body ??= []).push(p.solid)
    if (p.trim) (l.accent ??= []).push(p.trim)
    if (p.lamp) (l.glow ??= []).push(p.lamp)
    if (p.sign) (l.led ??= []).push(p.sign)
    slots.set(p.joint, l)
    if (p.bare.length) lines.set(p.joint, [...(lines.get(p.joint) ?? []), p.bare])
  }
  const ink = new T.LineBasicMaterial({ color: '#0d0f12', transparent: true, opacity: 0.42 })
  for (const [g, l] of slots) for (const [key, geos] of Object.entries(l) as [Slot, Geo[]][]) { const o = new T.Mesh(mergeGeometries(geos), k.m[key]); o.castShadow = true; g.add(o); geos.forEach((q) => q.dispose()) }
  for (const [g, l] of lines) { const all = new Float32Array(l.reduce((n, a) => n + a.length, 0)); let n = 0; for (const a of l) { all.set(a, n); n += a.length } g.add(new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(all, 3)), ink)) }
  if (!scale) return
  x.root.scale.setScalar(scale)
  x.root.rotation.y = PI
  k.root.add(x.root)
}

import * as T from 'three'
import { furnish } from './props.ts'
import type { Obstacle, Site } from '../../engine/types.ts'
import { cartons, growTree, type Batch } from './batch.ts'
import { glow, monitor, motes, plants, smoke, water, type Mover } from './life.ts'
import { placeObstacle, placeSurround } from './places.ts'
import { U } from './units.ts'

// What makes each place look like a real one: the things around the edge that the robot never
// touches, and the newer obstacles. Everything here is decoration; the simulator never sees it.

export type Set = { site: Site; b: Batch; W: number; H: number; R: () => number; low: boolean; add: (o: T.Object3D) => void; life: (m: Mover) => void }
const lam = (color: string, x: object = {}) => new T.MeshLambertMaterial({ color, ...x })

/** Draws an obstacle kind this file knows about. Returns false for the others. */
export function obstacle(s: Set, o: Obstacle, x: number, z: number, w: number, d: number, h: number) {
  return drawn(s.b.real && stock(s, o, x, z, w, d, h) ? { ...s, b: s.b.aside } : s, o, x, z, w, d, h)
}
const HALF = Math.PI / 2
const STEEL = ['#a5463a', '#3f6f8c', '#e0a526', '#4a525b', '#e4e5e2', '#4f7a5c', '#b9622f'], RENDER = ['#ffffff', '#efe2c6', '#dfe5e6', '#e9d3bf'], AUTO = ['#8e2f27', '#33566b', '#2b2f35', '#c9ccce', '#eef0f0', '#5c6d61']
const BRICK = ['#ffffff', '#e9d2c2', '#cfd4d6', '#f6e3cd']
const pick = <A>(l: A[], R: () => number) => l[Math.floor(R() * l.length)]
/** The modelled version of an obstacle, if there is one. */
function stock({ b, R, site }: Set, o: Obstacle, x: number, z: number, w: number, d: number, h: number): boolean {
  const street = site.kind === 'street'
  const long = w > d, L = long ? w : d, S = long ? d : w, turn = long ? 0 : HALF, at = (k: number) => [x + (long ? k : 0), z + (long ? 0 : k)] as const
  if (o.kind === 'container') {
    const up = Math.max(1, Math.round(h / (S * 1.02))), n = Math.max(1, Math.round(L / S / 2.6))
    for (let k = 0; k < up; k++) for (let i = 0; i < n; i++) { const [a, c] = at(-L / 2 + ((i + 0.5) * L) / n); b.prop('container', a, (k * h) / up, c, long ? L / n - 0.01 : w, h / up, long ? d : L / n - 0.01, turn + (R() > 0.5 ? Math.PI : 0), pick(STEEL, R)) }
  } else if (o.kind === 'crate') cartons(b, R, x, 0, z, w, h, d)
  else if (o.kind === 'bed') b.prop('bed', x, 0, z, w, h * 1.12, d, long ? HALF : 0, pick(['#ffffff', '#cfe0c9', '#e6d3c2'], R))
  else if (o.kind === 'cabinet') b.prop('cabinet2', x, 0, z, w, h * 1.16, d, long ? (z > 0 ? Math.PI : 0) : x > 0 ? -HALF : HALF)
  else if (o.kind === 'sofa') b.prop('sofa', x, 0, z, w, h * 1.12, d, turn, pick(['#ffffff', '#b9c4c6', '#cdbfae'], R))
  else if (o.kind === 'table') b.prop('table', x, 0, z, w, h * 1.43, d, turn)
  else if (o.kind === 'kitchen') b.prop('kitchen', x, 0, z, w, h * 1.3, d, turn)
  else if (o.kind === 'bale') b.prop('bale', x, 0, z, w, h, d, Math.floor(R() * 4) * HALF, pick(['#ffffff', '#f3e7d2'], R))
  else if (o.kind === 'tank') { const n = Math.max(1, Math.round(L / S)); for (let i = 0; i < n; i++) { const [a, c] = at(-L / 2 + ((i + 0.5) * L) / n); b.prop('tank', a, 0, c, Math.min(S, L / n), h, Math.min(S, L / n), long ? (z > 0 ? Math.PI : 0) : x > 0 ? -HALF : HALF, pick(['#ffffff', '#dfe6ea', '#f3eee2'], R)) } } else if (o.kind === 'car') b.prop(R() > 0.66 ? 'van' : 'car', x, 0, z, w, h, d, turn + (R() > 0.5 ? Math.PI : 0), pick(AUTO, R))
  else if (o.kind === 'bench') b.prop('bench', x, 0, z, w, h, d, turn)
  else if (o.kind === 'house' && street) b.prop('porch', x, 0, z, w + 0.06, 2.25, d + 0.1, 0, pick(BRICK, R))
  else if (o.kind === 'house') b.prop('house', x, 0, z, w + 0.04, h, d + 0.1, 0, pick(RENDER, R))
  else if (o.kind === 'plant') b.prop(R() > 0.5 ? 'plant' : 'palm', x, 0, z, w * 1.1, h, d * 1.1, R() * 6)
  else return false
  return true
}
/** The same obstacles as plain shapes. */
function drawn(s: Set, o: Obstacle, x: number, z: number, w: number, d: number, h: number) {
  if (placeObstacle(s, o, x, z, w, d, h)) return true
  const { b, R, low, add, life } = s
  if (o.kind === 'container') {
    const c = `c${Math.floor(R() * 5)}`, long = w > d, n = Math.round((long ? w : d) / 0.09)
    b.box(c, w, h, d, x, h / 2, z)
    for (let i = 1; i < n; i++) {
      const at = -0.5 + i / n
      if (long) for (const e of [-1, 1]) b.box(c, 0.03, h * 0.86, 0.02, x + at * w, h / 2, z + e * (d / 2 + 0.006))
      else for (const e of [-1, 1]) b.box(c, 0.02, h * 0.86, 0.03, x + e * (w / 2 + 0.006), h / 2, z + at * d)
      if (long) b.box(c, 0.03, 0.02, d * 0.9, x + at * w, h + 0.006, z)
      else b.box(c, w * 0.9, 0.02, 0.03, x, h + 0.006, z + at * d)
    }
    for (const i of [-1, 1]) for (const j of [-1, 1]) b.box('steel', 0.05, h + 0.03, 0.05, x + i * (w / 2 - 0.015), h / 2 + 0.01, z + j * (d / 2 - 0.015))
  } else if (o.kind === 'bale') {
    b.rod(R() > 0.5 ? 'hay' : 'hay2', Math.min(w, d) / 2, h, x, h / 2, z, 'y', 22)
    for (const k of [0.3, 0.7]) b.rod('tape', Math.min(w, d) / 2 + 0.004, 0.02, x, h * k, z, 'y', 22)
  } else if (o.kind === 'trough') {
    b.box('c4', w, h, 0.03, x, h / 2, z - d / 2 + 0.015)
    b.box('c4', w, h, 0.03, x, h / 2, z + d / 2 - 0.015)
    for (const e of [-1, 1]) b.box('c4', 0.03, h, d, x + e * (w / 2 - 0.015), h / 2, z)
    const [m, t] = water(w - 0.06, d - 0.06)
    m.position.set(x, h * 0.75, z)
    add(m)
    life(t)
  } else if (o.kind === 'crop') {
    b.box('soil', w, 0.05, d, x, 0.025, z, 0, 0.02)
    const cell = low ? 0.13 : 0.085, list: { x: number; z: number; cell: number }[] = []
    for (let i = cell / 2; i < w; i += cell) for (let j = cell / 2; j < d; j += cell) list.push({ x: x - w / 2 + i + (R() - 0.5) * 0.04, z: z - d / 2 + j + (R() - 0.5) * 0.04, cell: -1 })
    const p = plants(list, h, ['#64803f', '#7a9350', '#546d36', '#8ea364'], 0.03, 6)
    p.mesh.castShadow = !low
    add(p.mesh)
    life(p.tick)
  } else if (o.kind === 'bed') {
    const long = d > w, L = long ? d : w, S = long ? w : d
    const at = (m: string, a: number, hh: number, c: number, along: number, y: number, side = 0, r = 0) => (long ? b.box(m, c, hh, a, x + side, y, z + along, 0, r) : b.box(m, a, hh, c, x + along, y, z + side, 0, r))
    at('rail', L * 0.94, 0.04, S * 0.8, 0, h * 0.45)
    at('sheet', L * 0.92, 0.12, S * 0.84, 0, h * 0.62, 0, 0.03)
    at(R() > 0.5 ? 'blanket' : 'blanket2', L * 0.58, 0.05, S * 0.88, L * 0.14, h * 0.74, 0, 0.02)
    at('sheet', L * 0.18, 0.08, S * 0.6, -L * 0.34, h * 0.78, 0, 0.03)
    at('unit', 0.04, h * 1.15, S * 0.84, -L * 0.48, h * 0.6)
    at('unit', 0.04, h * 0.8, S * 0.84, L * 0.48, h * 0.42)
    for (const e of [-1, 1]) at('rail', L * 0.34, 0.02, 0.02, -L * 0.08, h * 1.02, e * S * 0.42)
    for (const i of [-1, 1]) for (const j of [-1, 1]) at('rubC', 0.07, 0.07, 0.04, i * L * 0.42, 0.035, j * S * 0.34)
  } else if (o.kind === 'cabinet') {
    const long = w > d, n = Math.max(1, Math.round((long ? w : d) / 0.5))
    b.box('unit', w, h, d, x, h / 2, z, 0, 0.015)
    b.box('top', w + 0.03, 0.03, d + 0.03, x, h + 0.01, z)
    for (let i = 0; i < n; i++) {
      const k = -0.5 + (i + 0.5) / n
      if (long) for (const e of [-1, 1]) { b.box('unit2', (w / n) * 0.86, h * 0.7, 0.012, x + k * w, h * 0.48, z + e * (d / 2 + 0.004)); b.box('rail', 0.12, 0.015, 0.02, x + k * w, h * 0.72, z + e * (d / 2 + 0.014)) }
      else for (const e of [-1, 1]) b.box('unit2', 0.012, h * 0.7, (d / n) * 0.86, x + e * (w / 2 + 0.004), h * 0.48, z + k * d)
    }
  } else if (o.kind === 'barrier') {
    const long = w > d, L = long ? w : d, n = Math.max(3, Math.round(L / 0.14))
    for (let i = 0; i < n; i++) { const k = -L / 2 + ((i + 0.5) * L) / n; b.box(i % 2 ? 'warnA' : 'warnB', long ? L / n : 0.05, 0.12, long ? 0.05 : L / n, x + (long ? k : 0), h - 0.07, z + (long ? 0 : k)) }
    for (const e of [-1, 1]) b.box('rubC', long ? 0.05 : Math.min(w, 0.3), h * 0.8, long ? Math.min(d, 0.3) : 0.05, x + (long ? (e * L) / 2.4 : 0), h * 0.4, z + (long ? 0 : (e * L) / 2.4))
  } else return false
  return true
}

/** Scenery outside the site, and anything that moves by itself. */
export function surround(s: Set) {
  const { site, b, W, H, R, low, add, life } = s
  const back = -H / 2
  placeSurround(s)
  if (site.kind === 'warehouse' && !site.dark) {
    // Steel columns, windows of light, and a parcel line running overhead along the back wall
    for (let i = 0; i <= 6; i++) b.box('steel', 0.1, 2, 0.08, -W / 2 + (i * W) / 6, 1, back - 0.02)
    for (let i = 0; i < 6; i++) b.box('cool', W / 6 - 0.5, 0.16, 0.02, -W / 2 + ((i + 0.5) * W) / 6, 1.78, back + 0.015)
    b.box('deck', W, 0.05, 0.34, 0, 1.3, back + 0.2)
    for (const e of [0.04, 0.36]) b.box('beam', W, 0.08, 0.025, 0, 1.34, back + e)
    for (let i = 0; i < 34; i++) b.rod('steel', 0.02, 0.3, -W / 2 + ((i + 0.5) * W) / 34, 1.335, back + 0.2, 'z', 6)
    for (let i = 0; i < 5; i++) b.box('steel', 0.04, 0.4, 0.04, -W / 2 + ((i + 0.5) * W) / 5, 1.1, back + 0.05)
    const n = 9, mesh = new T.InstancedMesh(new T.BoxGeometry(0.26, 0.2, 0.22), lam('#ffffff'), n), o = new T.Object3D(), c = new T.Color()
    const tone = ['#b08a62', '#3a3f46', '#a17c56', '#e0a526', '#bd9971']
    for (let i = 0; i < n; i++) mesh.setColorAt(i, c.set(tone[(i * 7) % 5]))
    mesh.castShadow = false
    mesh.frustumCulled = false
    add(mesh)
    life((t) => {
      for (let i = 0; i < n; i++) {
        o.position.set((((t * 0.32 + (i * (W + 0.6)) / n) % (W + 0.6)) - (W + 0.6) / 2), 1.46, back + 0.2)
        o.updateMatrix()
        mesh.setMatrixAt(i, o.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    })
    if (b.real) {
      // Real cartons and kit boxes take over from the plain ones
      const m = new T.Matrix4()
      void furnish(Array.from({ length: n }, (_, i) => ({ name: i % 3 ? 'crate' : 'tub', x: 0, y: 1.355, z: back + 0.2, w: 0.27, h: 0.21, d: 0.23, turn: 0, tint: i % 3 ? '#ffffff' : ['#3d6d8c', '#e0a526', '#59626c'][(i / 3) % 3] })), (x) => (low ? lam('#ffffff', x) : new T.MeshStandardMaterial(x))).then((l) => {
        if (!l) return
        mesh.visible = false
        l.forEach((q) => { q.castShadow = false; q.frustumCulled = false; add(q) })
        life((t) => l.forEach((q, k) => { const a = q as T.InstancedMesh; for (let j = 0; j < a.count; j++) { const i = k ? j + Math.floor(j / 2) + 1 : j * 3; a.getMatrixAt(j, m); m.elements[12] = ((t * 0.32 + (i * (W + 0.6)) / n) % (W + 0.6)) - (W + 0.6) / 2; a.setMatrixAt(j, m) } a.instanceMatrix.needsUpdate = true }))
      })
    }
    if (!low) {
      const d = drone()
      add(d.g)
      life((t) => { d.g.position.set(Math.sin(t * 0.17) * W * 0.36, 1.95 + Math.sin(t * 1.1) * 0.05, -H * 0.12 + Math.sin(t * 0.34) * H * 0.22); d.g.rotation.y = Math.cos(t * 0.17); d.spin(t) })
      const [m, f] = motes(W, H, '#cfe2ff', 50)
      add(m)
      life(f)
    }
  }
  if (site.kind === 'track') {
    // A slow scan line crosses the test floor, like a lab instrument
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float t; void main(){ float d=fract(t*.09)*1.3-(v.y); float k=smoothstep(.16,0.,d)*step(0.,d); gl_FragColor=vec4(.99,.8,.3,k*.13); }' })
    const p = new T.Mesh(new T.PlaneGeometry(W, H).rotateX(-Math.PI / 2), m)
    p.position.y = 0.007
    add(p)
    life((t) => void (m.uniforms.t.value = t))
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { b.box('slab', 0.14, 0.1, 0.14, x * (W / 2 + 0.1), 0.02, z * (H / 2 + 0.1)); b.box('cool', 0.06, 0.03, 0.06, x * (W / 2 + 0.1), 0.08, z * (H / 2 + 0.1)) }
    const [m2, f] = motes(W * 1.5, H * 1.5, '#ffffff', 46)
    add(m2)
    life(f)
  }
  if (site.kind === 'rescue') {
    const rub = site.obstacles.find((o) => o.kind === 'rubble')
    // Without rubble inside, the fire burns behind the back wall
    {
      const x = rub ? (rub.x + rub.w / 2 - site.w / 2) * U : W * 0.2, z = rub ? (rub.y + rub.h / 2 - site.h / 2) * U : back - 0.5
      const [g, f] = smoke(x, 0.5, z, low ? 3 : 6)
      add(g)
      life(f)
      if (!low) {
        const fire = new T.PointLight('#ff8a3c', 2, 3.6), h = glow('#ff7a2c', 0.9, 0.5)
        fire.position.set(x, 1.1, z + 0.1)
        h.position.set(x, 0.62, z)
        add(fire)
        add(h)
        life((t) => { const k = 0.7 + Math.sin(t * 11) * 0.12 + Math.sin(t * 17.3) * 0.12 + Math.sin(t * 5.1) * 0.1; fire.intensity = 2.4 * k; h.material.opacity = 0.5 * k })
      }
    }
    const [m, f] = motes(W, H, '#c9d6ff', low ? 30 : 80)
    add(m)
    life(f)
  }
  if (site.kind === 'garden' && !site.dark) {
    for (const [x, z, k] of [[-W / 2 - 1.5, back - 1.6, 1.15], [W / 2 + 1.1, back - 1.5, 1], [W / 2 + 2.3, back + 0.6, 0.85], [-0.4, back - 2.1, 1.3]]) tree(s, x, z, k)
    for (let i = 0; i < 5; i++) { b.box('fence2', 0.03, 0.5, 0.03, W / 2 + 0.7, 0.25, back + 0.2 + i * 0.7); b.box('lit', 0.06, 0.05, 0.06, W / 2 + 0.7, 0.52, back + 0.2 + i * 0.7) }
  }
  if (site.kind === 'farm') {
    // Barn, polytunnel, fence and a wind turbine on the hill
    const bx = -W * 0.28, bz = back - 1.7
    b.prop('barn', bx, 0, bz - 0.15, 3.3, 1.8, 2.1, 0, '#ffffff')
    { const q = b.aside
    q.box('barn', 2.6, 1.3, 1.6, bx, 0.65, bz)
    for (let i = 0; i < 9; i++) q.box('barn2', 0.03, 1.3, 0.02, bx - 1.2 + i * 0.3, 0.65, bz + 0.81)
    for (const e of [-1, 1]) q.put('roof', new T.BoxGeometry(2.8, 0.06, 1.05).rotateX(e * 0.6).translate(bx, 1.55, bz + e * 0.42))
    q.box('white', 0.86, 0.9, 0.03, bx, 0.45, bz + 0.82)
    q.box('barn2', 0.76, 0.84, 0.035, bx, 0.42, bz + 0.825)
    for (const e of [-1, 1]) q.put('white', new T.BoxGeometry(0.05, 1.06, 0.04).rotateZ(e * 0.73).translate(bx, 0.44, bz + 0.845))
    }
    b.prop('bale', bx + 2.2, 0, bz + 0.2, 0.7, 0.7, 0.7); b.prop('bale', bx + 2.75, 0, bz - 0.1, 0.7, 0.7, 0.7, Math.PI / 2)
    const tx = W * 0.26
    b.put('pane', new T.CylinderGeometry(0.62, 0.62, 2.8, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(0).translate(tx, 0, back - 1.5))
    for (let i = 0; i <= 5; i++) b.put('white', new T.TorusGeometry(0.63, 0.018, 6, 18, Math.PI).rotateY(Math.PI / 2).translate(tx - 1.4 + i * 0.56, 0, back - 1.5))
    for (let i = 0; i <= 12; i++) b.box('wood', 0.05, 0.42, 0.05, -W / 2 - 0.5 + (i * (W + 1)) / 12, 0.21, back - 0.42)
    for (const y of [0.18, 0.34]) b.box('wood', W + 1, 0.045, 0.025, 0, y, back - 0.42)
    b.put('leaf', new T.SphereGeometry(9, 24, 10).scale(1.4, 0.16, 0.5).translate(3, -0.7, back - 9))
    b.put('hedge2', new T.SphereGeometry(9, 24, 10).scale(1.2, 0.13, 0.4).translate(-7, -0.6, back - 8))
    for (const [x, z, k] of [[-W / 2 - 2, back - 1.3, 1.2], [W / 2 + 1.6, back - 1, 1.1], [W / 2 + 2.5, back - 2.4, 1.4]]) tree(s, x, z, k)
    for (const [x, z, k, sp] of [[W * 0.62, back - 5, 1, 0.9], [W * 0.3, back - 6.5, 0.8, 1.2]]) {
      b.put('white', new T.CylinderGeometry(0.03 * k, 0.07 * k, 3.6 * k, 10).translate(x, 1.8 * k, z))
      const g = new T.Group(), m = lam('#f4f6f8')
      for (let i = 0; i < 3; i++) { const f = new T.Mesh(new T.BoxGeometry(0.07 * k, 1.35 * k, 0.02).translate(0, 0.68 * k, 0), m); f.rotation.z = (i * Math.PI * 2) / 3; g.add(f) }
      g.position.set(x, 3.6 * k, z + 0.1)
      add(g)
      life((t) => void (g.rotation.z = -t * sp))
    }
  }
  if (site.kind === 'hospital') {
    b.box('rail', W, 0.05, 0.03, 0, 0.42, back + 0.03)
    b.box('door', W, 0.16, 0.012, 0, 0.42, back + 0.008)
    b.box('curtain', W, 0.34, 0.01, 0, 0.17, back + 0.006)
    for (const e of [-1, 1]) { b.box('curtain', 0.01, 0.34, H, e * (W / 2 - 0.006), 0.17, 0); b.box('door', 0.012, 0.05, H, e * (W / 2 - 0.008), 0.42, 0) }
    const n = Math.max(3, Math.round(W / 1.5))
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + ((i + 0.5) * W) / n
      if (i % 2) { b.box('door', 0.7, 1.2, 0.02, x, 0.6, back + 0.02); b.box('pane', 0.2, 0.42, 0.024, x + 0.12, 0.8, back + 0.024) } else {
        b.box('cool', 0.9, 0.5, 0.012, x, 0.95, back + 0.012)
        b.box('white', 0.96, 0.03, 0.03, x, 0.95, back + 0.02)
        b.box('white', 0.03, 0.54, 0.03, x, 0.95, back + 0.02)
      }
    }
    const [m, f] = monitor(0.42, 0.24)
    m.position.set(0, 1.28, back + 0.03)
    add(m)
    life(f)
    for (const o of site.obstacles.filter((o) => o.kind === 'bed').slice(0, 4)) {
      const x = (o.x + o.w / 2 - site.w / 2) * U, z = (o.y - site.h / 2) * U
      b.box('rail', 0.03, 0.95, 0.03, x + (o.w / 2) * U + 0.06, 0.47, z + 0.08)
      const [mm, ff] = monitor(0.24, 0.15)
      mm.position.set(x + (o.w / 2) * U + 0.06, 0.95, z + 0.11)
      mm.rotation.x = -0.35
      add(mm)
      life(ff)
    }
  }
  if (site.kind === 'port') {
    const [m, f] = water(40, 12, '#3b4f5c', '#9fb2bc')
    m.position.set(0, -0.3, back - 6.4)
    add(m)
    life(f)
    b.box('c4', 30, 0.5, 0.3, 0, -0.26, back - 0.4)
    for (let i = 0; i < 9; i++) { b.rod('tar', 0.07, 0.16, -W / 2 + (i * W) / 8, 0.08, back - 0.38); b.rod('crane', 0.075, 0.03, -W / 2 + (i * W) / 8, 0.17, back - 0.38) }
    // Ship alongside, stacked with containers
    const sz = back - 2.3
    b.box('hull', 9, 0.5, 2, 0.6, -0.1, sz)
    b.box('hull2', 9.1, 0.42, 2.05, 0.6, 0.32, sz)
    b.box('white', 1, 1.5, 1.5, 4.4, 1.25, sz)
    for (let k = 0; k < 3; k++) b.box('pane', 1.02, 0.12, 1.3, 4.4, 1 + k * 0.4, sz)
    for (let i = 0; i < 8; i++) for (let k = 0; k < 1 + Math.floor(R() * 3); k++) for (const j of [-0.5, 0.05, 0.6]) { b.aside.box(`c${Math.floor(R() * 5)}`, 0.86, 0.36, 0.5, -3.2 + i * 0.9, 0.72 + k * 0.38, sz + j); b.prop('container0', -3.2 + i * 0.9, 0.54 + k * 0.37, sz + j, 0.87, 0.365, 0.52, 0, pick(STEEL, R)) }
    // Gantry crane; its trolley carries a container across
    const cx = -W * 0.16
    for (const e of [-1, 1]) { b.box('crane', 0.12, 3.3, 0.12, cx + e * 0.75, 1.65, back - 0.75); b.box('crane', 0.12, 3.3, 0.12, cx + e * 0.75, 1.65, back - 0.05) }
    for (const e of [-1, 1]) b.box('crane', 0.1, 0.14, 4.6, cx + e * 0.45, 3.3, back - 1.5)
    b.box('crane', 1.7, 0.12, 0.1, cx, 3.2, back - 0.05)
    b.box('crane', 1.7, 0.12, 0.1, cx, 2, back - 0.75)
    const g = new T.Group()
    g.add(new T.Mesh(new T.BoxGeometry(1.05, 0.12, 0.3), lam('#e9ae22')), new T.Mesh(new T.BoxGeometry(0.86, 0.36, 0.44).translate(0, -1.2, 0), lam('#4d6f82')))
    for (const e of [-1, 1]) g.add(new T.Mesh(new T.BoxGeometry(0.015, 1, 0.015).translate(e * 0.3, -0.55, 0), lam('#20262f')))
    add(g)
    life((t) => { g.position.set(cx, 3.2, back - 1.7 + Math.sin(t * 0.22) * 1.2); g.children[1].position.y = Math.sin(t * 0.44) * 0.35 })
    for (const x of [-W / 2 - 0.4, W / 2 + 0.4]) {
      b.box('steel', 0.06, 2.4, 0.06, x, 1.2, back + 0.4)
      b.box('lit', 0.3, 0.05, 0.14, x, 2.4, back + 0.46)
      const h = glow('#ffd9a0', 1.5, 0.45)
      h.position.set(x, 2.36, back + 0.5)
      add(h)
    }
  }
}
const tree = ({ b, R }: Set, x: number, z: number, k: number) => growTree(b, R, x, z, 1.75 * k, 0.6 * k)
function drone() {
  const g = new T.Group(), dark = lam('#1b222e'), shell = lam('#e9edf2'), blur = new T.MeshBasicMaterial({ color: '#cfe0f5', transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide })
  g.add(new T.Mesh(new T.BoxGeometry(0.16, 0.05, 0.2), shell))
  const rot: T.Mesh[] = []
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    g.add(new T.Mesh(new T.BoxGeometry(0.2, 0.014, 0.02).rotateY(i * j * 0.8).translate(i * 0.12, 0.01, j * 0.12), dark))
    const r = new T.Mesh(new T.CircleGeometry(0.095, 16).rotateX(-Math.PI / 2), blur)
    r.position.set(i * 0.19, 0.04, j * 0.19)
    rot.push(r)
    g.add(r)
  }
  const l = glow('#cfeefa', 0.16, 0.9)
  l.position.set(0, -0.04, 0.1)
  g.add(l)
  return { g, spin: (t: number) => void (l.material.opacity = Math.sin(t * 5) > 0.4 ? 0.95 : 0.15) }
}

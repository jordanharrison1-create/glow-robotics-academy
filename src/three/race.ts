import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Cell, Gate } from '../../engine/drive.ts'
import type { Site } from '../../engine/types.ts'
import { U } from './units.ts'

// What Test Drive adds to a place: battery cells to pick up, arrows on the ground that lead to the next gate,
// tyre marks, rain, and the ring that shows how wide a mower or cleaner reaches.

type Px = (v: number) => number

/** Battery cells: a small hexagonal pack in a light ring, turning slowly above the ground. */
export class Cells {
  root = new T.Group()
  private all: { g: T.Group; core: T.Object3D; y: number; gone: number }[]
  constructor(list: Cell[], px: Px, pz: Px, low: boolean) {
    const shell = new T.MeshStandardMaterial({ color: '#2a2e34', roughness: 0.35, metalness: 0.5 }), glow = new T.MeshBasicMaterial({ color: '#7fe3ff', toneMapped: false }), cap = new T.MeshStandardMaterial({ color: '#fcbf1a', roughness: 0.38, metalness: 0.1, emissive: '#fcbf1a', emissiveIntensity: 0.18 })
    const pool = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; void main(){ float r=length(v-.5)*2.; gl_FragColor=vec4(.45,.85,1.,(smoothstep(1.,.0,r)*.35+smoothstep(.06,.0,abs(r-.8))*.55)); }',
    })
    const beam = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; void main(){ gl_FragColor=vec4(.45,.85,1.,pow(1.-v.y,2.)*.34); }',
    })
    // Two machined ends held apart by four posts, with the charge showing between them
    const turned = (l: number[][], f: number) => new T.LatheGeometry(l.map(([r, y]) => new T.Vector2(r, y * f)), low ? 20 : 36)
    const end = [[0.001, 0.045], [0.088, 0.045], [0.094, 0.05], [0.094, 0.058], [0.089, 0.061], [0.089, 0.066], [0.094, 0.069], [0.094, 0.076], [0.089, 0.079], [0.089, 0.084], [0.094, 0.087], [0.094, 0.1], [0.086, 0.109], [0.05, 0.11], [0.046, 0.112], [0.046, 0.124], [0.042, 0.128], [0.001, 0.128]]
    const metal = mergeGeometries([turned(end, 1), turned(end.slice().reverse(), -1), ...[0, 1, 2, 3].map((i) => new T.CylinderGeometry(0.009, 0.009, 0.1, 8).translate(0.08, 0, 0).rotateY((i * Math.PI) / 2 + 0.4)), ...[0, 1, 2, 3, 4, 5].flatMap((i) => [-1, 1].map((e) => new T.CylinderGeometry(0.006, 0.006, 0.006, 6).translate(0.068, e * 0.112, 0).rotateY((i * Math.PI) / 3)))])!
    const tube = mergeGeometries([new T.CylinderGeometry(0.058, 0.058, 0.09, low ? 16 : 28, 1, true), new T.TorusGeometry(0.0945, 0.0035, 6, 32).rotateX(Math.PI / 2).translate(0, 0.0635, 0), new T.TorusGeometry(0.0945, 0.0035, 6, 32).rotateX(Math.PI / 2).translate(0, -0.0635, 0)])!
    const bands = mergeGeometries([-1, 1].map((e) => new T.CylinderGeometry(0.0952, 0.0952, 0.011, low ? 20 : 36, 1, true).translate(0, e * 0.0935, 0)))!
    this.all = list.map((c) => {
      const g = new T.Group(), core = new T.Group(), y = c.z === undefined ? 0.3 : c.z * U + 0.1
      g.position.set(px(c.x), 0, pz(c.y))
      const body = new T.Mesh(metal, shell)
      body.castShadow = !low
      core.add(body, new T.Mesh(tube, glow), new T.Mesh(bands, cap))
      core.position.y = y
      const disc = new T.Mesh(new T.PlaneGeometry(0.72, 0.72).rotateX(-Math.PI / 2), pool), col = new T.Mesh(new T.CylinderGeometry(0.15, 0.2, Math.max(0.7, y + 0.35), 16, 1, true).translate(0, Math.max(0.7, y + 0.35) / 2, 0), beam)
      disc.position.y = 0.012
      g.add(core, disc, col)
      this.root.add(g)
      return { g, core, y, gone: 0 }
    })
  }
  /** Hides the ones picked up. Returns where the new ones were. */
  take(got: Set<number>): [number, number, number][] {
    const out: [number, number, number][] = []
    this.all.forEach((a, i) => { if (got.has(i) && !a.gone) { a.gone = 0.001; out.push([a.g.position.x, a.y, a.g.position.z]) } })
    return out
  }
  reset() { this.all.forEach((a) => { a.gone = 0; a.g.visible = true; a.g.scale.setScalar(1) }) }
  tick(t: number, dt: number) {
    this.all.forEach((a, i) => {
      a.core.rotation.y = t * 1.4 + i
      a.core.rotation.z = Math.sin(t * 1.1 + i) * 0.12
      a.core.position.y = a.y + Math.sin(t * 2 + i * 2) * 0.03
      if (!a.gone) return
      a.gone += dt * 3.5
      a.g.scale.set(Math.max(0.01, 1 - a.gone * 0.7), 1 + a.gone, Math.max(0.01, 1 - a.gone * 0.7))
      a.g.visible = a.gone < 1
    })
  }
}

/** Arrows on the ground from one gate to the next, lit in a wave that runs the way you should go. */
export class Route {
  mesh: T.InstancedMesh
  private o = new T.Object3D()
  private spots: { x: number; y: number; z: number; r: number; d: number }[] = []
  private at = -1
  private c = new T.Color()
  private static N = 26
  private gates: Gate[]
  private from: { x: number; y: number }
  private site: Site
  private px: Px
  private pz: Px
  constructor(gates: Gate[], from: { x: number; y: number }, site: Site, px: Px, pz: Px) {
    this.gates = gates; this.from = from; this.site = site; this.px = px; this.pz = pz
    const s = new T.Shape()
    s.moveTo(-0.13, -0.07); s.lineTo(0, 0.05); s.lineTo(0.13, -0.07); s.lineTo(0.13, -0.005); s.lineTo(0, 0.115); s.lineTo(-0.13, -0.005)
    this.mesh = new T.InstancedMesh(new T.ShapeGeometry(s).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), Route.N)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
  }
  private lay(n: number) {
    this.at = n
    this.spots = []
    const a = n ? this.gates[n - 1] : this.from, b = this.gates[n]
    if (!b) return
    const l = Math.hypot(b.x - a.x, b.y - a.y), k = Math.min(Route.N, Math.floor(l / 9)), za = ('z' in a ? (a.z as number | undefined) : undefined) ?? 20
    for (let i = 1; i < k; i++) {
      const f = i / k, x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f
      let up = b.z === undefined ? 0.02 : (za + (b.z - za) * f) * U
      if (b.z === undefined) for (const o of this.site.obstacles) if (!o.move && x > o.x - 1 && x < o.x + o.w + 1 && y > o.y - 1 && y < o.y + o.h + 1) up = o.under !== undefined || o.tall > 24 ? -1 : o.tall * U + 0.02
      if (up >= 0) this.spots.push({ x, y, z: up, r: Math.atan2(-(b.x - a.x), b.y - a.y) + Math.PI, d: (1 - f) * l })
    }
  }
  /** x and y: where the robot is. Arrows already behind it are left out. */
  tick(t: number, next: number, x: number, y: number) {
    if (next !== this.at) this.lay(next)
    const b = this.gates[next]
    let n = 0
    if (b) {
      const left = Math.hypot(b.x - x, b.y - y)
      for (const s of this.spots) {
        if (s.d > left - 9) continue
        this.o.position.set(this.px(s.x), s.z, this.pz(s.y))
        this.o.rotation.y = s.r
        this.o.updateMatrix()
        this.mesh.setMatrixAt(n, this.o.matrix)
        const w = Math.max(0, Math.sin(t * 5 + s.d * 0.09)) ** 3
        this.mesh.setColorAt(n++, this.c.setRGB(0.99, 0.75, 0.1).multiplyScalar(0.16 + w * 0.6))
      }
    }
    this.mesh.count = n
    if (n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true }
  }
}

/** Dark marks where tyres slid or braked hard. The oldest fade out as new ones are laid. */
export class Marks {
  mesh: T.InstancedMesh
  private n = 0
  private o = new T.Object3D()
  private last: [number, number][] | null = null
  private static MAX = 700
  constructor(color: string, strength: number) {
    this.mesh = new T.InstancedMesh(new T.PlaneGeometry(0.075, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color, transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), Marks.MAX)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
  }
  reset() { this.n = 0; this.last = null; this.mesh.count = 0 }
  /** Two back tyres, in scene units. Call every frame; `on` is whether they are sliding. */
  lay(x: number, z: number, a: number, on: boolean) {
    const now = [-1, 1].map((e): [number, number] => [x + Math.cos(a) * 0.23 * e + Math.sin(a) * 0.2, z - Math.sin(a) * 0.23 * e + Math.cos(a) * 0.2])
    if (!on) { this.last = null; return }
    if (this.last) {
      const l = this.last, d = Math.hypot(now[0][0] - l[0][0], now[0][1] - l[0][1])
      if (d < 0.05) return
      if (d < 0.6) now.forEach((p, i) => {
        const dx = p[0] - l[i][0], dz = p[1] - l[i][1], len = Math.hypot(dx, dz)
        this.o.position.set((p[0] + l[i][0]) / 2, 0.0085, (p[1] + l[i][1]) / 2)
        this.o.rotation.y = Math.atan2(dx, dz)
        this.o.scale.set(1, 1, len * 1.15)
        this.o.updateMatrix()
        this.mesh.setMatrixAt(this.n++ % Marks.MAX, this.o.matrix)
      })
      this.mesh.count = Math.min(this.n, Marks.MAX)
      this.mesh.instanceMatrix.needsUpdate = true
    }
    this.last = now
  }
}

/** Rain in a box round the camera, and rings where it lands. All of it moves on the graphics chip. */
export function rain(low: boolean, W: number, H: number): { root: T.Group; tick: (t: number, eye: T.Vector3) => void } {
  const n = low ? 260 : 700, pos = new Float32Array(n * 6), end = new Float32Array(n * 2), root = new T.Group()
  for (let i = 0; i < n; i++) { const p = [Math.random(), Math.random(), Math.random()]; pos.set([...p, ...p], i * 6); end[i * 2 + 1] = 1 }
  const g = new T.BufferGeometry(), u = { t: { value: 0 }, eye: { value: new T.Vector3() } }
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setAttribute('end', new T.BufferAttribute(end, 1))
  const drops = new T.LineSegments(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: u,
    vertexShader: `attribute float end; uniform float t; uniform vec3 eye; varying float a;
      void main(){ vec3 box=vec3(9.,5.,9.); vec3 p=position*box; p.y-=t*(8.+position.x*3.); p.x+=t*.7;
        vec3 q=mod(p-eye+box*.5,box)-box*.5+eye; q.y=max(q.y+end*.26,.0); q.x-=end*.025; a=end*.0+(1.-end)*.5; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
    fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(.86,.92,.97,a*.62); }',
  }))
  drops.frustumCulled = false
  root.add(drops)
  const m = low ? 60 : 170, seed = new Float32Array(m * 12), uv = new Float32Array(m * 8), idx: number[] = []
  for (let i = 0; i < m; i++) { const x = (Math.random() - 0.5) * (W + 1.5), z = (Math.random() - 0.5) * (H + 1.5), k = Math.random(); [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([a, b], j) => { seed.set([x, k, z], i * 12 + j * 3); uv.set([a, b], i * 8 + j * 2) }); idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2) }
  const rg = new T.BufferGeometry()
  rg.setAttribute('position', new T.BufferAttribute(seed, 3))
  rg.setAttribute('uv', new T.BufferAttribute(uv, 2))
  rg.setIndex(idx)
  const rings = new T.Mesh(rg, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: u.t },
    vertexShader: 'uniform float t; varying vec2 v; varying float a; void main(){ v=uv*2.-1.; float k=fract(t*1.5+position.y); a=1.-k; float r=.02+k*.12; float s=floor(t*1.5+position.y); vec2 j=vec2(fract(sin(s*12.9+position.x*7.)*43.7),fract(sin(s*7.3+position.z*5.)*91.3))-.5; gl_Position=projectionMatrix*viewMatrix*vec4(position.x+j.x*.8+v.x*r,.011,position.z+j.y*.8+v.y*r,1.); }',
    fragmentShader: 'varying vec2 v; varying float a; void main(){ float r=length(v); gl_FragColor=vec4(.9,.95,1.,smoothstep(.25,.0,abs(r-.75))*a*.5); }',
  }))
  rings.frustumCulled = false
  root.add(rings)
  return { root, tick: (t, eye) => { u.t.value = t; u.eye.value.copy(eye) } }
}

/** How far a mower or cleaner reaches with its ability on. */
export function reachRing(r: number) {
  const g = new T.Group(), m = new T.MeshBasicMaterial({ color: '#7fe3ff', transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false })
  g.add(new T.Mesh(new T.RingGeometry(r * U * 0.95, r * U, 48).rotateX(-Math.PI / 2), m), new T.Mesh(new T.CircleGeometry(r * U, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#7fe3ff', transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false })))
  g.position.y = 0.02
  g.visible = false
  return g
}

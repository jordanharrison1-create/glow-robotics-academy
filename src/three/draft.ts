import * as T from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import { makeExo } from './exo.ts'
import type { Figure, Part } from './figure.ts'
import { skin, studio } from './skin.ts'

// The opening picture. The EXO unit turns as a working drawing, its real parts fly in and lock on in a new order each
// time, the head goes on last and the eyes light. After a while a line of light passes down it and it is a drawing again.

export type Stage = 'drawing' | 'building' | 'waking' | 'live' | 'erasing'
type Piece = Part & {
  draw: T.Group; real: T.Group; ink: T.ShaderMaterial
  /** When it sets off, the way it comes in, and how far along it is: 0 away, 1 fitted. */
  go: number; from: T.Vector3; turn: T.Vector3; k: number; flash: number; pop: number
}
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const soft = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x) }
const FLIGHT = 0.85, GAP = 0.23, INK = new T.Color('#16191d'), HOT = new T.Color('#fcbf1a'), HEIGHT = 9.13

export class Draft {
  onStage: (s: Stage) => void = () => null
  onFit: (id: string, done: number, of: number) => void = () => null
  /** Where the pointer is, from -1 to 1, for the head to follow. */
  look = { x: 0, y: 0 }
  stage: Stage = 'drawing'
  /** 0 a drawing, 1 finished. */
  built = 0
  frames = 0
  private r: T.WebGLRenderer
  private scene = new T.Scene()
  private cam = new T.PerspectiveCamera(20, 1, 4, 80)
  private exo: Figure
  private pieces: Piece[]
  private turn = new T.Group()
  private dial: T.LineSegments
  private px = { value: new T.Vector2() }
  private thinA: LineMaterial
  private thinB: LineMaterial
  private lamp = new T.MeshBasicMaterial({ color: '#0d1013', toneMapped: false })
  private halo: T.Sprite[] = []
  private keepReal = new T.Plane(new T.Vector3(0, -1, 0), 99)
  private keepDraw = new T.Plane(new T.Vector3(0, 1, 0), 99)
  private beam: T.Mesh
  private lights: T.DirectionalLight
  private t = 0
  private since = 0
  private yaw = -0.42
  private speed = 0
  private grab: { x: number; yaw: number; moved: number } | null = null
  private eyes = 0
  private close = 0
  private count = 0
  private head = { x: 0, y: 0 }
  private w = 1
  private h = 1
  private dpr: number
  private slow = 0
  private foot = 0
  private junk: { dispose(): void }[] = []

  constructor(canvas: HTMLCanvasElement, low: boolean) {
    this.dpr = Math.min(devicePixelRatio || 1, low ? 1.25 : 2)
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }))
    r.toneMapping = T.NeutralToneMapping
    r.localClippingEnabled = true
    r.shadowMap.enabled = !low
    r.shadowMap.type = T.PCFShadowMap
    this.exo = makeExo()
    this.exo.root.scale.setScalar(0.01)
    this.turn.add(this.exo.root)
    this.scene.add(this.turn)
    if (!low) { this.scene.environment = studio(r); this.scene.environmentIntensity = 1.05 } else this.scene.add(new T.HemisphereLight('#ffffff', '#70777f', 2.4))
    const l = (this.lights = new T.DirectionalLight('#fff4e4', low ? 1.9 : 3))
    l.position.set(-5, 11, 8); l.target.position.set(0, 4, 0)
    l.castShadow = !low
    l.shadow.mapSize.set(1024, 1024)
    Object.assign(l.shadow.camera, { left: -4.5, right: 4.5, top: 6, bottom: -6, near: 2, far: 26 })
    l.shadow.normalBias = 0.03; l.shadow.radius = 3
    this.scene.add(l, l.target)

    // ---- materials ----
    const real = low ? new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }) : skin(38)
    real.clippingPlanes = [this.keepReal]
    this.lamp.clippingPlanes = [this.keepReal]
    const paper = new T.MeshBasicMaterial({ color: '#fbfaf7', toneMapped: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, clippingPlanes: [this.keepDraw] })
    const thin = (opacity: number, linewidth: number, p: T.Plane) => { const m = new LineMaterial({ color: '#1d2126', linewidth, transparent: true, opacity }); m.clippingPlanes = [p]; m.clipping = true; return m }
    this.thinA = thin(0.82, 1.05, this.keepDraw); this.thinB = thin(0.34, 0.7, this.keepReal)
    const inkOf = (plane: T.Plane) => new T.ShaderMaterial({
      side: T.BackSide, clipping: true, clippingPlanes: [plane], uniforms: { px: this.px, wide: { value: 1 }, tint: { value: INK.clone() } },
      vertexShader: `attribute vec3 out_; uniform vec2 px; uniform float wide;
#include <clipping_planes_pars_vertex>
void main(){ vec4 mvPosition = modelViewMatrix*vec4(position,1.); vec4 p = projectionMatrix*mvPosition; vec3 q = normalMatrix*out_; vec2 n = length(out_)<.5 ? vec2(0.) : normalize(q.xy+1e-5); p.xy += n*px*wide*p.w; gl_Position = p;
#include <clipping_planes_vertex>
}`,
      fragmentShader: `uniform vec3 tint;
#include <clipping_planes_pars_fragment>
void main(){
#include <clipping_planes_fragment>
gl_FragColor = vec4(tint,1.);
#include <colorspace_fragment>
}`,
    })
    const inkA = inkOf(this.keepDraw)
    this.junk.push(real, paper, this.thinA, this.thinB, inkA, this.lamp)

    // ---- every part twice: drawn, and real ----
    this.pieces = this.exo.parts.map((p) => {
      const lines = new LineSegmentsGeometry().setPositions(p.edges), draw = new T.Group(), body = new T.Group(), ink = inkOf(this.keepReal)
      draw.add(new T.Mesh(p.solid, paper), new T.Mesh(p.solid, inkA), new LineSegments2(lines, this.thinA))
      const solid = new T.Mesh(p.solid, real)
      solid.castShadow = solid.receiveShadow = !low
      body.add(solid, new T.Mesh(p.solid, ink), new LineSegments2(lines, this.thinB))
      if (p.lamp) { body.add(new T.Mesh(p.lamp, this.lamp)); this.junk.push(p.lamp) }
      // It turns about its own middle as it flies
      body.children.forEach((c) => c.position.copy(p.mid).negate())
      body.position.copy(p.mid)
      p.joint.add(draw, body)
      draw.children.concat(body.children).forEach((c) => (c.frustumCulled = false))
      this.junk.push(p.solid, lines, ink)
      return { ...p, draw, real: body, ink, go: 0, from: new T.Vector3(), turn: new T.Vector3(), k: 0, flash: 0, pop: 0 }
    })

    // ---- the floor: a dial that turns with it, and its shadow ----
    const ticks: number[] = []
    for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, r0 = 2.75, r1 = i % 18 === 0 ? 3.2 : i % 6 === 0 ? 3.02 : 2.88; ticks.push(Math.sin(a) * r0, 0, Math.cos(a) * r0, Math.sin(a) * r1, 0, Math.cos(a) * r1) }
    for (const q of [2.75, 3.32]) for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2, b = ((i + 1) / 96) * Math.PI * 2; ticks.push(Math.sin(a) * q, 0, Math.cos(a) * q, Math.sin(b) * q, 0, Math.cos(b) * q) }
    const dg = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(ticks, 3)), dm = new T.LineBasicMaterial({ color: '#22262d', transparent: true, opacity: 0.5 })
    this.dial = new T.LineSegments(dg, dm)
    this.turn.add(this.dial)
    const blob = document.createElement('canvas')
    blob.width = blob.height = 128
    const g = blob.getContext('2d')!, gr = g.createRadialGradient(64, 64, 4, 64, 64, 64)
    gr.addColorStop(0, 'rgba(20,24,30,.62)'); gr.addColorStop(0.45, 'rgba(20,24,30,.3)'); gr.addColorStop(1, 'rgba(20,24,30,0)')
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
    const bt = new T.CanvasTexture(blob), bm = new T.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false }), shade = new T.Mesh(new T.PlaneGeometry(5.6, 4).rotateX(-Math.PI / 2), bm)
    shade.position.y = -0.01; shade.name = 'shade'
    this.turn.add(shade)
    this.junk.push(dg, dm, bt, bm, shade.geometry)

    // ---- light in the eyes, and the line of light that wipes it ----
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const q = c.getContext('2d')!, hg = q.createRadialGradient(64, 64, 0, 64, 64, 64)
    hg.addColorStop(0, 'rgba(236,248,255,1)'); hg.addColorStop(0.13, 'rgba(178,224,255,.62)'); hg.addColorStop(0.4, 'rgba(120,195,250,.12)'); hg.addColorStop(1, 'rgba(120,195,250,0)')
    q.fillStyle = hg; q.fillRect(0, 0, 128, 128)
    const ht = new T.CanvasTexture(c)
    for (const e of [-1, 1]) { const m = new T.SpriteMaterial({ map: ht, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), s = new T.Sprite(m); s.position.set(e * 20, 53.5, 90); this.exo.joints.head.add(s); this.halo.push(s); this.junk.push(m) }
    const beam = new T.MeshBasicMaterial({ color: '#fcbf1a', transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, side: T.DoubleSide })
    this.beam = new T.Mesh(new T.RingGeometry(2.6, 2.68, 80).rotateX(-Math.PI / 2), beam)
    this.beam.visible = false
    this.scene.add(this.beam)
    this.junk.push(ht, beam, this.beam.geometry)
    this.deal()
    this.enter('drawing')
  }

  /** A new order for the parts, never the same twice running. The head is always last. */
  private deal() {
    const l = this.pieces.map((p) => ({ p, n: p.id === 'head' ? 9 : Math.random() })).sort((a, b) => a.n - b.n)
    l.forEach(({ p }, i) => {
      p.go = i * GAP + (p.id === 'head' ? 0.5 : 0)
      const spread = 1 + Math.random() * 0.5
      p.from.copy(p.away).multiplyScalar(230 * spread).add(new T.Vector3((Math.random() - 0.5) * 120, (Math.random() - 0.3) * 120, 60 + Math.random() * 90))
      p.turn.set((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 2.4)
    })
  }
  private enter(s: Stage) {
    this.stage = s
    this.since = 0
    if (s === 'drawing') { for (const p of this.pieces) { p.k = 0; p.flash = 0; p.pop = 0 } this.count = 0; this.eyes = 0; this.deal(); this.keepDraw.constant = this.keepReal.constant = 99; this.beam.visible = false }
    if (s === 'erasing') { this.beam.visible = true }
    this.onStage(s)
  }
  /** Skips to a finished robot, for the still picture. */
  finish() { for (const p of this.pieces) p.k = 1; this.count = this.pieces.length; this.eyes = 1; this.enter('live') }

  /** `foot` is room kept at the bottom for the line of words. */
  size(w: number, h: number, foot = this.foot) {
    if (!w || !h) return
    this.foot = foot
    this.w = w; this.h = h
    this.r.setPixelRatio(this.dpr)
    this.r.setSize(w, h, false)
    this.px.value.set(2.1 / w, 2.1 / h)
    this.thinA.resolution.set(w, h); this.thinB.resolution.set(w, h)
    this.cam.aspect = w / h
  }
  private frame(k: number) {
    // Whole robot with room for the dimension above it, or a little closer on the head as it wakes
    const tan = Math.tan((this.cam.fov * Math.PI) / 360), tall = HEIGHT + 1.75, wide = 6.1, far = Math.max(tall / 2 / tan, wide / 2 / tan / this.cam.aspect)
    const spare = this.h / (this.h - this.foot)
    const near = Math.max(4.4 / 2 / tan, 4.6 / 2 / tan / this.cam.aspect), d = (far + (near - far) * k) * spare, y = 4.62 + (7.35 - 4.62) * k
    this.cam.position.set(0, y + d * 0.045 * (1 - k * 0.4), d)
    this.cam.lookAt(0, y, 0)
    this.cam.setViewOffset(this.w, this.h, 0, this.foot / 2, this.w, this.h)
  }

  tick(dt: number) {
    dt = Math.min(dt, 0.06)
    this.t += dt; this.since += dt; this.frames++
    const s = this.since, n = this.pieces.length
    // ---- what happens when ----
    if (this.stage === 'drawing' && s > 7.2) this.enter('building')
    if (this.stage === 'building') {
      for (const p of this.pieces) {
        if (p.k >= 1) continue
        const k = clamp((s - p.go) / FLIGHT)
        if (k >= 1) { p.flash = 1; this.count++; this.onFit(p.id, this.count, n) }
        p.k = k
      }
      if (this.count >= n) this.enter('waking')
    }
    if (this.stage === 'waking') {
      // A start-up flicker, then full
      const e = s - 0.55
      this.eyes = e < 0 ? 0 : e < 0.07 ? 0.8 : e < 0.16 ? 0.05 : e < 0.22 ? 0.9 : e < 0.4 ? 0.12 : clamp((e - 0.4) / 0.35)
      if (s > 3.4) this.enter('live')
    }
    if (this.stage === 'live' && s > 15 && !this.grab) this.enter('erasing')
    if (this.stage === 'erasing') {
      const y = 9.7 - soft(s / 2.6) * 10.2
      this.keepReal.constant = y; this.keepDraw.constant = -y
      this.beam.position.y = y
      const m = this.beam.material as T.MeshBasicMaterial
      m.opacity = 0.9 * Math.min(1, s * 4, (2.6 - s) * 4)
      this.eyes = Math.max(0, this.eyes - dt * 4)
      if (s > 2.6) this.enter('drawing')
    }
    this.close += ((this.stage === 'waking' ? 1 : this.stage === 'building' && this.count >= n - 1 ? 0.6 : 0) - this.close) * (1 - Math.exp(-dt * 2.3))
    this.built += ((this.stage === 'drawing' || this.stage === 'erasing' ? 0 : this.stage === 'building' ? (this.count / n) * 0.8 : 1) - this.built) * (1 - Math.exp(-dt * 3))

    // ---- turning: steady while it is a drawing, square on as it wakes, a slow sway once it is alive ----
    if (!this.grab) {
      if (this.stage === 'drawing' || (this.stage === 'building' && this.count < n - 7)) { this.speed += (0.62 - this.speed) * (1 - Math.exp(-dt * 1.6)); this.yaw += this.speed * dt } else {
        const want = this.stage !== 'live' ? -0.34 : -0.34 + Math.sin(this.since * 0.42) * 0.5, turns = Math.round((this.yaw - want) / (Math.PI * 2)) * Math.PI * 2
        this.speed += ((want + turns - this.yaw) * 2.4 - this.speed) * (1 - Math.exp(-dt * 3))
        this.yaw += this.speed * dt
      }
    }
    this.turn.rotation.y = this.yaw
    // ---- parts ----
    for (const p of this.pieces) {
      const on = p.k > 0, wipe = this.stage === 'erasing'
      p.real.visible = on
      p.draw.visible = p.k < 1 || wipe
      p.pop = Math.max(0, p.pop - dt * 1.5)
      if (on) {
        // Fast in, then a hard stop with the smallest bounce
        const e = p.k >= 1 ? 1 : 1 - (1 - p.k) ** 3.2, bump = p.pop > 0 ? Math.sin(p.pop * Math.PI) * 0.34 : 0, off = 1 - e + bump
        p.real.position.copy(p.mid).addScaledVector(p.from, 1 - e).addScaledVector(p.away, bump * 190)
        p.real.rotation.set(p.turn.x * off, p.turn.y * off, p.turn.z * off)
        p.real.scale.setScalar(0.35 + 0.65 * soft(p.k * 2.2))
      }
      p.flash = Math.max(0, p.flash - dt * 1.7)
      const f = p.k < 1 && on ? 0.75 : p.flash
      ;(p.ink.uniforms.tint.value as T.Color).copy(INK).lerp(HOT, soft(f * 1.4))
      p.ink.uniforms.wide.value = 0.8 + f * 1.9
    }
    // ---- alive ----
    const j = this.exo.joints, a = this.eyes, t = this.t
    const hx = a * clamp(this.look.x - Math.sin(this.yaw) * 0.6, -0.7, 0.7), hy = a * this.look.y * 0.22
    this.head.x += (hx - this.head.x) * (1 - Math.exp(-dt * 4)); this.head.y += (hy - this.head.y) * (1 - Math.exp(-dt * 4))
    const nod = this.stage === 'waking' ? 0.34 * (1 - soft((this.since - 0.5) / 1.2)) : this.stage === 'live' ? 0 : 0
    j.head.rotation.set(nod + this.head.y, this.head.x, 0)
    const br = a * Math.sin(t * 1.7)
    j.chest.rotation.x = -br * 0.008
    j.hips.position.y = 520 + br * 1.1
    for (const [k, e] of [['R', 1], ['L', -1]] as const) { j[`arm${k}`].rotation.set(br * 0.018, 0, e * (0.012 * br + a * 0.02)); j[`fore${k}`].rotation.x = a * (-0.1 + 0.03 * Math.sin(t * 1.7 + 0.8)); j[`hand${k}`].rotation.x = a * -0.06 }
    this.lamp.color.setRGB(0.05 + a * 0.9, 0.06 + a * 1.02, 0.07 + a * 1.2)
    const lit = a * (0.8 + 0.06 * Math.sin(t * 3)), burst = this.stage === 'waking' ? Math.max(0, 1 - Math.abs(this.since - 1.35) * 1.5) : 0
    this.halo.forEach((s) => { s.scale.setScalar(96 + burst * 170); (s.material as T.SpriteMaterial).opacity = lit * (0.85 + burst * 0.15) })
    ;(this.dial.material as T.LineBasicMaterial).opacity = 0.5 - this.built * 0.22
    this.turn.children.forEach((o) => { if (o.name === 'shade') ((o as T.Mesh).material as T.MeshBasicMaterial).opacity = 0.18 + this.built * 0.82 })
    this.frame(soft(this.close))
    this.r.render(this.scene, this.cam)
    // Fewer pixels if it cannot keep up
    if (dt > 0.034) this.slow++; else this.slow = Math.max(0, this.slow - 0.5)
    if (this.slow > 40 && this.dpr > 1) { this.dpr = Math.max(1, this.dpr * 0.72); this.slow = 0; this.r.shadowMap.enabled = this.lights.castShadow = false; this.size(this.w, this.h) }
  }

  /** Where a part is on screen, whether it faces us, and which side of the middle it is on. */
  spot(id: string): { x: number; y: number; z: number } | null {
    const p = this.pieces.find((q) => q.id === id)
    if (!p) return null
    const v = p.joint.localToWorld(p.mid.clone().addScaledVector(p.away, 14)), z = v.z
    v.project(this.cam)
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h, z }
  }
  /** A point on the robot at rest, in drawing units, on screen. */
  at(x: number, y: number, z = 0) {
    const v = this.turn.localToWorld(new T.Vector3(x * 0.01, y * 0.01, z * 0.01)).project(this.cam)
    return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h }
  }
  get facing() { return Math.cos(this.yaw) }

  // ---- hands on ----
  down(x: number) { this.grab = { x, yaw: this.yaw, moved: 0 }; this.speed = 0 }
  drag(x: number) {
    if (!this.grab) return
    const to = this.grab.yaw + (x - this.grab.x) * 0.011
    this.speed = clamp((to - this.yaw) * 30, -5, 5)
    this.grab.moved = Math.max(this.grab.moved, Math.abs(x - this.grab.x))
    this.yaw = to
  }
  /** Lets go. If it was a tap, the part under it jumps off and back on, and its name comes back. */
  up(x: number, y: number): string | null {
    const g = this.grab
    this.grab = null
    if (!g || g.moved > 6) return null
    const ray = new T.Raycaster()
    ray.setFromCamera(new T.Vector2((x / this.w) * 2 - 1, 1 - (y / this.h) * 2), this.cam)
    let best: Piece | null = null, near = Infinity
    for (const p of this.pieces) { const m = (p.k >= 1 ? p.real : p.draw).children[0], h = ray.intersectObject(m, false)[0]; if (h && h.distance < near) { near = h.distance; best = p } }
    if (best && best.k >= 1) { best.pop = 1; best.flash = 1 }
    return best?.id ?? null
  }
  drop() { this.grab = null }
  dispose() {
    this.junk.forEach((d) => d.dispose())
    this.scene.environment?.dispose()
    this.r.dispose()
  }
}

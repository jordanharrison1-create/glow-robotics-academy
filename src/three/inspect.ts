import * as T from 'three'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import type { RobotKind } from '../../engine/types.ts'
import { makeWorker } from './worker.ts'
import { bend, PAINT, UNIT, WEARS } from './family.ts'
import { DOG, makeDog, makeDrone } from './field.ts'
import type { Figure, Part } from './figure.ts'
import { makeHome } from './home.ts'
import { HOT, INK, inkOf, paperOf, thinOf } from './ink.ts'
import { ARM, makeArm } from './robotarm.ts'
import { makeDisc, makeMow, makeRover, makeVan } from './rolling.ts'
import { onPicture } from './photo.ts'
import { skin, studio } from './skin.ts'
import { insides } from './insides.ts'
import { ORIGINAL } from './robot.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The workshop: any of the nine robots, whole or pulled apart along the lines its parts are bolted on, as the real
// thing or as its working drawing. A tap finds the part under the finger. Nothing is drawn while it is off screen or
// while nothing is changing.

const MAKE: Record<RobotKind, (low: boolean) => Figure> = { rover: makeRover, courier: makeVan, mower: makeMow, cleaner: makeDisc, drone: makeDrone, dog: makeDog, arm: makeArm, humanoid: makeHome, worker: makeWorker }
/** How far it comes apart, how far round it is turned to begin with, and how much of the size is added by `away`. */
const LOOK: Record<RobotKind, [spread: number, yaw: number, push: number]> = { rover: [0.62, -0.62, 0.34], courier: [0.55, -0.7, 0.3], mower: [0.5, -0.62, 0.34], cleaner: [0.42, -0.5, 0.3], drone: [0.5, -0.5, 0.22], dog: [0.42, -0.95, 0.2], arm: [0.5, -0.8, 0.12], humanoid: [0.4, -0.5, 0.13], worker: [0.34, -0.45, 0.13] }
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const soft = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x) }
type Piece = Part & {
  real: T.Group; draw: T.Group; ink: T.ShaderMaterial
  /** Where it goes when it comes apart, in its joint's space, and when it sets off (0 to 1). */
  go: T.Vector3; late: number; pop: number; flash: number
  /** Its middle in the robot's space, fitted and apart. */
  c0: T.Vector3; c1: T.Vector3
}

/** The joints as they sit when the robot is standing still. */
function pose(kind: RobotKind, x: Figure) {
  const j = x.joints
  if (kind === 'dog') {
    const [a, b] = bend(0, DOG.hip - DOG.ankle, DOG.thigh, DOG.shin, -1)
    for (const l of ['FR', 'FL', 'BR', 'BL']) { j[`thigh${l}`].rotation.x = -a; j[`shin${l}`].rotation.x = -b; j[`foot${l}`].rotation.x = a + b }
  }
  if (kind === 'arm') {
    j.upper.rotation.x = -0.28; j.fore.rotation.x = 1.72; j.wrist.rotation.x = -1.44
    j.fingerR.position.x = 0.12 / ARM.scale; j.fingerL.position.x = -0.12 / ARM.scale
  }
}

export class Inspect {
  onPick: (id: string | null) => void = () => null
  /** Every frame: where the chosen part is in the picture, or null. */
  onSpot: (at: { x: number; y: number } | null) => void = () => null
  /** 0 together, 1 apart. And 0 real, 1 a drawing. */
  apart = 0
  drawing = 0
  frames = 0
  /** Holds still, so there is a fair chance to tap something. */
  calm = false
  private r: T.WebGLRenderer
  private scene = new T.Scene()
  private cam = new T.PerspectiveCamera(22, 1, 0.5, 90)
  private turn = new T.Group()
  private fig: Figure | null = null
  private pieces: Piece[] = []
  private junk: { dispose(): void }[] = []
  private px = { value: new T.Vector2() }
  private keepReal = new T.Plane(new T.Vector3(0, -1, 0), 99)
  private keepDraw = new T.Plane(new T.Vector3(0, 1, 0), -99)
  private floor: T.Mesh
  private guides: T.LineSegments
  private box0 = new T.Box3()
  private box1 = new T.Box3()
  /** How far it sticks out from its middle, fitted and apart. */
  private reach: [number, number] = [1, 1]
  private yaw = 0
  private tip = 0.2
  private speed = 0
  private k = 0
  private d = 0
  private zoom = 0
  private aim = new T.Vector3()
  private chosen: string | null = null
  private grab: { x: number; y: number; yaw: number; tip: number; moved: number; touch: boolean } | null = null
  private raf = 0
  private last = 0
  private idle = 0
  private seen = true
  private w = 1
  private h = 1
  private low: boolean
  private still: boolean
  private canvas: HTMLCanvasElement
  private ro: ResizeObserver
  private io: IntersectionObserver
  private fresh = true
  private deaf: () => void

  constructor(canvas: HTMLCanvasElement, low: boolean, still: boolean) {
    this.canvas = canvas; this.low = low; this.still = still
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }))
    r.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.25 : 2))
    r.toneMapping = T.NeutralToneMapping
    r.localClippingEnabled = true
    r.shadowMap.enabled = !low
    r.shadowMap.type = T.PCFShadowMap
    if (!low) { this.scene.environment = studio(r); this.scene.environmentIntensity = 1 } else this.scene.add(new T.HemisphereLight('#ffffff', '#7a828a', 2.5))
    const l = new T.DirectionalLight('#fff4e4', low ? 1.9 : 2.8)
    l.position.set(-6, 13, 9)
    l.castShadow = !low
    l.shadow.mapSize.set(1024, 1024)
    Object.assign(l.shadow.camera, { left: -9, right: 9, top: 11, bottom: -8, near: 2, far: 34 })
    l.shadow.normalBias = 0.04; l.shadow.radius = 3
    this.scene.add(l, this.turn)
    this.floor = new T.Mesh(new T.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), low ? new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }) : new T.ShadowMaterial({ color: '#101317', opacity: 0.26 }))
    this.floor.receiveShadow = true
    this.scene.add(this.floor)
    // The lines that show where each part came from, as on an exploded drawing
    this.guides = new T.LineSegments(new T.BufferGeometry(), new T.LineDashedMaterial({ color: '#8b9198', dashSize: 0.09, gapSize: 0.07, transparent: true, opacity: 0 }))
    this.guides.frustumCulled = false
    this.turn.add(this.guides)
    canvas.addEventListener('pointerdown', this.down)
    addEventListener('pointermove', this.move)
    addEventListener('pointerup', this.up)
    addEventListener('pointercancel', this.stop)
    this.ro = new ResizeObserver(() => this.size())
    this.ro.observe(canvas.parentElement!)
    this.io = new IntersectionObserver((e) => { this.seen = e[e.length - 1].isIntersecting; this.wake() }, { rootMargin: '60px' })
    this.io.observe(canvas)
    this.deaf = onPicture(() => this.wake())
  }

  show(kind: RobotKind) {
    this.clear()
    const x = (this.fig = MAKE[kind](this.low)), [spread, yaw, push] = LOOK[kind], unit = UNIT[kind] ?? 42
    this.yaw = yaw; this.tip = 0.2; this.speed = 0; this.zoom = 0; this.chosen = null
    pose(kind, x)
    // Hung from the robot's own space, so they turn and scale with it
    const extra = insides(kind, this.low)
    if (extra.length) x.root.add(extra[0].joint)
    this.turn.add(x.root)
    x.root.scale.setScalar(1); x.root.position.set(0, 0, 0)
    this.turn.rotation.y = 0
    this.turn.updateMatrixWorld(true)
    const back = x.root.matrixWorld.clone().invert(), parts = [...x.parts.filter((q) => !/^x\d$/.test(q.id)), ...extra]
    const own = WEARS[kind], was = kind === 'rover' ? ORIGINAL : PAINT[kind][0], paint = new T.Color(was), real = skin(unit, {}, this.low, own ? { ...own, paint, was } : undefined)
    real.clippingPlanes = [this.keepReal]
    const lamp = new T.MeshBasicMaterial({ color: kind === 'rover' ? '#eaf4ff' : PAINT[kind][1], toneMapped: false, clippingPlanes: [this.keepReal] })
    const paper = paperOf(this.keepDraw), thinA = thinOf(0.8, 1, this.keepDraw), thinB = thinOf(0.3, 0.7, this.keepReal), inkA = inkOf(this.keepDraw, this.px)
    this.junk.push(real, lamp, paper, thinA, thinB, inkA)
    this.pieces = parts.map((p) => {
      // The panels a student can repaint are kept apart in the games. Here they go back on in their first colour.
      if (p.trim) {
        const a = p.trim.getAttribute('color').array as Float32Array
        for (let i = 0; i < a.length; i += 3) { a[i] *= paint.r; a[i + 1] *= paint.g; a[i + 2] *= paint.b }
        p.solid = p.solid.getAttribute('position') ? mergeGeometries([p.solid, p.trim]) : p.trim
      }
      const lines = new LineSegmentsGeometry().setPositions(p.edges), light = new LineSegmentsGeometry().setPositions(p.bare.length ? p.bare : [0, 0, 0, 0, 0, 0]), draw = new T.Group(), body = new T.Group(), ink = inkOf(this.keepReal, this.px)
      draw.add(new T.Mesh(p.solid, paper), new T.Mesh(p.solid, inkA), new LineSegments2(lines, thinA))
      const solid = new T.Mesh(p.solid, real)
      solid.castShadow = solid.receiveShadow = !this.low
      body.add(solid, new T.Mesh(p.solid, ink), new LineSegments2(light, thinB))
      for (const g of [p.lamp, p.sign]) if (g) { body.add(new T.Mesh(g, lamp)); this.junk.push(g) }
      body.children.concat(draw.children).forEach((c) => (c.frustumCulled = false))
      p.joint.add(body, draw)
      this.junk.push(p.solid, lines, light, ink)
      p.solid.computeBoundingBox()
      return { ...p, real: body, draw, ink, go: new T.Vector3(), late: 0, pop: 0, flash: 0, c0: p.mid.clone().applyMatrix4(p.joint.matrixWorld).applyMatrix4(back), c1: new T.Vector3() }
    })
    // ---- where everything goes ----
    const boxOf = (p: Piece) => p.solid.boundingBox!.clone().applyMatrix4(p.joint.matrixWorld)
    this.box0.makeEmpty(); this.pieces.forEach((p) => this.box0.union(boxOf(p)))
    const mid = this.box0.getCenter(new T.Vector3()), size = this.box0.getSize(new T.Vector3()).length(), q = new T.Quaternion()
    for (const p of this.pieces) {
      // Parts on the same joint that leave the same way queue up behind each other
      const mates = this.pieces.filter((o) => o.joint === p.joint && o.away.dot(p.away) > 0.88 * o.away.length() * p.away.length()), depth = (o: Piece) => o.c0.dot(p.away)
      const rank = mates.filter((o) => depth(o) < depth(p) - 1).length
      const out = p.c0.clone().sub(mid).multiplyScalar(spread).addScaledVector(p.away, size * push * (0.45 + rank * 0.42))
      if (p.joint === extra[0]?.joint) out.set(0, size * 0.015, 0)
      p.c1.copy(p.c0).add(out)
      p.go.copy(out).applyQuaternion(p.joint.getWorldQuaternion(q).invert())
      p.late = clamp(out.length() / (size * 0.9)) * 0.28
    }
    this.box1.makeEmpty(); this.pieces.forEach((p) => this.box1.union(boxOf(p).translate(p.c1.clone().sub(p.c0))))
    const round = (c: 'c0' | 'c1') => Math.max(...this.pieces.map((p) => { const z = p.solid.boundingBox!.getSize(new T.Vector3()); return Math.hypot(p[c].x, p[c].z) + Math.max(z.x, z.y, z.z) * 0.42 }))
    const r0 = round('c0'), r1 = round('c1')
    // Everything is drawn 6 units across when it is fitted, whatever it was modelled in
    const s = 6 / size
    x.root.scale.setScalar(s)
    for (const b of [this.box0, this.box1]) { b.min.multiplyScalar(s); b.max.multiplyScalar(s) }
    this.reach = [r0 * s, r1 * s]
    this.guides.geometry.dispose()
    this.guides.geometry = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(new Float32Array(this.pieces.length * 6), 3))
    this.guides.geometry.setAttribute('lineDistance', new T.Float32BufferAttribute(new Float32Array(this.pieces.length * 2), 1))
    this.k = this.still ? this.apart : 0
    this.d = this.drawing
    this.aim.set(0, (this.box0.min.y + this.box0.max.y) / 2, 0)
    this.size()
  }
  /** Marks a part, brings it forward a little, and looks closer. Null lets go. */
  choose(id: string | null) {
    this.chosen = id && this.pieces.some((p) => p.id === id) ? id : null
    const p = this.pieces.find((o) => o.id === id)
    if (p) { p.flash = 1; if (!this.still) this.face(p) }
    this.wake()
  }
  /** The part with this base name that is easiest to see. */
  find(base: (id: string) => boolean) {
    const at = new T.Vector3()
    return this.pieces.filter((p) => base(p.id)).sort((a, b) => this.where(b, at).z - this.where(a, at).z)[0]?.id ?? null
  }
  wake() { this.fresh = true; if (!this.raf && this.seen) { this.last = performance.now(); this.raf = requestAnimationFrame(this.loop) } }
  /** Turns the robot so that the part is on the near side. */
  private want: number | null = null
  private face(p: Piece) {
    const c = p.c0, r = Math.hypot(c.x, c.z)
    if (r * this.fig!.root.scale.x < 0.35) return
    // Not square on: a little to one side shows its shape
    let to = -Math.atan2(c.x, c.z)
    to += to - this.yaw > 0 ? -0.4 : 0.4
    while (to - this.yaw > Math.PI) to -= Math.PI * 2
    while (to - this.yaw < -Math.PI) to += Math.PI * 2
    if (Math.abs(to - this.yaw) > 0.55) this.want = to
  }
  private where(p: Piece, out: T.Vector3) { const k = soft((this.k - p.late) / (1 - 0.28)); return out.copy(p.c0).lerp(p.c1, k).multiplyScalar(this.fig!.root.scale.x).applyAxisAngle(new T.Vector3(0, 1, 0), this.yaw) }

  private size() {
    const p = this.canvas.parentElement
    if (!p?.clientWidth || !p.clientHeight) return
    this.w = p.clientWidth; this.h = p.clientHeight
    this.r.setSize(this.w, this.h, false)
    this.cam.aspect = this.w / this.h
    this.px.value.set(2.2 / this.w, 2.2 / this.h)
    this.draw(0)
    this.wake()
  }
  private draw(dt: number) {
    if (!this.fig) return
    const s = this.fig.root.scale.x, goTo = (a: number, b: number, k: number) => (this.still || !dt ? b : a + (b - a) * (1 - Math.exp(-dt * k)))
    // ---- apart ----
    const guide = this.guides.geometry.getAttribute('position') as T.BufferAttribute, far = this.guides.geometry.getAttribute('lineDistance') as T.BufferAttribute, e = soft(this.k), v = new T.Vector3()
    this.pieces.forEach((p, i) => {
      const k = soft((this.k - p.late) / (1 - 0.28)), on = p.id === this.chosen
      p.pop = goTo(p.pop, on ? 1 : 0, 9)
      p.flash = Math.max(0, p.flash - dt * 1.3)
      const out = p.go, push = k + (p.pop * 0.1 * 6) / (s * Math.max(1, out.length()))
      p.real.position.copy(out).multiplyScalar(push); p.draw.position.copy(p.real.position)
      p.ink.uniforms.wide.value = 1 + p.pop * 1.5 + p.flash * 2
      ;(p.ink.uniforms.tint.value as T.Color).copy(INK).lerp(HOT, clamp(p.pop * 1.6 + p.flash))
      v.copy(p.c0).multiplyScalar(s); guide.setXYZ(i * 2, v.x, v.y, v.z)
      const a = v.clone(); v.copy(p.c0).lerp(p.c1, k).multiplyScalar(s); guide.setXYZ(i * 2 + 1, v.x, v.y, v.z)
      far.setX(i * 2 + 1, a.distanceTo(v))
    })
    guide.needsUpdate = far.needsUpdate = true
    ;(this.guides.material as T.LineDashedMaterial).opacity = e * 0.75
    this.guides.visible = e > 0.02
    // ---- the camera ----
    const lo = this.box0.min.clone().lerp(this.box1.min, e), hi = this.box0.max.clone().lerp(this.box1.max, e)
    const pick = this.pieces.find((p) => p.id === this.chosen)
    this.zoom = goTo(this.zoom, pick ? 1 : 0, 5)
    const R = this.reach[0] + (this.reach[1] - this.reach[0]) * e, full = Math.tan((this.cam.fov * Math.PI) / 360), th = full * this.cam.aspect * 0.95, t = full * Math.max(0.5, 1 - 112 / this.h)
    // The name above and the slider below keep a strip each
    const half = (hi.y - lo.y) / 2, si = Math.sin(this.tip), co = Math.cos(this.tip)
    // Far enough back for the widest circle it can turn through, and for the lowest thing on the near side of it
    const away = Math.max(R * Math.sqrt(1 + 1 / (th * th)), ((half * co + R * Math.abs(si) * 0.8) / t) * 1.03 + R * 0.8 * co - half * si) * (1 - (th < 0.16 ? 0.1 : 0.2) * this.zoom)
    const middle = v.set(0, (lo.y + hi.y) / 2, 0)
    if (pick) { const w = this.where(pick, new T.Vector3()); middle.lerp(w.setZ(0), 0.45) }
    if (this.still || !dt) this.aim.copy(middle); else this.aim.lerp(middle, 1 - Math.exp(-dt * 5))
    this.turn.rotation.y = this.yaw
    this.floor.position.y = lo.y - 0.01
    this.cam.position.set(this.aim.x, this.aim.y + Math.sin(this.tip) * away, Math.cos(this.tip) * away)
    this.cam.lookAt(this.aim)
    this.cam.updateProjectionMatrix()
    // ---- drawing or real: a line of light goes down it ----
    const top = hi.y + 0.5, low = lo.y - 0.5, y = top + (low - top) * this.d
    this.keepReal.constant = this.d <= 0 ? 99 : this.d >= 1 ? -99 : y
    this.keepDraw.constant = this.d <= 0 ? -99 : this.d >= 1 ? 99 : -y
    for (const p of this.pieces) { p.real.visible = this.d < 1; p.draw.visible = this.d > 0 }
    // A chosen part on the drawing keeps its yellow outline
    for (const p of this.pieces) if (this.d >= 1 && p.pop > 0.02) { p.real.visible = true; p.real.children.forEach((c, i) => (c.visible = i === 1)); p.ink.clippingPlanes = [] } else { p.real.children.forEach((c) => (c.visible = true)); p.ink.clippingPlanes = [this.keepReal] }
    this.r.render(this.scene, this.cam)
    this.frames++
    if (pick) { const c = this.where(pick, new T.Vector3()).project(this.cam); this.onSpot({ x: ((c.x + 1) / 2) * this.w, y: ((1 - c.y) / 2) * this.h }) } else this.onSpot(null)
  }
  private loop = (now: number) => {
    this.raf = 0
    if (!this.seen || document.hidden) return
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000))
    this.last = now
    const k0 = this.k, d0 = this.d, to = this.still ? 1 : 1 - Math.exp(-dt * 5.5)
    this.k += (this.apart - this.k) * to; if (Math.abs(this.apart - this.k) < 0.002) this.k = this.apart
    if (this.still) this.d = this.drawing; else this.d = this.d < this.drawing ? Math.min(this.drawing, this.d + dt * 0.9) : Math.max(this.drawing, this.d - dt * 0.9)
    this.idle = this.grab || this.chosen ? 0 : this.idle + dt
    if (!this.grab) {
      if (this.want !== null) { this.yaw += (this.want - this.yaw) * (1 - Math.exp(-dt * 4.5)); if (Math.abs(this.want - this.yaw) < 0.01) this.want = null }
      else if (!this.still) { this.speed *= Math.exp(-dt * 3); this.yaw += dt * (this.speed + (this.chosen || this.calm ? 0 : 0.16 * clamp((this.idle - 0.6) / 1.5))) }
    }
    this.draw(dt)
    const busy = !this.still || !!this.grab || k0 !== this.k || d0 !== this.d || this.fresh
    this.fresh = false
    if (busy) this.raf = requestAnimationFrame(this.loop)
  }

  /** The part under a point on the picture. A finger is wider than a pixel, so a near miss counts. */
  private at(x: number, y: number) {
    const ray = new T.Raycaster(), m = this.pieces.map((p) => p.real.children[0] as T.Mesh)
    const tries: [number, number][] = [[0, 0]]
    for (const r of [7, 15]) for (let i = 0; i < 8; i++) tries.push([Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r])
    this.turn.updateMatrixWorld(true)
    for (const [dx, dy] of tries) {
      ray.setFromCamera(new T.Vector2(((x + dx) / this.w) * 2 - 1, 1 - ((y + dy) / this.h) * 2), this.cam)
      const hit = ray.intersectObjects(m, false)[0]
      if (hit) return this.pieces[m.indexOf(hit.object as T.Mesh)].id
    }
    return null
  }
  private down = (e: PointerEvent) => { this.want = null; this.grab = { x: e.clientX, y: e.clientY, yaw: this.yaw, tip: this.tip, moved: 0, touch: e.pointerType === 'touch' }; this.canvas.style.cursor = 'grabbing'; this.wake() }
  private move = (e: PointerEvent) => {
    const g = this.grab
    if (!g) return
    const dx = e.clientX - g.x, dy = e.clientY - g.y
    g.moved = Math.max(g.moved, Math.hypot(dx, dy))
    if (g.moved < 6) return
    const to = g.yaw + dx * 0.009
    this.speed = clamp((to - this.yaw) * 20, -5, 5); this.yaw = to
    // On a touch screen an up and down drag belongs to the page
    if (!g.touch) this.tip = clamp(g.tip + dy * 0.005, -0.05, 1.1)
  }
  private up = (e: PointerEvent) => {
    const g = this.grab
    if (!g) return
    this.stop()
    if (g.moved < 8) { const r = this.canvas.getBoundingClientRect(); this.onPick(this.at(e.clientX - r.left, e.clientY - r.top)) }
  }
  private stop = () => { this.grab = null; this.canvas.style.cursor = 'grab'; this.wake() }
  private clear() {
    if (this.fig) this.turn.remove(this.fig.root)
    this.junk.forEach((x) => x.dispose())
    this.junk = []; this.pieces = []; this.fig = null
  }
  dispose() {
    this.deaf()
    cancelAnimationFrame(this.raf)
    this.ro.disconnect(); this.io.disconnect()
    removeEventListener('pointermove', this.move)
    removeEventListener('pointerup', this.up)
    removeEventListener('pointercancel', this.stop)
    this.clear()
    this.guides.geometry.dispose()
    this.scene.environment?.dispose()
    this.r.dispose()
  }
}

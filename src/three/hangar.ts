import * as T from 'three'
import type { RobotKind } from '../../engine/types.ts'
import { makeFamily } from './family.ts'
import { studio } from './skin.ts'
import { makeRobot, WHEEL, type Motion, type RobotModel } from './robot.ts'
import { Spring } from './ride.ts'
import { air, Mirror, shiny } from './shine.ts'
import { furnish } from './props.ts'
import { U } from './units.ts'

// One robot at a time on a turntable, running through everything it can do. Drag to turn it round.

const smooth = (t: number, a: number, b: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k) }
/** Up between a and b, down again between c and d. */
const hump = (t: number, a: number, b: number, c: number, d: number) => smooth(t, a, b) - smooth(t, c, d)
type Act = Pick<Motion, 'v' | 'w' | 'z' | 'reach' | 'stance' | 'hold' | 'held' | 'busy'>
const idle: Act = { v: 0, w: 0, z: 0, reach: 45, stance: 'walk', hold: 0, held: 0, busy: true }
/** What each robot does on the stand, and how long it takes before it starts again. */
const SHOW: Record<RobotKind, [number, (t: number) => Partial<Act>]> = {
  rover: [8, (t) => ({ v: 22 * hump(t, 0.5, 1.2, 4, 4.6) - 14 * hump(t, 5.4, 5.9, 7, 7.5) })],
  drone: [10, (t) => ({ z: 11 * hump(t, 0.6, 2.2, 7.6, 9.2) + (t > 0.6 && t < 9.2 ? 0.4 : 0), v: 26 * (hump(t, 2.8, 3.5, 4, 4.7) - hump(t, 4.8, 5.4, 6, 6.8)) })],
  dog: [13, (t) => ({ v: t < 4.6 ? 24 * hump(t, 0.3, 0.8, 3.8, 4.4) : 13 * hump(t, 5, 5.4, 12, 12.6), stance: t < 4.8 ? 'walk' : t < 8.6 ? 'climb' : 'crouch' })],
  humanoid: [13, (t) => ({ v: 22 * hump(t, 0.4, 1, 4.6, 5.2) + 18 * hump(t, 7.6, 8.2, 11, 11.6), held: 0.7 * hump(t, 5.6, 6.2, 6.6, 7.2) + 0.7 * hump(t, 11.8, 12.2, 12.4, 12.9), hold: t > 6.4 && t < 12.3 ? 7 : 0 })],
  arm: [11, (t) => ({ reach: 45 + 34 * hump(t, 1, 2.4, 5.6, 7) - 14 * hump(t, 7.4, 8.2, 9.6, 10.6), z: 45 - 33 * hump(t, 2.4, 3.4, 4, 5) - 20 * hump(t, 8, 8.8, 9.2, 10), hold: t > 3.6 && t < 9 ? 8 : 0, w: 0 })],
  courier: [7, (t) => ({ v: 24 * hump(t, 0.3, 1.2, 5, 5.8) })],
  mower: [9, (t) => ({ v: 22 * hump(t, 0.5, 1.2, 4, 4.6) - 12 * hump(t, 5.4, 5.9, 7, 7.5) })],
  worker: [13, (t) => ({ v: 20 * hump(t, 0.4, 1, 4.6, 5.2) + 16 * hump(t, 7.6, 8.2, 11, 11.6), held: 0.7 * hump(t, 5.6, 6.2, 6.6, 7.2) + 0.7 * hump(t, 11.8, 12.2, 12.4, 12.9), hold: t > 6.4 && t < 12.3 ? 9 : 0 })],
  cleaner: [6, (t) => ({ v: 20, w: 30 * Math.sin(t) })],
}
/** Size on screen: how far back the camera stands and where it looks. */
const VIEW: Record<RobotKind, [number, number, number]> = { rover: [2, 0.17, 1], drone: [2.5, 0.36, 1], dog: [3, 0.36, 1], humanoid: [5.6, 0.92, 1.15], arm: [11.4, 1.4, 2.2], courier: [3, 0.42, 1], cleaner: [2, 0.1, 1], mower: [2.1, 0.17, 1], worker: [6.1, 1.0, 1.15] }

/** The top of the turntable: dark steel plates, bolts and a scale of degrees round the edge. */
function deck() {
  const c = document.createElement('canvas'), N = 1024
  c.width = c.height = N
  const g = c.getContext('2d')!
  g.fillStyle = '#4a5058'; g.fillRect(0, 0, N, N); g.translate(N / 2, N / 2)
  const R = N / 2, arc = (r: number, w: number, k: string) => { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r * R, 0, 7); g.stroke() }
  for (let i = 0; i < 260; i++) arc(Math.random(), 1, `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},.05)`)
  arc(0.86, 3, '#2a2e34'); arc(0.5, 3, '#2a2e34'); arc(0.93, 26, '#33383f')
  for (let i = 0; i < 120; i++) { g.save(); g.rotate((i * Math.PI) / 60); g.fillStyle = i % 10 ? '#8b9299' : '#fcbf1a'; g.fillRect(-(i % 10 ? 1 : 2.5), -R * 0.955, i % 10 ? 2 : 5, i % 10 ? 12 : 24); g.restore() }
  for (let i = 0; i < 6; i++) { g.save(); g.rotate((i * Math.PI) / 3); g.strokeStyle = '#2a2e34'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -R * 0.5); g.lineTo(0, -R * 0.86); g.stroke(); g.fillStyle = '#7d848c'; for (const [x, y] of [[26, 0.54], [-26, 0.54], [26, 0.82], [-26, 0.82]]) { g.beginPath(); g.arc(x, -R * y, 6, 0, 7); g.fill() } g.restore() }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export class Hangar {
  private renderer: T.WebGLRenderer
  private scene = new T.Scene()
  private camera = new T.PerspectiveCamera(30, 1, 0.1, 60)
  private stand = new T.Group()
  private plate: T.Mesh
  private box: T.Mesh
  private robot: RobotModel | null = null
  private kind: RobotKind = 'rover'
  private finish: string
  private low: boolean
  private still: boolean
  private raf = 0
  private last = 0
  private t = 0
  private spin = 0.7
  private push = 0
  private grab: { x: number; spin: number } | null = null
  private enter = 1
  private pitch = new Spring(2.4, 0.66)
  private lastV = 0
  private slow = 0.016
  private air = air(0)
  private mirror: Mirror | null = null
  private fall = new Spring(2.1, 0.6)
  private ring: T.Mesh
  private ro: ResizeObserver
  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, low: boolean, still: boolean, finish: string) {
    this.canvas = canvas
    this.low = low
    this.still = still
    this.finish = finish
    const r = (this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }))
    r.setPixelRatio(Math.min(devicePixelRatio, low ? 1.25 : 2))
    r.toneMapping = T.NeutralToneMapping
    r.shadowMap.enabled = !low
    r.shadowMap.type = T.PCFShadowMap
    if (!low) {
      this.scene.environment = studio(r)
      this.scene.environmentIntensity = 0.95
    } else this.scene.add(new T.HemisphereLight('#ffffff', '#7f8db5', 2.6))
    const l = new T.DirectionalLight('#fff6e6', 2.6)
    l.position.set(-3, 6, 4)
    l.castShadow = !low
    l.shadow.mapSize.set(1024, 1024)
    Object.assign(l.shadow.camera, { left: -3, right: 3, top: 3.4, bottom: -2, near: 1, far: 14 })
    l.shadow.normalBias = 0.02
    this.scene.add(l)
    this.plate = new T.Mesh(new T.CylinderGeometry(1, 1.02, 0.06, 72).translate(0, -0.032, 0), low ? new T.MeshLambertMaterial({ color: '#3a4047' }) : shiny(new T.MeshStandardMaterial({ map: deck(), color: '#ffffff', roughness: 0.42, metalness: 0.35 }), this.air, { gloss: 0.62, pools: 0 }))
    if (!low) this.mirror = new Mirror(this.air)
    // A lit edge, so the deck reads as a machine and not a plate
    this.ring = new T.Mesh(new T.TorusGeometry(1.012, 0.007, 8, 96).rotateX(Math.PI / 2).translate(0, -0.012, 0), new T.MeshBasicMaterial({ color: '#ffd35a', toneMapped: false }))
    this.plate.add(this.ring)
    this.plate.receiveShadow = true
    this.stand.add(this.plate)
    this.box = new T.Mesh(new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), low ? new T.MeshLambertMaterial({ color: '#fcbf1a' }) : new T.MeshStandardMaterial({ color: '#fcbf1a', roughness: 0.5 }))
    this.box.castShadow = !low
    this.stand.add(this.box)
    if (!low) void furnish([{ name: 'crate', x: 0, y: 0, z: 0, w: 1, h: 1, d: 1, turn: 0, tint: '#ffffff' }], (x) => new T.MeshStandardMaterial(x)).then((l) => { if (!l) return; (this.box.material as T.Material).dispose(); this.box.material = new T.MeshBasicMaterial({ visible: false }); this.box.castShadow = false; l.forEach((o) => { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.box.add(o) }) })
    this.scene.add(this.stand)
    canvas.addEventListener('pointerdown', this.down)
    addEventListener('pointermove', this.move)
    addEventListener('pointerup', this.up)
    addEventListener('pointercancel', this.up)
    this.ro = new ResizeObserver(() => this.size())
    this.ro.observe(canvas.parentElement!)
  }
  show(kind: RobotKind, colour = '#ffffff') {
    if (this.robot) { this.stand.remove(this.robot.root); this.robot.dispose() }
    this.kind = kind
    const r = (this.robot = kind === 'rover' ? makeRobot(this.low) : makeFamily(kind, this.low))
    r.setFinish(this.finish)
    r.root.traverse((o) => { if (o instanceof T.Mesh) o.castShadow = !this.low && !(o.material as T.Material).transparent })
    this.stand.add(r.root)
    ;(this.ring.material as T.MeshBasicMaterial).color.set(colour === '#ffffff' ? '#ffd35a' : colour)
    this.fall.rest()
    this.fall.x = this.still ? 0 : 1
    const s = kind === 'arm' ? 1.5 : kind === 'dog' ? 0.62 : kind === 'humanoid' || kind === 'worker' ? 0.62 : 0.5
    this.plate.scale.set(s, kind === 'arm' ? 1.5 : 1, s)
    this.t = 0
    this.enter = this.still ? 1 : 0
    this.size()
    if (!this.raf) this.loop(performance.now())
  }
  /** A new colour, with half a turn so every side is seen. */
  paint(finish: string) {
    if (finish === this.finish) return
    this.finish = finish
    this.robot?.setFinish(finish)
    if (!this.still) this.push = 5
    this.draw(0)
  }
  private size() {
    const p = this.canvas.parentElement
    if (!p?.clientWidth) return
    this.renderer.setSize(p.clientWidth, p.clientHeight, false)
    this.mirror?.size(p.clientWidth, p.clientHeight, this.renderer.getPixelRatio())
    const a = (this.camera.aspect = p.clientWidth / p.clientHeight), [d, y, w] = VIEW[this.kind]
    const back = d * Math.max(1, (0.86 + (w - 1) * 0.12) / a)
    this.camera.position.set(0, y + back * 0.24, back)
    this.camera.lookAt(0, y, 0)
    this.camera.updateProjectionMatrix()
    this.draw(0)
  }
  private draw(dt: number) {
    const r = this.robot
    if (!r) return
    const [len, act] = SHOW[this.kind], t = this.still ? len * 0.3 : this.t % len
    const m: Act = { ...idle, ...act(t) }
    if (this.still) { m.v = 0; m.busy = false }
    r.wheels.forEach((w) => (w.rotation.x -= (m.v * U * dt) / WHEEL))
    // Set down on the deck: it drops the last few centimetres, and its weight goes through the springs
    const drop = this.fall.step(0, dt), wheels = ['rover', 'courier', 'mower'].includes(this.kind)
    r.root.position.y = (this.kind === 'drone' ? m.z * U : 0) + Math.max(0, drop) * 0.3
    if (wheels) {
      const go = m.v - this.lastV
      this.lastV = m.v
      this.pitch.step(dt ? Math.max(-0.07, Math.min(0.07, (go / dt) * 0.0011)) : 0, dt)
      r.root.rotation.x = this.pitch.x
    }
    r.tick?.({ ...m, dt: Math.max(dt, this.still ? 1 : 0.0001), t: this.still ? 0 : this.t, ground: () => 0 })
    // Whatever it is holding
    const s = m.hold * U
    this.box.visible = m.hold > 0
    if (s && this.kind === 'arm') { this.box.scale.setScalar(s); this.box.position.set(0, m.z * U - s, -m.reach * U) } else if (s) { this.box.scale.setScalar(s); this.box.position.set(0, 1 - m.held * 0.75, -0.42) }
    const e = 1 - (1 - this.enter) ** 3
    this.stand.scale.setScalar(0.7 + e * 0.3)
    this.stand.rotation.y = this.spin + (1 - e) * 2.4 + (this.kind === 'arm' ? Math.PI * 0.62 : 0)
    this.mirror?.draw(this.renderer, this.scene, this.camera, [this.plate])
    this.renderer.render(this.scene, this.camera)
  }
  private loop = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000))
    this.last = now
    if (!document.hidden) {
      this.t += dt
      this.enter = Math.min(1, this.enter + dt * 1.6)
      if (!this.grab && !this.still) { this.push *= Math.exp(-dt * 2.5); this.spin += dt * (0.22 + this.push) }
      this.draw(dt)
      // A device that can't keep up loses the reflection first
      if (this.mirror) { this.slow = this.slow * 0.96 + dt * 0.04; if (this.slow > 0.032 && this.t > 2) { this.mirror.dispose(); this.mirror = null } }
    }
    this.raf = this.still && !this.grab ? 0 : requestAnimationFrame(this.loop)
  }
  private down = (e: PointerEvent) => { this.grab = { x: e.clientX, spin: this.spin }; this.canvas.style.cursor = 'grabbing'; if (!this.raf) this.loop(performance.now()) }
  private move = (e: PointerEvent) => {
    if (!this.grab) return
    const to = this.grab.spin + (e.clientX - this.grab.x) * 0.011
    this.push = Math.max(-6, Math.min(6, (to - this.spin) * 22))
    this.spin = to
  }
  private up = () => { this.grab = null; this.canvas.style.cursor = 'grab' }
  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    removeEventListener('pointermove', this.move)
    removeEventListener('pointerup', this.up)
    removeEventListener('pointercancel', this.up)
    this.robot?.dispose()
    this.scene.environment?.dispose()
    this.mirror?.dispose()
    this.renderer.dispose()
  }
}

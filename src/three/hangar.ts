import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { RobotKind } from '../../engine/types.ts'
import { makeFamily } from './family.ts'
import { makeRobot, WHEEL, type Motion, type RobotModel } from './robot.ts'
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
const VIEW: Record<RobotKind, [number, number, number]> = { rover: [2, 0.17, 1], drone: [2.5, 0.36, 1], dog: [3, 0.36, 1], humanoid: [5.6, 0.92, 1.15], arm: [9.6, 1.4, 2.2], courier: [3, 0.42, 1], cleaner: [2, 0.1, 1], mower: [2.1, 0.17, 1], worker: [6.1, 1.0, 1.15] }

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
      const pm = new T.PMREMGenerator(r)
      this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
      this.scene.environmentIntensity = 0.55
      pm.dispose()
    } else this.scene.add(new T.HemisphereLight('#ffffff', '#7f8db5', 2.6))
    const l = new T.DirectionalLight('#fff6e6', 2.6)
    l.position.set(-3, 6, 4)
    l.castShadow = !low
    l.shadow.mapSize.set(1024, 1024)
    Object.assign(l.shadow.camera, { left: -3, right: 3, top: 3.4, bottom: -2, near: 1, far: 14 })
    l.shadow.normalBias = 0.02
    this.scene.add(l)
    this.plate = new T.Mesh(new T.CylinderGeometry(1, 1.02, 0.06, 72).translate(0, -0.032, 0), low ? new T.MeshLambertMaterial({ color: '#ffffff' }) : new T.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55 }))
    this.plate.receiveShadow = true
    this.stand.add(this.plate)
    this.box = new T.Mesh(new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), low ? new T.MeshLambertMaterial({ color: '#2f7fd6' }) : new T.MeshStandardMaterial({ color: '#2f7fd6', roughness: 0.5 }))
    this.box.castShadow = !low
    this.stand.add(this.box)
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
    ;(this.plate.material as T.MeshStandardMaterial).color.set(colour)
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
    r.root.position.y = this.kind === 'drone' ? m.z * U : 0
    r.tick?.({ ...m, dt: Math.max(dt, this.still ? 1 : 0.0001), t: this.still ? 0 : this.t, ground: () => 0 })
    // Whatever it is holding
    const s = m.hold * U
    this.box.visible = m.hold > 0
    if (s && this.kind === 'arm') { this.box.scale.setScalar(s); this.box.position.set(0, m.z * U - s, -m.reach * U) } else if (s) { this.box.scale.setScalar(s); this.box.position.set(0, 1 - m.held * 0.75, -0.42) }
    const e = 1 - (1 - this.enter) ** 3
    this.stand.scale.setScalar(0.7 + e * 0.3)
    this.stand.rotation.y = this.spin + (1 - e) * 2.4 + (this.kind === 'arm' ? Math.PI * 0.62 : 0)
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
    this.renderer.dispose()
  }
}

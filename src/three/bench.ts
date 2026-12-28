import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { PartId } from '../../content/modules.ts'
import { makeRobot, type RobotModel } from './robot.ts'

// The workbench: a slowly turning stand where the robot is put together, one part at a time.
export class Bench {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(28, 1, 0.1, 30)
  robot: RobotModel
  still: boolean
  private spin = 0.6
  private drops = new Map<PartId, number>()
  private raf = 0
  private last = 0
  private ro: ResizeObserver
  private testing: PartId | null = null
  private stand = new T.Group()

  constructor(canvas: HTMLCanvasElement, low: boolean, still: boolean, finish: string, part = 'none') {
    this.still = still
    this.renderer = new T.WebGLRenderer({ canvas, antialias: !low, alpha: true })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1 : 2))
    this.renderer.toneMapping = T.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.1
    if (!low) {
      const pm = new T.PMREMGenerator(this.renderer)
      this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
      this.scene.environmentIntensity = 0.55
      pm.dispose()
    } else this.scene.add(new T.HemisphereLight('#dfe8fb', '#55607a', 4))
    const l = new T.DirectionalLight('#fff3e2', 2.4)
    l.position.set(-2, 4, 3)
    this.scene.add(l)
    const disc = (r: number, h: number, y: number, c: string, e = '#000') => {
      const m = new T.Mesh(new T.CylinderGeometry(r, r, h, 64), low ? new T.MeshLambertMaterial({ color: c, emissive: e }) : new T.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.2, emissive: e }))
      m.position.y = y
      this.stand.add(m)
    }
    disc(0.62, 0.07, -0.042, '#f4f8ff', '#28303c')
    disc(0.632, 0.02, -0.07, '#1a2a6c', '#0a1231')
    // The top is a cutting mat: centimetre rings and angle marks, so it reads as a workbench
    const k = document.createElement('canvas'), n = 1024
    k.width = k.height = n
    const g = k.getContext('2d')!
    g.fillStyle = '#1d3f9e'; g.fillRect(0, 0, n, n); g.translate(n / 2, n / 2)
    g.strokeStyle = '#6f92f2'
    for (let r = 1; r < 6; r++) { g.lineWidth = r === 5 ? 5 : 2; g.beginPath(); g.arc(0, 0, r * 88, 0, 7); g.stroke() }
    for (let i = 0; i < 72; i++) { const big = i % 9 === 0; g.lineWidth = big ? 6 : 2.5; g.beginPath(); g.moveTo(0, big ? -400 : -452); g.lineTo(0, -486); g.stroke(); g.rotate(Math.PI / 36) }
    g.lineWidth = 2; g.beginPath(); g.moveTo(-440, 0); g.lineTo(440, 0); g.moveTo(0, -440); g.lineTo(0, 440); g.stroke()
    const t = new T.CanvasTexture(k)
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4
    const top = new T.Mesh(new T.CircleGeometry(0.585, 64), low ? new T.MeshLambertMaterial({ map: t }) : new T.MeshStandardMaterial({ map: t, roughness: 0.55 }))
    top.rotation.x = -Math.PI / 2; top.position.y = -0.0055
    this.stand.add(top)
    this.robot = makeRobot(low)
    this.robot.setFinish(finish)
    this.robot.setExtra(part)
    this.stand.add(this.robot.root)
    this.scene.add(this.stand)
    this.camera.position.set(0, 0.95, 2.35)
    this.camera.lookAt(0, 0.17, 0)
    this.ro = new ResizeObserver(() => this.size())
    this.ro.observe(canvas.parentElement!)
    this.size()
    this.loop(performance.now())
  }
  private size() {
    const p = this.renderer.domElement.parentElement
    if (!p || !p.clientWidth) return
    this.renderer.setSize(p.clientWidth, p.clientHeight, false)
    this.camera.aspect = p.clientWidth / p.clientHeight
    this.camera.fov = this.camera.aspect < 1 ? 28 / Math.max(0.6, this.camera.aspect) : 28
    this.camera.updateProjectionMatrix()
    if (this.still) this.draw()
  }
  show(ids: PartId[], justAdded?: PartId) {
    for (const [k, g] of Object.entries(this.robot.parts)) g.visible = ids.includes(k as PartId)
    if (justAdded && !this.still) this.drops.set(justAdded, 0)
    if (this.still) this.draw()
  }
  test(id: PartId | null) {
    this.testing = id
    this.robot.setLight(id === 'hub' ? 'green' : '')
    this.robot.setScreen(id === 'hub' ? 'OK' : '')
    if (this.still) this.draw()
  }
  private draw() {
    this.stand.rotation.y = this.spin
    this.renderer.render(this.scene, this.camera)
  }
  private loop = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    if (!this.still) {
      this.spin += dt * 0.35
      for (const [k, t] of this.drops) {
        const n = Math.min(1, t + dt * 1.8)
        const e = 1 - (1 - n) ** 3
        const g = this.robot.parts[k]
        g.position.set(0, (1 - e) * 0.7, k === 'distance' || k === 'bumper' || k === 'colour' ? (e - 1) * 0.5 : 0)
        if (n >= 1) this.drops.delete(k)
        else this.drops.set(k, n)
      }
      if (this.testing === 'motors' || this.testing === 'wheels') this.robot.wheels.forEach((w) => (w.rotation.x -= dt * 7))
      this.robot.parts.bumper.position.z = this.testing === 'bumper' ? Math.max(0, Math.sin(now / 160)) * 0.02 : this.robot.parts.bumper.position.z
    }
    this.draw()
    if (!this.still) this.raf = requestAnimationFrame(this.loop)
  }
  look(finish: string, part: string) {
    this.robot.setFinish(finish)
    this.robot.setExtra(part)
    if (this.still) this.draw()
  }
  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.robot.dispose()
    this.renderer.dispose()
  }
}

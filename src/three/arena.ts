import * as T from 'three'
import { BALL, FIELD, RING, type ArenaEvent, type Game, type Match, type Player } from '../../engine/arena.ts'
import { makeFamily } from './family.ts'
import { Particles } from './fx.ts'
import { Lens } from './lens.ts'
import { Ride, Spring } from './ride.ts'
import { makeRobot, ORIGINAL, WHEEL, type RobotModel } from './robot.ts'
import { air, Mirror, shiny } from './shine.ts'
import { studio } from './skin.ts'
import { STAND } from './family.ts'
import { U } from './units.ts'
import type { Level } from './world.ts'

// The Arena hall: a dark indoor stadium with a pitch or a raised ring in the middle, floodlights, LED boards and a
// crowd. It draws a match and nothing else. Where everything is comes from engine/arena.ts.

export type View = 'behind' | 'side' | 'above'
export const TEAM = ['#fcbf1a', '#3fb4ee'] as const
const DECK = 0.62 // how high the sumo ring stands
type Pose = { x: number; y: number; h: number }
type Unit = { root: T.Group; body: RobotModel; ride: Ride | null; ring: T.Mesh; kind: Player; was: Pose & { v: number }; fall: number; vy: number; tilt: number; push: number }
type Snap = { bots: [Pose, Pose]; ball: { x: number; y: number; z: number } }
export const snap = (m: Match): Snap => ({ bots: m.bots.map((b) => ({ x: b.x, y: b.y, h: b.h })) as [Pose, Pose], ball: { x: m.ball.x, y: m.ball.y, z: m.ball.z } })

const canvas = (w: number, h: number, f: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t }

/** Sports floor: dark rubber in panels, with lines painted on it. */
function pitchArt(low: boolean) {
  const k = low ? 4 : 7, W = (FIELD.w + 60) * k, H = FIELD.h * k
  return canvas(W, H, (g) => {
    g.fillStyle = '#2a2f35'; g.fillRect(0, 0, W, H)
    for (let i = 0; i < (low ? 4000 : 26000); i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.09)'; g.fillRect(Math.random() * W, Math.random() * H, 2, 2) }
    g.translate(W / 2, H / 2); g.scale(k, k)
    for (let x = -160; x < 160; x += 40) { g.fillStyle = (x / 40) % 2 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.07)'; g.fillRect(x, -100, 40, 200) }
    // Scuffs, where wheels have been
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(12,14,17,${0.08 + Math.random() * 0.16})`; g.lineWidth = 0.8 + Math.random() * 1.6; g.beginPath(); g.arc((Math.random() - 0.5) * 300, (Math.random() - 0.5) * 180, 10 + Math.random() * 40, Math.random() * 6, Math.random() * 6 + 0.7); g.stroke() }
    const line = (c: string, w: number, f: () => void) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); f(); g.stroke() }
    TEAM.forEach((c, i) => { const e = i ? 1 : -1; g.fillStyle = c + '2e'; g.beginPath(); g.arc(e * 160, 0, 62, e > 0 ? Math.PI / 2 : -Math.PI / 2, e > 0 ? Math.PI * 1.5 : Math.PI / 2); g.fill(); g.fillRect(e > 0 ? 160 : -190, -FIELD.goal, 30, FIELD.goal * 2); line(c, 2, () => g.arc(e * 160, 0, 62, e > 0 ? Math.PI / 2 : -Math.PI / 2, e > 0 ? Math.PI * 1.5 : Math.PI / 2)); line(c, 2.4, () => { g.moveTo(e * 160, -FIELD.goal); g.lineTo(e * 160, FIELD.goal) }) })
    line('#e9ebec', 2, () => { g.moveTo(0, -100); g.lineTo(0, 100) })
    line('#e9ebec', 2, () => g.arc(0, 0, 34, 0, 7))
    g.fillStyle = '#2a2f35'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill()
    line('#fcbf1a', 1.6, () => { for (let i = 0; i <= 6; i++) { const a = (i * Math.PI) / 3; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 13, Math.sin(a) * 13) } })
    g.fillStyle = '#e9ebec'; g.beginPath(); g.arc(0, 0, 2.4, 0, 7); g.fill()
    for (const x of [-80, 80]) for (const y of [-55, 55]) line('#ffffff66', 1.2, () => { g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.moveTo(x, y - 5); g.lineTo(x, y + 5) })
  })
}
/** Where the seams of a football run: the edges between its twelve five-sided panels and twenty six-sided ones. */
function ballArt() {
  const f = (1 + Math.sqrt(5)) / 2, five: number[][] = [], six: number[][] = []
  for (const a of [-1, 1]) for (const b of [-f, f]) five.push([0, a, b], [a, b, 0], [b, 0, a])
  for (const a of [-1, 1]) for (const b of [-1, 1]) { for (const c of [-1, 1]) six.push([a, b, c]); six.push([0, a / f, b * f], [a / f, b * f, 0], [b * f, 0, a / f]) }
  const n = (v: number[]) => { const l = Math.hypot(...v); return v.map((x) => x / l) }, A = five.map(n), B = six.map(n)
  return canvas(512, 256, (g) => {
    const im = g.createImageData(512, 256)
    for (let j = 0; j < 256; j++) for (let i = 0; i < 512; i++) {
      const p = (j / 256) * Math.PI, t = (i / 512) * 2 * Math.PI, v = [-Math.cos(t) * Math.sin(p), Math.cos(p), Math.sin(t) * Math.sin(p)]
      let b1 = -9, b2 = -9, w = 0
      A.forEach((c) => { const d = c[0] * v[0] + c[1] * v[1] + c[2] * v[2] - 0.0285; if (d > b1) { b2 = b1; b1 = d; w = 1 } else if (d > b2) b2 = d })
      B.forEach((c) => { const d = c[0] * v[0] + c[1] * v[1] + c[2] * v[2]; if (d > b1) { b2 = b1; b1 = d; w = 0 } else if (d > b2) b2 = d })
      const seam = b1 - b2 < 0.014, c = seam ? [30, 33, 38] : w ? [38, 42, 48] : [240, 241, 240]
      im.data.set([...c, 255], (j * 512 + i) * 4)
    }
    g.putImageData(im, 0, 0)
  })
}
/** Somebody in the stand, seen in the half dark: shoulders, a chest and arms held in. */
const person = (low: boolean) => { const g = new T.LatheGeometry([[0, 0.5], [0.05, 0.5], [0.075, 0.455], [0.17, 0.41], [0.19, 0.34], [0.17, 0.2], [0.18, 0], [0, 0]].map(([x, y]) => new T.Vector2(x, y)), low ? 7 : 12); g.scale(1.12, 1, 0.68); g.computeVertexNormals(); return g }
const head = (low: boolean) => new T.SphereGeometry(0.088, low ? 6 : 12, low ? 5 : 9).scale(0.86, 1.14, 0.96).translate(0, 0.585, 0)
const chevrons = () => { const t = canvas(256, 32, (g) => { g.fillStyle = '#15181c'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#fff'; for (let x = 0; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x + 10, 4); g.lineTo(x + 22, 16); g.lineTo(x + 10, 28); g.lineTo(x, 28); g.lineTo(x + 12, 16); g.fill() } }); t.wrapS = T.RepeatWrapping; return t }

export class Arena {
  view: View = 'behind'
  onSlow?: (l: Level) => void
  private r: T.WebGLRenderer
  private scene = new T.Scene()
  private cam = new T.PerspectiveCamera(46, 1, 0.1, 90)
  private units: [Unit, Unit]
  private ball: T.Mesh | null = null
  private mark: T.Mesh | null = null
  private fx = new Particles()
  private air = air(0)
  private mirror: Mirror | null = null
  private lens: Lens | null = null
  private env: T.Texture | null = null
  private floor!: T.Mesh
  private rings: { m: T.Mesh; in: number; y: number; v: number }[] = []
  private edge: T.Mesh | null = null
  private nets: { l: T.LineSegments; base: Float32Array; e: number; s: Spring; hit: [number, number] }[] = []
  private stands: { g: T.Group; nx: number; nz: number; d: number }[] = []
  private led: T.MeshBasicMaterial
  private ledArt = chevrons()
  private crowdT = { value: 0 }
  private crowdK = { value: 0.12 }
  private board!: { c: CanvasRenderingContext2D; t: T.CanvasTexture; was: string }
  private spots: T.SpotLight[] = []
  /** Lamps and beams, which are left out of what the floor gives back. */
  private above: T.Object3D[] = []
  private flash = 0
  private flashC = new T.Color(TEAM[0])
  private shake = 0
  private time = 0
  private at = new T.Vector3()
  private look = new T.Vector3()
  private first = true
  private drag = 0
  private slow: number[] = []
  private ratio: number
  private w = 1
  private h = 1
  private low: boolean
  private lift: number
  private game: Game
  private level: Level
  private still: boolean
  private mats: T.Material[] = []
  onStep?: (who: number, hard: number) => void

  constructor(el: HTMLCanvasElement, game: Game, kinds: [Player, Player], level: Level, still: boolean, finish: string) {
    this.game = game; this.level = level; this.still = still
    const low = (this.low = level !== 'high')
    this.lift = game === 'sumo' ? DECK : 0
    const r = (this.r = new T.WebGLRenderer({ canvas: el, antialias: level !== 'low', powerPreference: 'high-performance' }))
    this.ratio = Math.min(devicePixelRatio, level === 'high' ? 2 : level === 'mid' ? 1.25 : 1)
    r.setPixelRatio(this.ratio)
    r.toneMapping = T.NeutralToneMapping
    r.toneMappingExposure = 1.08
    r.shadowMap.enabled = level !== 'low'
    r.shadowMap.type = T.PCFShadowMap
    this.scene.background = new T.Color('#0c0e11')
    this.scene.fog = new T.Fog('#0c0e11', 16, 42)
    if (level !== 'low') { this.env = studio(r); this.scene.environment = this.env; this.scene.environmentIntensity = 0.62 }
    this.scene.add(new T.HemisphereLight('#dbe6f5', '#33373d', level === 'low' ? 2.7 : low ? 0.75 : 0.5))
    const key = new T.DirectionalLight('#fff3e0', level === 'low' ? 1.7 : 2.3)
    key.position.set(-4, 11, 5)
    key.castShadow = level !== 'low'
    key.shadow.mapSize.setScalar(low ? 1024 : 2048)
    const s = game === 'football' ? 7.4 : 3.6
    Object.assign(key.shadow.camera, { left: -s, right: s, top: s * 0.75, bottom: -s * 0.75, near: 2, far: 22 })
    key.shadow.normalBias = 0.02
    this.scene.add(key)
    if (!low) TEAM.forEach((c, i) => { const l = new T.SpotLight(c, 42, 20, 0.55, 0.8, 1.6); const f = game === 'football'; l.position.set(f ? (i ? 9 : -9) : -1, 6.5, f ? -5 : i ? -7 : 7); l.target.position.set(f ? (i ? 2 : -2) : 0, 0, f ? 0 : i ? -0.8 : 0.8); this.spots.push(l); this.scene.add(l, l.target) })
    this.led = new T.MeshBasicMaterial({ map: this.ledArt, color: '#ffffff' })
    if (game === 'football') this.pitch(); else this.dohyo()
    this.hall()
    this.units = kinds.map((k, i) => this.unit(k, i, i ? '#2f86c4' : finish)) as [Unit, Unit]
    this.scene.add(this.fx.mesh)
    if (!low) { this.mirror = new Mirror(this.air); this.lens = new Lens(r, true) }
  }
  private mat(c: string, rough = 0.6, metal = 0, x: T.MeshStandardMaterialParameters = {}) {
    const m = this.level === 'low' ? new T.MeshLambertMaterial({ color: c, map: x.map, emissive: x.emissive, emissiveIntensity: x.emissiveIntensity, transparent: x.transparent, opacity: x.opacity, side: x.side }) : new T.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, ...x })
    this.mats.push(m)
    return m
  }
  private put(g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, to: T.Object3D = this.scene, cast = false) { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = this.level !== 'low'; to.add(o); return o }

  private pitch() {
    const W = (FIELD.w / 2) * U, H = (FIELD.h / 2) * U, C = FIELD.cut * U, G = FIELD.goal * U, art = pitchArt(this.low)
    this.floor = this.put(new T.PlaneGeometry(W * 2 + 60 * U, H * 2).rotateX(-Math.PI / 2), this.low ? this.mat('#ffffff', 0.6, 0, { map: art }) : shiny(this.mat('#ffffff', 0.5, 0.05, { map: art }), this.air, { gloss: 0.3, pools: 0 }))
    this.put(new T.PlaneGeometry(70, 70).rotateX(-Math.PI / 2), this.mat('#121418', 0.9), 0, -0.02)
    // The boards: a steel foot, a strip of moving light, a rail, and clear sheet above
    const steel = this.mat('#2b3037', 0.45, 0.6), rail = this.mat('#8d949b', 0.35, 0.85), glass = this.mat('#bcd3e4', 0.08, 0, { transparent: true, opacity: 0.1, side: T.DoubleSide, depthWrite: false })
    const wall = (x0: number, z0: number, x1: number, z1: number) => {
      const l = Math.hypot(x1 - x0, z1 - z0), g = new T.Group()
      g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2)
      g.rotation.y = -Math.atan2(z1 - z0, x1 - x0)
      this.put(new T.BoxGeometry(l + 0.03, 0.3, 0.1), steel, 0, 0.15, 0.07, g, true)
      const strip = new T.PlaneGeometry(l, 0.15), uv = strip.getAttribute('uv')
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * l * 0.8)
      for (const e of [1, -1]) { const p = this.put(strip, this.led, 0, 0.17, e > 0 ? 0.125 : 0.0165, g); p.rotation.y = e > 0 ? 0 : Math.PI; p.receiveShadow = false }
      this.put(new T.BoxGeometry(l + 0.03, 0.035, 0.12), rail, 0, 0.315, 0.07, g)
      if (this.level !== 'low') this.put(new T.PlaneGeometry(l, 0.42), glass, 0, 0.54, 0.07, g).receiveShadow = false
      this.scene.add(g)
    }
    wall(-W + C, H, W - C, H); wall(W - C, -H, -W + C, -H)
    wall(W - C, H, W, H - C); wall(-W, H - C, -W + C, H); wall(-W + C, -H, -W, -H + C); wall(W, -H + C, W - C, -H)
    for (const e of [1, -1]) { if (e > 0) { wall(W, H - C, W, G); wall(W, -G, W, -H + C) } else { wall(-W, G, -W, H - C); wall(-W, -H + C, -W, -G) } this.goal(e, W, G) }
    const b = (this.ball = this.put(new T.SphereGeometry(BALL * U, this.low ? 24 : 40, this.low ? 16 : 28), this.mat('#ffffff', 0.38, 0, { map: ballArt() }), 0, 0, 0, this.scene, true))
    b.receiveShadow = false
    this.mark = this.put(new T.RingGeometry(BALL * U * 1.25, BALL * U * 1.5, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }), 0, 0.006)
  }
  private goal(e: number, W: number, G: number) {
    const h = FIELD.high * U, deep = 26 * U, c = TEAM[e > 0 ? 1 : 0], lamp = new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(this.low ? 1 : 1.7) }), post = new T.CylinderGeometry(0.045, 0.045, h, 16), g = new T.Group()
    for (const k of [-1, 1]) this.put(post, lamp, e * W, h / 2, k * (G + 0.02), g, true)
    this.put(new T.CylinderGeometry(0.045, 0.045, G * 2 + 0.13, 16).rotateX(Math.PI / 2), lamp, e * W, h, 0, g, true)
    const steel = this.mat('#5b636c', 0.4, 0.8)
    for (const k of [-1, 1]) { this.put(new T.CylinderGeometry(0.018, 0.018, h * 0.75, 8), steel, e * (W + deep), h * 0.375, k * G, g); const s = this.put(new T.CylinderGeometry(0.018, 0.018, Math.hypot(deep, h * 0.25), 8), steel, e * (W + deep / 2), h * 0.875, k * G, g); s.rotation.z = e * Math.atan2(deep, h * 0.25) }
    this.put(new T.CylinderGeometry(0.018, 0.018, G * 2, 8).rotateX(Math.PI / 2), steel, e * (W + deep), h * 0.75, 0, g)
    // The net, as threads. Its back gives when the ball arrives
    const p: number[] = [], n = 18, back = (z: number, y: number) => [e * (W + deep), y, z], q = (a: number[], b: number[]) => p.push(...a, ...b), H = h * 0.75
    for (let i = 0; i <= n; i++) { const z = -G + (i / n) * 2 * G; for (let j = 0; j < 6; j++) q(back(z, (j / 6) * H), back(z, ((j + 1) / 6) * H)); for (let j = 0; j < 5; j++) q([e * (W + (j / 5) * deep), h - (j / 5) * h * 0.25, z], [e * (W + ((j + 1) / 5) * deep), h - ((j + 1) / 5) * h * 0.25, z]) }
    for (let j = 0; j <= 6; j++) for (let i = 0; i < n; i++) q(back(-G + (i / n) * 2 * G, (j / 6) * H), back(-G + ((i + 1) / n) * 2 * G, (j / 6) * H))
    for (let j = 0; j <= 5; j++) { const x = e * (W + (j / 5) * deep), y = h - (j / 5) * h * 0.25; q([x, y, -G], [x, y, G]); for (const k of [-1, 1]) q([x, 0, k * G], [x, y, k * G]) }
    for (let j = 1; j < 6; j++) for (const k of [-1, 1]) q([e * W, (j / 6) * h, k * G], [e * (W + deep), (j / 6) * H, k * G])
    const geo = new T.BufferGeometry(), pos = new Float32Array(p)
    geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage))
    const l = new T.LineSegments(geo, new T.LineBasicMaterial({ color: '#e6eaee', transparent: true, opacity: 0.42 }))
    l.frustumCulled = false
    this.nets.push({ l, base: pos.slice(), e, s: new Spring(2.6, 0.24), hit: [0, 0.3] })
    g.add(l)
    this.scene.add(g)
  }
  private dohyo() {
    const R = RING.r * U
    this.put(new T.PlaneGeometry(70, 70).rotateX(-Math.PI / 2), (this.low ? this.mat('#20242a', 0.7) : shiny(this.mat('#1d2126', 0.4, 0.2), this.air, { gloss: 0.4, pools: 0 })))
    this.floor = this.put(new T.CylinderGeometry(0.02, 0.02, 0.01), this.mat('#000000'), 0, -1)
    // The ring is a middle and nine steel hoops around it. The hoops go down one after another
    const n = 9, step = (RING.r - RING.small) / n, black = this.mat('#2a2f36', 0.42, 0.55)
    this.put(new T.CylinderGeometry(RING.small * U - 0.006, RING.small * U - 0.006, DECK, 72), black, 0, DECK / 2, 0, this.scene, true)
    this.put(new T.RingGeometry(RING.small * U * 0.55, RING.small * U * 0.62, 6).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#fcbf1a' }), 0, DECK + 0.004)
    for (let i = 0; i < n; i++) {
      const a = (RING.small + step * i) * U + 0.006, b = (RING.small + step * (i + 1)) * U - 0.006, v = (x: number, y: number) => new T.Vector2(x, y)
      const m = this.put(new T.LatheGeometry([v(a, -DECK), v(a, -0.006), v(a + 0.006, 0), v(b - 0.006, 0), v(b, -0.006), v(b, -DECK)].reverse(), this.low ? 64 : 120), this.mat(i % 2 ? '#30363e' : '#2a2f36', 0.42, 0.55, { emissive: '#ff3a26', emissiveIntensity: 0, side: T.DoubleSide }), 0, DECK, 0, this.scene, true)
      this.rings.push({ m, in: RING.small + step * i, y: 0, v: 0 })
    }
    for (const e of [-1, 1]) this.put(new T.BoxGeometry(0.05, 0.004, 0.62), new T.MeshBasicMaterial({ color: TEAM[e > 0 ? 1 : 0] }), e * 34 * U * 0.62, DECK + 0.003, 0)
    this.edge = this.put(new T.RingGeometry(0.965, 1, 120).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#ffffff', side: T.DoubleSide }), 0, DECK + 0.007)
    this.edge.scale.setScalar(R)
    // Round the foot of it: a mat to land on and a hoop of light
    this.put(new T.RingGeometry(R + 0.05, R + 1.5, 72).rotateX(-Math.PI / 2), this.mat('#3b4149', 0.95), 0, 0.012)
    const hoop = this.put(new T.CylinderGeometry(R + 1.6, R + 1.6, 0.16, 120, 1, true), this.led, 0, 0.12); hoop.receiveShadow = false
    const uv = hoop.geometry.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 24)
    this.put(new T.TorusGeometry(R + 1.6, 0.03, 8, 120).rotateX(Math.PI / 2), this.mat('#8d949b', 0.35, 0.85), 0, 0.22)
  }
  private hall() {
    const f = this.game === 'football', X = f ? (FIELD.w / 2) * U + 1.7 : 5.6, Z = f ? (FIELD.h / 2) * U + 1.1 : 5.6, rows = this.low ? 5 : 8
    const step = this.mat('#23272d', 0.85), front = this.mat('#343a42', 0.6, 0.3), look = ['#1c2026', '#23282f', '#2b3038', '#1a1c20', '#30343a', '#20262e', '#3a3d42']
    const body = person(this.low), skinC = ['#6d5a4e', '#4c3b32', '#7c6a5d', '#33281f']
    const move = <M extends T.Material>(m: M) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { cT: this.crowdT, cK: this.crowdK }); s.vertexShader = `uniform float cT,cK;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n { float a=fract(sin(dot(instanceMatrix[3].xz,vec2(12.98,78.23)))*437.5); transformed.y+=max(0.,sin(cT*(5.+a*3.)+a*40.))*cK*.32*step(.25,a); transformed.x+=sin(cT*1.3+a*50.)*.02; }`) }; this.mats.push(m); return m }
    const bm = move(new T.MeshLambertMaterial({ color: '#ffffff' })), hm = move(new T.MeshLambertMaterial({ color: '#ffffff' })), o = new T.Object3D(), col = new T.Color()
    for (const [nx, nz, len, d] of [[1, 0, Z * 2 + 1, X], [-1, 0, Z * 2 + 1, X], [0, -1, X * 2 + 2, Z], [0, 1, X * 2 + 2, Z]] as const) {
      const g = new T.Group(), list: [number, number, number][] = []
      g.rotation.y = Math.atan2(nx, nz)
      this.put(new T.BoxGeometry(len, 0.5, 0.08), front, 0, 0.25, d, g)
      for (let i = 0; i < rows; i++) {
        const z = d + 0.5 + i * 0.62, y = 0.32 + i * 0.36
        this.put(new T.BoxGeometry(len, y, 0.62), step, 0, y / 2, z, g)
        for (let x = -len / 2 + 0.4; x < len / 2 - 0.3; x += this.low ? 0.62 : 0.46) if (Math.random() < 0.78) list.push([x + (Math.random() - 0.5) * 0.12, y, z + (Math.random() - 0.5) * 0.1])
      }
      const B = new T.InstancedMesh(body, bm, list.length), H = new T.InstancedMesh(head(this.low), hm, list.length)
      list.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.rotation.y = Math.random() * 0.8 - 0.4; o.scale.setScalar(0.9 + Math.random() * 0.2); o.updateMatrix(); B.setMatrixAt(i, o.matrix); H.setMatrixAt(i, o.matrix); const team = Math.random() < 0.09 ? TEAM[Math.random() < 0.5 ? 1 : 0] : null; B.setColorAt(i, team ? col.set(team).multiplyScalar(0.24) : col.set(look[Math.floor(Math.random() * look.length)])); H.setColorAt(i, col.set(skinC[Math.floor(Math.random() * 4)]).multiplyScalar(0.62)) })
      B.frustumCulled = H.frustumCulled = false
      g.add(B, H)
      this.scene.add(g)
      this.stands.push({ g, nx, nz, d })
    }
    // Overhead: trusses with banks of lamps, and the beams they throw
    const top = 7.4, bar = this.mat('#4a5159', 0.5, 0.7), lamp = new T.MeshBasicMaterial({ color: new T.Color('#fff6e4').multiplyScalar(this.low ? 1 : 2.4) }), beam = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, vertexShader: 'varying vec2 u; varying vec3 n,e; void main(){ u=uv; vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-p.xyz; gl_Position=projectionMatrix*p; }', fragmentShader: 'varying vec2 u; varying vec3 n,e; void main(){ float f=abs(dot(normalize(n),normalize(e))); gl_FragColor=vec4(vec3(.8,.9,1.)*pow(f,2.4)*pow(u.y,1.8)*.13,1.); }' })
    for (const z of [-3.4, 3.4]) {
      for (const [y, q] of [[top, 0], [top + 0.4, 0.2], [top + 0.4, -0.2]]) this.put(new T.CylinderGeometry(0.035, 0.035, 26, 6).rotateZ(Math.PI / 2), bar, 0, y, z + q)
      for (let x = -9; x <= 9; x += 3.6) { const l = this.put(new T.BoxGeometry(0.7, 0.12, 0.42), lamp, x, top - 0.16, z); l.rotation.x = z > 0 ? 0.5 : -0.5; l.receiveShadow = false; if (this.level === 'high') { const c = this.put(new T.CylinderGeometry(0.28, 1.7, 7, 24, 1, true).translate(0, -3.5, 0), beam, x, top - 0.2, z); c.rotation.x = z > 0 ? 0.42 : -0.42; c.receiveShadow = false; this.above.push(c) } this.above.push(l) }
    }
    // The scoreboard over the far end
    const c = document.createElement('canvas'); c.width = 512; c.height = 160
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace
    this.board = { c: c.getContext('2d')!, t, was: '' }
    const far = X + 3.4, s = this.put(new T.PlaneGeometry(5.6, 1.75), new T.MeshBasicMaterial({ map: t, fog: false }), far, 5.2, 0); s.rotation.y = -Math.PI / 2; s.receiveShadow = false
    const frame = this.put(new T.BoxGeometry(0.2, 2, 5.9), bar, far + 0.14, 5.2, 0); frame.receiveShadow = false
  }
  private unit(kind: Player, i: number, finish: string): Unit {
    const body = kind === 'rover' ? makeRobot(this.level === 'low') : makeFamily(kind, this.level === 'low'), root = new T.Group()
    body.setFinish(finish === ORIGINAL ? ORIGINAL : finish)
    body.root.traverse((o) => { if (o instanceof T.Mesh) o.castShadow = this.level !== 'low' && !(o.material as T.Material).transparent })
    body.root.rotation.order = 'YXZ'
    root.add(body.root)
    const ring = new T.Mesh(new T.RingGeometry(0.5, 0.545, 48, 1, 0.35, Math.PI * 2 - 0.7).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: TEAM[i], transparent: true, opacity: 0.85, depthWrite: false }))
    ring.position.y = 0.012 + i * 0.002
    ring.rotation.y = -Math.PI
    root.add(ring)
    // A soft patch of shade under it, so it never looks as if it floats
    const patch = new T.Mesh(new T.PlaneGeometry(1.05, 1.05).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: this.soft(), transparent: true, opacity: 0.5, depthWrite: false }))
    patch.position.y = 0.008
    root.add(patch)
    this.scene.add(root)
    return { root, body, ride: ['rover', 'courier', 'mower'].includes(kind) ? new Ride(body.root, body.axles ?? body.wheels, 'track') : null, ring, kind, was: { x: 0, y: 0, h: 0, v: 0 }, fall: 0, vy: 0, tilt: 0, push: 0 }
  }
  private softT: T.Texture | null = null
  private soft() { return (this.softT ??= canvas(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 6, 64, 64, 62); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(0.5, 'rgba(0,0,0,.55)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128) })) }

  size(w: number, h: number) {
    if (!w || !h) return
    this.w = w; this.h = h
    this.r.setSize(w, h, false)
    this.cam.aspect = w / h
    this.cam.fov = w < h ? 58 : 44
    this.cam.updateProjectionMatrix()
    this.lens?.size(w, h, this.ratio)
    this.mirror?.size(w, h, this.ratio)
    this.fx.view(h * this.ratio, this.cam.fov)
  }
  /** Which way is "up" on the screen, in degrees on the floor. A stick pushed up means this way. */
  get up() { return this.view === 'side' ? 0 : this.view === 'above' && this.w >= this.h ? 0 : 90 }
  /** Turning the view with a finger. It goes back when let go. */
  orbit(dx: number) { this.drag = Math.max(-1.2, Math.min(1.2, this.drag + dx)) }
  cue(e: ArenaEvent, m: Match) {
    const x = e.x * U, z = e.y * U, y = this.lift
    if (e.k === 'goal' || e.k === 'out') {
      this.flash = 1; this.flashC.set(TEAM[e.who])
      if (e.k === 'goal') { const n = this.nets.find((q) => q.e === Math.sign(e.x)); if (n) { n.hit = [z, m.ball.z * U]; n.s.v = 5 } }
      if (!this.still) { this.shake = 0.12; for (const k of [-1, 1]) this.fx.burst({ n: 60, at: [x * (e.k === 'goal' ? 0.98 : 0.8), y + 0.4, z * (e.k === 'goal' ? 0 : 0.8) + k * 1.1], spread: 0.3, up: 4.6, out: 1.5, colour: [TEAM[e.who], '#ffffff', TEAM[e.who]], life: 1.9, size: 0.055, fall: 3.2 }) }
    }
    if (this.still) return
    if (e.k === 'clash') { this.shake = Math.max(this.shake, e.hard * 0.07); this.units.forEach((u) => { u.ride?.jolt(e.hard * 0.4) }); this.fx.burst({ n: Math.round(6 + e.hard * 16), at: [x, y + 0.16, z], spread: 0.08, up: 1.7, out: 1.6, colour: ['#fff2c4', '#ffc24a', '#ffffff'], life: 0.35, size: 0.018, fall: 6 }) }
    if (e.k === 'kick') { this.shake = Math.max(this.shake, 0.03); this.fx.burst({ n: 12, at: [x, 0.05, z], spread: 0.15, up: 0.5, out: 1.1, colour: '#aeb4ba', life: 0.45, size: 0.06, fall: 0.4, grow: 0.22 }) }
    if (e.k === 'post') this.fx.burst({ n: 10, at: [x, FIELD.high * U * 0.6, z], spread: 0.05, up: 1.2, out: 1.4, colour: ['#ffffff', '#ffd35a'], life: 0.35, size: 0.018, fall: 6 })
    if (e.k === 'restart') { this.first = true; for (const u of this.units) { u.fall = u.vy = u.tilt = 0; u.ride?.rest() } }
  }
  /** Draws the match `k` of the way from one step to the next. */
  draw(m: Match, was: Snap, k: number, dt: number) {
    this.time += dt
    const mix = (a: number, b: number) => a + (b - a) * k, turn = (a: number, b: number) => a + ((((b - a + 180) % 360) + 360) % 360 - 180) * k
    const jump = this.first
    this.units.forEach((u, i) => {
      const a = was.bots[i], b = m.bots[i], x = mix(a.x, b.x), y = mix(a.y, b.y), h = turn(a.h, b.h), q = (h * Math.PI) / 180, l = u.was, d = Math.max(dt, 1e-4)
      const v = dt && !jump ? ((x - l.x) * Math.sin(q) - (y - l.y) * Math.cos(q)) / d : 0, w = dt && !jump ? ((((h - l.h + 540) % 360) + 360) % 360 - 180) / d : 0
      if (!dt && !jump) return
      const px = x * U, pz = y * U, out = this.game === 'sumo' && Math.hypot(x, y) > m.ring && (m.hold > 0 || !!m.over)
      // Over the edge: it tips outwards and drops on to the mat
      if (out && !this.still) { u.vy -= 9 * dt; u.fall = Math.max(-DECK + 0.012, u.fall + u.vy * dt); if (u.fall <= -DECK + 0.013) { if (u.vy < -1) { this.shake = 0.09; this.fx.burst({ n: 22, at: [px * 1.1, 0.05, pz * 1.1], spread: 0.4, up: 0.7, out: 1.5, colour: '#8f969d', life: 0.7, size: 0.09, fall: 0.4, grow: 0.3 }) } u.vy = Math.abs(u.vy) > 1 ? -u.vy * 0.2 : 0 } u.tilt = Math.min(0.55, u.tilt + dt * 2.6) * (u.fall <= -DECK + 0.05 ? Math.exp(-dt * 5) : 1) }
      const fly = out ? 1 + Math.min(1, -u.fall / DECK) * 0.32 : 1
      u.root.position.set(px * fly, this.lift + u.fall, pz * fly)
      const acc = (v - l.v) / d
      u.body.root.rotation.y = -q
      u.push += (Math.max(-900, Math.min(900, acc)) - u.push) * (1 - Math.exp(-d * 14))
      u.body.wheels.forEach((o, j) => (o.rotation.x -= (v * U * d + ((j % 2 ? -1 : 1) * w * d * Math.PI * 0.206) / 180) / WHEEL))
      if (this.still) { /* sits flat */ } else u.ride?.tick(d, px, pz, -q, u.push, w, v)
      u.body.tick?.({ dt: d, t: this.still ? 0 : this.time, busy: true, v, w, z: 0, reach: 45, stance: 'walk', hold: 0, held: 0, at: [px, pz, -q], ground: () => 0, land: (fx, fz, s) => { this.onStep?.(i, u.kind === 'dog' ? 0.3 : 0.8); if (!this.still && this.level !== 'low') this.fx.burst({ n: u.kind === 'dog' ? 2 : 5, at: [fx, this.lift + 0.02, fz], spread: 0.08, up: 0.25, out: 0.35 + s * 0.15, colour: '#9aa1a8', life: 0.4, size: 0.04, fall: 0.2, grow: 0.12 }) } })
      u.root.rotation.set(0, 0, 0)
      if (u.tilt) u.root.rotateOnWorldAxis(new T.Vector3(pz, 0, -px).normalize().negate(), -u.tilt)
      ;(u.ring.material as T.MeshBasicMaterial).opacity = out ? 0 : 0.85
      u.ring.rotation.y = -q
      // Tyres working hard leave a little dust and, with the battery on, a glow behind
      if (!this.still && dt && this.level !== 'low') {
        const slip = Math.abs(b.vx * Math.cos(q) + b.vy * Math.sin(q))
        if (u.body.wheels.length && (slip > 26 || Math.abs(acc) > 420) && Math.random() < dt * 40) this.fx.burst({ n: 2, at: [px - Math.sin(q) * 0.25, this.lift + 0.03, pz + Math.cos(q) * 0.25], spread: 0.22, up: 0.25, out: 0.3, colour: '#8e959c', life: 0.55, size: 0.05, fall: 0.1, grow: 0.2 })
        if (b.power && Math.random() < dt * 60) this.fx.burst({ n: 2, at: [px - Math.sin(q) * 0.33, this.lift + 0.1, pz + Math.cos(q) * 0.33], spread: 0.1, up: 0.2, out: 0.15, colour: ['#8fe8ff', '#ffffff'], life: 0.3, size: 0.045, fall: 0, dir: [-Math.sin(q) * 1.2, Math.cos(q) * 1.2] })
      }
      u.was = { x, y, h, v }
    })
    if (this.ball && this.mark) {
      const a = was.ball, b = m.ball, x = mix(a.x, b.x) * U, z = mix(a.y, b.y) * U, y = mix(a.z, b.z) * U, o = this.ball, dx = x - o.position.x, dz = z - o.position.z
      if (!jump && dt) { const l = Math.hypot(dx, dz); if (l > 1e-5) o.rotateOnWorldAxis(new T.Vector3(dz / l, 0, -dx / l), l / (BALL * U)) }
      o.position.set(x, y, z)
      this.mark.position.set(x, 0.006, z)
      ;(this.mark.material as T.MeshBasicMaterial).opacity = Math.min(0.75, 0.12 + (y - BALL * U) * 0.9)
      if (!this.still && dt && Math.hypot(b.vx, b.vy) > 105) this.fx.burst({ n: 1, at: [x, y, z], spread: 0.05, up: 0, out: 0.02, colour: '#ffffff', life: 0.28, size: 0.16, fall: 0, grow: -0.3 })
    }
    if (this.edge) {
      const R = m.ring
      this.edge.scale.setScalar(R * U)
      const hot = m.since > RING.from && !m.over
      ;(this.edge.material as T.MeshBasicMaterial).color.set(hot ? '#ff5a3c' : '#ffffff').multiplyScalar(this.low ? 1 : hot ? 1.5 + Math.sin(this.time * 7) * 0.4 : 1.2)
      for (const h of this.rings) {
        const gone = R <= h.in + 0.01, width = (RING.r - RING.small) / 9, near = Math.max(0, Math.min(1, (h.in + width - R) / width))
        h.v = gone ? h.v - dt * 5 : 0
        h.y = gone ? Math.max(-DECK - 0.02, h.y + h.v * dt) : jump ? 0 : Math.min(0, h.y + dt * 1.6)
        h.m.position.y = DECK + h.y
        ;(h.m.material as T.MeshStandardMaterial).emissiveIntensity = gone ? Math.max(0, 0.6 + h.y) : near * 0.75
      }
    }
    for (const n of this.nets) {
      const s = n.s.step(0, dt)
      if (Math.abs(s) < 0.002 && Math.abs(n.s.v) < 0.02) continue
      const p = n.l.geometry.getAttribute('position') as T.BufferAttribute, a = p.array as Float32Array, W = (FIELD.w / 2) * U
      for (let i = 0; i < a.length; i += 3) { const deep = Math.max(0, Math.abs(n.base[i]) - W) / (26 * U), g = Math.exp(-((n.base[i + 2] - n.hit[0]) ** 2 + (n.base[i + 1] - n.hit[1]) ** 2) * 2.2); a[i] = n.base[i] + n.e * s * g * deep * 1.1 }
      p.needsUpdate = true
    }
    // The hall answers: boards run, lamps flash and the crowd gets up
    this.flash = Math.max(0, this.flash - dt * 0.5)
    if (!this.still) { this.ledArt.offset.x -= dt * (0.25 + this.flash * 2.5); this.crowdT.value = this.time }
    const base = new T.Color(m.golden || (this.game === 'sumo' && m.since > RING.from) ? '#ff6a48' : '#c9ced4').lerp(this.flashC, Math.min(1, this.flash * 1.6))
    this.led.color.copy(base).multiplyScalar(this.low ? 1 : 1.15 + this.flash * 1.6 * (this.still ? 1 : 0.7 + 0.3 * Math.sin(this.time * 22)))
    const near = this.game === 'football' ? Math.max(0, 1 - ((FIELD.w / 2 - Math.abs(m.ball.x)) / 70)) : Math.max(...m.bots.map((b) => 1 - (m.ring - Math.hypot(b.x, b.y)) / 25), 0)
    this.crowdK.value += ((this.still ? 0 : Math.min(1, 0.1 + near * 0.35 + this.flash * 1.4)) - this.crowdK.value) * (1 - Math.exp(-dt * 5))
    this.spots.forEach((l, i) => { l.intensity = 42 + this.flash * 160 * (this.flashC.equals(new T.Color(TEAM[i])) ? 1 : 0) })
    this.write(m)
    this.fx.tick(dt)
    this.camera(m, dt)
    this.first = false
    if (!this.r.domElement.width) return
    this.mirror?.draw(this.r, this.scene, this.cam, [this.floor, this.fx.mesh, this.edge, ...this.above])
    if (this.lens) this.lens.draw(this.scene, this.cam); else this.r.render(this.scene, this.cam)
    if (dt) this.watch(dt * 1000)
  }
  private write(m: Match) {
    const s = Math.ceil(m.left), clock = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, now = `${m.score}|${clock}|${m.golden}`
    if (now === this.board.was) return
    this.board.was = now
    const { c: g, t } = this.board
    g.fillStyle = '#0a0c0f'; g.fillRect(0, 0, 512, 160)
    g.textAlign = 'center'; g.textBaseline = 'middle'
    g.font = '700 112px Goldman, Barlow, sans-serif'
    g.fillStyle = TEAM[0]; g.fillText(String(m.score[0]), 78, 88); g.fillStyle = TEAM[1]; g.fillText(String(m.score[1]), 434, 88)
    g.font = '700 74px Goldman, Barlow, sans-serif'; g.fillStyle = m.golden ? '#ff7a5c' : '#f4f4f2'; g.fillText(clock, 256, 92)
    g.fillStyle = 'rgba(10,12,15,.35)'; for (let y = 0; y < 160; y += 4) g.fillRect(0, y, 512, 1); for (let x = 0; x < 512; x += 4) g.fillRect(x, 0, 1, 160)
    t.needsUpdate = true
  }
  private camera(m: Match, dt: number) {
    const [a, b] = this.units.map((u) => u.root.position), f = this.game === 'football', tall = this.w < this.h, ball = this.ball?.position ?? b
    const focus = new T.Vector3(), spot = new T.Vector3(), high = STAND[this.units[0].kind] * 0.4
    if (this.view === 'above') {
      focus.set(0, 0, 0)
      const need = f ? (tall ? [7.8, 15.2] : [13.6, 8.6]) : [7, 7], t = Math.tan((this.cam.fov * Math.PI) / 360), d = Math.max(need[1] / 2 / t, need[0] / 2 / (t * this.cam.aspect))
      spot.set(tall ? -d * 0.22 : 0, d, tall ? 0 : d * 0.22)
    } else {
      // Between the robot and what it is after, closer to the robot so it is never lost
      const gap = Math.hypot(ball.x - a.x, ball.z - a.z), k = f ? Math.min(0.5, 2.6 / Math.max(gap, 0.1)) : 0.5
      focus.set(a.x + (ball.x - a.x) * k, this.lift + high * 0.6, a.z + (ball.z - a.z) * k)
      if (!f) focus.multiplyScalar(0.7).setY(this.lift + high)
      const d = (f ? 3.5 : 3.2) + Math.min(gap, 6) * (f ? 0.4 : 0.5) + high * 1.5 + (tall ? 0.7 : 0), yaw = (this.view === 'side' ? Math.PI / 2 : 0) + this.drag
      spot.set(focus.x - Math.cos(yaw) * d, focus.y + d * ((tall ? 0.62 : f ? 0.46 : 0.44) + (high > 0.5 ? 0.18 : 0)), focus.z + Math.sin(yaw) * d)
      // In the middle of a phone the thumbs cover the lower part, so the play sits higher up
      if (tall) focus.x -= Math.cos(yaw) * d * 0.13, focus.z += Math.sin(yaw) * d * 0.13
    }
    this.drag *= Math.exp(-dt * 1.4)
    const e = this.first || this.still ? 1 : 1 - Math.exp(-dt * 5)
    this.at.lerp(spot, this.first ? 1 : e)
    this.look.lerp(focus, this.first ? 1 : 1 - Math.exp(-dt * 7))
    this.cam.position.copy(this.at)
    this.shake *= Math.exp(-dt * 7)
    if (this.shake > 0.002 && !this.still) this.cam.position.add(new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.shake))
    this.cam.up.set(0, 1, 0)
    this.cam.lookAt(this.look)
    // A stand that the camera is inside is not drawn
    for (const s of this.stands) s.g.visible = this.at.x * s.nx + this.at.z * s.nz < s.d - 0.2
  }
  private watch(ms: number) {
    if (ms > 45 && ms < 49.99) ms = 60
    this.slow.push(ms)
    if (this.slow.length < 50) return
    const mid = [...this.slow].sort((a, b) => a - b)[25]
    this.slow = []
    if (mid < 26) return
    if (this.mirror) { this.mirror.dispose(); this.mirror = null } else if (this.lens?.corners) this.lens.corners = false
    else if (this.lens) { this.lens.dispose(); this.lens = null } else if (this.ratio > 0.9) { this.ratio *= 0.8; this.r.setPixelRatio(this.ratio); this.size(this.w, this.h) } else if (this.level !== 'low') this.onSlow?.(this.level === 'high' ? 'mid' : 'low')
  }
  dispose() {
    this.scene.traverse((o) => { if (o instanceof T.Mesh || o instanceof T.LineSegments) { o.geometry.dispose(); for (const m of [o.material].flat() as (T.Material & { map?: T.Texture | null })[]) { m.map?.dispose(); m.dispose() } } })
    this.units.forEach((u) => u.body.dispose())
    this.fx.dispose(); this.env?.dispose(); this.lens?.dispose(); this.mirror?.dispose(); this.r.dispose()
  }
}

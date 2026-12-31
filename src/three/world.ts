import * as T from 'three'
import { Gates } from './gates.ts'
import { Cells, Marks, rain, reachRing, Route } from './race.ts'
import { ceiling, ROOMS, wallPicture, type Side } from './rooms.ts'
import { Lens } from './lens.ts'
import { nightOf, skyDome, wetOf } from './sky.ts'
import type { Cell, Gate } from '../../engine/drive.ts'
import { POWER, ROBOT } from '../../engine/sim.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Site, SiteKind } from '../../engine/types.ts'
import { robotOf, twoLegs } from '../../engine/types.ts'
import type { Gap } from '../../engine/judge.ts'
import { rng, hashText } from '../../engine/maths.ts'
import { soil, studio } from './skin.ts'
import { crown, cutaway, onSurface, seeThrough, skin, skinOf, type Skin } from './surface.ts'
import { Batch, cartons, foliage, PAINT } from './batch.ts'
import type { Obstacle } from '../../engine/types.ts'
import { makeFamily, STAND } from './family.ts'
import { Loose } from './loose.ts'
import { Ride } from './ride.ts'
import { air, clouded, hologram, Mirror, shiny, type Air } from './shine.ts'
import { moving } from './people.ts'
import { furnish } from './props.ts'
import type { Who } from './folk.ts'
import { item } from './places.ts'
import { obstacle, surround, type Set as Dress } from './dress.ts'
import { Particles, type Burst } from './fx.ts'
import { markersFor, plants, water as ripple, type Marker, type Mover } from './life.ts'
import { makeRobot, ORIGINAL, WHEEL, type RobotModel } from './robot.ts'
import { DARK, FLOOR, LOOK, U, type Look } from './units.ts'

// Draws a site and the robot in 3D. The simulator knows nothing about this file, and this file
// decides nothing about what the robot does. Built to stay quick on a cheap tablet: each site is
// merged into a handful of meshes, the scenery's shadows are worked out once, and detail drops
// by itself when frames come late.

export { U, FLOOR }
export type Level = 'high' | 'mid' | 'low'
export type Pose = { x: number; y: number; h: number; d: number; v: number; light: string; screen: string; z?: number; reach?: number; stance?: string; hold?: number; stoop?: number; under?: number; power?: boolean; slip?: number; sliding?: boolean }
/** Where a rival is, in the simulator's own measure. */
type Place = { x: number; y: number; h: number; z: number }
/** What lies on the ground: its colour, the most a robot can pick up, and how quickly in a centimetre. */
const DIRT: Partial<Record<SiteKind, [string, number, number]>> = { garden: ['#61553f', 0.62, 0.0011], farm: ['#86704c', 0.8, 0.0014], rescue: ['#8d8375', 0.7, 0.0016], wind: ['#77694a', 0.5, 0.001], port: ['#8b8e90', 0.3, 0.0005], plant: ['#96928a', 0.35, 0.0006], street: ['#85827c', 0.32, 0.0006], warehouse: ['#a3a19c', 0.26, 0.0005], factory: ['#8f8c86', 0.26, 0.0005] }
export type CameraMode = 'site' | 'follow' | 'top' | 'chase' | 'eye' | 'film'


export function webglWorks() {
  try {
    const c = document.createElement('canvas')
    return !!c.getContext('webgl2')
  } catch {
    return false
  }
}
/** Who stands where, just outside each place: who, across, back or front, which way they look, and a little of their own. */
const WATCHING: Partial<Record<Site['kind'], (W: number, H: number) => [Who, number, number, number, number][]>> = {
  street: (W, H) => [['suit', -W * 0.36, -H / 2 - 0.2, Math.PI + 0.5, 3], ['tee', -W * 0.36 + 0.6, -H / 2 - 0.16, Math.PI - 0.8, 1], ['shirt', W * 0.4, -H / 2 - 0.18, Math.PI + 0.3, 2]],
}
/** A sensible first guess. The frame timer below corrects it. */
export function guessLevel(): Level {
  const n = navigator as Navigator & { deviceMemory?: number }
  if ((n.deviceMemory ?? 8) <= 2) return 'low'
  // An iPad says it is a Mac and will not say how much memory it has. Start in the middle; it can be turned up.
  if (/iPad/.test(n.userAgent) || (/Macintosh/.test(n.userAgent) && n.maxTouchPoints > 1)) return 'mid'
  if ((n.deviceMemory ?? 8) <= 4 || (n.hardwareConcurrency ?? 8) <= 4) return 'mid'
  return 'high'
}

function floorCanvas(site: Site, low: boolean) {
  const px = Math.min(low ? 5 : 10, 1600 / Math.max(site.w, site.h))
  const c = document.createElement('canvas')
  c.width = Math.round(site.w * px)
  c.height = Math.round(site.h * px)
  const g = c.getContext('2d')!
  const R = rng(hashText(site.id))
  const speckle = (x: number, y: number, w: number, h: number, n: number, a: number, tall = 1) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '0,0,0'},${R() * a})`
      const s = 1 + R() * px * 0.32
      g.fillRect((x + R() * w) * px, (y + R() * h) * px, s, s * tall)
    }
  }
  const grass = (x: number, y: number, w: number, h: number) => {
    g.save()
    g.beginPath()
    g.rect(x * px, y * px, w * px, h * px)
    g.clip()
    for (let i = Math.floor(x / 10); i <= (x + w) / 10; i++) {
      g.fillStyle = i % 2 ? '#647552' : '#6f815c'
      g.fillRect(i * 10 * px, y * px, 10 * px + 1, h * px)
    }
    speckle(x, y, w, h, (w * h) / (low ? 2 : 0.8), 0.16, 3)
    g.restore()
  }
  const base = site.kind === 'garden' && site.floor === 'white' ? '#cfcabf' : site.kind === 'home' ? '#a8927a' : site.kind === 'plant' ? '#8f9397' : site.kind === 'factory' ? '#a5a8aa' : site.kind === 'street' ? '#aeb0b0' : (site.kind === 'farm' && site.floor === 'grey') ? '#a8946f' : site.kind === 'hospital' && site.floor === 'white' ? '#dcdfdf' : site.kind === 'port' && site.floor === 'grey' ? '#999c9e' : site.kind === 'warehouse' && site.floor === 'grey' ? '#b4b6b6' : site.kind === 'rescue' && site.floor === 'grey' ? '#55575b' : FLOOR[site.floor]
  const lum = site.floor === 'green' ? 0.3 : [1, 3, 5].reduce((a, i) => a + parseInt(base.slice(i, i + 2), 16) / 765, 0)
  g.fillStyle = base
  g.fillRect(0, 0, c.width, c.height)
  if (site.floor === 'green') grass(0, 0, site.w, site.h)
  else speckle(0, 0, site.w, site.h, low ? 3000 : 14000, 0.07)
  if (site.kind === 'garden' && site.floor === 'white') {
    g.strokeStyle = 'rgba(80,72,60,.35)'
    g.lineWidth = Math.max(1, px * 0.18)
    for (let i = 0; i <= 100; i += 10) {
      g.strokeRect(i * px, 0, 0.01, c.height)
      g.strokeRect(0, i * px, c.width, 0.01)
    }
  }
  const joints = (step: number, c: string, w: number) => {
    g.strokeStyle = c
    g.lineWidth = Math.max(1, px * w)
    g.beginPath()
    for (let i = step; i < site.w; i += step) { g.moveTo(i * px, 0); g.lineTo(i * px, c0.height) }
    for (let i = step; i < site.h; i += step) { g.moveTo(0, i * px); g.lineTo(c0.width, i * px) }
    g.stroke()
  }
  const c0 = c
  if (site.kind === 'hospital') {
    joints(20, 'rgba(70,95,120,.2)', 0.12)
    // Coloured wayfinding stripe, the way real hospitals do it
    for (const [y, k] of [[site.h * 0.735, '#6f8d9b'], [site.h * 0.755, '#fcbf1a']] as const) { g.fillStyle = k; g.fillRect(0, y * px, c.width, 1.6 * px) }
    const sheen = g.createLinearGradient(0, 0, 0, c.height)
    sheen.addColorStop(0, 'rgba(255,255,255,.42)')
    sheen.addColorStop(0.35, 'rgba(255,255,255,0)')
    g.fillStyle = sheen
    g.fillRect(0, 0, c.width, c.height)
  }
  if (site.kind === 'home') {
    // Floorboards
    for (let i = 0; i < site.w; i += 9) {
      for (let y = -((i * 7) % 40); y < site.h; y += 46) { g.fillStyle = `rgba(${R() > 0.5 ? '96,72,48' : '245,235,220'},${0.05 + R() * 0.12})`; g.fillRect(i * px, y * px, 9 * px, 46 * px); g.fillStyle = 'rgba(50,38,26,.3)'; g.fillRect(i * px, y * px, 9 * px, px * 0.2) }
      g.fillStyle = 'rgba(50,38,26,.34)'
      g.fillRect(i * px, 0, px * 0.25, c.height)
    }
  }
  if (site.kind === 'street') joints(20, 'rgba(60,70,90,.28)', 0.25)
  if (site.kind === 'plant') {
    // Steel plate with a raised pattern
    for (let i = 3; i < site.w; i += 5) for (let y = 3; y < site.h; y += 5) { g.fillStyle = (i + y) % 2 ? 'rgba(255,255,255,.1)' : 'rgba(10,18,40,.12)'; g.save(); g.translate(i * px, y * px); g.rotate((i + y) % 2 ? 0.78 : -0.78); g.fillRect(-1.3 * px, -0.3 * px, 2.6 * px, 0.6 * px); g.restore() }
    joints(35, 'rgba(8,14,32,.35)', 0.3)
  }
  if (site.kind === 'factory') {
    joints(40, 'rgba(30,34,40,.25)', 0.2)
    // The ring nobody may step inside while the arm moves
    g.strokeStyle = '#fcbf1a'
    g.lineWidth = 1.6 * px
    g.setLineDash([6 * px, 3 * px])
    g.beginPath()
    g.arc(site.start.x * px, site.start.y * px, 66 * px, 0, 7)
    g.stroke()
    g.setLineDash([])
  }
  if (site.kind === 'warehouse' || site.kind === 'port') {
    joints(site.kind === 'port' ? 50 : 40, 'rgba(8,12,20,.4)', 0.25)
    // Tyre marks and scuffs from years of forklifts
    for (let i = 0; i < 14; i++) {
      // Two tyres side by side, on a wide gentle curve
      const x = R() * c.width, y = R() * c.height, r = (60 + R() * 120) * px, a = R() * 6.283, l = 0.25 + R() * 0.4, dark = 0.03 + R() * 0.05
      g.strokeStyle = `rgba(5,8,14,${dark})`
      g.lineWidth = px * (1.2 + R() * 0.8)
      for (const e of [0, 9 * px]) { g.beginPath(); g.arc(x - Math.cos(a) * r, y - Math.sin(a) * r, r + e, a - l / 2, a + l / 2); g.stroke() }
    }
  }
  if (site.kind === 'farm' && site.floor === 'grey') {
    speckle(0, 0, site.w, site.h, 9000, 0.2)
    for (const x of [0.32, 0.4, 0.62, 0.7]) { g.fillStyle = 'rgba(70,52,34,.16)'; g.fillRect(site.w * x * px, 0, 5 * px, c.height) }
  }
  if (site.kind === 'rescue') for (let i = 0; i < 14; i++) {
    g.strokeStyle = 'rgba(0,0,0,.5)'
    g.lineWidth = px * 0.35
    g.beginPath()
    let x = R() * c.width, y = R() * c.height
    g.moveTo(x, y)
    for (let k = 0; k < 7; k++) g.lineTo((x += (R() - 0.5) * 22 * px), (y += (R() - 0.5) * 22 * px))
    g.stroke()
  }
  if (site.kind === 'track') {
    for (let i = 0; i <= site.w; i += 10) {
      g.fillStyle = i % 50 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.22)'
      g.fillRect(i * px - 0.5, 0, 1.4, c.height)
      g.fillRect(0, i * px - 0.5, c.width, 1.4)
    }
    g.fillStyle = 'rgba(255,255,255,.7)'
    g.font = `500 ${3 * px}px JetBrains Mono Variable, monospace`
    for (let i = 20; i < site.w; i += 20) {
      g.fillText(String(i), i * px + 4, site.h * px - px)
      g.fillText(String(i), px, (site.h - i) * px - 4)
    }
  }
  for (const z of site.zones) {
    if (z.role === 'lawn') { grass(z.x, z.y, z.w, z.h); continue }
    if (z.role === 'water') continue
    const isBay = z.role === 'goal' || z.role === 'mark'
    if (z.colour && !(isBay && z.colour === 'white')) {
      g.fillStyle = z.role === 'paving' ? '#c8c3b7' : FLOOR[z.colour]
      g.fillRect(z.x * px, z.y * px, z.w * px, z.h * px)
      speckle(z.x, z.y, z.w, z.h, z.w * z.h * 0.6, 0.08)
    }
    if (!isBay || !z.label) continue
    const thin = Math.min(z.w, z.h) < 8
    if (!thin) {
      const plain = !z.colour || z.colour === 'white', pale = plain && lum > 0.42
      g.fillStyle = !plain ? 'rgba(10,18,32,.16)' : pale ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.12)'
      g.fillRect(z.x * px, z.y * px, z.w * px, z.h * px)
      g.strokeStyle = pale ? '#22262d' : z.role === 'goal' ? '#ffffff' : 'rgba(255,255,255,.75)'
      g.lineWidth = px * 0.7
      if (z.role === 'mark') g.setLineDash([px * 2, px * 1.4])
      g.strokeRect((z.x + 0.7) * px, (z.y + 0.7) * px, (z.w - 1.4) * px, (z.h - 1.4) * px)
      g.setLineDash([])
      const size = Math.min(z.h * 0.42, (z.w * 1.45) / Math.max(2, z.label.length))
      g.fillStyle = z.colour === 'yellow' || pale ? '#17191d' : '#fff'
      g.font = `700 ${size * px}px Barlow, sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(z.label, (z.x + z.w / 2) * px, (z.y + z.h / 2) * px)
      g.textAlign = 'left'
      g.textBaseline = 'alphabetic'
    }
  }
  // Soft contact shadow round everything that stands on the floor
  g.save()
  g.shadowColor = site.kind === 'hospital' ? 'rgba(40,60,85,.55)' : 'rgba(0,0,0,.75)'
  g.shadowBlur = px * 7
  g.fillStyle = 'rgba(0,0,0,.5)'
  for (const o of site.obstacles) if (!o.move && o.kind !== 'pipe') {
    if (!['tank', 'bale', 'turbine', 'tree', 'plant'].includes(o.kind)) { g.fillRect(o.x * px, o.y * px, o.w * px, o.h * px); continue }
    const long = Math.max(o.w, o.h), s = Math.min(o.w, o.h), n = o.kind === 'tank' ? Math.max(1, Math.round(long / s)) : 1
    for (let i = 0; i < n; i++) { const k = ((i + 0.5) * long) / n; g.beginPath(); g.arc((o.x + (o.w > o.h ? k : o.w / 2)) * px, (o.y + (o.w > o.h ? o.h / 2 : k)) * px, s * 0.42 * px, 0, 7); g.fill() }
  }
  if (site.walled) { g.lineWidth = px * 3; g.strokeStyle = 'rgba(0,0,0,.5)'; g.strokeRect(-px * 2, -px * 2, c.width + px * 4, c.height + px * 4) }
  g.restore()
  // Start box
  const s = site.start
  if (site.robot === 'arm') return c
  g.save()
  g.translate(s.x * px, s.y * px)
  g.rotate((s.h * Math.PI) / 180)
  g.strokeStyle = 'rgba(252,191,26,.95)'
  g.lineWidth = px * 0.6
  g.strokeRect(-9.5 * px, -10 * px, 19 * px, 20 * px)
  g.restore()
  return c
}

/** What each floor is made of. */
const FLOORS: Partial<Record<SiteKind, Skin>> = { garden: 'lawn', farm: 'yard', wind: 'lawn', street: 'paving', home: 'boardfloor', hospital: 'vinyl', plant: 'plate', rescue: 'debris' }

/** What each floor gives back, on devices fast enough to draw it. */
function shineOf(s: Site): Parameters<typeof shiny>[2] | null {
  if (s.wet) return { gloss: 0.55, pools: 0.8, wet: true }
  switch (s.kind) {
    case 'hospital': return { gloss: 0.34, pools: 0 }
    case 'home': return { gloss: 0.2, pools: 0 }
    case 'factory': case 'warehouse': return { gloss: 0.24, pools: 0 }
    case 'track': return { gloss: 0.2, pools: 0 }
    case 'port': case 'plant': return { gloss: 0.03, pools: 0.52 }
    case 'rescue': return { gloss: 0.08, pools: 0.6 }
    case 'street': return { gloss: 0.03, pools: 0.36 }
    default: return null
  }
}

/** A soft vertical fade, lighter at the horizon. */
function sky(l: Look) {
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 256
  const g = c.getContext('2d')!, r = g.createLinearGradient(0, 0, 0, 256)
  r.addColorStop(0, l.sky)
  r.addColorStop(0.55, l.haze)
  r.addColorStop(1, l.haze)
  g.fillStyle = r
  g.fillRect(0, 0, 4, 256)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}

export class World {
  site: Site
  level: Level
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(32, 1, 0.1, 80)
  robot: RobotModel
  mode: CameraMode = 'site'
  still = false
  onSlow?: (l: Level) => void
  private pose: Pose
  private eye = new T.Vector3()
  private look = new T.Vector3()
  private eyeTo = new T.Vector3()
  private lookTo = new T.Vector3()
  private started = false
  private beam: T.Group
  private beamMat: T.MeshBasicMaterial
  private blob: T.Mesh
  private glow: T.PointLight | null = null
  private head: T.SpotLight | null = null
  private trail: T.Mesh
  private trailPos: Float32Array
  private trailN = 0
  private trailOf: unknown = null
  private trailLast: [number, number, number] | null = null
  private cut: { tex: T.CanvasTexture; g: CanvasRenderingContext2D; img: ImageData } | null = null
  private ghosts: { root: T.Object3D; model: RobotModel; mat: T.ShaderMaterial; near: T.Mesh[]; now: Place | null; was: Place | null }[] = []
  private times: number[] = []
  private lastT = 0
  private env: T.Texture | null = null
  private lens: Lens | null = null
  private mirror: Mirror | null = null
  private air: Air = air(0)
  private floors: T.Mesh[] = []
  private lookAt: Look
  private movers: Mover[] = []
  private markers: Marker[] = []
  private tufts: ReturnType<typeof plants> | null = null
  private fx = new Particles()
  private time = 0
  private shake = 0
  private party = 0
  private casts = false
  private gates: Gates | null = null
  private cells: Cells | null = null
  private route: Route | null = null
  private marks: Marks | null = null
  private loose: Loose | null = null
  private ride: Ride | null = null
  /** Something was knocked: how hard, and what it was. */
  onKnock?: (hard: number, what: string) => void
  private rain: ReturnType<typeof rain> | null = null
  private dome: ReturnType<typeof skyDome> | null = null
  private reach: T.Group | null = null
  private cutaway = cutaway()
  /** Which way the chasing camera points. It lags a little behind the robot, so turns can be seen. */
  private swung = 0
  private fov = 32
  /** Driving by hand: the camera sits lower and closer, and widens with speed. */
  driving = false
  private intro = 0
  private puff = 0
  private lastV = 0
  private ratio = 1

  constructor(canvas: HTMLCanvasElement, site: Site, level: Level, opt: { finish?: string; part?: string; keep?: boolean } = {}) {
    this.site = site
    this.level = level
    const low = level !== 'high'
    this.renderer = new T.WebGLRenderer({ canvas, antialias: level !== 'low', powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep })
    const r = this.renderer
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    r.shadowMap.autoUpdate = false
    r.toneMapping = T.NeutralToneMapping
    r.toneMappingExposure = 1.05
    this.ratio = Math.min(devicePixelRatio, level === 'high' ? 2 : level === 'mid' ? 1.25 : 1)
    r.setPixelRatio(this.ratio)
    const dark = !!site.dark
    const base = (this.lookAt = { ...LOOK[site.kind], ...(dark && site.kind !== 'garden' ? DARK : {}), ...(!dark && site.kind === 'garden' ? { ground: '#788a56', haze: '#dfe7e4' } : {}) })
    // Outdoors, night and rain are weather over the same place
    const look = (this.lookAt = base.out && dark && site.kind !== 'garden' ? nightOf(LOOK[site.kind]) : dark && site.rail ? nightOf(base) : site.wet ? wetOf(base) : base)
    if (ROOMS[site.kind] && site.walled && !look.out) look.tall = ROOMS[site.kind]!
    const outNight = dark && !!look.out
    // The robot always has something to reflect, except on the slowest devices. The place itself does so only on fast ones.
    if (level !== 'low') {
      this.env = studio(r)
      this.scene.environment = this.env
      this.scene.environmentIntensity = (dark && !outNight ? 0.26 : look.env * (level === 'high' && look.out && !dark && !site.wet ? 1.05 : 1.25)) * (low ? 0.75 : 1)
    }
    if (level === 'high') this.lens = new Lens(r, dark)
    if (level !== 'low' && look.out && !dark && !site.wet) this.air = air(0.5)
    // A little light from all round, so the shaded side of things keeps its colour
    if (!low) this.scene.add(new T.HemisphereLight(look.out ? '#dfe9f2' : '#e6e8ea', look.out ? '#8a8a7c' : '#6d6f72', dark ? 0.12 : look.out ? 0.75 : 0.5))
    if (low) this.scene.add(new T.HemisphereLight(look.out ? '#eef2f5' : '#d5d8dc', '#55585c', dark && !outNight ? 0.7 : look.fill * (level === 'mid' ? 0.66 : 1)))
    this.build(low)
    if (level === 'high' && !dark) this.surroundings(r)
    this.robot = this.spawn(level === 'low')
    // The robot throws a real shadow where the device can draw one each frame; the soft patch under it stays for contact
    this.casts = !low && !dark
    this.robot.root.traverse((o) => (o.castShadow = this.casts && o instanceof T.Mesh))
    r.shadowMap.autoUpdate = false
    this.robot.setFinish(opt.finish ?? ORIGINAL)
    this.robot.setExtra(opt.part ?? 'none')
    this.robot.root.rotation.order = 'YXZ'
    if (['rover', 'courier', 'mower'].includes(this.kind)) this.ride = new Ride(this.robot.root, this.robot.axles ?? this.robot.wheels, site.kind)
    this.scene.add(this.robot.root)
    this.blob = this.makeBlob()
    ;[this.beam, this.beamMat] = this.makeBeam()
    this.trailPos = new Float32Array(3 * 2 * 6000)
    const tg = new T.BufferGeometry()
    tg.setAttribute('position', new T.BufferAttribute(this.trailPos, 3).setUsage(T.DynamicDrawUsage))
    const idx: number[] = []
    for (let i = 0; i < 5999; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    tg.setIndex(idx)
    this.trail = new T.Mesh(tg, new T.MeshBasicMaterial({ color: opt.finish && opt.finish !== ORIGINAL ? opt.finish : '#fcbf1a', side: T.DoubleSide, transparent: true, opacity: 0.85 }))
    this.trail.frustumCulled = false
    this.scene.add(this.trail)
    if (dark) {
      this.head = new T.SpotLight('#dff4ff', site.kind === 'garden' ? 34 : outNight ? 24 : 40, 8, 0.6, 0.75, 1.3)
      this.scene.add(this.head, this.head.target)
    }
    this.scene.add(this.fx.mesh)
    this.pose = this.rest()
    this.reset()
    r.shadowMap.needsUpdate = true
    // The photographs arrive a moment later
    this.deaf = onSurface(() => { if (this.started) this.paint() })
  }

  /**
   * What the metal gives back is the place it stands in: its sky, walls and trees, taken once from where the robot
   * starts. A few soft lights are held up for that one picture, as a photographer would, so edges keep their shine.
   */
  private surroundings(r: T.WebGLRenderer) {
    const o = new T.Object3D(), geo = new T.PlaneGeometry(1, 1), out = !!this.lookAt.out, add = (w: number, h: number, x: number, y: number, z: number, k: number, c = '#ffffff') => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide, fog: false })); m.scale.set(w, h, 1); m.position.set(x, y, z); m.lookAt(0, 0, 0); o.add(m) }
    if (out) { const f = this.lookAt.from; add(1.6, 1.6, f[0] * 0.9, f[1] * 0.9, f[2] * 0.9, 34, this.lookAt.sun) } else { add(5, 2.2, 0, 6, 2, 6); add(1.4, 5, -6, 3, 3, 4.5, '#fff4e4'); add(1.2, 5, 6, 3, -4, 5, '#eef5ff') }
    const at = new T.Vector3(this.px(this.site.start.x), 0.32, this.pz(this.site.start.y))
    o.position.set(at.x, 0, at.z)
    this.scene.add(o)
    this.dome?.follow(at)
    const pm = new T.PMREMGenerator(r), t = pm.fromScene(this.scene, 0.012, 0.05, 80, { position: at }).texture
    pm.dispose(); this.scene.remove(o); geo.dispose(); o.children.forEach((c) => ((c as T.Mesh).material as T.Material).dispose())
    this.env?.dispose()
    this.env = this.scene.environment = t
  }
  private get kind() { return robotOf(this.site) }
  private spawn(low: boolean) { return this.kind === 'rover' ? makeRobot(low) : makeFamily(this.kind, low) }
  /** How things stand before the program runs. */
  private rest(): Pose {
    const s = this.site.start, a = (s.h * Math.PI) / 180, arm = this.kind === 'arm'
    return { x: s.x + (arm ? Math.sin(a) * 45 : 0), y: s.y - (arm ? Math.cos(a) * 45 : 0), h: s.h, d: 200, v: 0, light: '', screen: '', z: arm ? 45 : 0, reach: 45, stance: 'walk', hold: 0, stoop: 0, under: 0 }
  }
  private things: T.Object3D[] = []
  private walkers: (((dt: number, x: number, z: number) => void) | null)[] = []
  private drop: T.Mesh | null = null
  /** Where the things a robot can carry are now. */
  setThings(list: { x: number; y: number; z: number }[], held = -1) {
    this.things.forEach((g, i) => {
      const t = list[i]
      if (!t) return
      const x = this.px(t.x), y = t.z * U, z = this.pz(t.y), k = this.still || i === held ? 1 : 0.35
      if (i !== held && g.position.y > y + 0.01 && !this.still) { g.position.x = x; g.position.z = z; g.position.y = Math.max(y, g.position.y - 0.07) } else g.position.set(x, g.position.y + (y - g.position.y) * k, z)
      // What it carries goes with its hands, or swings on its line
      const by = i === held && !this.still ? (this.robot.root.userData.carry as T.Vector3 | undefined) : undefined
      if (by) { g.position.x += by.x; g.position.z += by.z }
      if (i === held) g.rotation.y = (-this.pose.h * Math.PI) / 180
    })
  }
  private solids: Obstacle[] = []
  setSolids(list: Obstacle[]) { this.solids = list }

  // ---------- scenery ----------
  private px = (x: number) => (x - this.site.w / 2) * U
  private pz = (y: number) => (y - this.site.h / 2) * U

  private build(low: boolean) {
    const s = this.site, W = s.w * U, H = s.h * U
    const dark = !!s.dark
    const R = rng(hashText(s.kind))
    const b = new Batch()
    b.real = this.level !== 'low'
    b.lush = this.level === 'mid' ? 0.6 : 1
    const mats: typeof PAINT = {
      ...PAINT,
      steel: ['#4a5058', 0.45, 0.4], beam: ['#e0a526', 0.5, 0.2], deck: ['#7b8086', 0.5, 0.4], card0: ['#a48c70', 0.95], card1: ['#b0987c', 0.95], card2: ['#967e64', 0.95], tub: ['#3a3f46', 0.5],
      tape: ['#cdb795', 0.8], wall: [dark ? '#6d6660' : '#a2a5a7', 0.95], cap: [dark ? '#a59a90' : '#c9cbcb', 0.9], rubA: ['#7f7a76', 1], rubB: ['#85594a', 1], rubC: ['#4e5155', 1], wood: ['#94785a', 0.9],
      hedge: ['#3e4f38', 1], hedge2: ['#506246', 1], pot: ['#8c6a56', 0.9], coping: ['#d9d5cb', 0.85], frame: ['#dfe0df', 0.5], cushion: ['#565b61', 0.9], fence: ['#7a6853', 0.9], fence2: ['#6b5b49', 0.9], stripeB: ['#24272c', 0.7], stripeY: ['#fcbf1a', 0.7], slab: ['#34383e', 0.7], edge: ['#fcbf1a', 0.5], trunk: ['#574a3d', 1],
    }
    const look = this.lookAt, night = dark && s.kind === 'garden' && !s.rail
    this.scene.background = night ? new T.Color('#0b1420') : sky(look)
    if ((look.out || s.kind === 'plant') && !night) {
      this.dome = skyDome(look, { night: dark, wet: !!s.wet, land: s.kind === 'port' || s.kind === 'plant' || s.kind === 'street' ? 'town' : 'hills' })
      this.scene.add(this.dome.mesh)
      this.movers.push(this.dome.tick)
    }
    if (s.wet) {
      this.rain = rain(this.level !== 'high', W, H)
      this.scene.add(this.rain.root)
    }
    this.scene.fog = new T.Fog(night ? '#0b1420' : look.haze, look.fogAt, look.fogAt + 15)
    // Everything that moves is placed once here, so it stands in a sensible spot with movement off or on a weak tablet
    const set: Dress = { site: s, b, W, H, R, low, add: (o) => this.scene.add(o), life: (m) => { this.movers.push(m); m(4, 0) } }

    // Ground around the site, then the site's own floor
    const ground = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), skin(this.mat(low, night ? '#26332b' : look.ground, 0.95), this.level === 'low' || !look.out ? 'none' : ['garden', 'farm', 'wind'].includes(s.kind) ? 'fields' : s.kind === 'street' ? 'asphalt' : 'ground', !low))
    clouded(ground.material as T.Material, this.air)
    ground.position.y = s.walled ? -0.002 : look.out ? -0.004 : -0.5
    ground.receiveShadow = true
    this.scene.add(ground)
    const tex = new T.CanvasTexture(floorCanvas(s, low))
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = low ? 2 : 8
    const fm = this.mat(low, s.wet ? '#a3a8ad' : s.kind === 'hospital' ? '#e2e6e8' : '#ffffff', s.wet ? 0.16 : look.out ? 1 : s.kind === 'hospital' || s.kind === 'track' ? 0.32 : 0.5, 0.04, { map: tex, ...(low || s.kind === 'track' ? {} : { bumpMap: tex, bumpScale: s.kind === 'home' ? 1.6 : 0.7 }) })
    if (this.level !== 'low' && s.kind !== 'track') skin(fm, s.floor === 'green' ? 'lawn' : FLOORS[s.kind] ?? 'slabfloor', !low)
    clouded(fm, this.air)
    const shine = this.level === 'high' ? shineOf(s) : null
    if (shine) { shiny(fm, this.air, shine); if (look.out) shiny(ground.material as T.Material, this.air, shine); this.mirror = new Mirror(this.air) }
    const floor = new T.Mesh(new T.PlaneGeometry(W, H).rotateX(-Math.PI / 2), fm)
    floor.receiveShadow = true
    floor.position.y = 0.002
    this.scene.add(floor)
    // Standing water: a dark, still mirror with an uneven edge
    for (const p of s.puddles ?? []) {
      const sh = new T.Shape(), at = (k: number) => { const a = (k / 28) * Math.PI * 2, r = p.r * U * (0.86 + 0.1 * Math.sin(a * 3 + p.x) + 0.07 * Math.sin(a * 5 + p.y)); return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r * 0.86) }
      sh.setFromPoints(Array.from({ length: 28 }, (_, k) => at(k)))
      const m = new T.Mesh(new T.ShapeGeometry(sh).rotateX(-Math.PI / 2), this.mat(low, '#39444b', 0.03, 0.55, { transparent: true, opacity: 0.82, depthWrite: false }))
      m.position.set(p.x * U - W / 2, 0.0045, p.y * U - H / 2)
      m.receiveShadow = true
      this.scene.add(m)
    }
    // A floor can't be in its own reflection
    this.floors = [ground, floor]
    if (s.kind === 'track') {
      b.box('slab', W + 0.12, 0.14, H + 0.12, 0, -0.072, 0)
      for (const [w, d, x, z] of [[W + 0.14, 0.03, 0, H / 2 + 0.06], [W + 0.14, 0.03, 0, -H / 2 - 0.06], [0.03, H + 0.14, W / 2 + 0.06, 0], [0.03, H + 0.14, -W / 2 - 0.06, 0]] as const) b.box('edge', w, 0.02, d, x, -0.01, z)
    }

    if (s.kind === 'garden' || s.clean) {
      // Freshly cut grass is drawn over the lawn as the robot covers it
      const c = document.createElement('canvas')
      c.width = s.w
      c.height = s.h
      const g = c.getContext('2d')!
      const ct = new T.CanvasTexture(c)
      ct.colorSpace = T.SRGBColorSpace
      this.cut = { tex: ct, g, img: g.createImageData(s.w, s.h) }
      const m = new T.Mesh(new T.PlaneGeometry(W, H).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false }))
      m.position.y = 0.006
      this.scene.add(m)
    }
    {
      // The pool, or a floor that has flooded
      const water = s.zones.find((z) => z.role === 'water')
      if (water) {
        const [x, z, w, d] = [this.px(water.x + water.w / 2), this.pz(water.y + water.h / 2), water.w * U, water.h * U]
        const [wm, flow] = ripple(w, d)
        wm.position.set(x, 0.012, z)
        this.scene.add(wm)
        this.movers.push(flow)
        const e = 0.05
        for (const [ww, dd, xx, zz] of [[w + e * 2, e, x, z - d / 2 - e / 2], [w + e * 2, e, x, z + d / 2 + e / 2], [e, d, x - w / 2 - e / 2, z], [e, d, x + w / 2 + e / 2, z]] as const) if (s.kind === 'garden') b.box('coping', ww, 0.045, dd, xx, 0.022, zz)
      }
    }
    if (s.kind === 'garden' || s.kind === 'wind') {
      if (this.level !== 'low') {
        // Real blades of grass, planted only where there is lawn
        const step = Math.max(low ? 2 : 1.75, Math.sqrt((s.w * s.h) / (low ? 8000 : 10000))), list: { x: number; z: number; cell: number }[] = []
        const over = (z: { x: number; y: number; w: number; h: number }, x: number, y: number, pad = 0) => x > z.x - pad && y > z.y - pad && x < z.x + z.w + pad && y < z.y + z.h + pad
        for (let y = 1.5; y < s.h - 1; y += step) for (let x = 1.5; x < s.w - 1; x += step) {
          const px = x + (R() - 0.5) * step, py = y + (R() - 0.5) * step
          let green = s.floor === 'green'
          for (const z of s.zones) if (z.colour && over(z, px, py)) green = z.colour === 'green'
          if (!green || s.obstacles.some((o) => over(o, px, py, 1))) continue
          list.push({ x: this.px(px), z: this.pz(py), cell: Math.floor(py) * s.w + Math.floor(px) })
        }
        this.tufts = plants(list, 0.075, dark ? ['#2f5a2c', '#386a34'] : ['#526340', '#5e704a', '#48583a', '#6d7f57'], 0.0085, low ? 5 : 8)
        this.scene.add(this.tufts.mesh)
        this.movers.push(this.tufts.tick)
      }
      if (!s.walled && s.kind === 'garden') {
        // Fence along the back and part of one side, with planting in front of it
        const n = 14
        for (let i = 0; i < n; i++) b.box(i % 2 ? 'fence' : 'fence2', (W + 1.6) / n - 0.015, 0.85, 0.05, -W / 2 - 0.8 + ((i + 0.5) * (W + 1.6)) / n, 0.42, -H / 2 - 0.75)
        foliage(b, R, 0, 0.2, -H / 2 - 0.45, W / 2 + 0.6, 0.2, 0.17, low ? 160 : 420, 0.075, true)
        foliage(b, R, -W / 2 - 0.45, 0.18, -H / 2 + 1.1, 0.16, 0.18, 1.4, low ? 80 : 220, 0.075, true)
        // Seen from low down, a garden needs edges on every side
        if (s.rail || !dark) for (const e of s.rail ? [-1, 1] : [1]) foliage(b, R, e * (W / 2 + 0.75), 0.3, 0.2, 0.26, 0.32, H / 2 + 0.4, low ? 120 : 380, 0.085, true)
        if (s.rail || !dark) foliage(b, R, 0, 0.2, H / 2 + 0.75, W / 2 + 0.6, 0.22, 0.22, low ? 100 : 320, 0.08, true)
      }
    }
    surround(set)
    if (s.kind === 'track') {
      // The test floor stands in a lab. The walls face inwards, so the view from above still looks straight in
      const g = 1.5, h = 2.3
      for (const [w, x, z, r, side] of [[W + g * 2, 0, -H / 2 - g, 0, 'back'], [W + g * 2, 0, H / 2 + g, Math.PI, 'front'], [H + g * 2, -W / 2 - g, 0, Math.PI / 2, 'left'], [H + g * 2, W / 2 + g, 0, -Math.PI / 2, 'right']] as [number, number, number, number, Side][]) {
        const art = wallPicture('track', side, w, h, low)
        const m = new T.Mesh(new T.PlaneGeometry(w, h), this.mat(low, '#ffffff', 0.9, 0, { map: art, emissive: '#ffffff', emissiveMap: art, emissiveIntensity: 0.28 }))
        m.position.set(x, h / 2 - 0.14, z)
        m.rotation.y = r
        this.scene.add(m)
      }
    }
    if (s.walled) {
      // Outer walls face inwards only, so the camera can always see in
      const h = look.tall || 0.6
      const wm = this.mat(low, look.walls, 0.95, 0, { emissive: look.walls, emissiveIntensity: dark ? 0.04 : 0.24 })
      const skirt = this.mat(low, '#2a2e34', 0.8), line = this.mat(low, '#fcbf1a', 0.7), works = ['factory', 'plant', 'warehouse'].includes(s.kind) && !dark
      const plane = (w: number, x: number, z: number, r: number, side: Side) => {
        const art = dark && this.level === 'low' ? null : wallPicture(s.kind, side, w, h, low)
        const m = new T.Mesh(new T.PlaneGeometry(w, h), art ? this.mat(low, dark ? '#8a8f98' : '#ffffff', 0.9, 0, { map: art, emissive: '#ffffff', emissiveMap: art, emissiveIntensity: dark ? 0.03 : 0.26 }) : wm)
        m.position.set(x, h / 2, z)
        m.rotation.y = r
        m.receiveShadow = true
        this.scene.add(m)
        if (art) return
        const strip = (hh: number, y: number, mat: T.Material) => { const q = new T.Mesh(new T.PlaneGeometry(w, hh), mat); q.position.set(x + Math.sin(r) * 0.006, y, z + Math.cos(r) * 0.006); q.rotation.y = r; this.scene.add(q) }
        if (works) { strip(0.3, 0.15, skirt); strip(0.045, 0.34, line) } else if (!dark && s.kind !== 'rescue' && s.kind !== 'home') strip(0.1, 0.05, skirt)
      }
      plane(W, 0, -H / 2, 0, 'back')
      plane(W, 0, H / 2, Math.PI, 'front')
      plane(H, -W / 2, 0, Math.PI / 2, 'left')
      plane(H, W / 2, 0, -Math.PI / 2, 'right')
      if (ROOMS[s.kind]) this.scene.add(ceiling(s.kind, W, H, h, dark))
      if (s.kind === 'warehouse' && !dark) {
        b.box('beam', W, 0.06, 0.02, 0, 0.42, -H / 2 + 0.012)
        for (const x of [-0.32, 0.32]) {
          b.box('deck', W * 0.16, 1.15, 0.03, W * x, 0.58, -H / 2 + 0.02)
          for (let i = 0; i < 6; i++) b.box('steel', W * 0.16, 0.02, 0.035, W * x, 0.12 + i * 0.19, -H / 2 + 0.025)
        }
      }
    }

    this.solids = s.obstacles
    this.things = (s.items ?? []).map((i) => { const g = item(i, (c, r = 0.6, x = {}) => this.mat(low, c, r, 0, x), this.level === 'low' ? undefined : () => { if (this.started && !this.over) this.paint() }); g.position.set(this.px(i.x), (i.z ?? 0) * U, this.pz(i.y)); this.scene.add(g); return g })
    this.walkers = s.obstacles.map((o) => { if (!o.move) return null; if (o.kind !== 'person') return this.slider(o, low); const [g, f] = moving(o, (c, r = 0.7, x = {}) => this.mat(low, c, r, 0, x), { real: this.level !== 'low', ready: () => { if (this.started && !this.over) this.paint() } }); g.position.set(this.px(o.x + o.w / 2), 0, this.pz(o.y + o.h / 2)); this.scene.add(g); return f })
    // Somebody to watch: people who stand clear of where the robot can go
    if (this.level !== 'low' && !dark) for (const [who, x, z, turn, k] of WATCHING[s.kind]?.(W, H) ?? []) {
      const [g, f] = moving({ x: k, y: 0, w: 1, h: 1, tall: 1.8 / U + k, name: 'person', kind: 'person' } as Obstacle, (c, r = 0.7, x = {}) => this.mat(low, c, r, 0, x), { who, real: true, turn, ready: () => { if (this.started && !this.over) this.paint() } })
      f(0, x, z)
      this.scene.add(g)
      this.movers.push((_, dt) => f(dt, x, z))
    }
    // Driven courses are seen from low down and from every side, so the place carries on past the barriers
    if (s.rail && (s.kind === 'port' || s.kind === 'street')) {
      const port = s.kind === 'port', step = port ? 2.7 : 2.1
      const put = (x: number, z: number, across: boolean) => {
        const kind = port ? 'container' as const : R() < 0.45 ? 'tree' as const : 'house' as const, [w, d] = kind === 'tree' ? [0.52, 0.52] : port ? (across ? [2.2, 0.9] : [0.9, 2.2]) : [1.6, 1.1], h = port ? 0.85 + Math.floor(R() * 3) * 0.55 : 0.6
        obstacle(set, { x: 0, y: 0, w: w / U, h: d / U, tall: h / U, kind, name: '' }, x, z, w, d, h)
      }
      for (const e of [-1, 1]) for (let z = -H / 2 + 0.6; z < H / 2 + 2; z += step) put(e * (W / 2 + 1.7 + R() * 0.5), z, false)
      for (let x = -W / 2; x < W / 2 + 0.5; x += step) put(x, H / 2 + 1.7 + R() * 0.5, true)
    }
    for (const o of s.obstacles) {
      if (o.move) continue
      const w = o.w * U, d = o.h * U, h = o.tall * U, x = this.px(o.x + o.w / 2), z = this.pz(o.y + o.h / 2)
      if (obstacle(set, o, x, z, w, d, h)) continue
      if (o.kind === 'rubble') set.b.prop('rubble', x, 0, z, w * 1.02, h * 1.08, d * 1.02)
      const b = ['crate', 'plant', 'rubble'].includes(o.kind) ? set.b.aside : set.b
      if (o.kind === 'rack') this.rack(b, x, z, w, d, h, R)
      else if (o.kind === 'crate') {
        b.box(`card${Math.floor(R() * 3)}`, w, h, d, x, h / 2, z, 0, 0.02)
        b.box('tape', w * 0.12, 0.004, d * 0.98, x, h + 0.001, z)
      } else if (o.kind === 'dock') {
        b.box('slab', w, h, d, x, h / 2, z)
        for (let i = 0; i < 8; i++) b.box(i % 2 ? 'stripeB' : 'stripeY', 0.012, h * 0.4, d / 8, x - w / 2 - 0.004, h * 0.45, z - d / 2 + ((i + 0.5) * d) / 8)
      } else if (o.kind === 'wall' || o.kind === 'hedge') {
        if (o.kind === 'hedge') {
          b.box('hedge', w - 0.06, h - 0.03, d - 0.06, x, (h - 0.03) / 2, z, 0, 0.04)
          foliage(b, R, x, h / 2, z, w / 2 - 0.045, h / 2 - 0.03, d / 2 - 0.045, Math.min(low ? 300 : 420, Math.round((w * d + (w + d) * 2 * h) * (low ? 110 : 150))), 0.062, true)
        } else {
          b.box('wall', w, h, d, x, h / 2, z)
          b.box('cap', w, 0.012, d, x, h + 0.004, z)
          if (w > 1.2 && d > 1.2) {
            // Fallen masonry on top of the big blocks, so they read as a damaged building
            for (let i = 0; i < 16; i++) {
              const [ww, hh, dd, xx, zz, a] = [0.1 + R() * 0.32, 0.06 + R() * 0.16, 0.1 + R() * 0.24, x + (R() - 0.5) * w * 0.8, z + (R() - 0.5) * d * 0.8, R() * 3]
              b.aside.box(['rubA', 'rubB', 'rubC'][i % 3], ww, hh, dd, xx, h + 0.06, zz, a)
              b.prop('lump', xx, h - 0.01, zz, ww * 1.2, hh * 1.1, dd * 1.2, a, ['#c9c4bd', '#b8745c', '#8f918f'][i % 3])
            }
            b.prop('rubble', x + w * 0.12, h - 0.02, z - d * 0.1, Math.min(w, d) * 0.62, 0.34, Math.min(w, d) * 0.62, 1)
          }
        }
      } else if (o.kind === 'rubble') {
        const n = 26
        for (let i = 0; i < n; i++) {
          const k = 0.12 + R() * 0.3
          const g = new T.BoxGeometry(k, k * (0.4 + R() * 0.5), k * (0.6 + R() * 0.5)).rotateX((R() - 0.5) * 1.1).rotateY(R() * 3).rotateZ((R() - 0.5) * 1.1)
          b.put(['rubA', 'rubB', 'rubC', 'rubA'][i % 4], g.translate(x + (R() - 0.5) * w * 0.82, h * (0.1 + R() * 0.75), z + (R() - 0.5) * d * 0.82))
        }
        b.put('wood', new T.BoxGeometry(0.05, 0.04, 1).rotateX(0.5).rotateY(0.7).translate(x, h * 0.9, z))
      } else if (o.kind === 'plant') {
        b.put('pot', new T.CylinderGeometry(w * 0.34, w * 0.26, 0.2, 14).translate(x, 0.1, z))
        for (let i = 0; i < 9; i++) {
          const a = i * 0.7
          b.put(i % 2 ? 'hedge' : 'hedge2', new T.IcosahedronGeometry(w * (0.2 + R() * 0.12), 0).translate(x + Math.cos(a) * w * 0.2, 0.27 + R() * 0.16, z + Math.sin(a) * w * 0.2))
        }
      } else if (o.kind === 'lounger') {
        b.box('frame', w * 0.8, 0.03, d * 0.94, x, 0.11, z, 0, 0.01)
        b.box('cushion', w * 0.7, 0.05, d * 0.6, x, 0.15, z + d * 0.14, 0, 0.02)
        b.put('cushion', new T.BoxGeometry(w * 0.7, 0.05, d * 0.36).rotateX(0.7).translate(x, 0.22, z - d * 0.3))
        for (const i of [-1, 1]) for (const j of [-1, 1]) b.box('frame', 0.02, 0.1, 0.02, x + i * w * 0.34, 0.05, z + j * d * 0.4)
      }
    }
    const gather = (b: Batch, to: T.Object3D) => {
      for (const [k, l] of b.geos) {
        const [c, ro, me = 0, x = {}] = mats[k]
        const m = new T.Mesh(mergeGeometries(l), seeThrough(clouded(skin(this.mat(low, c, ro, me, x), this.level === 'low' ? 'none' : skinOf(k), !low), this.air), this.cutaway))
        m.castShadow = m.receiveShadow = true
        to.add(m)
        l.forEach((g) => g.dispose())
      }
    }
    gather(b, this.scene)
    if (b.props.length) {
      // Plain shapes stand in for the modelled things until every one of them is here
      const stand = new T.Group()
      gather(b.aside, stand)
      this.scene.add(stand)
      void furnish(b.props, (x) => this.mat(low, '#ffffff', 1, 1, x), (m) => seeThrough(clouded(m, this.air), this.cutaway)).then((all) => {
        if (!all || this.over) return
        stand.removeFromParent()
        stand.traverse((o) => { if (o instanceof T.Mesh) { o.geometry.dispose(); (o.material as T.Material).dispose() } })
        this.scene.add(...all)
        if (this.started) this.paint()
      })
    }
    if (b.leaves.length) {
      const c = crown(b.leaves, !low)
      seeThrough(c.mesh.material as T.Material, this.cutaway)
      clouded(c.mesh.material as T.Material, this.air)
      this.scene.add(c.mesh)
      this.movers.push(c.tick)
    }

    // Light
    const sun = new T.DirectionalLight(night ? '#8fa6d8' : look.sun, night ? 0.8 : look.power * (this.level === 'high' && look.out && !dark && !s.wet ? 1.22 : 1))
    sun.position.set(...look.from)
    sun.castShadow = true
    sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048)
    const k = Math.max(W, H) * 0.8
    Object.assign(sun.shadow.camera, { left: -k, right: k, top: k, bottom: -k, near: 1, far: 22 })
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.02
    this.scene.add(sun)
    if (s.kind === 'warehouse' && !dark && !low) for (const x of [-0.3, 0.3]) {
      const p = new T.PointLight('#ffd9a0', 7, 7)
      p.position.set(W * x, 2.6, -H * 0.2)
      this.scene.add(p)
    }
    // Low barriers round a course
    if (s.rail && this.kind !== 'drone') {
      const rail = new T.InstancedMesh(new T.BoxGeometry(0.36, 0.16, 0.09), this.mat(low, '#ffffff', 0.7), 2 * (Math.ceil(W / 0.38) + Math.ceil(H / 0.38))), o = new T.Object3D()
      let n = 0
      const c = [new T.Color('#fcbf1a'), new T.Color('#2a2e34')]
      for (const [len, dx] of [[W, 1], [H, 0]] as const) for (const e of [-1, 1]) {
        const k = Math.ceil(len / 0.38)
        for (let i = 0; i < k; i++) {
          const at = -len / 2 + ((i + 0.5) * len) / k
          o.position.set(dx ? at : e * (W / 2 + 0.05), 0.08, dx ? e * (H / 2 + 0.05) : at)
          o.rotation.y = dx ? 0 : Math.PI / 2
          o.updateMatrix()
          rail.setMatrixAt(n, o.matrix)
          rail.setColorAt(n++, c[i % 2])
        }
      }
      rail.castShadow = rail.receiveShadow = true
      this.scene.add(rail)
    }
    this.markers = markersFor(s, { x: this.px, z: this.pz })
    this.markers.forEach((m) => this.scene.add(m.mesh))
    if (dark) {
      const e = s.zones.find((z) => z.role === 'goal')
      if (e) {
        this.glow = new T.PointLight(e.colour === 'red' ? '#ff6a55' : '#7ff0d8', 5, 3.2)
        this.glow.position.set(this.px(e.x + e.w / 2), 0.6, this.pz(e.y + e.h / 2))
        this.scene.add(this.glow)
      }
    }
  }
  private rack(b: Batch, x: number, z: number, w: number, d: number, h: number, R: () => number) {
    const bays = Math.max(1, Math.round(w / 0.75)), deep = Math.max(1, Math.round(d / 0.6)), bw = w / bays, dd = d / deep
    const levels = Math.max(1, Math.round(h / 0.56)), lh = h / levels
    for (let j = 0; j < deep; j++) {
      const zz = z - d / 2 + (j + 0.5) * dd
      for (let i = 0; i <= bays; i++) for (const e of [-1, 1]) b.box('steel', 0.035, h, 0.035, Math.min(x + w / 2 - 0.018, Math.max(x - w / 2 + 0.018, x - w / 2 + i * bw)), h / 2, zz + e * (dd / 2 - 0.02))
      for (let l = 0; l < levels; l++) {
        const y = 0.05 + l * lh
        for (const e of [-1, 1]) b.box('beam', w, 0.05, 0.025, x, y, zz + e * (dd / 2 - 0.012))
        b.box('deck', w * 0.98, 0.014, dd * 0.94, x, y + 0.025, zz)
        for (let i = 0; i < bays * 2; i++) {
          if (R() < 0.12) continue
          const bh = lh * (0.42 + R() * 0.36)
          const tub = R() > 0.74, ww = bw * (0.36 + R() * 0.08), xx = x - w / 2 + bw * (0.25 + i * 0.5), z2 = zz + (R() - 0.5) * 0.04
          ;b.aside.box(tub ? 'tub' : `card${Math.floor(R() * 3)}`, ww, bh, dd * 0.74, xx, y + 0.032 + bh / 2, z2)
          if (tub) b.prop('tub', xx, y + 0.032, z2, ww, bh, dd * 0.74, 0, ['#3d6f8f', '#4a525b', '#e0a526', '#9aa2a8'][Math.floor(R() * 4)])
          else cartons(b, R, xx, y + 0.032, z2, ww, bh, dd * 0.74, false)
        }
      }
    }
  }
  private mat(low: boolean, color: string, roughness: number, metalness = 0, x: object = {}) {
    return low ? new T.MeshLambertMaterial({ color, ...x }) : new T.MeshStandardMaterial({ color, roughness, metalness, ...x })
  }
  private makeBlob() {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')!
    const gr = g.createRadialGradient(32, 32, 8, 32, 32, 32)
    gr.addColorStop(0, 'rgba(0,0,0,.62)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 64, 64)
    const m = new T.Mesh(new T.PlaneGeometry(0.92, 0.96).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, opacity: this.site.kind === 'hospital' ? 0.55 : 1 }))
    this.scene.add(m)
    return m
  }
  private makeBeam(): [T.Group, T.MeshBasicMaterial] {
    const g = new T.Group()
    const f = 0.17
    const sh = new T.Shape()
    sh.moveTo(0, 0)
    for (let i = 0; i <= 14; i++) {
      const a = -f + (2 * f * i) / 14
      sh.lineTo(Math.sin(a), Math.cos(a))
    }
    const m = new T.MeshBasicMaterial({ color: '#bfe6f5', transparent: true, opacity: 0.26, side: T.DoubleSide, depthWrite: false })
    g.add(new T.Mesh(new T.ShapeGeometry(sh).rotateX(-Math.PI / 2), m))
    const line = new T.MeshBasicMaterial({ color: '#e6f7ff', transparent: true, opacity: 0.85, depthWrite: false })
    for (const u of [0.4, 0.7, 1]) g.add(new T.Mesh(new T.RingGeometry(u - 0.012, u, 14, 1, Math.PI / 2 - f, f * 2).rotateX(-Math.PI / 2), line))
    this.scene.add(g)
    return [g, m]
  }

  /** The course for driving by hand. */
  private gateList: Gate[] = []
  setCourse(list: Gate[]) {
    this.gateList = list
    if (this.gates) this.scene.remove(this.gates.root)
    this.gates = list.length ? new Gates(list, this.site.start, this.px, this.pz) : null
    if (this.gates) this.scene.add(this.gates.root)
    if (this.route) this.scene.remove(this.route.mesh)
    this.route = list.length ? new Route(list, this.site.start, this.site, this.px, this.pz) : null
    if (this.route) this.scene.add(this.route.mesh)
  }
  /** Cells to pick up, tyre marks and everything else that only a driven course has. */
  setDriven(cells: Cell[]) {
    this.driving = true
    if (this.cells) this.scene.remove(this.cells.root)
    this.cells = cells.length ? new Cells(cells, this.px, this.pz, this.level !== 'high') : null
    if (this.cells) this.scene.add(this.cells.root)
    if (this.loose) this.scene.remove(this.loose.root)
    this.loose = this.kind === 'arm' || this.kind === 'drone' ? null : new Loose(this.site, this.kind, this.gateList, cells, this.level === 'low', this.level !== 'low')
    if (this.loose) this.scene.add(this.loose.root)
    if (['rover', 'mower', 'courier'].includes(this.kind)) {
      this.marks = new Marks(this.site.kind === 'garden' ? '#4c5c33' : '#17191d', this.site.wet ? 0.22 : 0.42)
      this.scene.add(this.marks.mesh)
    }
    if (POWER[this.kind].wide > 1) this.scene.add((this.reach = reachRing(ROBOT.cut * POWER[this.kind].wide)))
    ;(this.trail.material as T.MeshBasicMaterial).opacity = 0.4
  }
  takeCells(got: Set<number>) {
    for (const at of this.cells?.take(got) ?? []) if (!this.still) this.fx.burst({ n: 40, at, spread: 0.2, up: 1.6, out: 1, colour: ['#7fe3ff', '#ffffff', '#fcbf1a'], life: 0.7, size: 0.035, fall: 1.2 })
  }
  passGate(i: number) {
    const at = this.gates?.pass(i)
    if (at && !this.still) this.fx.burst({ n: 34, at, spread: 0.9, up: 1.1, out: 1.2, colour: ['#fcbf1a', '#ffffff', '#ffe08a'], life: 0.7, size: 0.035, fall: 1.6 })
  }
  /** Where the next gate is on the picture, for the arrow at the edge: x and y from -1 to 1, and whether it is in view. */
  whereNext(): { x: number; y: number; seen: boolean } | null {
    const p = this.gates?.at(this.gates.next)
    if (!p) return null
    const v = new T.Vector3(p.x, p.y + 0.4, p.z).project(this.camera), behind = v.z > 1
    return { x: behind ? -v.x : v.x, y: behind ? -1 : v.y, seen: !behind && Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.94 }
  }

  // ---------- each frame ----------
  setPose(p: Pose) {
    const m = ((p.x - this.pose.x) * Math.sin((p.h * Math.PI) / 180) - (p.y - this.pose.y) * Math.cos((p.h * Math.PI) / 180)) * U
    const turn = ((p.h - this.pose.h) * Math.PI) / 180
    if (Math.abs(m) < 1) this.robot.wheels.forEach((w, i) => (w.rotation.x -= (m + (i % 2 ? -1 : 1) * turn * 0.206) / WHEEL))
    this.pose = p
    const x = this.px(p.x), z = this.pz(p.y), a = (-p.h * Math.PI) / 180, up = (p.z ?? 0) * U, kind = this.kind
    if (kind === 'arm') this.robot.root.position.set(this.px(this.site.start.x), 0, this.pz(this.site.start.y))
    else this.robot.root.position.set(x, kind === 'drone' ? up : 0, z)
    this.robot.root.rotation.y = a
    if (!this.still && !this.trailOf) for (const k of this.markers) if (k.touch(p.x, p.y)) this.fx.burst({ n: 26, at: [k.mesh.position.x, 0.1, k.mesh.position.z], spread: 0.7, up: 1.5, out: 0.35, colour: ['#fcbf1a', '#ffffff', '#ffe08a'], life: 0.9, size: 0.035, fall: 1.4 })
    this.robot.setLight(p.light)
    this.robot.setScreen(p.screen)
    this.blob.position.set(x + 0.05, 0.009 + (p.under ?? 0) * U, z - 0.03)
    if (kind === 'drone' || kind === 'arm') {
      // The shadow is the best clue to height: it stays on the ground and softens as the robot rises
      const h = Math.max(0, up - (p.under ?? 0) * U)
      this.blob.scale.setScalar(kind === 'arm' ? 0.32 : 1 + h * 0.12)
      ;(this.blob.material as T.MeshBasicMaterial).opacity = Math.max(0.35, 1 - h * 0.22)
      if (!this.drop) {
        this.drop = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 1, 6).translate(0, 0.5, 0), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.6, depthWrite: false }))
        this.scene.add(this.drop)
      }
      this.drop.position.set(x, (p.under ?? 0) * U, z)
      this.drop.scale.y = Math.max(0.001, h)
      this.drop.visible = h > 0.12
    }
    this.blob.rotation.y = a
    const len = Math.min(p.d, 70) * U
    this.beam.position.set(x - Math.sin(a) * 0.29, 0.03 + (kind === 'drone' ? up + 0.08 : kind === 'dog' ? up + 0.4 : 0), z - Math.cos(a) * 0.29)
    this.beam.rotation.y = a
    this.beam.scale.set(len, 1, len)
    this.beam.visible = kind !== 'arm' && !twoLegs(kind) && len > 0.05 && this.robot.parts.distance.visible
    this.beamMat.color.set(p.d < 15 ? '#ff5a3c' : '#bfe6f5')
    if (this.head) {
      const hy = kind === 'drone' ? up + 0.12 : twoLegs(kind) ? 1.5 : 0.42
      this.head.position.set(x + Math.sin(a) * 0.1, hy, z + Math.cos(a) * 0.1)
      this.head.target.position.set(x - Math.sin(a) * 2.2, 0, z - Math.cos(a) * 2.2)
      if (kind === 'drone') this.head.target.position.y = up - 0.5
    }
    if (!this.trailOf) this.addTrail(p)
  }
  /** Draws the whole line of a finished run, so someone looking back can see where it came from and where it goes. */
  showTrail(run: { x: number; y: number; z?: number }[]) {
    if (this.trailOf === run) return
    this.trailOf = run
    this.trailN = 0
    this.trailLast = null
    run.forEach((p) => this.addTrail(p))
  }
  private addTrail(p: { x: number; y: number; z?: number }) {
    const x = this.px(p.x), z = this.pz(p.y), up = (p.z ?? 0) * U, kind = this.kind
    const last = this.trailLast
    if (!last || Math.hypot(p.x - last[0], p.y - last[1], (p.z ?? 0) - last[2]) > 0.8) {
      if (this.trailN < 6000) {
        const dx = last ? p.x - last[0] : 0, dy = last ? p.y - last[1] : -1, l = Math.hypot(dx, dy) || 1
        const thick = this.driving ? 0.28 : 0.6, nx = (-dy / l) * thick * U, nz = (dx / l) * thick * U, i = this.trailN * 6
        const ty = 0.014 + (kind === 'drone' || kind === 'arm' || kind === 'dog' ? up : 0)
        this.trailPos.set([x + nx, ty, z + nz, x - nx, ty, z - nz], i)
        this.trailN++
        this.trail.geometry.setDrawRange(0, Math.max(0, this.trailN - 1) * 6)
        ;(this.trail.geometry.attributes.position as T.BufferAttribute).needsUpdate = true
      }
      this.trailLast = [p.x, p.y, p.z ?? 0]
    }
  }
  /** lawn: 2 where the grass has been cut. */
  setCut(lawn: Uint8Array) {
    this.tufts?.cut(lawn)
    if (!this.cut) return
    const { img, g, tex } = this.cut
    const w = this.site.w
    for (let i = 0; i < lawn.length; i++) {
      const o = i * 4
      const on = lawn[i] === 2
      const stripe = Math.floor((i % w) / 5) % 2
      const home = !!this.site.clean
      img.data[o] = home ? 236 : stripe ? 176 : 160
      img.data[o + 1] = home ? 243 : stripe ? 200 : 186
      img.data[o + 2] = home ? 247 : 120
      img.data[o + 3] = on ? (home ? 96 : 120) : 0
    }
    g.putImageData(img, 0, 0)
    tex.needsUpdate = true
  }
  reset() {
    this.trailN = 0
    this.trailOf = null
    this.trailLast = null
    this.markers.forEach((m) => m.reset())
    this.gates?.reset()
    this.cells?.reset()
    this.marks?.reset()
    this.loose?.reset()
    this.ride?.rest()
    soil.soilK.value = 0
    this.lastV = this.acc = 0
    this.swung = this.site.start.h
    this.tufts?.reset()
    this.fx.clear()
    this.party = this.shake = 0
    this.trail.geometry.setDrawRange(0, 0)
    this.solids = this.site.obstacles
    this.pose = this.rest()
    this.setPose({ ...this.pose })
    this.setThings((this.site.items ?? []).map((i) => ({ ...i, z: i.z ?? 0 })))
    this.things.forEach((g, i) => { g.position.y = (this.site.items![i].z ?? 0) * U; g.rotation.y = 0 })
    if (this.cut) this.setCut(new Uint8Array(this.site.w * this.site.h))
  }
  private ruler: T.Group | null = null
  private rulerFor: Gap | null = null
  /** After a miss, a dashed line from the robot to where it should have stopped, with the distance on it. */
  measure(g: Gap | null) {
    if (g === this.rulerFor) return
    this.rulerFor = g
    if (this.ruler) {
      this.scene.remove(this.ruler)
      this.ruler.traverse((o) => { if (o instanceof T.Mesh || o instanceof T.Sprite) { const m = o.material as T.MeshBasicMaterial; m.map?.dispose(); m.dispose(); if (o instanceof T.Mesh) o.geometry.dispose() } })
      this.ruler = null
    }
    if (!g) return
    const G = (this.ruler = new T.Group()), ax = this.px(g.x), az = this.pz(g.y), bx = this.px(g.tx), bz = this.pz(g.ty)
    const len = Math.hypot(bx - ax, bz - az), step = 0.16, mat = new T.MeshBasicMaterial({ color: '#fcbf1a', toneMapped: false })
    const wide = Math.max(0.045, this.site.w * U * 0.012), dash = new T.PlaneGeometry(wide, step * 0.6).rotateX(-Math.PI / 2)
    const n = Math.max(1, Math.floor(len / step)), line = new T.InstancedMesh(dash, mat, n), o = new T.Object3D()
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; o.position.set(ax + (bx - ax) * t, 0.024, az + (bz - az) * t); o.rotation.y = Math.atan2(bx - ax, bz - az); o.updateMatrix(); line.setMatrixAt(i, o.matrix) }
    const ring = new T.Mesh(new T.RingGeometry(wide * 2.4, wide * 3.6, 40).rotateX(-Math.PI / 2), mat.clone())
    ring.position.set(bx, 0.026, bz)
    const c = document.createElement('canvas'); c.width = 320; c.height = 128
    const k = c.getContext('2d')!
    k.fillStyle = '#fcbf1a'; k.beginPath(); k.moveTo(50, 6); k.arcTo(314, 6, 314, 122, 44); k.arcTo(314, 122, 6, 122, 44); k.arcTo(6, 122, 6, 6, 44); k.arcTo(6, 6, 314, 6, 44); k.fill()
    k.fillStyle = '#17191d'; k.font = '700 66px Goldman, Barlow, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(`${g.cm} cm`, 160, 68, 280)
    const tag = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthTest: false, toneMapped: false })), size = Math.max(this.site.w, this.site.h) * U * 0.17
    ;(tag.material.map as T.Texture).colorSpace = T.SRGBColorSpace
    tag.scale.set(size, size * 0.4, 1); tag.position.set((ax + bx) / 2, 0.3, (az + bz) / 2); tag.renderOrder = 9
    G.add(line, ring, tag)
    this.scene.add(G)
  }
  /** Pale see-through robots, for racing a classmate's best run. */
  setGhosts(list: { x: number; y: number; h: number; z?: number }[]) {
    while (this.ghosts.length < list.length) {
      const model = this.spawn(true)
      const { solid, light } = hologram(), all: T.Mesh[] = []
      model.root.traverse((o) => { if (o instanceof T.Mesh) all.push(o); else if (o instanceof T.Line || o instanceof T.Points) o.visible = false })
      const first = all.map((o) => { o.material = light; o.castShadow = o.receiveShadow = false; o.renderOrder = 7; const p = new T.Mesh(o.geometry, solid); p.renderOrder = 6; o.add(p); return p })
      this.scene.add(model.root)
      this.ghosts.push({ root: model.root, model, mat: light, near: first, now: null, was: null })
    }
    this.ghosts.forEach((g, i) => {
      g.root.visible = i < list.length
      if (list[i]) {
        g.now = { x: list[i].x, y: list[i].y, h: list[i].h, z: list[i].z ?? 0 }
        if (this.kind === 'arm') g.root.position.copy(this.robot.root.position)
        else g.root.position.set(this.px(list[i].x), 0.001 + (this.kind === 'drone' ? (list[i].z ?? 0) * U : 0), this.pz(list[i].y))
        g.root.rotation.y = (-list[i].h * Math.PI) / 180
        // A rival on top of you would only be in the way
        const near = Math.hypot(list[i].x - this.pose.x, list[i].y - this.pose.y, (list[i].z ?? 0) - (this.pose.z ?? 0))
        if (this.driving && this.kind !== 'arm') { const k = (g.mat.uniforms.k.value = 0.85 * Math.min(1, Math.max(0, (near - 9) / 26)) * Math.min(1, Math.max(0, this.camera.position.distanceTo(g.root.position) - 0.9)) * this.uncovered(g.root.position)); g.root.visible = k > 0.02; g.near.forEach((p) => (p.visible = k > 0.3)) }
      }
    })
  }
  /** How much of a rival to show when it stands between the camera and the robot: less, the more it covers. */
  private uncovered(p: T.Vector3) {
    const c = this.camera.position, r = this.robot.root.position, tall = STAND[this.kind] / 2, d = c.distanceTo(r), n = c.distanceTo(p)
    if (n > d + 0.1) return 1
    const a = new T.Vector3(p.x, p.y + tall, p.z).sub(c).normalize(), b = new T.Vector3(r.x, r.y + tall, r.z).sub(c).normalize(), apart = Math.acos(Math.min(1, a.dot(b))) * n
    return 0.05 + 0.95 * Math.min(1, Math.max(0, (apart - 0.3 - tall * 0.3) / 0.6))
  }
  resize(w: number, h: number) {
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.fx.view(h * this.ratio, this.camera.fov)
    // A new size clears the canvas, so paint it again now. Otherwise the view blinks.
    this.lens?.size(w, h, this.ratio)
    this.mirror?.size(w, h, this.ratio)
    if (this.started) this.paint()
  }
  private deaf: () => void = () => {}
  private over = false
  private proved = false
  /** Some phones refuse one of the dearer pictures. Ask once, and go without it rather than show a fault. */
  private paint() {
    if (this.proved || !(this.lens || this.mirror)) return this.pass()
    const g = this.renderer.getContext()
    while (g.getError()) { /* anything left from before */ }
    this.pass()
    this.proved = true
    for (const drop of [() => { this.mirror?.dispose(); this.mirror = null }, () => { if (this.lens) this.lens.corners = false }, () => { this.lens?.dispose(); this.lens = null }]) {
      if (!g.getError()) break
      while (g.getError()) { /* one fault can be reported many times */ }
      drop()
      this.pass()
    }
  }
  private pass() {
    if (this.mirror) {
      const hole = this.cutaway.cutR.value
      this.cutaway.cutR.value = 0
      this.mirror.draw(this.renderer, this.scene, this.camera, [...this.floors, this.rain?.root, this.trail, this.route?.mesh, this.marks?.mesh, this.fx.mesh, ...this.ghosts.map((g) => g.root)])
      this.cutaway.cutR.value = hole
    }
    if (this.lens) this.lens.draw(this.scene, this.camera); else this.renderer.render(this.scene, this.camera)
  }
  // ---------- moments ----------
  /** Seconds left of any animation that should keep the picture moving. */
  get lively() { return this.party > 0 || this.shake > 0.001 || this.intro > 0 || this.fx.busy || !!this.loose?.busy }
  /** A gate or a door that slides: a striped panel on two feet, with a lamp that says what it is. */
  private slider(o: Obstacle, low: boolean) {
    const g = new T.Group(), w = o.w * U, d = o.h * U, h = o.tall * U, long = Math.max(w, d), thin = Math.min(w, d), steel = this.mat(low, '#3a4048', 0.4, 0.7), panel = this.mat(low, '#e0ac10', 0.55, 0.1), dark = this.mat(low, '#1c2026', 0.6, 0.2)
    const box = (m: T.Material, a: number, b: number, c: number, x: number, y: number) => { const q = new T.Mesh(new T.BoxGeometry(a, b, c), m); q.position.set(x, y, 0); q.castShadow = q.receiveShadow = true; g.add(q) }
    box(steel, long, 0.05, thin, 0, 0.03); box(steel, long, 0.05, thin * 0.8, 0, h - 0.03)
    const n = 8
    for (let i = 0; i < n; i++) box(i % 2 ? dark : panel, long / n, h - 0.1, thin * 0.5, -long / 2 + ((i + 0.5) * long) / n, h / 2)
    for (const e of [-1, 1]) box(steel, 0.05, h, thin, e * (long / 2 - 0.025), h / 2)
    if (d > w) g.rotation.y = Math.PI / 2
    this.scene.add(g)
    const at = (_: number, x: number, z: number) => g.position.set(x, 0, z)
    at(0, this.px(o.x + o.w / 2), this.pz(o.y + o.h / 2))
    return at
  }
  get alive() { return !this.still && (this.driving || (this.level !== 'low' && (this.movers.length > 0 || this.markers.length > 0))) }
  private near(back = 0, y = 0.05): [number, number, number] {
    const a = (this.pose.h * Math.PI) / 180
    return [this.px(this.pose.x) - Math.sin(a) * back, y, this.pz(this.pose.y) + Math.cos(a) * back]
  }
  burst(b: Omit<Burst, 'at'> & { back?: number; y?: number }) { if (!this.still) this.fx.burst({ ...b, at: this.near(b.back, b.y) }) }
  /** Something just happened to the robot. */
  hit(kind: 'bump' | 'water' | 'edge') {
    if (this.still) return
    this.shake = kind === 'bump' ? 0.5 : 0.8
    this.ride?.jolt(0.35 + Math.min(0.5, Math.abs(this.pose.v) * 0.008))
    if (kind === 'water') this.burst({ n: 70, back: -0.2, spread: 0.3, up: 2.4, out: 0.9, colour: ['#bff3ff', '#7fd8ea', '#ffffff'], life: 1, size: 0.05, fall: 4.5 })
    else this.burst({ n: 24, back: -0.32, y: 0.14, up: 1.1, out: 1, colour: ['#ffd98a', '#ffffff', '#ff9c5a'], life: 0.4, size: 0.022, fall: 3 })
  }
  /** The mission is passed: the camera swings round the robot while the confetti falls. */
  cheer(stars = 3) {
    if (this.still) return
    this.party = 4.5
    this.swing = this.openSide()
    this.since = 0
    for (let i = 0; i < stars; i++) this.burst({ n: 60, y: 0.35, up: 2.6, out: 1.1, colour: ['#fcbf1a', '#ffffff', '#ffdf85'], life: 1.9, size: 0.045, fall: 2.3 })
  }
  private swing: [number, number] = [0, 1.25]
  private since = 0
  /** The clearest side to film the robot from, and how high the camera has to be there. */
  private openSide(): [number, number] {
    const { x, y, h } = this.pose, front = Math.PI - (h * Math.PI) / 180, R = 2.5 / U
    const blocked = (a: number) => {
      for (let k = 1; k <= 8; k++) {
        const px = x + (Math.sin(a) * R * k) / 8, py = y + (Math.cos(a) * R * k) / 8
        if (this.site.obstacles.some((o) => o.tall > 12 && px > o.x - 14 && px < o.x + o.w + 14 && py > o.y - 14 && py < o.y + o.h + 14)) return 1
        if (this.site.walled && (px < 0 || py < 0 || px > this.site.w || py > this.site.h)) return 0.6
      }
      return 0
    }
    let best = front, low = 9
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2
      let c = (1 - Math.cos(a - front)) * 0.25
      for (let j = -3; j <= 3; j++) c += blocked(a + j * 0.2) * (j ? 0.7 : 1)
      if (c < low) { low = c; best = a }
    }
    return [best, low > 0.9 ? 2.5 : 1.25]
  }
  /** Opens close to the robot and pulls back to show the whole site. */
  open() { if (!this.still) this.intro = 1 }
  /** Part of the canvas (0 to 1) hidden by panels at the bottom, so the site is framed above them. */
  inset = 0
  /** On a small screen a big site makes a tiny robot, so frame the part where the job happens: the robot, where it starts and everywhere it has to go. */
  private work() {
    const s = this.site
    if (s.w <= 120 || !['warehouse', 'port', 'hospital', 'farm', 'street', 'plant'].includes(s.kind)) return null
    const to = s.zones.filter((z) => z.role === 'goal' || z.role === 'mark' || z.role === 'line')
    if (!to.length) return null
    const xs = [s.start.x - 12, s.start.x + 12, this.pose.x - 12, this.pose.x + 12, ...to.flatMap((z) => [z.x, z.x + z.w])], ys = [s.start.y - 8, s.start.y + 14, this.pose.y - 8, this.pose.y + 14, ...to.flatMap((z) => [z.y, z.y + z.h])]
    const l = Math.max(0, Math.min(...xs)), r = Math.min(s.w, Math.max(...xs)), t = Math.max(0, Math.min(...ys)), b = Math.min(s.h, Math.max(...ys))
    const w = Math.min(s.w, Math.max(84, r - l + 16)), h = Math.min(s.h, Math.max(84, b - t + 12)), fit = (c: number, d: number, all: number) => Math.max(d / 2, Math.min(all - d / 2, c))
    return { x: fit((l + r) / 2, w, s.w), y: fit((t + b) / 2, h, s.h), w, h }
  }
  /** How much of the way back from the robot is free of anything as tall as the camera, 0 to 1. */
  private clear(a: number, r: number, y: number) {
    const s = this.site
    for (let k = 2; k <= 10; k++) {
      const px = this.pose.x + (Math.sin(a) * r * k) / 10 / U, py = this.pose.y + (Math.cos(a) * r * k) / 10 / U
      if (this.solids.some((o) => !o.move && o.kind !== 'pipe' && o.tall * U * (o.kind === 'house' || o.kind === 'turbine' ? 3 : 1.15) > y * (k / 10) && px > o.x - 5 && px < o.x + o.w + 5 && py > o.y - 5 && py < o.y + o.h + 5)) return (k - 1) / 10
      if (!s.walled && s.kind === 'garden' && py < -13 && y * (k / 10) < 1.15) return (k - 1) / 10 // the fence
      if (s.walled && this.lookAt.tall * 0.6 > y * (k / 10) && (px < 2 || py < 2 || px > s.w - 2 || py > s.h - 2)) return (k - 1) / 10
    }
    return 1
  }
  /** How far the person has turned, tipped and zoomed the picture with a finger or the mouse. */
  view = { yaw: 0, pitch: 0, zoom: 1 }
  get turnedBy() { return Math.abs(this.view.yaw) > 0.01 || Math.abs(this.view.pitch) > 0.01 || Math.abs(this.view.zoom - 1) > 0.01 }
  /** Turns the camera round what it is looking at. */
  orbit(yaw: number, pitch: number, zoom = 1) {
    const v = this.view
    v.yaw += yaw
    v.pitch = Math.max(-1.2, Math.min(1.2, v.pitch + pitch))
    v.zoom = Math.max(0.28, Math.min(1.5, v.zoom * zoom))
    this.held = 1
  }
  private held = 0
  private aim() {
    this.place()
    const v = this.view
    if (this.party > 0 || !this.turnedBy) return
    if (this.mode === 'eye') {
      // From the robot's own seat, turning looks left and right
      const d = this.lookTo.clone().sub(this.eyeTo), a = Math.atan2(d.x, d.z) + v.yaw, r = Math.hypot(d.x, d.z)
      this.lookTo.set(this.eyeTo.x + Math.sin(a) * r, this.lookTo.y + v.pitch * r * 0.6, this.eyeTo.z + Math.cos(a) * r)
      return
    }
    // Zooming in goes to the robot, not to the middle of an empty floor
    if (v.zoom < 1 && this.kind !== 'arm') {
      const k = Math.min(1, (1 - v.zoom) * 1.5)
      const dx = (this.px(this.pose.x) - this.lookTo.x) * k, dz = (this.pz(this.pose.y) - this.lookTo.z) * k
      this.lookTo.x += dx; this.lookTo.z += dz; this.eyeTo.x += dx; this.eyeTo.z += dz
    }
    const d = this.eyeTo.clone().sub(this.lookTo), r = d.length() * v.zoom, a = Math.atan2(d.x, d.z) + v.yaw
    const t = Math.max(0.1, Math.min(1.54, Math.asin(Math.max(-1, Math.min(1, d.y / d.length()))) + v.pitch))
    this.eyeTo.set(this.lookTo.x + Math.sin(a) * Math.cos(t) * r, Math.max(0.14, this.lookTo.y + Math.sin(t) * r), this.lookTo.z + Math.cos(a) * Math.cos(t) * r)
  }
  /** Where the film camera stands now, and until when. */
  private lifted = 0
  private shot = { k: -1, until: 0, x: 0, y: 0, z: 0 }
  /** Cameras by the side of the course: one that waits ahead, one low beside the wheels, one high up. */
  private filming(dt: number) {
    const p = this.pose, x = this.px(p.x), z = this.pz(p.y), hd = (-p.h * Math.PI) / 180, tall = STAND[this.kind], air = this.kind === 'drone' || this.kind === 'arm' || this.kind === 'dog' ? (p.z ?? 0) * U : 0, s = this.shot, big = (1 + tall * 0.75) * (this.camera.aspect < 0.8 ? 1.75 : this.camera.aspect < 1.25 ? 1.35 : 1)
    const gone = s.k === 0 && Math.hypot(s.x - x, s.z - z) > 3.4 * big
    s.until -= dt
    if (s.until <= 0 || gone) {
      s.k = (s.k + 1) % 4
      s.until = [3.6, 3, 3.4, 3][s.k]
      if (s.k === 0) {
        // Stand ahead and to whichever side is open
        const best = [1, -1].map((e) => [x - Math.sin(hd) * 2.1 * big + Math.cos(hd) * 0.95 * big * e, z - Math.cos(hd) * 2.1 * big - Math.sin(hd) * 0.95 * big * e]).sort((a, b) => this.crowd(a[0], a[1]) - this.crowd(b[0], b[1]))[0]
        s.x = best[0]; s.z = best[1]; s.y = 0.34 + air + tall * 0.3
      }
      this.started = false // cut, not glide
    }
    const e = this.since * 0.35
    if (this.kind === 'arm') {
      // The arm works on the spot, so one slow arc round it shows everything
      const ax = this.px(this.site.start.x), az = this.pz(this.site.start.y), w = Math.sin(this.since * 0.3) * 0.9 + 0.3
      this.eyeTo.set(ax + Math.sin(w) * 3.1 * big, 1.45 * big, az + Math.cos(w) * 3.1 * big)
      this.lookTo.set(ax, 0.55, az)
      return
    }
    const at = s.k === 0 ? [s.x, s.y, s.z] : s.k === 1 ? [x + Math.cos(hd) * 1.25 * big - Math.sin(hd) * 0.35, 0.3 + air + tall * 0.35, z - Math.sin(hd) * 1.25 * big - Math.cos(hd) * 0.35]
      : s.k === 2 ? [x + Math.sin(e) * 2.5 * big, 2.1 + air + tall * 0.4, z + Math.cos(e) * 2.5 * big] : [x + Math.sin(hd - 0.5) * 1.7 * big, 0.5 + air + tall * 0.5, z + Math.cos(hd - 0.5) * 1.7 * big]
    this.eyeTo.set(at[0], at[1], at[2])
    this.lookTo.set(x, 0.14 + air + tall * 0.45, z)
  }
  /** How much stands round a point, for finding a clear place to film from. */
  private crowd(x: number, z: number) {
    const px = x / U + this.site.w / 2, py = z / U + this.site.h / 2, out = px < 4 || py < 4 || px > this.site.w - 4 || py > this.site.h - 4 ? (this.site.walled ? 3 : 0.5) : 0
    return out + this.solids.reduce((n, o) => n + (px > o.x - 6 && px < o.x + o.w + 6 && py > o.y - 6 && py < o.y + o.h + 6 ? 2 : 0), 0)
  }
  private place() {
    if (this.party <= 0 && this.mode === 'film') return
    if (this.party <= 0 && this.mode === 'eye') {
      // What the robot itself sees, from just in front of its own front panel
      const p = this.pose, hd = (-p.h * Math.PI) / 180, x = this.px(p.x), z = this.pz(p.y), k = this.kind
      if (k === 'arm') {
        const y = (p.z ?? 0) * U
        this.eyeTo.set(x + Math.sin(hd) * 0.5, y + 0.75, z + Math.cos(hd) * 0.5)
        this.lookTo.set(x - Math.sin(hd) * 0.12, y - 0.4, z - Math.cos(hd) * 0.12)
        return
      }
      const front = k === 'drone' ? 0.34 : k === 'dog' ? 0.52 : twoLegs(k) ? 0.2 : 0.33
      const high = (k === 'drone' ? 0.2 : k === 'dog' ? 0.5 : twoLegs(k) ? 1.6 : k === 'courier' ? 0.5 : k === 'cleaner' ? 0.16 : 0.32) + (k === 'drone' || k === 'dog' ? (p.z ?? 0) * U : 0)
      this.eyeTo.set(x - Math.sin(hd) * front, high, z - Math.cos(hd) * front)
      this.lookTo.set(x - Math.sin(hd) * (front + 2), high - (twoLegs(k) ? 1.5 : 0.24), z - Math.cos(hd) * (front + 2))
      return
    }
    if (this.party > 0 || this.mode === 'chase') {
      const show = this.party > 0, hd = ((show ? -this.pose.h : -this.swung) * Math.PI) / 180, x = this.px(this.pose.x), z = this.pz(this.pose.y)
      const arm = this.kind === 'arm', tall = STAND[this.kind], air = this.kind === 'drone' || this.kind === 'dog' || arm ? (this.pose.z ?? 0) * U : 0, far = 1 + tall * 0.55 + (this.kind === 'drone' ? 0.15 : 0)
      const narrow = this.camera.aspect < 0.8 ? 1.25 : 1
      let [r, up, a] = show ? [this.swing[1] > 2 ? 1.7 : 2.5, this.swing[1], this.swing[0] + Math.sin(this.since * 0.75 - 0.9) * 0.55] : [1.75 * narrow, 0.72 * narrow, hd]
      if (!show) {
        // Come in closer and higher rather than look through something that stands behind the robot
        // Driving, the obstacle itself is thinned out, so the camera only rises a little and never loses the robot
        const free = this.clear(a, r * far, up + tall * 0.55 + air)
        if (this.driving) up += (1 - free) * 0.35
        else { up += (1 - free) * 1.5; r *= Math.max(0.3, free) }
        if (this.driving && this.site.walled && !this.lookAt.out) r *= 0.94
      }
      const ahead = show ? 0 : 1.1 * Math.max(0, 1 - Math.abs(this.view.yaw) * 1.5) // looking round turns about the robot itself
      this.lookTo.set(x - Math.sin(hd) * ahead, 0.12 + tall * (show ? 0.4 : 0.5) + air - this.inset * 0.9, z - Math.cos(hd) * ahead)
      this.eyeTo.set(x + Math.sin(a) * r * far, up + tall * 0.55 + air, z + Math.cos(a) * r * far)
      return
    }
    // The arm never leaves its spot, so its reach is what has to fit
    const asp = this.camera.aspect
    const s = this.site, arm = this.kind === 'arm', box = this.mode === 'site' && asp < 1.45 ? this.work() : null
    const W = (box ? box.w : arm ? Math.min(s.w, 158) : s.w) * U, H = (box ? box.h : arm ? Math.min(s.h, 150) : s.h) * U
    const t = Math.tan(((this.camera.fov / 2) * Math.PI) / 180)
    const tall = arm && this.driving && asp < 0.8
    const tilt = this.mode === 'top' ? 89.5 : tall ? 40 : this.mode === 'follow' ? (s.walled ? 52 : 42) : s.walled ? 60 : 50
    const a = (tilt * Math.PI) / 180
    const pad = this.mode === 'top' ? 1.06 : 1.1
    const free = 1 - this.inset
    // Far enough back to fit the site's width and its foreshortened depth
    let dist = Math.max((W * pad) / (2 * t * asp) + (H / 2) * Math.cos(a), (H * Math.sin(a) * pad) / (2 * t * free) + (H / 2) * Math.cos(a) * 0.5)
    const rx = this.px(arm ? s.start.x : this.pose.x), rz = this.pz(arm ? s.start.y : this.pose.y)
    let x = box ? this.px(box.x) : arm ? rx : 0, z = box ? this.pz(box.y) : arm ? rz : 0
    if (this.mode === 'follow' && !arm) {
      const f = s.w > 120 ? 0.52 : 0.68
      dist = Math.max(dist * f, 3.6)
      const k = s.w > 120 ? 0.75 : 0.5
      x = rx * k
      z = rz * k
    }
    // Haze belongs behind the site, however far back a narrow screen puts the camera
    const fog = this.scene.fog as T.Fog
    fog.near = Math.max(this.lookAt.fogAt, dist + 3)
    fog.far = fog.near + 15
    // Leave room above for anything tall, or for a drone in the air
    const head = this.mode === 'top' ? 0 : this.kind === 'arm' ? 0.5 : twoLegs(this.kind) ? 0.35 : this.kind === 'drone' ? (this.mode === 'follow' ? 0.35 + (this.pose.z ?? 0) * U * 0.72 : 0.6) : 0
    this.lookTo.set(x, head, z + this.inset * dist * t * (this.mode === 'top' ? 1 : 1 / Math.sin(a)))
    this.eyeTo.set(this.lookTo.x + (this.mode === 'top' ? 0 : dist * Math.cos(a) * 0.17), head + dist * Math.sin(a), this.lookTo.z + dist * Math.cos(a))
  }
  render(now = performance.now(), busy = false) {
    const dt = Math.min(0.1, (now - this.lastT) / 1000)
    if (busy && this.lastT) this.watchSpeed(now - this.lastT)
    this.lastT = now
    const turn = ((this.pose.h - this.swung + 540) % 360 + 360) % 360 - 180
    this.swung += this.still || Math.abs(turn) > 150 ? turn : turn * (1 - Math.exp(-dt * 4.2))
    if (this.mode === 'film' && this.party <= 0) this.filming(dt)
    this.aim()
    this.time += dt
    // A wider view close behind the robot, and wider still at speed
    const wide = this.party > 0 ? 32 : this.mode === 'eye' ? 64 : this.mode === 'film' ? 40 : this.mode === 'chase' ? 46 + (this.still ? 0 : Math.min(14, Math.abs(this.pose.v) * 0.12) + (this.pose.power && Math.abs(this.pose.v) > 20 ? 9 : 0)) : 32
    if (Math.abs(wide - this.fov) > 0.05) {
      this.fov += (wide - this.fov) * (this.still || !this.started ? 1 : 1 - Math.exp(-dt * 4))
      this.camera.fov = this.fov
      this.camera.updateProjectionMatrix()
      this.fx.view(this.renderer.domElement.height, this.fov)
    }
    // The result card covers the bottom of a phone, so the film is framed in what is left above it
    const lift = this.mode === 'film' && this.party <= 0 ? this.inset * 0.85 : 0
    if (lift !== this.lifted) { this.lifted = lift; if (lift) this.camera.setViewOffset(100, 100, 0, lift * 100, 100, 100); else this.camera.clearViewOffset() }
    if (!this.started && this.intro) {
      const [x, , z] = this.near(0), a = (-this.pose.h * Math.PI) / 180 + 0.7
      this.eye.set(x + Math.sin(a) * 1.7, 0.7, z + Math.cos(a) * 1.7)
      this.look.set(x, 0.15, z)
      this.started = true
    }
    if (this.intro > 0) this.intro = Math.max(0, this.intro - dt / 1.7)
    this.party = Math.max(0, this.party - dt)
    this.since += dt
    const k = !this.started || this.still ? 1 : 1 - Math.exp(-dt * (this.intro > 0 ? 0.6 + (1 - this.intro) * 3 : this.mode === 'eye' ? 26 : this.mode === 'chase' || this.mode === 'film' ? 7.5 : 3.2))
    // The picture stays with the finger while it is being turned, then settles
    this.held = Math.max(0, this.held - dt * 3)
    const kk = this.held > 0 && !this.still ? Math.max(k, 1 - Math.exp(-dt * 22)) : k
    this.eye.lerp(this.eyeTo, kk)
    this.look.lerp(this.lookTo, kk)
    this.started = true
    this.camera.position.copy(this.eye)
    if (!this.still) {
      // The body dips when it brakes and lifts when it pulls away
      const v = this.pose.v, acc = dt ? (v - this.lastV) / dt : 0
      this.lastV = v
      this.acc += (acc - this.acc) * Math.min(1, dt * 14)
      // ...and leans out of a turn taken at speed
      this.ride?.tick(dt, this.px(this.pose.x), this.pz(this.pose.y), (-this.pose.h * Math.PI) / 180, busy ? this.acc : 0, this.w, v)
      if (busy && Math.abs(v) > 12 && this.kind !== 'drone' && this.kind !== 'cleaner' && (this.puff += dt) > 0.07 && this.level !== 'low') {
        this.puff = 0
        const g = this.site.kind
        if (g === 'garden') this.burst({ n: 3, back: 0.28, spread: 0.3, up: 0.8, out: 0.3, colour: ['#8aa35f', '#627f45', '#a9bd80'], life: 0.5, size: 0.022, fall: 3 })
        else if (g !== 'hospital' && g !== 'track' && g !== 'home') this.burst({ n: 1, back: 0.24, spread: 0.36, up: 0.1, out: 0.08, colour: g === 'farm' ? '#b3a283' : '#b3b5b7', life: 0.8, size: 0.09, fall: 0, grow: 0.22 })
      }
      if (this.shake > 0) {
        this.shake = Math.max(0, this.shake - dt * 1.8)
        const a = this.shake * this.shake * 0.16
        this.camera.position.x += Math.sin(this.time * 71) * a
        this.camera.position.y += Math.sin(this.time * 53) * a
      }
      this.fx.tick(dt)
      if (this.level !== 'low') for (const m of this.movers) m(this.time, dt)
      for (const m of this.markers) m.tick(this.time, dt)
    }
    this.act(dt, busy)
    if (this.gates) this.gates.tick(this.time, dt)
    if (this.driving) this.extras(dt, busy)
    // Cut a hole through anything between the camera and the robot, only where the camera follows it
    const through = this.mode === 'chase' || this.mode === 'film' || this.party > 0
    const tall = STAND[this.kind], p = this.robot.root.position
    this.cutaway.cutTo.value.set(this.kind === 'arm' ? p.x : this.px(this.pose.x), p.y + 0.15 + tall * 0.5, this.kind === 'arm' ? p.z : this.pz(this.pose.y))
    this.cutaway.cutR.value = through ? 0.62 + tall * 0.45 : 0
    this.dome?.follow(this.camera.position)
    if (!this.still) this.air.cloudT.value = this.time
    this.ghosts.forEach((g) => (g.mat.uniforms.t.value = this.still ? 0 : this.time))
    this.tufts?.near(this.robot.root.position.x, this.robot.root.position.z, this.kind === 'drone' ? ((this.pose.z ?? 0) > 1 ? Math.max(0, 1.1 - (this.pose.z ?? 0) * 0.012) : 0) : 0.42)
    this.rain?.tick(this.time, this.camera.position)
    this.robot.root.visible = this.mode !== 'eye' || this.kind === 'arm' || this.party > 0
    this.beam.visible &&= this.robot.root.visible
    if (this.casts && (busy || this.lively) && (this.level === 'high' || (this.even = !this.even))) this.renderer.shadowMap.needsUpdate = true
    this.camera.lookAt(this.look)
    if (this.mode === 'eye' && !this.still && busy) this.camera.rotateZ(Math.max(-0.05, Math.min(0.05, -this.w * 0.0004)))
    this.paint()
    return this.eye.distanceToSquared(this.eyeTo) > 0.0004 || this.lively
  }
  private lastPower = false
  private spill = 0
  /** Tyre marks, exhaust, spray and the arrows to the next gate. */
  private extras(dt: number, busy: boolean) {
    const p = this.pose, x = this.px(p.x), z = this.pz(p.y), a = (-p.h * Math.PI) / 180, up = this.kind === 'drone' ? (p.z ?? 0) * U + 0.05 : 0.14
    // With less movement on they would have to stand still while a robot drove through them, so they are not there
    if (this.loose) this.loose.root.visible = !this.still
    if (!this.still) for (const k of this.loose?.tick(dt, x, z, a, this.kind === 'dog' ? (p.z ?? 0) * U : 0) ?? []) {
      if (k.by === 'robot') { this.shake = Math.max(this.shake, Math.min(0.28, k.hard * 0.09)); this.ride?.jolt(Math.min(0.25, k.hard * 0.06)); this.fx.burst({ n: 8, at: k.p, spread: 0.08, up: 1.2, out: 0.9, colour: k.dust, life: 0.5, size: 0.022, fall: 4 }) }
      if (k.hard > 0.5) this.onKnock?.(k.hard, k.kind)
    }
    this.cells?.tick(this.time, dt)
    this.route?.tick(this.still ? 0.3 : this.time, this.gates?.next ?? 0, p.x, p.y)
    if (this.route) this.route.mesh.visible = this.mode !== 'film' && this.party <= 0
    const hard = (p.sliding && (p.slip ?? 0) > 5) || (p.slip ?? 0) > 13 || (dt > 0 && this.acc < -140 && Math.abs(p.v) > 15)
    this.marks?.lay(x, z, a, busy && hard)
    if (this.reach) { this.reach.visible = !!p.power; this.reach.position.set(x, 0.02, z) }
    if (this.still || !busy) return
    if (p.power && !this.lastPower) this.fx.burst({ n: 22, at: [x + Math.sin(a) * 0.3, up, z + Math.cos(a) * 0.3], spread: 0.16, up: 0.5, out: 1.1, colour: ['#7fe3ff', '#ffffff'], life: 0.35, size: 0.04, fall: 0.4 })
    this.lastPower = !!p.power
    if ((this.spill += dt) < (this.level === 'high' ? 0.022 : 0.045)) return
    this.spill = 0
    const back: [number, number] = [Math.sin(a) * 1.6, Math.cos(a) * 1.6]
    if (p.power && this.kind !== 'arm') for (const e of this.kind === 'drone' ? [-0.28, 0.28] : [-0.12, 0.12]) this.fx.burst({ n: 2, at: [x + Math.sin(a) * 0.3 + Math.cos(a) * e, up, z + Math.cos(a) * 0.3 - Math.sin(a) * e], spread: 0.04, up: 0.12, out: 0.1, dir: back, colour: ['#7fe3ff', '#d9f7ff'], life: 0.26, size: 0.045, fall: 0 })
    if (hard && this.kind !== 'drone') this.fx.burst({ n: 2, at: [x + Math.sin(a) * 0.24, 0.05, z + Math.cos(a) * 0.24], spread: 0.4, up: 0.35, out: 0.35, colour: this.site.wet ? '#dfe9ee' : this.site.kind === 'garden' ? ['#8aa35f', '#6b5b43'] : '#d5d8da', life: 0.6, size: 0.1, fall: 0, grow: 0.4 })
    if (this.site.wet && Math.abs(p.v) > 18 && this.kind !== 'drone') this.fx.burst({ n: 2, at: [x + Math.sin(a) * 0.22, 0.05, z + Math.cos(a) * 0.22], spread: 0.36, up: 0.75, out: 0.3, dir: [back[0] * 0.4, back[1] * 0.4], colour: '#e6eff4', life: 0.4, size: 0.03, fall: 3.5 })
  }
  private acc = 0
  private even = false
  private stoop = 0
  private turned = 0
  private w = 0
  /** Legs, rotors, arms and passers-by. */
  /** Told when a foot comes down, 0 to 1 for how heavy it is. */
  onStep?: (heavy: number) => void
  private footfall(x: number, z: number, v: number) {
    const dog = this.kind === 'dog', g = this.site.kind, D = DIRT[g]
    this.onStep?.(dog ? 0.25 : this.kind === 'worker' ? 0.95 : 0.6)
    if (this.still || this.level === 'low') return
    if (this.kind === 'worker' && (this.mode === 'chase' || this.mode === 'film')) this.shake = Math.max(this.shake, 0.16)
    if (this.site.wet) this.fx.burst({ n: dog ? 4 : 9, at: [x, 0.03, z], spread: 0.1, up: 0.9, out: 0.55, colour: '#e6eff4', life: 0.32, size: 0.02, fall: 5 })
    else if (D) this.fx.burst({ n: dog ? 2 : 5, at: [x, 0.02, z], spread: 0.1, up: 0.25, out: 0.3 + v * 0.12, colour: D[0], life: 0.55, size: 0.05, fall: 0.15, grow: 0.16 })
  }
  /** The ground ends up on the robot, a little with every metre. It starts each run clean. */
  private soil(dt: number, busy: boolean) {
    const D = DIRT[this.site.kind], wet = !!this.site.wet
    if (!D && !wet) return
    if (busy && this.kind !== 'drone' && this.kind !== 'arm') soil.soilK.value = Math.min(wet ? 1 : D![1], soil.soilK.value + (Math.abs(this.pose.v) * dt * (wet ? 0.004 : D![2])) / 1)
    soil.soilH.value = STAND[this.kind] * (this.kind === 'worker' || this.kind === 'humanoid' ? 0.5 : 1)
    soil.soilW.value = wet ? 0.85 : 0
    soil.soilC.value.set(wet ? '#4a4844' : D![0])
  }
  private act(dt: number, busy: boolean) {
    const p = this.pose, s = this.site
    this.w = dt ? (busy ? (p.h - this.turned) / dt : 0) : this.w
    this.turned = p.h
    this.stoop = p.stoop ?? 0
    /** Height of the ground at a point given from a robot, which only the dog can stand on. */
    const under = (q: { x: number; y: number; h: number }) => {
      const a = (q.h * Math.PI) / 180, sin = Math.sin(a), cos = Math.cos(a)
      return (x: number, z: number) => {
        if (this.kind !== 'dog') return 0
        const gx = q.x + (x * cos - z * sin) / U, gy = q.y + (x * sin + z * cos) / U
        let top = 0
        for (const o of s.obstacles) if (o.under === undefined && gx > o.x && gx < o.x + o.w && gy > o.y && gy < o.y + o.h && o.tall <= 22) top = Math.max(top, o.tall)
        return top * U
      }
    }
    const t = this.still ? 0 : this.time, d = Math.max(dt, 0.0001), at = (q: { x: number; y: number; h: number }): [number, number, number] => [this.px(q.x), this.pz(q.y), (-q.h * Math.PI) / 180]
    this.robot.tick?.({ dt: d, t, busy, v: busy ? p.v : 0, w: this.w, z: p.z ?? 0, reach: p.reach ?? 45, stance: p.stance ?? 'walk', hold: p.hold ?? 0, held: this.stoop, at: at(p), ground: under(p), land: (fx, fz, v) => this.footfall(fx, fz, v) })
    this.soil(dt, busy)
    // A rival walks, flies and rolls as well as the robot it is a picture of
    if (this.kind !== 'arm') for (const g of this.ghosts) {
      if (!g.root.visible || !g.now) { g.was = null; continue }
      // It moves in steps of a fiftieth of a second, so it is eased from one to the next
      const l = g.was ?? g.now, far = Math.hypot(g.now.x - l.x, g.now.y - l.y) > 14, k = far || this.still ? 1 : 1 - Math.exp(-d * 22), mix = (u: number, v: number) => u + (v - u) * k
      const q = { x: mix(l.x, g.now.x), y: mix(l.y, g.now.y), h: mix(l.h, g.now.h), z: mix(l.z, g.now.z) }
      g.root.position.set(this.px(q.x), 0.001 + (this.kind === 'drone' ? q.z * U : 0), this.pz(q.y))
      g.root.rotation.y = (-q.h * Math.PI) / 180
      const a = (q.h * Math.PI) / 180, m = (q.x - l.x) * Math.sin(a) - (q.y - l.y) * Math.cos(a), turn = q.h - l.h, jump = far
      g.was = q
      if (!jump) g.model.wheels.forEach((w, i) => (w.rotation.x -= (m * U + ((i % 2 ? -1 : 1) * turn * Math.PI * 0.206) / 180) / WHEEL))
      g.model.tick?.({ dt: d, t, busy: true, v: jump ? 0 : m / d, w: jump ? 0 : turn / d, z: q.z, reach: 45, stance: 'walk', hold: 0, held: 0, at: at(q), ground: under(q) })
    }
    this.walkers.forEach((f, i) => { const o = this.solids[i]; if (f && o) f(dt, this.px(o.x + o.w / 2), this.pz(o.y + o.h / 2)) })
  }
  /** If the last 40 frames were slow, draw fewer pixels first, then ask for a simpler scene. */
  private watchSpeed(ms: number) {
    if (ms > 400) return
    this.times.push(ms)
    if (this.times.length < 40) return
    const mid = [...this.times].sort((a, b) => a - b)[20]
    this.times = []
    if (mid < 30) return
    // The dearest things go first: reflections, then shading in corners, then the lens
    if (this.mirror) { this.mirror.dispose(); this.mirror = null } else if (this.lens?.corners) this.lens.corners = false
    else if (this.lens) { this.lens.dispose(); this.lens = null }
    else if (this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio * 0.75)
      this.renderer.setPixelRatio(this.ratio)
      const c = this.renderer.domElement
      this.resize(c.clientWidth, c.clientHeight)
    } else if (this.level !== 'low') this.onSlow?.(this.level === 'high' ? 'mid' : 'low')
    else if (this.ratio > 0.7) {
      this.ratio = 0.7
      this.renderer.setPixelRatio(this.ratio)
      const c = this.renderer.domElement
      this.resize(c.clientWidth, c.clientHeight)
    }
  }
  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof T.SkinnedMesh) o.skeleton.dispose()
      if (o instanceof T.InstancedMesh) o.dispose()
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        for (const m of [o.material].flat() as (T.Material & { map?: T.Texture | null })[]) {
          m.map?.dispose()
          m.dispose()
        }
      }
    })
    soil.soilK.value = 0
    this.fx.dispose()
    this.over = true; this.deaf()
    this.robot.dispose()
    this.env?.dispose()
    this.lens?.dispose()
    this.mirror?.dispose()
    this.renderer.dispose()
  }
}

import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Colour, Site } from '../../engine/types.ts'
import { rng, hashText } from '../../engine/maths.ts'
import { makeRobot, type RobotModel } from './robot.ts'

// Draws a site and the robot in 3D. The simulator knows nothing about this file, and this file
// decides nothing about what the robot does. Built to stay quick on a cheap tablet: each site is
// merged into a handful of meshes, the scenery's shadows are worked out once, and detail drops
// by itself when frames come late.

/** One scene unit is 27 cm. */
export const U = 1 / 27
export type Level = 'high' | 'mid' | 'low'
export type Pose = { x: number; y: number; h: number; d: number; v: number; light: string; screen: string }
export type CameraMode = 'site' | 'follow' | 'top'

export const FLOOR: Record<Colour, string> = { red: '#c8493e', green: '#4f8a44', blue: '#2f7fd6', yellow: '#eab23d', white: '#e4e6ea', black: '#262a33', grey: '#3c4658' }

export function webglWorks() {
  try {
    const c = document.createElement('canvas')
    return !!c.getContext('webgl2')
  } catch {
    return false
  }
}
/** A sensible first guess. The frame timer below corrects it. */
export function guessLevel(): Level {
  const n = navigator as Navigator & { deviceMemory?: number }
  if ((n.deviceMemory ?? 8) <= 2) return 'low'
  if ((n.deviceMemory ?? 8) <= 4 || (n.hardwareConcurrency ?? 8) <= 4) return 'mid'
  return 'high'
}

type MatKey = string
class Batch {
  geos = new Map<MatKey, T.BufferGeometry[]>()
  put(m: MatKey, g: T.BufferGeometry) {
    const n = g.index ? g.toNonIndexed() : g
    n.deleteAttribute('uv')
    const l = this.geos.get(m)
    if (l) l.push(n)
    else this.geos.set(m, [n])
  }
  box(m: MatKey, w: number, h: number, d: number, x: number, y: number, z: number, rot = 0, r = 0) {
    const g: T.BufferGeometry = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d)
    if (rot) g.rotateY(rot)
    this.put(m, g.translate(x, y, z))
  }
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
      g.fillStyle = i % 2 ? '#457a3b' : '#4f8743'
      g.fillRect(i * 10 * px, y * px, 10 * px + 1, h * px)
    }
    speckle(x, y, w, h, (w * h) / (low ? 2 : 0.8), 0.16, 3)
    g.restore()
  }
  const base = site.kind === 'garden' && site.floor === 'white' ? '#c9c2b4' : FLOOR[site.floor]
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
  if (site.kind === 'track') {
    for (let i = 0; i <= site.w; i += 10) {
      g.fillStyle = i % 50 ? 'rgba(190,215,235,.12)' : 'rgba(190,215,235,.32)'
      g.fillRect(i * px - 0.5, 0, 1.4, c.height)
      g.fillRect(0, i * px - 0.5, c.width, 1.4)
    }
    g.fillStyle = 'rgba(205,225,240,.75)'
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
      g.fillStyle = z.role === 'paving' ? '#e5dfd2' : FLOOR[z.colour]
      g.fillRect(z.x * px, z.y * px, z.w * px, z.h * px)
      speckle(z.x, z.y, z.w, z.h, z.w * z.h * 0.6, 0.08)
    }
    if (!isBay || !z.label) continue
    const thin = Math.min(z.w, z.h) < 8
    if (!thin) {
      g.fillStyle = z.colour && z.colour !== 'white' ? 'rgba(10,18,32,.16)' : 'rgba(84,195,197,.13)'
      g.fillRect(z.x * px, z.y * px, z.w * px, z.h * px)
      g.strokeStyle = z.role === 'goal' ? '#ffffff' : 'rgba(255,255,255,.75)'
      g.lineWidth = px * 0.7
      if (z.role === 'mark') g.setLineDash([px * 2, px * 1.4])
      g.strokeRect((z.x + 0.7) * px, (z.y + 0.7) * px, (z.w - 1.4) * px, (z.h - 1.4) * px)
      g.setLineDash([])
      const size = Math.min(z.h * 0.42, (z.w * 1.45) / Math.max(2, z.label.length))
      g.fillStyle = z.colour === 'yellow' ? '#17233a' : '#fff'
      g.font = `700 ${size * px}px Inter Variable, sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(z.label, (z.x + z.w / 2) * px, (z.y + z.h / 2) * px)
      g.textAlign = 'left'
      g.textBaseline = 'alphabetic'
    }
  }
  // Start box
  const s = site.start
  g.save()
  g.translate(s.x * px, s.y * px)
  g.rotate((s.h * Math.PI) / 180)
  g.strokeStyle = 'rgba(245,150,136,.95)'
  g.lineWidth = px * 0.6
  g.strokeRect(-9.5 * px, -10 * px, 19 * px, 20 * px)
  g.restore()
  return c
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
  private trailLast: [number, number] | null = null
  private cut: { tex: T.CanvasTexture; g: CanvasRenderingContext2D; img: ImageData } | null = null
  private ghosts: { root: T.Object3D; model: RobotModel }[] = []
  private times: number[] = []
  private lastT = 0
  private env: T.WebGLRenderTarget | null = null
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
    r.toneMapping = T.ACESFilmicToneMapping
    r.toneMappingExposure = 1.08
    this.ratio = Math.min(devicePixelRatio, level === 'high' ? 2 : level === 'mid' ? 1.4 : 1)
    r.setPixelRatio(this.ratio)
    const dark = !!site.dark
    if (!low) {
      const pm = new T.PMREMGenerator(r)
      this.env = pm.fromScene(new RoomEnvironment(), 0.04)
      this.scene.environment = this.env.texture
      this.scene.environmentIntensity = dark ? 0.2 : site.kind === 'garden' ? 0.5 : 0.34
      pm.dispose()
    } else this.scene.add(new T.HemisphereLight(site.kind === 'garden' ? '#dfeaff' : '#aebbd6', '#3a3f4c', dark ? 0.7 : site.kind === 'garden' ? 2 : 2.4))
    this.build(low)
    this.robot = makeRobot(low)
    this.robot.root.traverse((o) => (o.castShadow = false))
    this.robot.setFinish(opt.finish ?? '#f0806f')
    this.robot.setExtra(opt.part ?? 'none')
    this.scene.add(this.robot.root)
    this.blob = this.makeBlob()
    ;[this.beam, this.beamMat] = this.makeBeam()
    this.trailPos = new Float32Array(3 * 2 * 6000)
    const tg = new T.BufferGeometry()
    tg.setAttribute('position', new T.BufferAttribute(this.trailPos, 3).setUsage(T.DynamicDrawUsage))
    const idx: number[] = []
    for (let i = 0; i < 5999; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    tg.setIndex(idx)
    this.trail = new T.Mesh(tg, new T.MeshBasicMaterial({ color: opt.finish ?? '#f59688', side: T.DoubleSide, transparent: true, opacity: 0.85 }))
    this.trail.frustumCulled = false
    this.scene.add(this.trail)
    if (dark) {
      this.head = new T.SpotLight('#dff4ff', site.kind === 'garden' ? 34 : 46, 7, 0.62, 0.7, 1.4)
      this.scene.add(this.head, this.head.target)
    }
    const s = site.start
    this.pose = { x: s.x, y: s.y, h: s.h, d: 200, v: 0, light: '', screen: '' }
    this.reset()
    r.shadowMap.needsUpdate = true
  }

  // ---------- scenery ----------
  private px = (x: number) => (x - this.site.w / 2) * U
  private pz = (y: number) => (y - this.site.h / 2) * U

  private build(low: boolean) {
    const s = this.site, W = s.w * U, H = s.h * U
    const dark = !!s.dark
    const R = rng(hashText(s.kind))
    const b = new Batch()
    const mats: Record<string, [string, number, number?, object?]> = {
      steel: ['#34549c', 0.45, 0.4], beam: ['#e0705f', 0.5, 0.2], deck: ['#566175', 0.6, 0.3], card0: ['#b58a5c', 0.9], card1: ['#c39a6b', 0.9], card2: ['#a67c50', 0.9], tub: ['#2f8f92', 0.5],
      tape: ['#d9c3a0', 0.8], wall: [dark ? '#6d6660' : '#8a93a5', 0.95], cap: [dark ? '#a59a90' : '#b9c1cf', 0.9], rubA: ['#7f7a76', 1], rubB: ['#8d5446', 1], rubC: ['#5c5f66', 1], wood: ['#a97f4e', 0.9],
      hedge: ['#2f5a36', 1], hedge2: ['#3c6e42', 1], pot: ['#b9674a', 0.9], coping: ['#ece6da', 0.8], frame: ['#dfe4ea', 0.5], cushion: ['#2f8f92', 0.8], fence: ['#8f7455', 0.9], fence2: ['#7d6449', 0.9], stripeB: ['#1b222e', 0.7], stripeY: ['#f3b541', 0.7], slab: ['#1a2334', 0.8], edge: ['#54c3c5', 0.5], trunk: ['#5e4a38', 1],
    }
    const bg = s.kind === 'garden' ? (dark ? '#0b1420' : '#aebfcd') : dark ? '#080b12' : '#0f1725'
    this.scene.background = new T.Color(bg)
    this.scene.fog = new T.Fog(bg, 13, 28)

    // Ground around the site, then the site's own floor
    const ground = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), this.mat(low, s.kind === 'garden' ? (dark ? '#26332b' : '#a59c8d') : dark ? '#14171e' : '#1a2332', 0.95))
    ground.position.y = s.walled ? -0.002 : s.kind === 'garden' ? -0.004 : -0.5
    ground.receiveShadow = true
    this.scene.add(ground)
    const tex = new T.CanvasTexture(floorCanvas(s, low))
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = low ? 2 : 8
    const fm = this.mat(low, '#ffffff', s.kind === 'garden' ? 1 : 0.55, 0.02, { map: tex })
    const floor = new T.Mesh(new T.PlaneGeometry(W, H).rotateX(-Math.PI / 2), fm)
    floor.receiveShadow = true
    floor.position.y = 0.002
    this.scene.add(floor)
    if (s.kind === 'track') {
      b.box('slab', W + 0.12, 0.14, H + 0.12, 0, -0.072, 0)
      for (const [w, d, x, z] of [[W + 0.14, 0.03, 0, H / 2 + 0.06], [W + 0.14, 0.03, 0, -H / 2 - 0.06], [0.03, H + 0.14, W / 2 + 0.06, 0], [0.03, H + 0.14, -W / 2 - 0.06, 0]] as const) b.box('edge', w, 0.02, d, x, -0.01, z)
    }

    if (s.kind === 'garden') {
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
      const water = s.zones.find((z) => z.role === 'water')
      if (water) {
        const [x, z, w, d] = [this.px(water.x + water.w / 2), this.pz(water.y + water.h / 2), water.w * U, water.h * U]
        const wm = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), this.mat(low, '#1f9ab5', 0.06, 0.1, { emissive: '#0e6a80', emissiveIntensity: 0.4 }))
        wm.position.set(x, 0.012, z)
        this.scene.add(wm)
        const e = 0.05
        for (const [ww, dd, xx, zz] of [[w + e * 2, e, x, z - d / 2 - e / 2], [w + e * 2, e, x, z + d / 2 + e / 2], [e, d, x - w / 2 - e / 2, z], [e, d, x + w / 2 + e / 2, z]] as const) b.box('coping', ww, 0.045, dd, xx, 0.022, zz)
      }
      if (!s.walled) {
        // Fence along the back and part of one side, with planting in front of it
        const n = 14
        for (let i = 0; i < n; i++) b.box(i % 2 ? 'fence' : 'fence2', (W + 1.6) / n - 0.015, 0.85, 0.05, -W / 2 - 0.8 + ((i + 0.5) * (W + 1.6)) / n, 0.42, -H / 2 - 0.75)
        for (let i = 0; i < 9; i++) b.box(i % 2 ? 'hedge' : 'hedge2', 0.5, 0.34 + R() * 0.16, 0.34, -W / 2 - 0.55 + i * 0.6, 0.18, -H / 2 - 0.42, R() * 0.2, 0.06)
        for (let i = 0; i < 5; i++) b.box(i % 2 ? 'hedge2' : 'hedge', 0.34, 0.3 + R() * 0.1, 0.5, -W / 2 - 0.45, 0.16, -H / 2 + 0.2 + i * 0.62, R() * 0.2, 0.06)
      }
    }
    if (s.walled) {
      // Outer walls face inwards only, so the camera can always see in
      const h = (s.kind === 'warehouse' && !dark ? 2 : 0.6)
      const wm = this.mat(low, s.kind === 'garden' ? '#2c5233' : dark ? '#4d4a49' : '#25314a', 0.95)
      const plane = (w: number, x: number, z: number, r: number) => {
        const m = new T.Mesh(new T.PlaneGeometry(w, h), wm)
        m.position.set(x, h / 2, z)
        m.rotation.y = r
        m.receiveShadow = true
        this.scene.add(m)
      }
      plane(W, 0, -H / 2, 0)
      plane(W, 0, H / 2, Math.PI)
      plane(H, -W / 2, 0, Math.PI / 2)
      plane(H, W / 2, 0, -Math.PI / 2)
      if (s.kind === 'warehouse' && !dark) {
        b.box('beam', W, 0.06, 0.02, 0, 0.42, -H / 2 + 0.012)
        for (const x of [-0.32, 0.32]) {
          b.box('deck', W * 0.16, 1.15, 0.03, W * x, 0.58, -H / 2 + 0.02)
          for (let i = 0; i < 6; i++) b.box('steel', W * 0.16, 0.02, 0.035, W * x, 0.12 + i * 0.19, -H / 2 + 0.025)
        }
      }
    }

    for (const o of s.obstacles) {
      const w = o.w * U, d = o.h * U, h = o.tall * U, x = this.px(o.x + o.w / 2), z = this.pz(o.y + o.h / 2)
      if (o.kind === 'rack') this.rack(b, x, z, w, d, h, R)
      else if (o.kind === 'crate') {
        b.box(`card${Math.floor(R() * 3)}`, w, h, d, x, h / 2, z, 0, 0.02)
        b.box('tape', w * 0.12, 0.004, d * 0.98, x, h + 0.001, z)
      } else if (o.kind === 'dock') {
        b.box('slab', w, h, d, x, h / 2, z)
        for (let i = 0; i < 8; i++) b.box(i % 2 ? 'stripeB' : 'stripeY', 0.012, h * 0.4, d / 8, x - w / 2 - 0.004, h * 0.45, z - d / 2 + ((i + 0.5) * d) / 8)
      } else if (o.kind === 'wall' || o.kind === 'hedge') {
        if (o.kind === 'hedge') {
          const nx = Math.max(1, Math.round(w / 0.45)), nz = Math.max(1, Math.round(d / 0.45))
          for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.box((i + j) % 2 ? 'hedge' : 'hedge2', w / nx, h * (0.9 + R() * 0.2), d / nz, x - w / 2 + ((i + 0.5) * w) / nx, h / 2, z - d / 2 + ((j + 0.5) * d) / nz, 0, 0.05)
        } else {
          b.box('wall', w, h, d, x, h / 2, z)
          b.box('cap', w, 0.012, d, x, h + 0.004, z)
          if (w > 1.4 && d > 1.4) {
            // Fallen masonry on top of the big blocks, so they read as a damaged building
            for (let i = 0; i < 12; i++) b.box(['rubA', 'rubB', 'rubC'][i % 3], 0.1 + R() * 0.32, 0.06 + R() * 0.16, 0.1 + R() * 0.24, x + (R() - 0.5) * w * 0.8, h + 0.06, z + (R() - 0.5) * d * 0.8, R() * 3)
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
    for (const [k, l] of b.geos) {
      const [c, ro, me = 0, x = {}] = mats[k]
      const m = new T.Mesh(mergeGeometries(l), this.mat(low, c, ro, me, x))
      m.castShadow = m.receiveShadow = true
      this.scene.add(m)
      l.forEach((g) => g.dispose())
    }

    // Light
    const sun = new T.DirectionalLight(s.kind === 'garden' && !dark ? '#ffe6c4' : dark ? '#8fa6d8' : '#dfe9ff', dark ? 0.8 : s.kind === 'garden' ? 3 : 2.2)
    sun.position.set(-4, 8, 4)
    sun.castShadow = true
    sun.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048)
    const k = Math.max(W, H) * 0.75
    Object.assign(sun.shadow.camera, { left: -k, right: k, top: k, bottom: -k, near: 1, far: 22 })
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.02
    this.scene.add(sun)
    if (s.kind === 'warehouse' && !dark && !low) for (const x of [-0.3, 0.3]) {
      const p = new T.PointLight('#ffd9a0', 7, 7)
      p.position.set(W * x, 2.6, -H * 0.2)
      this.scene.add(p)
    }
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
          b.box(R() > 0.74 ? 'tub' : `card${Math.floor(R() * 3)}`, bw * (0.36 + R() * 0.08), bh, dd * 0.74, x - w / 2 + bw * (0.25 + i * 0.5), y + 0.032 + bh / 2, zz + (R() - 0.5) * 0.04)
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
    const m = new T.Mesh(new T.PlaneGeometry(0.92, 0.96).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false }))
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
    const m = new T.MeshBasicMaterial({ color: '#54e0e2', transparent: true, opacity: 0.24, side: T.DoubleSide, depthWrite: false })
    g.add(new T.Mesh(new T.ShapeGeometry(sh).rotateX(-Math.PI / 2), m))
    const line = new T.MeshBasicMaterial({ color: '#8ff2f4', transparent: true, opacity: 0.85, depthWrite: false })
    for (const u of [0.4, 0.7, 1]) g.add(new T.Mesh(new T.RingGeometry(u - 0.012, u, 14, 1, Math.PI / 2 - f, f * 2).rotateX(-Math.PI / 2), line))
    this.scene.add(g)
    return [g, m]
  }

  // ---------- each frame ----------
  setPose(p: Pose) {
    const m = ((p.x - this.pose.x) * Math.sin((p.h * Math.PI) / 180) - (p.y - this.pose.y) * Math.cos((p.h * Math.PI) / 180)) * U
    const turn = ((p.h - this.pose.h) * Math.PI) / 180
    if (Math.abs(m) < 1) this.robot.wheels.forEach((w, i) => (w.rotation.x -= (m + (i ? -1 : 1) * turn * 0.225) / 0.131))
    this.pose = p
    const x = this.px(p.x), z = this.pz(p.y), a = (-p.h * Math.PI) / 180
    this.robot.root.position.set(x, 0, z)
    this.robot.root.rotation.y = a
    this.robot.setLight(p.light)
    this.robot.setScreen(p.screen)
    this.blob.position.set(x + 0.05, 0.009, z - 0.03)
    this.blob.rotation.y = a
    const len = Math.min(p.d, 70) * U
    this.beam.position.set(x - Math.sin(a) * 0.29, 0.03, z - Math.cos(a) * 0.29)
    this.beam.rotation.y = a
    this.beam.scale.set(len, 1, len)
    this.beam.visible = len > 0.05 && this.robot.parts.distance.visible
    this.beamMat.color.set(p.d < 15 ? '#f59688' : '#54e0e2')
    if (this.head) {
      this.head.position.set(x + Math.sin(a) * 0.1, 0.42, z + Math.cos(a) * 0.1)
      this.head.target.position.set(x - Math.sin(a) * 2.2, 0, z - Math.cos(a) * 2.2)
    }
    const last = this.trailLast
    if (!last || Math.hypot(p.x - last[0], p.y - last[1]) > 0.8) {
      if (this.trailN < 6000) {
        const dx = last ? p.x - last[0] : 0, dy = last ? p.y - last[1] : -1, l = Math.hypot(dx, dy) || 1
        const nx = (-dy / l) * 0.6 * U, nz = (dx / l) * 0.6 * U, i = this.trailN * 6
        this.trailPos.set([x + nx, 0.014, z + nz, x - nx, 0.014, z - nz], i)
        this.trailN++
        this.trail.geometry.setDrawRange(0, Math.max(0, this.trailN - 1) * 6)
        ;(this.trail.geometry.attributes.position as T.BufferAttribute).needsUpdate = true
      }
      this.trailLast = [p.x, p.y]
    }
  }
  /** lawn: 2 where the grass has been cut. */
  setCut(lawn: Uint8Array) {
    if (!this.cut) return
    const { img, g, tex } = this.cut
    const w = this.site.w
    for (let i = 0; i < lawn.length; i++) {
      const o = i * 4
      const on = lawn[i] === 2
      const stripe = Math.floor((i % w) / 5) % 2
      img.data[o] = stripe ? 168 : 150
      img.data[o + 1] = stripe ? 214 : 200
      img.data[o + 2] = 112
      img.data[o + 3] = on ? 120 : 0
    }
    g.putImageData(img, 0, 0)
    tex.needsUpdate = true
  }
  reset() {
    const s = this.site.start
    this.trailN = 0
    this.trailLast = null
    this.trail.geometry.setDrawRange(0, 0)
    this.pose = { x: s.x, y: s.y, h: s.h, d: 200, v: 0, light: '', screen: '' }
    this.setPose({ ...this.pose })
    if (this.cut) this.setCut(new Uint8Array(this.site.w * this.site.h))
  }
  /** Pale see-through robots, for racing a classmate's best run. */
  setGhosts(list: { x: number; y: number; h: number }[]) {
    while (this.ghosts.length < list.length) {
      const model = makeRobot(true)
      const m = new T.MeshBasicMaterial({ color: '#9fe9ea', transparent: true, opacity: 0.32, depthWrite: false })
      model.root.traverse((o) => { if (o instanceof T.Mesh) { o.material = m; o.castShadow = false } })
      this.scene.add(model.root)
      this.ghosts.push({ root: model.root, model })
    }
    this.ghosts.forEach((g, i) => {
      g.root.visible = i < list.length
      if (list[i]) {
        g.root.position.set(this.px(list[i].x), 0.001, this.pz(list[i].y))
        g.root.rotation.y = (-list[i].h * Math.PI) / 180
      }
    })
  }
  resize(w: number, h: number) {
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  /** Part of the canvas (0 to 1) hidden by panels at the bottom, so the site is framed above them. */
  inset = 0
  private aim() {
    const s = this.site, W = s.w * U, H = s.h * U
    const asp = this.camera.aspect
    const t = Math.tan(((this.camera.fov / 2) * Math.PI) / 180)
    const tilt = this.mode === 'top' ? 89.5 : s.walled ? 60 : 50
    const a = (tilt * Math.PI) / 180
    const pad = this.mode === 'top' ? 1.06 : 1.1
    const free = 1 - this.inset
    // Far enough back to fit the site's width and its foreshortened depth
    let dist = Math.max((W * pad) / (2 * t * asp) + (H / 2) * Math.cos(a), (H * Math.sin(a) * pad) / (2 * t * free) + (H / 2) * Math.cos(a) * 0.5)
    const rx = this.px(this.pose.x), rz = this.pz(this.pose.y)
    let x = 0, z = 0
    if (this.mode === 'follow') {
      const f = s.w > 120 ? 0.52 : 0.68
      dist = Math.max(dist * f, 3.6)
      const k = s.w > 120 ? 0.75 : 0.5
      x = rx * k
      z = rz * k
    }
    this.lookTo.set(x, 0, z + this.inset * dist * t * (this.mode === 'top' ? 1 : 1 / Math.sin(a)))
    this.eyeTo.set(this.lookTo.x + (this.mode === 'top' ? 0 : dist * Math.cos(a) * 0.17), dist * Math.sin(a), this.lookTo.z + dist * Math.cos(a))
  }
  render(now = performance.now(), busy = false) {
    const dt = Math.min(0.1, (now - this.lastT) / 1000)
    if (busy && this.lastT) this.watchSpeed(now - this.lastT)
    this.lastT = now
    this.aim()
    const k = !this.started || this.still ? 1 : 1 - Math.exp(-dt * 3.2)
    this.eye.lerp(this.eyeTo, k)
    this.look.lerp(this.lookTo, k)
    this.started = true
    this.camera.position.copy(this.eye)
    this.camera.lookAt(this.look)
    this.renderer.render(this.scene, this.camera)
    return this.eye.distanceToSquared(this.eyeTo) > 0.0004
  }
  /** If the last 40 frames were slow, draw fewer pixels first, then ask for a simpler scene. */
  private watchSpeed(ms: number) {
    if (ms > 400) return
    this.times.push(ms)
    if (this.times.length < 40) return
    const mid = [...this.times].sort((a, b) => a - b)[20]
    this.times = []
    if (mid < 30) return
    if (this.ratio > 1) {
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
      if (o instanceof T.Mesh) {
        o.geometry.dispose()
        for (const m of [o.material].flat() as (T.Material & { map?: T.Texture | null })[]) {
          m.map?.dispose()
          m.dispose()
        }
      }
    })
    this.robot.dispose()
    this.env?.dispose()
    this.renderer.dispose()
  }
}

import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { PartId } from '../../content/modules.ts'

// Our own robot: dark chassis, light shell, thick tyres, one coloured stripe. No face.
// Modelled in the units of the Test Lab sketch, where 0.52 is the full width across the wheels (14 cm).

export type Geo = T.BufferGeometry
export const plain = (g: Geo) => {
  const n = g.index ? g.toNonIndexed() : g
  n.deleteAttribute('uv')
  return n
}
export const box = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0) =>
  plain((r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d)).translate(x, y, z))
export const cyl = (r: number, h: number, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', seg = 24) => {
  const g = new T.CylinderGeometry(r, r, h, seg)
  if (axis === 'x') g.rotateZ(Math.PI / 2)
  if (axis === 'z') g.rotateX(Math.PI / 2)
  return plain(g.translate(x, y, z))
}

export type RobotModel = {
  root: T.Group
  parts: Record<PartId, T.Group>
  wheels: T.Group[]
  setFinish(hex: string): void
  setExtra(id: string): void
  setLight(colour: string): void
  setScreen(text: string): void
  dispose(): void
  /** Robots that walk, fly or reach move their own joints every frame. */
  tick?(m: Motion): void
}
export type Motion = {
  dt: number; t: number; busy: boolean
  /** Forward speed in cm/s, and how fast it is turning in degrees a second. */
  v: number; w: number
  z: number; reach: number; stance: string; hold: number; held: number
  /** Height of the ground in scene units at a point given in the robot's own directions. */
  ground(x: number, z: number): number
}
export const LIGHTS: Record<string, string> = { red: '#ff5a4d', green: '#6fe08a', blue: '#5b8cff', yellow: '#ffd35c', teal: '#54e0e2', white: '#ffffff', purple: '#b48bff', orange: '#ffa24d' }

export function makeRobot(low = false): RobotModel {
  const mat = (color: string, roughness: number, metalness = 0, x: object = {}) =>
    low ? new T.MeshLambertMaterial({ color, ...x }) : new T.MeshStandardMaterial({ color, roughness, metalness, ...x })
  const dark = mat('#1b222e', 0.5, 0.3), shell = mat('#f3f5f8', 0.3, 0.02), stripe = mat('#f0806f', 0.4), rubber = mat('#0f1217', 0.9)
  const metal = mat('#9aa4b2', 0.3, low ? 0 : 0.9), lens = mat('#c9fbff', 0.2, 0, { emissive: '#8ff2f4', emissiveIntensity: 1.6 })
  const led = mat('#f3b541', 0.3, 0, { emissive: '#f3b541', emissiveIntensity: 2 })
  const root = new T.Group()
  const parts = Object.fromEntries(['hub', 'motors', 'wheels', 'caster', 'distance', 'colour', 'bumper'].map((k) => [k, new T.Group()])) as Record<PartId, T.Group>
  const add = (g: T.Object3D, m: T.Material, ...geos: Geo[]) => {
    const o = new T.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], m)
    o.castShadow = true
    g.add(o)
    return o
  }
  Object.values(parts).forEach((p) => root.add(p))

  // Chassis is always there; the student adds the rest.
  add(root, dark, box(0.34, 0.09, 0.5, 0, 0.13, 0, 0.03))
  // Hub: shell, stripe, screen
  add(parts.hub, shell, box(0.3, 0.1, 0.4, 0, 0.215, 0.02, 0.035))
  add(parts.hub, stripe, box(0.306, 0.028, 0.404, 0, 0.2, 0.02, 0.012))
  add(parts.hub, dark, box(0.2, 0.03, 0.22, 0, 0.275, 0.04, 0.012))
  add(parts.hub, dark, cyl(0.006, 0.13, 0.11, 0.34, 0.17, 'y', 10))
  add(parts.hub, led, cyl(0.014, 0.026, 0.11, 0.412, 0.17, 'y', 16))
  // Three buttons, the way the pictures show them
  add(parts.hub, mat('#3fc8cc', 0.4), cyl(0.012, 0.01, -0.05, 0.27, -0.125, 'y', 16))
  add(parts.hub, stripe, cyl(0.012, 0.01, 0, 0.27, -0.125, 'y', 16), ...[-1, 1].map((e) => box(0.03, 0.006, 0.12, e * 0.198, 0.287, 0, 0.002)))
  add(parts.hub, mat('#ffc234', 0.4), cyl(0.012, 0.01, 0.05, 0.27, -0.125, 'y', 16))
  const cv = document.createElement('canvas')
  cv.width = 128
  cv.height = 128
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  const screen = new T.Mesh(new T.PlaneGeometry(0.16, 0.16).rotateX(-Math.PI / 2).translate(0, 0.2915, 0.04), new T.MeshBasicMaterial({ map: tex }))
  parts.hub.add(screen)
  // Panel lines, side vents, wheel arches and tail lights
  add(parts.hub, dark, box(0.302, 0.006, 0.006, 0, 0.255, -0.1), ...[0, 1, 2, 3].flatMap((i) => [-1, 1].map((e) => box(0.006, 0.03, 0.014, e * 0.15, 0.232, 0.08 + i * 0.028))))
  add(parts.hub, shell, ...[-1, 1].map((e) => box(0.066, 0.016, 0.15, e * 0.196, 0.276, 0, 0.007)), ...[-1, 1].flatMap((e) => [plain(new T.BoxGeometry(0.066, 0.016, 0.08).rotateX(-0.7).translate(e * 0.196, 0.253, -0.1)), plain(new T.BoxGeometry(0.066, 0.016, 0.08).rotateX(0.7).translate(e * 0.196, 0.253, 0.1))]))
  add(parts.hub, mat('#ff6a5c', 0.3, 0, { emissive: '#ff4a3c', emissiveIntensity: 1.5 }), ...[-1, 1].map((e) => box(0.05, 0.016, 0.01, e * 0.1, 0.215, 0.222)))
  add(parts.hub, metal, ...[-1, 1].flatMap((i) => [-1, 1].map((j) => cyl(0.008, 0.008, i * 0.125, 0.267, 0.02 + j * 0.165, 'y', 8))))
  // Motors sit between the chassis and each wheel
  add(parts.motors, metal, ...[-1, 1].flatMap((i) => [box(0.05, 0.075, 0.13, i * 0.165, 0.13, 0.02, 0.012), cyl(0.02, 0.05, i * 0.19, 0.13, 0.02, 'x', 12)]))
  // Wheels turn about their own axle, which is the middle of the robot
  const wheels = [-1, 1].map((i) => {
    const g = new T.Group()
    g.position.set(i * 0.225, 0.13, 0)
    const tread: Geo[] = [cyl(0.122, 0.076, 0, 0, 0, 'x', 32)]
    for (let k = 0; k < 36; k++) {
      const a = (k / 36) * Math.PI * 2, e = k % 2 ? 1 : -1
      tread.push(plain(new T.BoxGeometry(0.036, 0.02, 0.021).rotateY(e * 0.28).rotateX(-a + Math.PI / 2).translate(e * 0.02, Math.sin(a) * 0.127, Math.cos(a) * 0.127)))
    }
    add(g, rubber, ...tread)
    add(g, stripe, cyl(0.084, 0.079, 0, 0, 0, 'x', 32), cyl(0.024, 0.094, 0, 0, 0, 'x', 20))
    add(g, dark, cyl(0.074, 0.082, 0, 0, 0, 'x', 32))
    add(g, shell, ...[0, 1, 2, 3, 4].map((k) => plain(new RoundedBoxGeometry(0.088, 0.066, 0.024, 1, 0.005).translate(0, 0.037, 0).rotateX((k / 5) * Math.PI * 2))))
    add(g, metal, cyl(0.01, 0.1, 0, 0, 0, 'x', 6), ...[0, 1, 2, 3, 4].map((k) => cyl(0.0055, 0.092, 0, Math.cos((k / 5) * Math.PI * 2) * 0.058, Math.sin((k / 5) * Math.PI * 2) * 0.058, 'x', 8)))
    parts.wheels.add(g)
    return g
  })
  add(parts.caster, metal, cyl(0.045, 0.03, 0, 0.045, 0.2, 'x', 18), box(0.05, 0.05, 0.05, 0, 0.085, 0.2, 0.01))
  add(parts.distance, dark, box(0.26, 0.07, 0.05, 0, 0.185, -0.235, 0.02))
  add(parts.distance, stripe, box(0.274, 0.012, 0.042, 0, 0.226, -0.232, 0.004))
  add(parts.distance, mat('#05070c', 0.08, 0.2), ...[-1, 1].map((e) => cyl(0.031, 0.02, e * 0.075, 0.19, -0.262, 'z')))
  add(parts.distance, lens, ...[-1, 1].map((e) => plain(new T.TorusGeometry(0.021, 0.0038, 8, 28).translate(e * 0.075, 0.19, -0.273))))
  add(parts.distance, metal, ...[-1, 1].map((e) => plain(new T.TorusGeometry(0.033, 0.004, 8, 28).translate(e * 0.075, 0.19, -0.27))), ...[-1, 1].map((e) => cyl(0.008, 0.006, e * 0.075, 0.19, -0.274, 'z', 14)))
  add(parts.colour, dark, box(0.07, 0.06, 0.06, 0, 0.065, -0.225, 0.012))
  add(parts.colour, lens, cyl(0.02, 0.012, 0, 0.032, -0.225))
  add(parts.bumper, stripe, box(0.32, 0.028, 0.022, 0, 0.115, -0.285, 0.01))
  add(parts.bumper, metal, box(0.012, 0.012, 0.05, -0.1, 0.115, -0.26), box(0.012, 0.012, 0.05, 0.1, 0.115, -0.26))

  const extras: Record<string, T.Group> = {}
  const extra = (id: string, f: (g: T.Group) => void) => {
    const g = new T.Group()
    g.visible = false
    f(g)
    root.add(g)
    extras[id] = g
  }
  extra('beacon', (g) => {
    add(g, dark, cyl(0.045, 0.02, 0, 0.3, 0.17))
    add(g, led, cyl(0.034, 0.05, 0, 0.33, 0.17))
  })
  extra('bars', (g) => add(g, metal, ...[-1, 1].flatMap((i) => [cyl(0.01, 0.14, i * 0.13, 0.32, -0.12, 'y', 10), cyl(0.01, 0.14, i * 0.13, 0.32, 0.17, 'y', 10), cyl(0.01, 0.29, i * 0.13, 0.39, 0.025, 'z', 10)]), cyl(0.01, 0.27, 0, 0.39, -0.12, 'x', 10), cyl(0.01, 0.27, 0, 0.39, 0.17, 'x', 10)))
  extra('mast', (g) => {
    add(g, metal, cyl(0.012, 0.22, -0.09, 0.38, 0.16, 'y', 10))
    add(g, dark, box(0.09, 0.05, 0.07, -0.09, 0.5, 0.16, 0.014))
    add(g, lens, cyl(0.016, 0.01, -0.09, 0.5, 0.122, 'z'))
  })

  let shown = '?'
  const model: RobotModel = {
    root, parts, wheels,
    setFinish: (hex) => void stripe.color.set(hex),
    setExtra: (id) => Object.entries(extras).forEach(([k, g]) => (g.visible = k === id)),
    setLight(c) {
      const hex = LIGHTS[c] ?? (c && c !== 'off' ? c : '#f3b541')
      led.color.set(hex)
      led.emissive.set(hex)
      led.emissiveIntensity = c && c !== 'off' ? 4 : 1.2
    },
    setScreen(text) {
      if (text === shown) return
      shown = text
      const g = cv.getContext('2d')!
      g.fillStyle = '#0b1a26'
      g.fillRect(0, 0, 128, 128)
      g.strokeStyle = '#54c3c5'
      g.fillStyle = '#7fe6e8'
      g.lineWidth = 5
      if (text) {
        const s = text.slice(0, 8)
        g.font = `600 ${s.length > 5 ? 26 : s.length > 3 ? 36 : 50}px sans-serif`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(s, 64, 66)
      } else {
        g.beginPath()
        g.moveTo(64, 34)
        g.lineTo(88, 86)
        g.lineTo(64, 74)
        g.lineTo(40, 86)
        g.closePath()
        g.fill()
      }
      g.strokeRect(6, 6, 116, 116)
      tex.needsUpdate = true
    },
    dispose() {
      root.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose() })
      tex.dispose()
    },
  }
  model.setScreen('')
  return model
}

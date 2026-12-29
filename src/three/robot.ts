import * as T from 'three'
import type { PartId } from '../../content/modules.ts'
import { both, box, cyl, kit, loft, mark, onY, ring, rod, slab, slabY, slabZ, wheel, type Kit } from './kit.ts'

// R-01, the all-purpose rover, built from Jordan's drawings (front, side and top elevations). One unit is
// half a metre on the drawing. It is also the robot students put together a part at a time, so each part is its own group.

export type RobotModel = {
  root: T.Group
  parts: Record<PartId, T.Group>
  /** Left and right in turn, front to back. */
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
export const LIGHTS: Record<string, string> = { red: '#ff3b2f', green: '#38e06a', blue: '#3f8cff', yellow: '#ffd035', teal: '#2fe3dc', white: '#ffffff', purple: '#a57bff', orange: '#ff9a2e' }
/** The first finish leaves every robot in the colour it was designed in. */
export const ORIGINAL = '#d8382c'
export const WHEEL = 0.1
export const PARTS: PartId[] = ['hub', 'motors', 'wheels', 'caster', 'distance', 'colour', 'bumper']
export const noParts = () => Object.fromEntries(PARTS.map((p) => [p, new T.Group()])) as Record<PartId, T.Group>

/** Slanted headlamps either side of a camera, the face of all the wheeled units. */
export function lamps(k: Kit, g: T.Object3D, x: number, y: number, z: number, len: number, yaw: number, tilt = 0.3) {
  k.add(g, 'glow', ...both((e) => box(len, len * 0.2, 0.012, e * x, y, 0, 0, 0, e * tilt).translate(-e * x, 0, 0).rotateY(-e * yaw).translate(e * x, 0, z)))
}
export function camera(k: Kit, g: T.Object3D, y: number, z: number, s: number) {
  k.add(g, 'black', slabZ([[-s, s * 0.6], [-s * 0.6, s], [s * 0.6, s], [s, s * 0.6], [s, -s * 0.6], [s * 0.6, -s], [-s * 0.6, -s], [-s, -s * 0.6]].map(([a, b]) => [a, y + b]), z, z + 0.05))
  k.add(g, 'mid', ring(s * 0.62, s * 0.12, 0, y, z - 0.002, 'z', 24))
  k.add(g, 'black', cyl(s * 0.56, 0.02, 0, y, z + 0.002, 'z', 24))
  k.add(g, 'glow', cyl(s * 0.14, 0.006, s * 0.14, y + s * 0.14, z - 0.01, 'z', 12))
}

export function makeRobot(low = false): RobotModel {
  const k = kit(low, ORIGINAL), { add, group, root, m } = k
  const parts = noParts()
  Object.values(parts).forEach((p) => root.add(p))

  // The frame is always there; the student adds the rest.
  add(root, 'dark', slab([[-0.22, 0.1], [0.18, 0.1], [0.25, 0.15], [0.25, 0.2], [-0.25, 0.2], [-0.27, 0.15]], -0.12, 0.12, 0.02))
  add(root, 'black', slab([[-0.14, 0.075], [0.12, 0.075], [0.16, 0.11], [-0.18, 0.11]], -0.08, 0.08), box(0.2, 0.02, 0.06, 0, 0.2, -0.1), box(0.2, 0.02, 0.06, 0, 0.2, 0.1))

  // Upper body
  const hub = parts.hub
  add(hub, 'shell', slab([[-0.29, 0.258], [-0.12, 0.318], [0.07, 0.325], [0.27, 0.29], [0.3, 0.25], [0.27, 0.205], [-0.22, 0.205]], -0.135, 0.135, 0.032))
  add(hub, 'shell', ...both((e) => [slab([[-0.265, 0.252], [-0.16, 0.285], [-0.075, 0.25], [-0.115, 0.185], [-0.24, 0.19]], e * 0.1, e * 0.182, 0.014), slab([[-0.05, 0.285], [0.25, 0.288], [0.3, 0.25], [0.12, 0.245], [-0.02, 0.25]], e * 0.1, e * 0.176, 0.012)]))
  add(hub, 'dark', ...both((e) => [slab([[-0.24, 0.27], [-0.12, 0.332], [-0.05, 0.334], [-0.01, 0.305], [-0.2, 0.25]], e * 0.092, e * 0.146, 0.012), slab([[-0.08, 0.255], [0.28, 0.25], [0.24, 0.16], [-0.05, 0.15]], e * 0.1, e * 0.162, 0.014), slab([[0.02, 0.31], [0.17, 0.302], [0.2, 0.28], [0.0, 0.285]], e * 0.1, e * 0.14, 0.008)]))
  add(hub, 'accent', ...both((e) => [slab([[0.04, 0.19], [0.085, 0.236], [0.125, 0.22], [0.085, 0.178]], e * 0.15, e * 0.17, 0.004), slab([[0.085, 0.236], [0.25, 0.24], [0.245, 0.214], [0.11, 0.214]], e * 0.15, e * 0.17, 0.004)]))
  add(hub, 'black', ...both((e) => [0, 1, 2].map((i) => box(0.004, 0.006, 0.04, e * 0.141, 0.292 - i * 0.004, 0.06 + i * 0.045))))
  add(hub, 'mid', ...both((e) => [[-0.23, 0.23], [-0.13, 0.215]].map(([z, y]) => cyl(0.006, 0.004, e * 0.184, y, z, 'x', 8))))
  // Access panel on the bonnet, with the unit mark
  const tilt = -0.34
  add(hub, 'dark', slab([[-0.27, 0.262], [-0.13, 0.312], [-0.12, 0.3], [-0.26, 0.25]], -0.078, 0.078, 0.004).translate(0, 0.008, 0))
  add(hub, 'white', ...mark(0.062, (g) => onY(0, 0.2985, -0.2, tilt)(g)))
  // Roof handle
  add(hub, 'black', ...both((e) => [rod([e * 0.07, 0.31, 0.065], [e * 0.06, 0.36, 0.095], 0.01, 6), rod([e * 0.06, 0.36, 0.095], [e * 0.06, 0.352, 0.2], 0.01, 6), rod([e * 0.06, 0.352, 0.2], [e * 0.07, 0.29, 0.235], 0.01, 6)]), rod([-0.064, 0.36, 0.095], [0.064, 0.36, 0.095], 0.011, 6), rod([-0.064, 0.352, 0.2], [0.064, 0.352, 0.2], 0.011, 6))
  // Tail lights and aerial
  add(hub, 'accent', ...both((e) => box(0.05, 0.014, 0.008, e * 0.08, 0.25, 0.292)))
  add(hub, 'dark', cyl(0.016, 0.03, 0.125, 0.29, 0.235, 'y', 8), cyl(0.008, 0.2, 0.125, 0.395, 0.235, 'y', 10))
  add(hub, 'led', cyl(0.013, 0.036, 0.125, 0.512, 0.235, 'y', 12, 0.01))
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  add(hub, 'black', slabY([[-0.075, -0.095], [0.075, -0.095], [0.085, -0.085], [0.085, 0.04], [-0.085, 0.04], [-0.085, -0.085]], 0.31, 0.333, 0.006))
  const screen = new T.Mesh(new T.PlaneGeometry(0.125, 0.125).rotateX(-Math.PI / 2).translate(0, 0.3345, -0.028), new T.MeshBasicMaterial({ map: tex }))
  hub.add(screen)

  // Motors sit in the ends of the suspension arms
  add(parts.motors, 'mid', ...both((e) => [-1, 1].flatMap((f) => [rod([e * 0.08, 0.17, f * 0.12], [e * 0.15, 0.105, f * 0.2], 0.016, 6), rod([e * 0.09, 0.12, f * 0.13], [e * 0.15, 0.09, f * 0.205], 0.011, 6)])))
  add(parts.motors, 'metal', ...both((e) => [-1, 1].map((f) => cyl(0.03, 0.05, e * 0.148, WHEEL, f * 0.212, 'x', 12))))

  // The front pair drive. The back pair roll freely.
  const wheels = [-1, 1].flatMap((f) => ([-1, 1] as const).map((e) => {
    const g = group(f < 0 ? parts.wheels : parts.caster, e * 0.206, WHEEL, f * 0.212)
    wheel(k, g, WHEEL, 0.088, e, 'accent')
    return g
  }))

  const d = parts.distance
  add(d, 'dark', ...both((e) => slabY([[e * 0.04, -0.33], [e * 0.1, -0.322], [e * 0.175, -0.258], [e * 0.175, -0.2], [e * 0.04, -0.2]], 0.168, 0.262, 0.014)), slabY([[-0.06, -0.325], [0.06, -0.325], [0.06, -0.2], [-0.06, -0.2]], 0.16, 0.245, 0.012))
  lamps(k, d, 0.125, 0.222, -0.302, 0.085, 0.74)
  camera(k, d, 0.2, -0.345, 0.036)

  add(parts.colour, 'black', slabY([[-0.035, -0.27], [0.035, -0.27], [0.035, -0.2], [-0.035, -0.2]], 0.05, 0.1))
  add(parts.colour, 'glow', cyl(0.018, 0.008, 0, 0.047, -0.235, 'y', 16))
  add(parts.bumper, 'black', slabY([[-0.1, -0.35], [0.1, -0.35], [0.15, -0.3], [0.15, -0.28], [-0.15, -0.28], [-0.15, -0.3]], 0.108, 0.142, 0.008))
  add(parts.bumper, 'mid', ...both((e) => rod([e * 0.07, 0.125, -0.29], [e * 0.07, 0.14, -0.2], 0.01, 6)))
  add(parts.bumper, 'accent', box(0.1, 0.01, 0.005, 0, 0.125, -0.351))

  const extras: Record<string, T.Group> = {}
  const extra = (id: string, f: (g: T.Group) => void) => { const g = group(root); g.visible = false; f(g); extras[id] = g }
  extra('beacon', (g) => { add(g, 'dark', cyl(0.03, 0.02, -0.12, 0.31, 0.2, 'y', 16)); add(g, 'led', cyl(0.024, 0.035, -0.12, 0.335, 0.2, 'y', 16, 0.018)) })
  extra('bars', (g) => add(g, 'black', ...both((e) => [rod([e * 0.14, 0.29, -0.13], [e * 0.12, 0.42, -0.05], 0.011, 8), rod([e * 0.12, 0.42, -0.05], [e * 0.12, 0.42, 0.14], 0.011, 8), rod([e * 0.12, 0.42, 0.14], [e * 0.14, 0.28, 0.24], 0.011, 8)]), rod([-0.12, 0.42, -0.05], [0.12, 0.42, -0.05], 0.011, 8), rod([-0.12, 0.42, 0.14], [0.12, 0.42, 0.14], 0.011, 8)))
  extra('mast', (g) => { add(g, 'metal', cyl(0.01, 0.18, -0.1, 0.39, 0.2, 'y', 10)); add(g, 'dark', ...loft([[0.47, 0.035, 0.03, 0.2, -0.1], [0.49, 0.045, 0.04, 0.2, -0.1], [0.53, 0.04, 0.035, 0.2, -0.1]])); add(g, 'glow', box(0.05, 0.01, 0.006, -0.1, 0.505, 0.158)) })
  k.build()

  let shown = '?'
  const model: RobotModel = {
    root, parts, wheels,
    setFinish: (hex) => void m.accent.color.set(hex || ORIGINAL),
    setExtra: (id) => Object.entries(extras).forEach(([n, g]) => (g.visible = n === id)),
    setLight(c) { const on = !!c && c !== 'off', hex = LIGHTS[c] ?? (on ? c : '#dff1ff'); m.led.color.set(hex); m.led.emissive.set(hex); m.led.emissiveIntensity = on ? 4 : 1 },
    setScreen(text) {
      if (text === shown) return
      shown = text
      const g = cv.getContext('2d')!
      g.fillStyle = '#0d1013'
      g.fillRect(0, 0, 128, 128)
      g.fillStyle = '#eef6fb'
      if (text) {
        const s = text.slice(0, 8)
        g.font = `600 ${s.length > 5 ? 26 : s.length > 3 ? 36 : 50}px sans-serif`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(s, 64, 66)
      } else for (const [x, y, w] of [[56, 34, 34], [30, 57, 68], [38, 80, 34]]) g.fillRect(x, y, w, 13)
      tex.needsUpdate = true
    },
    dispose() { root.traverse((o) => { if (o instanceof T.Mesh || o instanceof T.LineSegments) o.geometry.dispose() }); tex.dispose() },
  }
  model.setScreen('')
  return model
}

import * as T from 'three'
import type { PartId } from '../../content/modules.ts'
import { mount } from './figure.ts'
import { kit } from './kit.ts'
import { CRAWLER, makeRover, ROVER } from './rolling.ts'

// What every robot offers the rest of the code, and R-01, the all-purpose rover (drawn in rolling.ts). It is also the robot students put together a part at a time, so each part is its own group.

export type RobotModel = {
  root: T.Group
  parts: Record<PartId, T.Group>
  /** Left and right in turn, front to back. */
  wheels: T.Group[]
  /** The same for a robot that turns its own wheels, for the springs. They are in its drawing's units and direction. */
  axles?: T.Object3D[]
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
  /** Where it stands in the scene and which way it is turned. Without it, that is worked out from the speeds. */
  at?: [number, number, number]
  /** Called as each foot comes down. */
  land?: (x: number, z: number, v: number) => void
  /** Height of the ground in scene units at a point given in the robot's own directions. */
  ground(x: number, z: number): number
}
export const LIGHTS: Record<string, string> = { red: '#ff3b2f', green: '#38e06a', blue: '#3f8cff', yellow: '#ffd035', teal: '#2fe3dc', white: '#ffffff', purple: '#a57bff', orange: '#ff9a2e' }
/** The first finish leaves every robot in the colour it was designed in. */
export const ORIGINAL = '#d8382c'
export const WHEEL = 0.1
export const PARTS: PartId[] = ['hub', 'motors', 'wheels', 'caster', 'distance', 'colour', 'bumper']
export const noParts = () => Object.fromEntries(PARTS.map((p) => [p, new T.Group()])) as Record<PartId, T.Group>

/** Which of the drawing's joints belong to which part a student fits. The chassis is always there. */
export function makeRobot(low = false): RobotModel {
  const k = kit(low, ORIGINAL, '#dff1ff', 42, CRAWLER), { root, m } = k, x = makeRover(low), j = x.joints
  const parts = noParts()
  Object.values(parts).forEach((p) => root.add(p))
  mount(k, x, 0)
  /** Into a part, from the drawing's units and direction to the scene's. */
  const place = (g: T.Object3D, ...on: T.Group[]) => { const t = new T.Group(); t.scale.setScalar(0.001); t.rotation.y = Math.PI; t.add(...on); g.add(t); return g }
  place(root, j.frame)
  place(parts.hub, j.hub); place(parts.motors, j.motors); place(parts.distance, j.distance); place(parts.colour, j.colour); place(parts.bumper, j.bumper)
  // The front pair drive. The back pair roll freely.
  const wheels = (['Front', 'Rear'] as const).flatMap((f) => ([-1, 1] as const).map((e) => {
    const g = new T.Group(), t = j[`tyre${f}${e < 0 ? 'R' : 'L'}`]
    g.position.set((e * ROVER.x) / 1000, WHEEL, ((f === 'Front' ? -1 : 1) * ROVER.z) / 1000)
    t.position.set(0, 0, 0)
    place(g, t)
    ;(f === 'Front' ? parts.wheels : parts.caster).add(g)
    return g
  }))
  wheels.forEach((g, i) => { const e = i % 2 ? 'L' : 'R'; g.userData.link = { g: j[`arm${i < 2 ? 'Front' : 'Rear'}${e}`], side: e === 'R' ? 1 : -1, reach: 0.07 } })
  root.userData.whip = j.whip
  const extras: Record<string, T.Object3D> = {}
  for (const id of ['beacon', 'bars', 'mast']) { const g = place(new T.Group(), j[id]); g.visible = false; root.add(g); extras[id] = g }
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  const screen = new T.Mesh(new T.PlaneGeometry(0.125, 0.125).rotateX(-Math.PI / 2).translate(0, 0.3308, -0.028), new T.MeshBasicMaterial({ map: tex }))
  parts.hub.add(screen)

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

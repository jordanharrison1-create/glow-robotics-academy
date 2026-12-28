import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { RobotKind } from '../../engine/types.ts'
import type { PartId } from '../../content/modules.ts'
import { box, cyl, LIGHTS, plain, type Geo, type Motion, type RobotModel } from './robot.ts'
import { U } from './units.ts'

// The rest of the robot family, all our own designs in the same style as the workshop robot: light
// shell, dark joints, one coloured stripe, no faces. Every robot faces -Z. Their joints are worked
// out from where the simulator says the body is, so what you see is always what the program did.

const PI = Math.PI
const ease = (a: number, b: number, dt: number, k = 10) => a + (b - a) * (1 - Math.exp(-dt * k))
/** Two-part limb hanging from a joint. Returns the angles that put its end `fore` ahead and `down` below. */
function bend(fore: number, down: number, a: number, b: number, side: 1 | -1): [number, number] {
  const d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, Math.hypot(fore, down)))
  const top = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))))
  const mid = Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b))))
  return [Math.atan2(fore, down) + side * top, -side * (PI - mid)]
}
/** A foot's place in the stride: how far ahead and how high. */
function stride(u: number): [number, number] {
  u -= Math.floor(u)
  if (u < 0.5) return [0.5 - u * 2, 0]
  const k = (u - 0.5) * 2
  return [-0.5 + k * k * (3 - 2 * k), Math.sin(k * PI)]
}

type Kit = ReturnType<typeof kit>
function kit(low: boolean) {
  const mat = (color: string, roughness: number, metalness = 0, x: object = {}) =>
    low ? new T.MeshLambertMaterial({ color, ...x }) : new T.MeshStandardMaterial({ color, roughness, metalness, ...x })
  const m = {
    dark: mat('#1b222e', 0.5, 0.3), shell: mat('#f3f5f8', 0.3, 0.02), grey: mat('#8f9bb0', 0.45, 0.2), stripe: mat('#f0806f', 0.4), rubber: mat('#0f1217', 0.9), metal: mat('#9aa4b2', 0.3, low ? 0 : 0.9),
    lens: mat('#c9fbff', 0.2, 0, { emissive: '#8ff2f4', emissiveIntensity: 1.6 }), glass: mat('#05070c', 0.08, 0.2), led: mat('#f3b541', 0.3, 0, { emissive: '#f3b541', emissiveIntensity: 1.6 }),
  }
  const add = (g: T.Object3D, k: keyof typeof m, ...geos: Geo[]) => {
    const o = new T.Mesh(geos.length > 1 ? mergeGeometries(geos) : geos[0], m[k])
    g.add(o)
    return o
  }
  const group = (p: T.Object3D, x = 0, y = 0, z = 0) => {
    const g = new T.Group()
    g.position.set(x, y, z)
    p.add(g)
    return g
  }
  return { m, add, group, root: new T.Group() }
}
/** A limb shell that narrows towards its end. */
const limb = (r0: number, r1: number, len: number, flat = 0.75) => plain(new T.CylinderGeometry(r0, r1, len, 16).scale(1, 1, 1).translate(0, -len / 2, 0).scale(flat, 1, 1))
const rbox = (w: number, h: number, d: number, x: number, y: number, z: number, r: number, rx = 0) => plain(new RoundedBoxGeometry(w, h, d, 3, r).rotateX(rx).translate(x, y, z))

// ---------- Quadcopter ----------
function drone({ m, add, group, root }: Kit) {
  const body = group(root)
  add(body, 'shell', rbox(0.2, 0.085, 0.3, 0, 0.15, 0, 0.04), rbox(0.13, 0.05, 0.18, 0, 0.2, 0.02, 0.024))
  add(body, 'stripe', box(0.204, 0.018, 0.24, 0, 0.158, 0.01, 0.008), box(0.05, 0.008, 0.16, 0, 0.226, 0.02, 0.003))
  add(body, 'dark', box(0.15, 0.03, 0.24, 0, 0.108, 0, 0.012), box(0.08, 0.012, 0.1, 0, 0.226, -0.02, 0.004))
  const arms: Geo[] = [], pods: Geo[] = [], caps: Geo[] = [], guards: Geo[] = []
  const rotors: T.Group[] = []
  const blur = new T.MeshBasicMaterial({ color: '#e6f4ff', transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const x = i * 0.255, z = j * 0.255
    arms.push(plain(new T.CylinderGeometry(0.016, 0.026, 0.27, 10).rotateX(PI / 2).rotateY(Math.atan2(i, j)).translate(i * 0.165, 0.158, j * 0.165)))
    pods.push(cyl(0.034, 0.055, x, 0.17, z, 'y', 18))
    caps.push(cyl(0.027, 0.012, x, 0.202, z, 'y', 18))
    guards.push(plain(new T.TorusGeometry(0.158, 0.0065, 6, 36).rotateX(PI / 2).translate(x, 0.2, z)))
    for (const a of [0, 1, 2]) guards.push(plain(new T.BoxGeometry(0.158, 0.006, 0.008).translate(0.079, 0, 0).rotateY((a * PI * 2) / 3 + 0.5).translate(x, 0.19, z)))
    const r = group(body, x, 0.216, z)
    add(r, 'dark', ...[0, 1].map((k) => plain(new T.BoxGeometry(0.142, 0.004, 0.022).rotateX(0.24).translate(0.071, 0, 0).rotateY(k * PI))), cyl(0.012, 0.02, 0, 0, 0, 'y', 12))
    const d = new T.Mesh(new T.CircleGeometry(0.146, 28).rotateX(-PI / 2), blur)
    d.position.y = 0.004
    r.add(d)
    rotors.push(r)
  }
  add(body, 'dark', ...arms, ...guards)
  add(body, 'metal', ...pods)
  add(body, 'stripe', ...caps)
  add(body, 'led', ...[-1, 1].map((i) => cyl(0.012, 0.012, i * 0.255, 0.137, -0.255, 'y', 10)))
  add(body, 'lens', ...[-1, 1].map((i) => cyl(0.012, 0.012, i * 0.255, 0.137, 0.255, 'y', 10)))
  // Landing legs, and a camera that stays level while the body tilts
  add(body, 'dark', ...[-1, 1].flatMap((i) => [cyl(0.009, 0.28, i * 0.12, 0.009, 0, 'z', 8), ...[-1, 1].map((j) => plain(new T.CylinderGeometry(0.007, 0.007, 0.115, 8).rotateZ(i * 0.35).translate(i * 0.1, 0.06, j * 0.08)))]))
  const cam = group(body, 0, 0.088, -0.12)
  add(cam, 'dark', rbox(0.07, 0.06, 0.06, 0, -0.012, 0, 0.02))
  add(cam, 'glass', cyl(0.022, 0.02, 0, -0.012, -0.034, 'z', 20))
  add(cam, 'lens', plain(new T.TorusGeometry(0.021, 0.003, 8, 24).translate(0, -0.012, -0.045)))
  const winch = add(body, 'metal', cyl(0.004, 1, 0, -0.5, 0, 'y', 6))
  let spin = 0, tilt = 0, roll = 0, power = 0
  return (s: Motion) => {
    const up = s.z > 0.3 || s.busy
    power = ease(power, up ? 1 : 0, s.dt, up ? 5 : 1.6)
    spin += s.dt * power * 46
    rotors.forEach((r, i) => (r.rotation.y = spin * (i === 0 || i === 3 ? 1 : -1)))
    blur.opacity = power * 0.3
    tilt = ease(tilt, s.z > 0.3 ? -s.v * 0.0085 : 0, s.dt, 6)
    roll = ease(roll, s.z > 0.3 ? -s.w * 0.0012 : 0, s.dt, 6)
    const air = Math.min(1, s.z / 8)
    body.rotation.set(tilt, 0, roll)
    body.position.y = air * Math.sin(s.t * 2.3) * 0.018
    cam.rotation.x = -tilt
    winch.visible = s.hold > 0
    winch.scale.y = 0.1
    m.led.emissiveIntensity = Math.sin(s.t * 6) > 0.55 ? 4 : 0.8
  }
}

// ---------- Robot dog ----------
function dog({ add, group, root }: Kit) {
  const body = group(root)
  const A = 0.27, B = 0.29, HX = 0.135, HZ = 0.235
  add(body, 'shell', rbox(0.2, 0.15, 0.6, 0, 0.02, 0, 0.055), rbox(0.15, 0.05, 0.34, 0, 0.105, 0.05, 0.024))
  add(body, 'dark', box(0.206, 0.05, 0.5, 0, -0.045, 0, 0.02), box(0.1, 0.012, 0.22, 0, 0.132, 0.06, 0.005), rbox(0.19, 0.12, 0.05, 0, 0.022, -0.3, 0.022), rbox(0.17, 0.1, 0.04, 0, 0.02, 0.3, 0.018))
  add(body, 'stripe', box(0.206, 0.018, 0.54, 0, 0.03, 0, 0.008), box(0.154, 0.016, 0.02, 0, 0.112, -0.09, 0.006))
  // A bar of sensors across the front, not a face
  add(body, 'glass', box(0.15, 0.036, 0.012, 0, 0.04, -0.327, 0.004), ...[-1, 1].map((e) => cyl(0.013, 0.012, e * 0.05, -0.008, -0.327, 'z', 14)))
  add(body, 'lens', box(0.13, 0.007, 0.008, 0, 0.04, -0.334))
  const mast = group(body, 0, 0.14, -0.05)
  add(mast, 'dark', cyl(0.03, 0.034, 0, 0.012, 0, 'y', 20))
  add(mast, 'metal', cyl(0.033, 0.01, 0, 0.034, 0, 'y', 20))
  add(mast, 'lens', cyl(0.031, 0.01, 0, 0.044, 0, 'y', 20))
  add(mast, 'dark', cyl(0.033, 0.012, 0, 0.055, 0, 'y', 20))
  add(body, 'led', cyl(0.012, 0.02, 0, 0.142, 0.15, 'y', 12))
  add(body, 'metal', ...[-1, 1].map((e) => cyl(0.007, 0.28, e * 0.07, 0.15, 0.05, 'z', 8)))
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => {
    const hip = group(body, i * HX, 0, j * HZ)
    add(hip, 'dark', cyl(0.058, 0.07, i * 0.018, 0, 0, 'x', 22))
    add(hip, 'stripe', cyl(0.034, 0.012, i * 0.056, 0, 0, 'x', 20))
    const thigh = group(hip, i * 0.03, 0, 0)
    add(thigh, 'shell', limb(0.056, 0.036, A, 0.62))
    add(thigh, 'dark', cyl(0.034, 0.056, 0, -A, 0, 'x', 18))
    const shin = group(thigh, 0, -A, 0)
    add(shin, 'dark', limb(0.026, 0.016, B, 0.9))
    add(shin, 'rubber', plain(new T.SphereGeometry(0.03, 14, 10).translate(0, -B, 0)))
    return { hip, thigh, shin, i, j, y: 0 }
  })
  let phase = 0, amp = 0, turn = 0, high = 0.47, pitch = 0, lift = 0.09
  return (s: Motion) => {
    const speed = Math.abs(s.v) * U, S = 0.3
    amp = ease(amp, Math.min(1, speed / 0.25), s.dt)
    turn = ease(turn, Math.min(1, Math.abs(s.w) / 60), s.dt)
    phase += (Math.max(speed, Math.abs(s.w) * 0.0055) * s.dt * Math.sign(s.v || 1)) / (S * 2)
    high = ease(high, s.stance === 'crouch' ? 0.255 : s.stance === 'climb' ? 0.5 : 0.47, s.dt, 7)
    lift = ease(lift, s.stance === 'climb' ? 0.26 : s.stance === 'crouch' ? 0.045 : 0.085, s.dt)
    // The body leans to match the ground under its feet
    const front = s.ground(0, -HZ), rear = s.ground(0, HZ)
    pitch = ease(pitch, Math.atan2(front - rear, HZ * 2) * 0.8, s.dt, 7)
    const y = (body.position.y = ease(body.position.y || high, high + (front + rear) / 2, s.dt, 9))
    body.rotation.x = pitch
    const breathe = (1 - amp) * Math.sin(s.t * 1.8) * 0.006
    body.position.y += breathe
    body.rotation.z = Math.sin(phase * PI * 4) * 0.02 * amp
    for (const g of legs) {
      const [f, l] = stride(phase + (g.i * g.j > 0 ? 0 : 0.5))
      const fore = f * S * amp, up = l * lift * Math.max(amp, turn * 0.7)
      g.y = ease(g.y, s.ground(g.i * 0.16, g.j * HZ - fore), s.dt, 24)
      const hipY = y + Math.sin(pitch) * -g.j * HZ
      const down = hipY - g.y - up - 0.028
      const [a, k] = bend(fore, down, A, B, g.j < 0 ? -1 : 1)
      g.thigh.rotation.x = a - pitch
      g.shin.rotation.x = k
    }
    mast.rotation.y = s.t * 5
  }
}

// ---------- Humanoid ----------
function humanoid({ add, group, root }: Kit) {
  const A = 0.4, B = 0.42, F = 0.075, AU = 0.27, AF = 0.27
  const hips = group(root)
  add(hips, 'dark', rbox(0.24, 0.13, 0.17, 0, 0.02, 0, 0.05), cyl(0.06, 0.12, 0, 0.12, 0, 'y', 20))
  add(hips, 'shell', rbox(0.2, 0.07, 0.18, 0, 0.02, 0, 0.03))
  const chest = group(hips, 0, 0.16, 0)
  add(chest, 'shell', plain(new T.CylinderGeometry(0.19, 0.115, 0.34, 28).scale(1, 1, 0.66).translate(0, 0.18, 0)), plain(new T.SphereGeometry(0.19, 28, 12, 0, PI * 2, 0, PI / 2).scale(1, 0.36, 0.66).translate(0, 0.35, 0)))
  add(chest, 'dark', rbox(0.15, 0.17, 0.03, 0, 0.25, -0.112, 0.012), rbox(0.2, 0.26, 0.06, 0, 0.22, 0.115, 0.025), cyl(0.045, 0.08, 0, 0.44, 0, 'y', 18))
  add(chest, 'stripe', plain(new T.CylinderGeometry(0.157, 0.151, 0.024, 28).scale(1, 1, 0.68).translate(0, 0.09, 0)), box(0.02, 0.15, 0.012, 0.06, 0.25, -0.13, 0.004))
  add(chest, 'led', cyl(0.016, 0.012, -0.045, 0.3, -0.13, 'z', 16))
  const head = group(chest, 0, 0.49, 0)
  // Smooth helmet with a band of light all the way round. No eyes, no mouth.
  add(head, 'shell', plain(new T.SphereGeometry(0.1, 28, 20).scale(0.88, 1.12, 1).translate(0, 0.075, 0)))
  add(head, 'glass', plain(new T.SphereGeometry(0.1015, 28, 12, PI, PI, PI * 0.33, PI * 0.3).scale(0.9, 1.12, 1.02).translate(0, 0.075, 0)))
  add(head, 'lens', plain(new T.TorusGeometry(0.0985, 0.0045, 8, 40).rotateX(PI / 2).scale(0.9, 1, 1.02).translate(0, 0.097, 0)))
  const legs = [-1, 1].map((i) => {
    const thigh = group(hips, i * 0.082, -0.03, 0)
    add(thigh, 'dark', cyl(0.056, 0.07, 0, 0, 0, 'x', 20))
    add(thigh, 'shell', limb(0.074, 0.05, A - 0.04, 0.86))
    add(thigh, 'stripe', cyl(0.036, 0.1, 0, -A, 0, 'x', 20))
    add(thigh, 'dark', cyl(0.05, 0.078, 0, -A, 0, 'x', 20))
    const shin = group(thigh, 0, -A, 0)
    add(shin, 'shell', limb(0.055, 0.036, B - 0.05, 0.86))
    add(shin, 'dark', cyl(0.03, 0.06, 0, -B + 0.02, 0, 'x', 16))
    const foot = group(shin, 0, -B, 0)
    add(foot, 'dark', rbox(0.088, 0.045, 0.2, 0, -F + 0.03, -0.035, 0.018))
    add(foot, 'rubber', box(0.092, 0.014, 0.206, 0, -F + 0.007, -0.035, 0.005))
    return { thigh, shin, foot, i }
  })
  const arms = [-1, 1].map((i) => {
    const up = group(chest, i * 0.225, 0.33, 0)
    add(up, 'dark', plain(new T.SphereGeometry(0.062, 18, 14)))
    add(up, 'stripe', cyl(0.036, 0.014, i * 0.056, 0, 0, 'x', 18))
    add(up, 'shell', limb(0.05, 0.038, AU, 0.9))
    add(up, 'dark', cyl(0.038, 0.068, 0, -AU, 0, 'x', 18))
    const low = group(up, 0, -AU, 0)
    add(low, 'shell', limb(0.042, 0.03, AF - 0.05, 0.9))
    add(low, 'dark', cyl(0.026, 0.04, 0, -AF + 0.03, 0, 'y', 14), rbox(0.03, 0.07, 0.06, 0, -AF - 0.02, 0, 0.012), ...[-1, 0, 1].map((k) => box(0.018, 0.06, 0.016, -i * 0.004, -AF - 0.075, k * 0.021, 0.006)), box(0.016, 0.045, 0.018, -i * 0.022, -AF - 0.03, -0.035, 0.006))
    return { up, low, i }
  })
  let phase = 0, amp = 0, turn = 0, carry = 0, stoop = 0
  return (s: Motion) => {
    const speed = Math.abs(s.v) * U, S = 0.42
    amp = ease(amp, Math.min(1, speed / 0.4), s.dt, 8)
    turn = ease(turn, Math.min(1, Math.abs(s.w) / 60), s.dt, 8)
    phase += (Math.max(speed, Math.abs(s.w) * 0.006) * s.dt * Math.sign(s.v || 1)) / (S * 2)
    carry = ease(carry, s.hold > 0 ? 1 : 0, s.dt, 6)
    stoop = ease(stoop, s.held, s.dt, 9)
    const reach = Math.max(carry, stoop), low = stoop * 0.34
    const bob = Math.cos(phase * PI * 4) * 0.016 * amp
    const y = A + B + F - 0.03 - 0.02 - low + bob + (1 - amp) * Math.sin(s.t * 1.5) * 0.003
    hips.position.set(Math.sin(phase * PI * 2) * 0.018 * Math.max(amp, turn), y + 0.03, low * 0.35)
    hips.rotation.y = Math.sin(phase * PI * 2) * 0.09 * amp
    chest.rotation.set(-0.05 * amp - stoop * 0.62, -Math.sin(phase * PI * 2) * 0.16 * amp * (1 - reach), 0)
    head.rotation.set(stoop * 0.3 + carry * -0.12, (1 - amp) * (1 - stoop) * Math.sin(s.t * 0.6) * 0.16, 0)
    for (const g of legs) {
      const [f, l] = stride(phase + (g.i > 0 ? 0.5 : 0))
      const fore = f * S * amp + low * 0.35, up = l * (0.11 * amp + 0.05 * turn * (1 - amp))
      const [a, k] = bend(fore, y - F - up, A, B, 1)
      g.thigh.rotation.x = a
      g.shin.rotation.x = k
      g.foot.rotation.x = -a - k + (l ? -0.25 * amp * (f < 0 ? 1 : -0.6) : 0)
    }
    for (const g of arms) {
      const swing = Math.sin((phase + (g.i > 0 ? 0 : 0.5)) * PI * 2) * 0.5 * amp
      g.up.rotation.x = (swing + 0.06) * (1 - reach) + reach * (0.62 + stoop * 0.5)
      g.up.rotation.z = g.i * 0.1 * (1 - reach) - g.i * 0.1 * reach
      g.low.rotation.x = (0.28 + Math.max(0, swing) * 0.6) * (1 - reach) + reach * (0.95 - stoop * 0.7)
      g.low.rotation.z = -g.i * 0.16 * reach
    }
  }
}

// ---------- Factory arm ----------
export const SHOULDER = 30 * U
function arm({ add, group, root }: Kit) {
  const A = 58 * U, B = 58 * U, TOOL = 14 * U
  add(root, 'dark', cyl(0.4, 0.1, 0, 0.05, 0, 'y', 40), ...[0, 1, 2, 3, 4, 5].map((i) => cyl(0.028, 0.03, Math.cos((i * PI) / 3) * 0.34, 0.112, Math.sin((i * PI) / 3) * 0.34, 'y', 6)))
  add(root, 'metal', cyl(0.31, 0.06, 0, 0.13, 0, 'y', 40))
  add(root, 'stripe', plain(new T.CylinderGeometry(0.24, 0.29, 0.5, 36).translate(0, 0.4, 0)))
  add(root, 'shell', plain(new T.CylinderGeometry(0.242, 0.254, 0.1, 36).translate(0, 0.55, 0)))
  add(root, 'dark', cyl(0.262, 0.05, 0, 0.62, 0, 'y', 36), rbox(0.3, 0.32, 0.3, 0.02, SHOULDER + 0.0, 0.34, 0.08), rbox(0.2, 0.24, 0.2, 0, SHOULDER - 0.3, 0.27, 0.05))
  // Two cheeks hold the shoulder joint
  add(root, 'stripe', ...[-1, 1].map((e) => rbox(0.12, 0.72, 0.42, e * 0.31, SHOULDER - 0.17, 0, 0.055)), rbox(0.6, 0.16, 0.42, 0, 0.7, 0, 0.05))
  add(root, 'shell', ...[-1, 1].map((e) => cyl(0.13, 0.03, e * 0.375, SHOULDER, 0, 'x', 32)))
  add(root, 'metal', ...[-1, 1].map((e) => cyl(0.05, 0.05, e * 0.38, SHOULDER, 0, 'x', 6)))
  const link = (g: T.Object3D, len: number, w: number, w2: number) => {
    // A plain box beam with a taper, a pale inset panel and big round joints
    const taper = new T.CylinderGeometry(w2, w, len, 4, 1).rotateY(PI / 4)
    add(g, 'stripe', plain(taper.scale(1, 1, 1.15).translate(0, len / 2, 0)))
    add(g, 'shell', ...[-1, 1].map((e) => rbox(0.02, len * 0.5, w * 0.8, e * (w + w2) * 0.36, len * 0.5, 0, 0.009)))
    add(g, 'dark', cyl(w * 1.15, w * 2.3, 0, 0, 0, 'x', 32), plain(new T.TorusGeometry(0.018, 0.018, 8, 12).translate(0, 0, 0)))
    add(g, 'metal', ...[-1, 1].map((e) => cyl(w * 0.7, 0.03, e * w * 1.17, 0, 0, 'x', 28)))
  }
  const upper = group(root, 0, SHOULDER, 0)
  link(upper, A, 0.21, 0.16)
  const fore = group(upper, 0, A, 0)
  link(fore, B, 0.155, 0.095)
  const wrist = group(fore, 0, B, 0)
  add(wrist, 'dark', cyl(0.11, 0.24, 0, 0, 0, 'x', 28))
  add(wrist, 'metal', ...[-1, 1].map((e) => cyl(0.07, 0.02, e * 0.125, 0, 0, 'x', 24)))
  const tool = group(wrist)
  add(tool, 'shell', cyl(0.075, 0.13, 0, -0.14, 0, 'y', 26))
  add(tool, 'stripe', cyl(0.078, 0.02, 0, -0.17, 0, 'y', 26))
  add(tool, 'dark', rbox(0.34, 0.07, 0.13, 0, -0.24, 0, 0.02))
  add(tool, 'led', plain(new T.TorusGeometry(0.076, 0.008, 8, 28).rotateX(PI / 2).translate(0, -0.1, 0)))
  const fingers = [-1, 1].map((i) => {
    const f = group(tool, i * 0.13, -0.27, 0)
    add(f, 'metal', box(0.034, TOOL - 0.27 + 0.1, 0.1, 0, -(TOOL - 0.27 + 0.1) / 2, 0, 0.008))
    add(f, 'rubber', box(0.02, 0.12, 0.09, -i * 0.024, -(TOOL - 0.27) - 0.03, 0, 0.006))
    return { f, i }
  })
  let r = 45, z = 45, grip = 0.2
  return (s: Motion) => {
    r = s.reach
    z = s.z
    // Work back from where the gripper is to the angles of the shoulder and elbow
    const out = r * U, up = z * U + TOOL - SHOULDER
    const d = Math.min(A + B - 1e-3, Math.hypot(out, up))
    const lift = Math.atan2(up, out), a1 = Math.acos((A * A + d * d - B * B) / (2 * A * d)), a2 = Math.acos((A * A + B * B - d * d) / (2 * A * B))
    // Angles from straight up, leaning forward (-Z)
    const first = PI / 2 - (lift + a1), second = PI - a2
    upper.rotation.x = -first
    fore.rotation.x = -second
    wrist.rotation.x = first + second
    grip = ease(grip, s.hold > 0 ? s.hold * U * 0.5 + 0.034 : 0.21, s.dt, 14)
    for (const g of fingers) g.f.position.x = g.i * grip
  }
}

// ---------- Pavement delivery robot ----------
function courier({ m, add, group, root }: Kit) {
  const body = group(root)
  add(body, 'dark', rbox(0.34, 0.1, 0.56, 0, 0.17, 0, 0.03))
  add(body, 'shell', rbox(0.38, 0.24, 0.6, 0, 0.32, 0, 0.075))
  add(body, 'dark', box(0.386, 0.012, 0.606, 0, 0.36, 0, 0.004), rbox(0.3, 0.09, 0.02, 0, 0.3, -0.298, 0.008))
  add(body, 'stripe', box(0.386, 0.035, 0.5, 0, 0.26, 0.02, 0.01), box(0.16, 0.012, 0.03, 0, 0.446, 0.24, 0.005))
  add(body, 'lens', box(0.26, 0.012, 0.01, 0, 0.325, -0.31), ...[-1, 1].map((e) => cyl(0.014, 0.01, e * 0.1, 0.285, -0.31, 'z', 14)))
  add(body, 'led', cyl(0.016, 0.03, 0.14, 0.955, 0.25, 'y', 12))
  add(body, 'metal', cyl(0.006, 0.52, 0.14, 0.69, 0.25, 'y', 8))
  add(body, 'stripe', plain(new T.BoxGeometry(0.004, 0.08, 0.12).translate(0.14, 0.87, 0.315)))
  const wheels = [-1, 1].flatMap((i) => [-1, 0, 1].map((j) => {
    const g = group(root, i * 0.215, 0.092, j * 0.2)
    add(g, 'rubber', cyl(0.092, 0.07, 0, 0, 0, 'x', 26), ...Array.from({ length: 14 }, (_, k) => plain(new T.BoxGeometry(0.072, 0.012, 0.018).translate(0, 0.093, 0).rotateX((k / 14) * PI * 2))))
    add(g, 'shell', cyl(0.05, 0.074, 0, 0, 0, 'x', 20))
    add(g, 'stripe', cyl(0.022, 0.08, 0, 0, 0, 'x', 16), box(0.077, 0.074, 0.014, 0, 0, 0))
    return { g, i }
  }))
  return (s: Motion) => {
    for (const w of wheels) w.g.rotation.x -= ((s.v * U + ((w.i < 0 ? 1 : -1) * s.w * PI * 0.2) / 180) * s.dt) / 0.092
    body.rotation.x = ease(body.rotation.x, -s.v * 0.0004, s.dt)
    m.led.emissiveIntensity = Math.sin(s.t * 4) > 0 ? 3 : 0.8
  }
}

// ---------- Home cleaner ----------
function cleaner({ add, group, root }: Kit) {
  add(root, 'dark', plain(new T.CylinderGeometry(0.29, 0.275, 0.05, 48).translate(0, 0.05, 0)))
  add(root, 'shell', cyl(0.292, 0.085, 0, 0.115, 0, 'y', 48), plain(new T.CylinderGeometry(0.272, 0.292, 0.018, 48).translate(0, 0.166, 0)))
  add(root, 'stripe', cyl(0.2945, 0.014, 0, 0.1, 0, 'y', 48), plain(new T.TorusGeometry(0.075, 0.006, 8, 36).rotateX(PI / 2).translate(0, 0.226, 0.06)))
  add(root, 'dark', cyl(0.09, 0.05, 0, 0.2, 0.06, 'y', 32), plain(new T.CylinderGeometry(0.2955, 0.2955, 0.05, 32, 1, true, PI * 0.72, PI * 0.56).translate(0, 0.115, 0)))
  add(root, 'lens', plain(new T.CylinderGeometry(0.297, 0.297, 0.008, 32, 1, true, PI * 0.8, PI * 0.4).translate(0, 0.13, 0)))
  add(root, 'led', cyl(0.02, 0.012, 0, 0.18, -0.13, 'y', 18))
  const brush = [-1, 1].map((i) => {
    const g = group(root, i * 0.2, 0.02, -0.2)
    add(g, 'dark', ...[0, 1, 2].map((k) => plain(new T.BoxGeometry(0.15, 0.006, 0.012).translate(0.075, 0, 0).rotateY((k * PI * 2) / 3))), cyl(0.022, 0.03, 0, 0.01, 0, 'y', 12))
    return g
  })
  return (s: Motion) => { if (s.busy) brush.forEach((b, i) => (b.rotation.y += s.dt * (i ? -13 : 13))) }
}

const MAKE = { drone, dog, humanoid, arm, courier, cleaner }
export function makeFamily(kind: Exclude<RobotKind, 'rover'>, low = false): RobotModel {
  const k = kit(low), tick = MAKE[kind](k)
  const parts = Object.fromEntries(['hub', 'motors', 'wheels', 'caster', 'distance', 'colour', 'bumper'].map((p) => [p, new T.Group()])) as Record<PartId, T.Group>
  return {
    root: k.root, parts, wheels: [], tick,
    setFinish: (hex) => void k.m.stripe.color.set(hex),
    setExtra: () => {},
    setLight(c) {
      const hex = LIGHTS[c] ?? (c && c !== 'off' ? c : '#f3b541')
      k.m.led.color.set(hex)
      k.m.led.emissive.set(hex)
      if (kind !== 'drone' && kind !== 'courier') k.m.led.emissiveIntensity = c && c !== 'off' ? 4 : 1.2
    },
    setScreen: () => {},
    dispose: () => k.root.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose() }),
  }
}
/** Rough height of each robot in scene units, for framing the camera. */
export const STAND: Record<RobotKind, number> = { rover: 0.3, drone: 0.25, dog: 0.65, humanoid: 1.75, arm: 2.2, courier: 0.5, cleaner: 0.2 }

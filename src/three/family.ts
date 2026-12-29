import * as T from 'three'
import type { RobotKind } from '../../engine/types.ts'
import { both, box, cyl, hull, kit, loft, mark, onX, onY, onZ, plain, ring, rod, slab, slabY, slabZ, slashes, tube, wheel, type Kit, type P2, type Ring } from './kit.ts'
import { camera, lamps, LIGHTS, noParts, ORIGINAL, type Motion, type RobotModel } from './robot.ts'
import { U } from './units.ts'

// The other eight units, modelled from Jordan's spec sheets and working drawings. Every robot faces -Z. Their joints
// are worked out from where the simulator says the body is, so what you see is always what the program did.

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

// ---------- Q-04 quadcopter ----------
function drone(k: Kit) {
  const { add, group, root } = k
  const body = group(root)
  add(body, 'dark', slab([[-0.235, 0.15], [-0.15, 0.205], [0.13, 0.215], [0.215, 0.175], [0.215, 0.13], [-0.2, 0.115]], -0.066, 0.066, 0.026), slab([[-0.19, 0.155], [-0.12, 0.182], [0.12, 0.19], [0.18, 0.16], [0.15, 0.118], [-0.15, 0.115]], -0.1, 0.1, 0.02))
  add(body, 'mid', slab([[-0.15, 0.206], [-0.13, 0.216], [0.04, 0.22], [0.05, 0.205]], -0.045, 0.045, 0.006), slab([[0.07, 0.212], [0.09, 0.224], [0.17, 0.205], [0.2, 0.18]], -0.036, 0.036, 0.005))
  add(body, 'black', slab([[-0.19, 0.12], [0.17, 0.12], [0.13, 0.095], [-0.15, 0.095]], -0.06, 0.06, 0.012), ...both((e) => rod([e * 0.045, 0.2, 0.15], [e * 0.062, 0.34, 0.205], 0.011, 6, 0.006)))
  add(body, 'accent', ...both((e) => [slab([[-0.02, 0.198], [0.03, 0.198], [0.05, 0.178], [0.0, 0.178]], e * 0.074, e * 0.092, 0.003), slab([[0.12, 0.19], [0.17, 0.176], [0.165, 0.158], [0.12, 0.165]], e * 0.07, e * 0.09, 0.003)]))
  lamps(k, body, 0.078, 0.148, -0.198, 0.06, 0.62, 0.32)
  // The bracketed square on the top plate
  add(body, 'white', ...[-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [box(0.016, 0.003, 0.005, i * 0.02, 0.2205, -0.05 + j * 0.026), box(0.005, 0.003, 0.016, i * 0.0265, 0.2205, -0.05 + j * 0.02)])))
  const rotors: T.Group[] = []
  const blur = new T.MeshBasicMaterial({ color: '#8f989f', transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    const x = i * 0.265, z = j * 0.255, a = Math.atan2(i * 0.18, j * 0.17)
    add(body, 'dark', plain(new T.BoxGeometry(0.036, 0.034, 0.2).rotateY(a).translate(i * 0.165, 0.152, j * 0.158)))
    add(body, 'mid', plain(new T.BoxGeometry(0.05, 0.046, 0.045).rotateY(a).translate(i * 0.1, 0.152, j * 0.098)), plain(new T.BoxGeometry(0.046, 0.044, 0.035).rotateY(a).translate(i * 0.222, 0.152, j * 0.212)))
    add(body, 'accent', plain(new T.BoxGeometry(0.0375, 0.008, 0.05).rotateY(a).translate(i * 0.165, 0.152, j * 0.158)))
    add(body, 'dark', cyl(0.044, 0.05, x, 0.142, z, 'y', 20), cyl(0.046, 0.022, x, 0.188, z, 'y', 20), cyl(0.014, 0.045, x, 0.095, z, 'y', 14, 0.036))
    add(body, 'glow', cyl(0.0455, 0.013, x, 0.171, z, 'y', 20))
    add(body, 'mid', cyl(0.036, 0.01, x, 0.204, z, 'y', 20))
    const r = group(body, x, 0.222, z)
    const blade = (s: 1 | -1, a0: number, b0: number, w0: number, w1: number) => hull([[a0, 0.002, -w0], [a0, 0.002, w0 * 0.6], [b0, 0.006, -w1], [b0, 0.004, w1 * 0.7], [a0, -0.004, -w0], [a0, -0.002, w0 * 0.6], [b0, 0.001, -w1], [b0, 0, w1 * 0.7]].map(([x0, y0, z0]) => [s * x0, y0, s * z0]))
    add(r, 'black', cyl(0.019, 0.03, 0, 0, 0, 'y', 16), blade(1, 0.012, 0.075, 0.011, 0.022), blade(1, 0.075, 0.142, 0.022, 0.013), blade(-1, 0.012, 0.075, 0.011, 0.022), blade(-1, 0.075, 0.142, 0.022, 0.013))
    add(r, 'accent', blade(1, 0.142, 0.158, 0.013, 0.007), blade(-1, 0.142, 0.158, 0.013, 0.007))
    const d = new T.Mesh(new T.CircleGeometry(0.155, 28).rotateX(-PI / 2), blur)
    d.position.y = 0.004
    r.add(d)
    rotors.push(r)
  }
  // Skids, and a camera that stays level while the body tilts
  add(body, 'black', ...both((e) => [rod([e * 0.06, 0.115, -0.07], [e * 0.15, 0.012, -0.1], 0.011, 6), rod([e * 0.06, 0.115, 0.07], [e * 0.15, 0.012, 0.1], 0.011, 6), rod([e * 0.15, 0.012, -0.125], [e * 0.15, 0.012, 0.125], 0.012, 6)]))
  const cam = group(body, 0, 0.085, -0.165)
  add(cam, 'dark', slabZ([[-0.045, 0.01], [-0.03, 0.03], [0.03, 0.03], [0.045, 0.01], [0.045, -0.02], [-0.045, -0.02]], -0.02, 0.02, 0.006), ...both((e) => cyl(0.02, 0.014, e * 0.05, -0.005, 0, 'x', 14)))
  camera(k, cam, -0.006, -0.045, 0.034)
  const winch = group(body)
  add(winch, 'metal', cyl(0.004, 1, 0, -0.5, 0, 'y', 6))
  k.build()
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
  }
}

// ---------- K-09 quadruped ----------
function dog(k: Kit) {
  const { add, group, root } = k
  const body = group(root)
  const A = 0.27, B = 0.29, HX = 0.135, HZ = 0.235
  add(body, 'dark', slab([[-0.27, 0.06], [-0.2, 0.09], [0.24, 0.09], [0.31, 0.05], [0.3, -0.03], [0.22, -0.075], [-0.2, -0.075], [-0.28, -0.03]], -0.085, 0.085, 0.022))
  add(body, 'black', slab([[-0.14, -0.06], [0.14, -0.06], [0.1, -0.105], [-0.1, -0.105]], -0.065, 0.065, 0.014), slab([[-0.33, 0.05], [-0.24, 0.06], [-0.24, -0.02], [-0.32, 0.0]], -0.045, 0.045, 0.01))
  const side: P2[] = [[-0.13, 0.045], [-0.1, 0.07], [0.09, 0.07], [0.12, 0.045], [0.12, -0.03], [0.09, -0.055], [-0.1, -0.055], [-0.13, -0.03]]
  add(body, 'mid', ...both((e) => slab(side, e * 0.08, e * 0.116, 0.014)))
  add(body, 'white', ...both((e) => mark(0.075, onX(e * 0.118, 0.006, -0.005))))
  add(body, 'accent', slab([[0.145, 0.094], [0.19, 0.094], [0.19, 0.04], [0.145, 0.04]], -0.09, 0.09, 0.006), ...both((e) => slab([[0.145, -0.03], [0.19, -0.03], [0.2, -0.062], [0.15, -0.075]], e * 0.06, e * 0.092, 0.005)))
  add(body, 'mid', slab([[-0.19, 0.09], [-0.17, 0.104], [0.1, 0.104], [0.12, 0.088]], -0.05, 0.05, 0.006))
  add(body, 'black', ...both((e) => [rod([e * 0.04, 0.1, -0.12], [e * 0.04, 0.142, -0.09], 0.008, 6), rod([e * 0.04, 0.142, -0.09], [e * 0.04, 0.142, 0.06], 0.008, 6), rod([e * 0.04, 0.142, 0.06], [e * 0.04, 0.1, 0.09], 0.008, 6), rod([e * 0.045, 0.09, 0.225], [e * 0.055, 0.245, 0.27], 0.011, 8, 0.007)]), rod([-0.04, 0.142, -0.09], [0.04, 0.142, -0.09], 0.008, 6))
  add(body, 'led', box(0.03, 0.012, 0.02, 0, 0.107, 0.05))
  const head = group(body, 0, 0.1, -0.35)
  add(head, 'dark', slab([[-0.215, -0.01], [-0.18, 0.04], [-0.06, 0.092], [0.05, 0.088], [0.08, 0.03], [0.04, -0.03], [-0.08, -0.045], [-0.2, -0.045]], -0.078, 0.078, 0.03))
  add(head, 'mid', slab([[-0.17, 0.047], [-0.06, 0.096], [0.03, 0.094], [0.03, 0.08], [-0.16, 0.036]], -0.04, 0.04, 0.005), ...both((e) => [cyl(0.034, 0.02, e * 0.08, 0.025, 0.02, 'x', 20)]))
  add(head, 'black', slab([[-0.2, -0.04], [-0.1, -0.04], [-0.09, -0.075], [-0.12, -0.1], [-0.19, -0.095]], -0.05, 0.05, 0.012), ...both((e) => cyl(0.018, 0.024, e * 0.08, 0.025, 0.02, 'x', 14)), rod([0, -0.02, 0.0], [0, -0.06, 0.12], 0.045, 12))
  add(head, 'glow', ...both((e) => hull([[0.074, 0.0, -0.165], [0.087, 0.026, -0.05], [0.087, 0.048, -0.05], [0.076, 0.026, -0.165], [0.04, -0.002, -0.213], [0.04, 0.018, -0.209], [0.06, 0.016, -0.04]].map(([x, y, z]) => [e * x, y, z]))))
  camera(k, head, -0.066, -0.212, 0.028)
  const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => {
    const e = i as 1 | -1, hip = group(body, i * HX, 0, j * HZ)
    add(hip, 'black', cyl(0.06, 0.05, i * -0.012, 0, 0, 'x', 20))
    const thigh = group(hip, i * 0.03, 0, 0)
    add(thigh, 'dark', cyl(0.066, 0.052, 0, 0, 0, 'x', 14), ...loft([[0.03, 0.03, 0.05], [-0.05, 0.034, 0.062], [-0.15, 0.029, 0.045], [-A + 0.03, 0.022, 0.03]]))
    add(thigh, 'mid', cyl(0.04, 0.058, 0, 0, 0, 'x', 14))
    add(thigh, 'accent', slab([[0.03, 0.035], [0.05, 0.01], [0.04, -0.06], [0.015, -0.13], [0.004, -0.13], [0.018, -0.05]], e * 0.026, e * 0.04, 0.003), slab([[0.03, 0.035], [-0.01, 0.045], [-0.03, 0.03], [0.02, 0.018]], e * 0.026, e * 0.04, 0.003))
    add(thigh, 'metal', cyl(0.036, 0.06, 0, -A, 0, 'x', 20))
    add(thigh, 'black', cyl(0.02, 0.066, 0, -A, 0, 'x', 14))
    const shin = group(thigh, 0, -A, 0)
    add(shin, 'dark', ...loft([[-0.02, 0.018, 0.022], [-0.06, 0.024, 0.032], [-0.13, 0.021, 0.026], [-0.165, 0.014, 0.016]]), ...loft([[-0.16, 0.013, 0.014], [-0.2, 0.017, 0.02], [-B + 0.035, 0.013, 0.015]]))
    add(shin, 'accent', slab([[-0.036, -0.05], [-0.026, -0.05], [-0.022, -0.13], [-0.03, -0.12]], -0.013, 0.013, 0.003))
    const foot = group(shin, 0, -B + 0.024, 0)
    add(foot, 'mid', cyl(0.018, 0.04, 0, 0.006, 0, 'x', 14))
    add(foot, 'dark', slab([[-0.062, -0.052], [-0.055, -0.03], [-0.015, 0.0], [0.02, -0.004], [0.034, -0.03], [0.034, -0.052]], -0.028, 0.028, 0.008))
    add(foot, 'black', slab([[-0.064, -0.053], [0.036, -0.053], [0.036, -0.044], [-0.062, -0.044]], -0.03, 0.03, 0.003))
    return { hip, thigh, shin, foot, i, j, y: 0 }
  })
  k.build()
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
      const [a, k] = bend(fore, down, A, B, -1)
      g.thigh.rotation.x = a - pitch
      g.shin.rotation.x = k
      g.foot.rotation.x = -(a + k) - (l ? 0.3 * amp * (f < 0 ? 1 : -0.7) : 0)
    }
    head.rotation.set((1 - amp) * Math.sin(s.t * 0.7) * 0.05 - pitch * 0.5, (1 - amp) * Math.sin(s.t * 0.45) * 0.22, 0)
  }
}

// ---------- H-01 at home and X-01 on the factory floor ----------
function humanoid(k: Kit, work = false) {
  const { add, group, root } = k
  const A = 0.4, B = 0.42, F = 0.075, AU = 0.27, AF = 0.27
  const plate = work ? 'dark' : 'bone', under = work ? 'mid' : 'black', b = work ? 1.5 : 1
  const wide = (r: Ring[], s = b): Ring[] => r.map(([y, w, d, z = 0, x = 0]) => [y, w * s, d * s, z * s, x])
  /** High-visibility band: yellow, silver, yellow. */
  const band = (g: T.Object3D, y: number, w: number, d: number, z = 0) => { if (work) { add(g, 'accent', ...loft([[y + 0.028, w, d, z], [y + 0.01, w, d, z]]), ...loft([[y - 0.01, w, d, z], [y - 0.028, w, d, z]])); add(g, 'silver', ...loft([[y + 0.01, w * 1.004, d * 1.004, z], [y - 0.01, w * 1.004, d * 1.004, z]])) } }
  const hips = group(root)
  add(hips, 'black', ...loft([[0.14, 0.075, 0.06], [0.06, 0.085, 0.07], [-0.02, 0.095, 0.075], [-0.07, 0.05, 0.05]]))
  add(hips, plate, slabZ([[-0.05, 0.075], [0.05, 0.075], [0.066, 0.03], [0.026, -0.085], [-0.026, -0.085], [-0.066, 0.03]], -0.094, -0.05, 0.01), ...both((e) => slab([[-0.05, 0.075], [0.05, 0.075], [0.07, 0.02], [0.03, -0.03], [-0.05, -0.01]], e * 0.085, e * 0.125, 0.012)))
  add(hips, 'accent', slabZ([[-0.08, 0.088], [0.08, 0.088], [0.055, 0.056], [-0.055, 0.056]], -0.1, -0.06, 0.006))
  const chest = group(hips, 0, 0.16, 0)
  add(chest, 'black', ...loft(wide([[-0.03, 0.07, 0.055], [0.06, 0.08, 0.062], [0.14, 0.12, 0.08], [0.3, 0.165, 0.09], [0.38, 0.1, 0.06]])), cyl(0.045, 0.12, 0, 0.43, 0.005, 'y', 14))
  add(chest, under, ...[0, 1, 2].map((i) => slabZ([[-0.055 - i * 0.006, 0.02], [0.055 + i * 0.006, 0.02], [0.05 + i * 0.006, -0.012], [-0.05 - i * 0.006, -0.012]].map(([x, y]) => [x * b, y + 0.01 + i * 0.038]), -0.072 * b, -0.04, 0.005)))
  add(chest, plate, slabZ([[-0.08, 0.385], [0.08, 0.385], [0.13, 0.31], [0.115, 0.2], [0.05, 0.115], [-0.05, 0.115], [-0.115, 0.2], [-0.13, 0.31]].map(([x, y]) => [x * b, y]), -0.125 * b, -0.06, 0.028), ...both((e) => slab([[-0.09, 0.3], [0.05, 0.32], [0.07, 0.2], [-0.04, 0.13], [-0.09, 0.19]], e * 0.1 * b, e * 0.152 * b, 0.02)))
  add(chest, 'black', slabZ([[-0.05, 0.372], [0.05, 0.372], [0.04, 0.35], [-0.04, 0.35]], -0.128 * b, -0.1, 0.003))
  add(chest, 'accent', ...both((e) => slabZ([[0.108, 0.245], [0.122, 0.235], [0.085, 0.14], [0.07, 0.145]].map(([x, y]) => [e * x * b, y]), -0.112 * b, -0.07, 0.003)))
  if (work) {
    // A factory: three-tooth roof and a chimney
    const y = 0.262, z = -0.1895
    add(chest, 'white', box(0.07, 0.022, 0.004, 0, y - 0.012, z), ...[-1, 0, 1].map((i) => hull([[-0.012, 0, 0], [0.012, 0, 0], [0.012, 0.018, 0], [-0.012, 0, 0.004], [0.012, 0, 0.004], [0.012, 0.018, 0.004]].map(([a, c, d]) => [a + i * 0.0235, c + y - 0.001, d + z - 0.002]))), box(0.01, 0.05, 0.004, 0.027, y + 0.015, z))
    add(chest, 'accent', ...slashes(5, 0.017, onZ(0, 0.205, -0.1895)))
    add(chest, 'mid', slab([[0.1, 0.4], [0.19, 0.38], [0.21, 0.16], [0.19, 0.08], [0.1, 0.1]], -0.12, 0.12, 0.022))
    add(chest, 'accent', slabZ([[-0.07, 0.36], [0.07, 0.36], [0.07, 0.25], [-0.07, 0.25]], 0.2, 0.216, 0.006))
    add(chest, 'black', ...both((e) => [tube([[e * 0.1, 0.36, 0.17], [e * 0.12, 0.47, 0.13], [e * 0.1, 0.53, 0.05], [e * 0.075, 0.55, 0.0]], 0.013, 14), rod([e * 0.13, 0.36, 0.19], [e * 0.1, 0.06, 0.16], 0.012, 6)]))
  } else {
    const roof = (z: number, s: number) => [...both((e) => box(0.034 * s, 0.006 * s, 0.004, e * 0.013 * s, 0.283 + 0.022 * s, z, 0, 0, e * -0.72)), ...both((e) => box(0.006 * s, 0.03 * s, 0.004, e * 0.017 * s, 0.283, z)), box(0.04 * s, 0.006 * s, 0.004, 0, 0.283 - 0.015 * s, z), box(0.008 * s, 0.018 * s, 0.004, 0, 0.283 - 0.007 * s, z)]
    add(chest, 'black', ...roof(-0.1265, 1), ...slashes(3, 0.013, onZ(0, 0.215, -0.1265)))
    add(chest, 'dark', slab([[0.07, 0.37], [0.13, 0.35], [0.135, 0.17], [0.07, 0.14]], -0.085, 0.085, 0.016))
    add(chest, 'glow', ...roof(0.137, 0.9), ...[0, 1].map((i) => box(0.05, 0.004, 0.004, 0, 0.235 - i * 0.012, 0.137)))
  }
  const head = group(chest, 0, 0.49, 0)
  if (work) {
    add(head, 'dark', ...loft([[-0.035, 0.045, 0.05, -0.01], [0.02, 0.07, 0.085, -0.008], [0.11, 0.08, 0.1], [0.17, 0.076, 0.095, 0.004], [0.205, 0.05, 0.065, 0.01]], 0.5))
    add(head, 'mid', slabZ([[-0.05, 0.19], [0.05, 0.19], [0.062, 0.12], [0.046, 0.075], [-0.046, 0.075], [-0.062, 0.12]], -0.108, -0.07, 0.01), ...both((e) => cyl(0.034, 0.018, e * 0.082, 0.08, 0.02, 'x', 16)))
    add(head, 'black', slabZ([[-0.044, 0.07], [0.044, 0.07], [0.036, 0.0], [0.022, -0.022], [-0.022, -0.022], [-0.036, 0.0]], -0.104, -0.06, 0.008))
    add(head, 'glow', box(0.052, 0.012, 0.006, 0, 0.062, -0.11), ...both((e) => box(0.024, 0.011, 0.006, e * 0.034, 0.055, -0.108, 0, 0, e * -0.6)))
  } else {
    add(head, 'black', ...loft([[-0.03, 0.042, 0.045, -0.008], [0.03, 0.066, 0.082, -0.01], [0.1, 0.076, 0.1, -0.004], [0.15, 0.072, 0.096], [0.19, 0.045, 0.062, 0.006]], 0.6))
    add(head, 'bone', slab([[-0.06, 0.172], [-0.02, 0.2], [0.04, 0.198], [0.095, 0.15], [0.1, 0.07], [0.07, 0.04], [0.03, 0.12]], -0.07, 0.07, 0.03), ...both((e) => slab([[-0.075, 0.075], [0.0, 0.11], [0.05, 0.08], [0.03, -0.01], [-0.055, -0.02]], e * 0.052, e * 0.079, 0.012)))
    add(head, 'glow', box(0.1, 0.009, 0.006, 0, 0.098, -0.108), ...both((e) => [box(0.026, 0.009, 0.006, e * 0.06, 0.099, -0.099, 0, e * -0.7), ring(0.024, 0.0035, e * 0.086, 0.07, 0.012, 'x', 24)]))
    add(head, 'black', ...both((e) => cyl(0.031, 0.02, e * 0.076, 0.07, 0.012, 'x', 20)))
  }
  const legs = [-1, 1].map((i) => {
    const e = i as 1 | -1, thigh = group(hips, i * (work ? 0.128 : 0.09), -0.03, 0)
    add(thigh, 'black', cyl(0.055, 0.07, 0, 0, 0, 'x', 16), ...loft(wide([[0.02, 0.045, 0.055], [-0.14, 0.05, 0.058], [-0.33, 0.036, 0.042], [-A, 0.034, 0.036]])))
    add(thigh, plate, ...loft(wide([[0.0, 0.04, 0.05, -0.02, e * 0.012], [-0.07, 0.054, 0.056, -0.016, e * 0.01], [-0.2, 0.05, 0.05, -0.014, e * 0.004], [-0.3, 0.036, 0.034, -0.016]])))
    add(thigh, 'accent', slab([[-0.02, -0.02], [0.005, -0.04], [0.005, -0.2], [-0.012, -0.22]], e * 0.062 * b, e * 0.069 * b, 0.003))
    band(thigh, -0.225, 0.054 * b, 0.056 * b, -0.016 * b)
    add(thigh, work ? 'mid' : 'metal', cyl(0.036 * b, 0.09 * b, 0, -A, 0, 'x', 18))
    if (!work) add(thigh, 'glow', ring(0.026, 0.003, e * 0.046, -A, 0, 'x', 24))
    const shin = group(thigh, 0, -A, 0)
    add(shin, plate, slabZ([[-0.034, 0.05], [0.034, 0.05], [0.042, 0.01], [0.03, -0.045], [-0.03, -0.045], [-0.042, 0.01]].map(([x, y]) => [x * b, y]), -0.068 * b, -0.03, 0.012), ...loft(wide([[-0.045, 0.034, 0.034, -0.012], [-0.1, 0.05, 0.05, 0.004], [-0.17, 0.048, 0.048, 0.004], [-0.3, 0.03, 0.03, -0.006], [-0.35, 0.03, 0.03, -0.006]])))
    add(shin, 'black', ...loft(wide([[0, 0.028, 0.03], [-0.36, 0.022, 0.024], [-B, 0.024, 0.026]])))
    if (work) { band(shin, -0.2, 0.05 * b, 0.05 * b, 0.003 * b); add(shin, 'metal', rod([e * 0.02, -0.2, 0.085], [e * 0.02, -0.37, 0.06], 0.009, 8)) }
    else add(shin, 'accent', slab([[0.0, -0.08], [0.03, -0.1], [0.02, -0.24], [0.004, -0.26]], e * 0.04, e * 0.0515, 0.003))
    const foot = group(shin, 0, -B, 0)
    add(foot, plate, slab([[-0.15, -F + 0.012], [-0.145, -F + 0.035], [-0.05, 0.005], [0.03, 0.01], [0.06, -F + 0.04], [0.06, -F + 0.012]], -0.044 * b, 0.044 * b, 0.014))
    add(foot, 'black', slab([[-0.155, -F], [0.066, -F], [0.066, -F + 0.02], [-0.15, -F + 0.02]], -0.05 * b, 0.05 * b, 0.005), cyl(0.028, 0.078 * b, 0, -0.004, 0.01, 'x', 16))
    if (work) add(foot, 'accent', ...both((s) => ring(0.026, 0.006, s * 0.058, -F + 0.034, 0.036, 'x', 18)), box(0.1, 0.012, 0.006, 0, -F + 0.028, -0.152))
    else add(foot, 'glow', ring(0.02, 0.003, e * 0.042, -0.004, 0.01, 'x', 20))
    return { thigh, shin, foot, i }
  })
  const SX = work ? 0.3 : 0.222
  const arms = [-1, 1].map((i) => {
    const e = i as 1 | -1, up = group(chest, i * SX, 0.33, 0)
    add(up, 'black', plain(new T.IcosahedronGeometry(0.056 * b, 1)), ...loft(wide([[-0.02, 0.034, 0.038], [-AU, 0.03, 0.032]])), rod([e * -0.1, 0.0, 0], [0, 0, 0], 0.03, 10))
    // The big shoulder plate
    add(up, plate, hull([[-0.045, 0.085, -0.055], [-0.045, 0.085, 0.055], [0.03, 0.09, -0.06], [0.03, 0.09, 0.06], [0.082, 0.03, -0.068], [0.082, 0.03, 0.068], [0.088, -0.06, -0.05], [0.088, -0.06, 0.05], [0.06, -0.11, -0.03], [0.06, -0.11, 0.03], [0.02, 0.02, -0.07], [0.02, 0.02, 0.07]].map(([x, y, z]) => [e * x * b, y * (work ? 1.15 : 1), z * b])))
    if (work) add(up, 'accent', hull([[-0.03, 0.09, -0.05], [-0.03, 0.09, 0.05], [0.032, 0.094, -0.055], [0.032, 0.094, 0.055], [0.086, 0.032, -0.062], [0.086, 0.032, 0.062], [0.05, 0.03, 0], [0, 0.06, 0]].map(([x, y, z]) => [e * x * b, y * 1.15 + 0.002, z * b])))
    else add(up, 'black', ...slashes(3, 0.012, onX(e * 0.0895, -0.012, 0)))
    add(up, plate, ...loft(wide([[-0.1, 0.034, 0.036], [-0.14, 0.041, 0.043], [-0.215, 0.034, 0.035]])))
    if (work) add(up, 'accent', ...loft([[-0.15, 0.064, 0.067], [-0.19, 0.06, 0.062]]))
    add(up, work ? 'mid' : 'metal', cyl(0.032 * b, 0.066 * b, 0, -AU, 0, 'x', 16))
    if (!work) add(up, 'glow', ring(0.02, 0.003, e * 0.034, -AU, 0, 'x', 20))
    const low = group(up, 0, -AU, 0)
    add(low, plate, ...loft(wide([[-0.03, 0.03, 0.032], [-0.07, 0.042, 0.044], [-0.16, 0.036, 0.038], [-0.215, 0.026, 0.028]])))
    band(low, -0.11, 0.043 * b, 0.045 * b)
    add(low, 'black', cyl(0.022, 0.05, 0, -AF + 0.035, 0, 'y', 12), ...loft([[-AF + 0.012, 0.016, 0.03], [-AF - 0.03, 0.019, 0.036], [-AF - 0.055, 0.015, 0.034]]), ...[-1.5, -0.5, 0.5, 1.5].flatMap((n) => [rod([0, -AF - 0.05, n * 0.017], [-e * 0.004, -AF - 0.085, n * 0.018], 0.0085, 6), rod([-e * 0.004, -AF - 0.085, n * 0.018], [-e * 0.014, -AF - 0.115, n * 0.017], 0.0075, 6)]), rod([-e * 0.012, -AF - 0.015, -0.03], [-e * 0.03, -AF - 0.05, -0.048], 0.0095, 6))
    add(low, under === 'black' ? 'dark' : 'mid', ...loft([[-AF + 0.008, 0.02, 0.034], [-AF - 0.026, 0.022, 0.039]], 0.3))
    return { up, low, i }
  })
  k.build()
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

// ---------- A-01 factory arm ----------
export const SHOULDER = 30 * U
function arm(k: Kit) {
  const { add, group, root } = k
  const A = 58 * U, B = 58 * U, TOOL = 14 * U
  // The base is bolted down, so it stays put while everything above it turns
  const base = group(root)
  const oct = (r: number, c = 0.42): P2[] => [[-r, -r * c], [-r * c, -r], [r * c, -r], [r, -r * c], [r, r * c], [r * c, r], [-r * c, r], [-r, r * c]]
  add(base, 'black', slabY(oct(0.47), 0, 0.06, 0.014))
  add(base, 'dark', hull([...oct(0.44).map(([x, z]) => [x, 0.05, z]), ...oct(0.36).map(([x, z]) => [x, 0.3, z])]))
  for (let i = 0; i < 4; i++) {
    const turn = (g: T.BufferGeometry) => g.rotateY((i * PI) / 2)
    add(base, 'accent', ...both((e) => turn(hull([[0.19, 0.075, -0.445], [0.13, 0.075, -0.447], [0.19, 0.24, -0.392], [0.15, 0.24, -0.392], [0.1, 0.21, -0.402], [0.12, 0.24, -0.392], [0.19, 0.075, -0.42], [0.19, 0.24, -0.37]].map(([x, y, z]) => [e * x, y, z])))))
    add(base, 'black', turn(box(0.13, 0.05, 0.01, 0, 0.18, -0.408, -0.31)))
    add(base, 'metal', ...both((e) => turn(cyl(0.02, 0.02, e * 0.34, 0.068, -0.3, 'y', 6))))
  }
  add(base, 'metal', cyl(0.35, 0.03, 0, 0.312, 0, 'y', 40))
  add(root, 'mid', cyl(0.33, 0.05, 0, 0.352, 0, 'y', 40), cyl(0.3, 0.05, 0, 0.4, 0, 'y', 40))
  add(root, 'black', ring(0.335, 0.012, 0, 0.352, 0, 'y', 40))
  // Turret with the big shoulder joint
  const S = SHOULDER
  add(root, 'accent', ...both((e) => slab([[0.3, 0.42], [0.33, 0.62], [0.16, S + 0.17], [-0.12, S + 0.2], [-0.24, S], [-0.22, 0.6], [-0.28, 0.42]], e * 0.2, e * 0.3, 0.03)))
  add(root, 'dark', slab([[0.34, 0.42], [0.34, 0.7], [0.2, S], [-0.05, 0.72], [-0.28, 0.5], [-0.28, 0.42]], -0.2, 0.2, 0.03), ...both((e) => cyl(0.2, 0.04, e * 0.315, S, 0, 'x', 36)))
  add(root, 'mid', ...both((e) => cyl(0.15, 0.03, e * 0.335, S, 0, 'x', 32)))
  add(root, 'black', ...both((e) => [...[0, 1, 2].map((i) => box(0.004, 0.012, 0.09, e * 0.302, 0.5 + i * 0.03, 0.16)), ...[0, 1, 2, 3, 4, 5].map((i) => cyl(0.013, 0.02, e * 0.345, S + Math.cos((i * PI) / 3) * 0.115, Math.sin((i * PI) / 3) * 0.115, 'x', 6))]))
  add(root, 'led', cyl(0.028, 0.05, 0.22, S + 0.2, 0.12, 'y', 14, 0.022))
  const joint = (g: T.Object3D, r: number, w: number) => {
    add(g, 'accent', cyl(r, w, 0, 0, 0, 'x', 36))
    add(g, 'dark', cyl(r * 0.76, w * 1.12, 0, 0, 0, 'x', 32))
    add(g, 'black', ...both((e) => [0, 1, 2, 3, 4, 5].map((i) => cyl(r * 0.07, 0.02, e * w * 0.56, Math.cos((i * PI) / 3) * r * 0.55, Math.sin((i * PI) / 3) * r * 0.55, 'x', 6))))
  }
  const upper = group(root, 0, S, 0)
  add(upper, 'dark', cyl(0.18, 0.38, 0, 0, 0, 'x', 32), ...loft([[0.05, 0.19, 0.22], [0.4, 0.18, 0.21], [A * 0.62, 0.155, 0.175], [A - 0.1, 0.14, 0.15]], 0.35))
  add(upper, 'accent', ...loft([[0.24, 0.192, 0.226], [0.31, 0.19, 0.223]], 0.35), ...loft([[0.39, 0.187, 0.217], [0.46, 0.184, 0.212]], 0.35))
  add(upper, 'silver', ...loft([[0.31, 0.188, 0.222], [0.39, 0.186, 0.217]], 0.35))
  add(upper, 'mid', ...both((e) => slab([[-0.06, 0.62], [0.06, 0.62], [0.05, A - 0.32], [-0.05, A - 0.32]], e * 0.13, e * 0.172, 0.012)))
  add(upper, 'black', tube([[0.1, 0.1, 0.17], [0.12, 0.35, 0.31], [0.1, 0.8, 0.27], [0.09, 1.25, 0.28], [0.08, A - 0.12, 0.2]], 0.034))
  add(upper, 'accent', ...[0.36, 0.84, 1.3].map((y) => box(0.09, 0.05, 0.09, 0.1, y, y === 0.36 ? 0.305 : 0.275)))
  const fore = group(upper, 0, A, 0)
  joint(fore, 0.25, 0.36)
  add(fore, 'dark', ...loft([[0.1, 0.155, 0.2], [0.45, 0.145, 0.175], [B * 0.55, 0.12, 0.14]], 0.35), ...loft([[B * 0.55, 0.1, 0.115], [B - 0.08, 0.09, 0.095]], 0.35))
  add(fore, 'accent', ...loft([[B * 0.52, 0.134, 0.152], [B * 0.68, 0.118, 0.134]], 0.35), ...both((e) => slab([[-0.12, 0.2], [0.02, 0.2], [-0.06, 0.4], [-0.135, 0.4]], e * 0.12, e * 0.166, 0.008)))
  // The factory mark and hazard bars run along the link
  const lay = (e: 1 | -1, y: number) => (g: T.BufferGeometry) => g.rotateZ(-PI / 2 * e).rotateY((e * PI) / 2).translate(e * 0.15, y, 0.02)
  add(fore, 'white', ...both((e) => [box(0.11, 0.034, 0.006, 0, -0.02, 0), ...[-1, 0, 1].map((i) => hull([[-0.018, 0, -0.003], [0.018, 0, -0.003], [0.018, 0.03, -0.003], [-0.018, 0, 0.003], [0.018, 0, 0.003], [0.018, 0.03, 0.003]].map(([a, c, d]) => [a + i * 0.037, c - 0.003, d]))), box(0.016, 0.08, 0.006, 0.043, 0.02, 0)].map(lay(e, 0.56))))
  add(fore, 'accent', ...both((e) => slashes(4, 0.05, lay(e, 0.78))))
  add(fore, 'black', tube([[0.06, -0.12, 0.2], [0.07, 0.1, 0.26], [0.07, 0.6, 0.24], [0.06, 1.2, 0.21], [0.05, B - 0.1, 0.13], [0.04, B, 0.11]], 0.03))
  add(fore, 'accent', ...[0.16, 1.16].map((y) => box(0.08, 0.05, 0.08, 0.07, y, y < 1 ? 0.255 : 0.2)))
  const wrist = group(fore, 0, B, 0)
  joint(wrist, 0.135, 0.25)
  const tool = group(wrist)
  add(tool, 'dark', cyl(0.085, 0.09, 0, -0.135, 0, 'y', 28), cyl(0.07, 0.06, 0, -0.235, 0, 'y', 28))
  add(tool, 'metal', cyl(0.095, 0.02, 0, -0.18, 0, 'y', 28))
  add(tool, 'accent', cyl(0.09, 0.03, 0, -0.205, 0, 'y', 28))
  add(tool, 'dark', slabY([[-0.15, -0.045], [-0.12, -0.065], [0.12, -0.065], [0.15, -0.045], [0.15, 0.045], [0.12, 0.065], [-0.12, 0.065], [-0.15, 0.045]], -0.31, -0.25, 0.01))
  add(tool, 'accent', box(0.12, 0.022, 0.136, 0, -0.282, 0))
  const fingers = [-1, 1].map((i) => {
    const e = i as 1 | -1, f = group(tool, i * 0.13, -0.27, 0), L = TOOL - 0.27 + 0.1
    add(f, 'mid', hull([[-0.02, 0, -0.045], [0.02, 0, -0.045], [-0.02, 0, 0.045], [0.02, 0, 0.045], [0.05, -L * 0.45, -0.045], [0.05, -L * 0.45, 0.045], [0.005, -L * 0.45, -0.045], [0.005, -L * 0.45, 0.045]].map(([x, y, z]) => [e * x, y, z])), hull([[0.05, -L * 0.45, -0.045], [0.05, -L * 0.45, 0.045], [0.005, -L * 0.45, -0.045], [0.005, -L * 0.45, 0.045], [-0.016, -L, -0.03], [-0.016, -L, 0.03], [0.004, -L, -0.03], [0.004, -L, 0.03]].map(([x, y, z]) => [e * x, y, z])))
    add(f, 'metal', cyl(0.024, 0.1, e * 0.026, -L * 0.45, 0, 'z', 14))
    add(f, 'black', ...[0, 1, 2, 3].map((n) => box(0.012, 0.012, 0.06, e * (-0.012 + n * 0.004), -L + 0.02 + n * 0.028, 0)))
    return { f, i }
  })
  k.build()
  let r = 45, z = 45, grip = 0.2
  return (s: Motion) => {
    base.rotation.y = -root.rotation.y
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

// ---------- D-02 delivery robot ----------
function courier(k: Kit) {
  const { m, add, group, root } = k
  const body = group(root)
  add(body, 'black', slab([[-0.27, 0.2], [0.28, 0.2], [0.26, 0.13], [-0.22, 0.12]], -0.13, 0.13, 0.02), ...both((e) => [-0.225, 0, 0.225].map((z) => rod([e * 0.1, 0.18, z], [e * 0.17, 0.12, z], 0.016, 8))))
  add(body, 'dark', slab([[-0.325, 0.325], [-0.3, 0.2], [-0.24, 0.15], [-0.2, 0.17], [-0.14, 0.235], [0.3, 0.235], [0.325, 0.29], [0.32, 0.365], [-0.2, 0.365]], -0.2, 0.2, 0.026))
  add(body, 'pale', slab([[-0.33, 0.32], [-0.17, 0.398], [-0.02, 0.424], [0.25, 0.418], [0.325, 0.37], [0.325, 0.345], [-0.31, 0.3]], -0.204, 0.204, 0.045))
  add(body, 'black', box(0.33, 0.004, 0.006, 0, 0.4245, -0.02), slab([[-0.27, 0.36], [-0.2, 0.392], [-0.19, 0.376], [-0.26, 0.342]], -0.08, 0.08, 0.006), slab([[0.03, 0.42], [0.05, 0.446], [0.17, 0.446], [0.19, 0.418]], -0.075, 0.075, 0.008))
  add(body, 'mid', ...both((e) => slab([[-0.11, 0.33], [-0.09, 0.345], [0.25, 0.345], [0.27, 0.33], [0.27, 0.262], [0.25, 0.247], [-0.03, 0.247], [-0.06, 0.262]], e * 0.19, e * 0.208, 0.008)))
  add(body, 'white', ...both((e) => mark(0.105, onX(e * 0.21, 0.296, 0.09))))
  // The light runs right across the front, then turns the corners
  add(body, 'glow', box(0.2, 0.016, 0.01, 0, 0.292, -0.327), ...both((e) => [box(0.09, 0.016, 0.01, e * 0.14, 0.302, -0.321, 0, e * -0.16, e * 0.26), box(0.008, 0.012, 0.055, e * 0.199, 0.25, -0.17), box(0.008, 0.012, 0.05, e * 0.2, 0.355, 0.28)]))
  add(body, 'accent', box(0.2, 0.012, 0.008, 0, 0.335, 0.325))
  add(body, 'black', slabZ([[-0.115, 0.272], [0.115, 0.272], [0.085, 0.175], [-0.085, 0.175]], -0.33, -0.28, 0.012), ...both((e) => cyl(0.012, 0.01, e * 0.075, 0.245, -0.331, 'z', 12)))
  camera(k, body, 0.225, -0.345, 0.037)
  add(body, 'dark', cyl(0.022, 0.03, 0.13, 0.42, 0.24, 'y', 8), cyl(0.0085, 0.5, 0.13, 0.67, 0.24, 'y', 10), slab([[0.25, 0.9], [0.37, 0.875], [0.37, 0.83], [0.25, 0.8]], 0.127, 0.133, 0.001))
  add(body, 'white', ...both((e) => mark(0.045, onX(0.13 + e * 0.004, 0.85, 0.3))))
  add(body, 'led', cyl(0.014, 0.036, 0.13, 0.94, 0.24, 'y', 12, 0.01))
  const wheels = ([-1, 1] as const).flatMap((i) => [-1, 0, 1].map((j) => {
    const g = group(root, i * 0.182, 0.108, j * 0.222)
    wheel(k, g, 0.108, 0.094, i, 'white', 16)
    return { g, i }
  }))
  k.build()
  return (s: Motion) => {
    for (const w of wheels) w.g.rotation.x -= ((s.v * U + ((w.i < 0 ? 1 : -1) * s.w * PI * 0.18) / 180) * s.dt) / 0.108
    body.rotation.x = ease(body.rotation.x, -s.v * 0.0004, s.dt)
    m.led.emissiveIntensity = Math.sin(s.t * 4) > 0 ? 3 : 0.8
  }
}

// ---------- H-03 home cleaner ----------
function cleaner(k: Kit) {
  const { m, add, group, root } = k
  const arc = (r: number, h: number, y: number, a: number, len: number) => plain(new T.CylinderGeometry(r, r, h, 40, 1, true, a, len).translate(0, y, 0))
  add(root, 'black', cyl(0.262, 0.05, 0, 0.04, 0, 'y', 56, 0.288))
  add(root, 'white', cyl(0.289, 0.082, 0, 0.106, 0, 'y', 56), cyl(0.289, 0.016, 0, 0.155, 0, 'y', 56, 0.272))
  add(root, 'pale', ring(0.255, 0.0025, 0, 0.1632, 0, 'y', 56))
  add(root, 'accent', arc(0.2902, 0.013, 0.098, PI * -0.38, PI * 0.76))
  add(root, 'black', arc(0.2908, 0.048, 0.112, PI * 0.62, PI * 0.76))
  add(root, 'glow', arc(0.2922, 0.008, 0.116, PI * 0.72, PI * 0.56))
  add(root, 'black', cyl(0.088, 0.05, 0, 0.187, 0.09, 'y', 40), cyl(0.074, 0.006, 0, 0.214, 0.09, 'y', 36))
  add(root, 'accent', ring(0.08, 0.0055, 0, 0.212, 0.09, 'y', 40))
  add(root, 'led', cyl(0.026, 0.008, 0, 0.167, -0.09, 'y', 24))
  const brush = [-1, 1].map((i) => {
    const g = group(root, i * 0.19, 0.024, -0.19)
    add(g, 'black', cyl(0.024, 0.03, 0, 0.008, 0, 'y', 12), ...[0, 1, 2].map((n) => hull([[0.015, 0.006, -0.006], [0.015, 0.006, 0.006], [0.125, -0.014, -0.011], [0.125, -0.014, 0.011], [0.015, 0.0, 0], [0.125, -0.019, 0]]).rotateY((n * PI * 2) / 3)))
    return g
  })
  k.build()
  m.led.color.set('#ffa51f'); m.led.emissive.set('#ff8a00'); m.led.emissiveIntensity = 0.4
  return (s: Motion) => { if (s.busy) brush.forEach((b, i) => (b.rotation.y += s.dt * (i ? -13 : 13))) }
}

// ---------- M-01 mower ----------
function mower(k: Kit) {
  const { m, add, group, root } = k
  add(root, 'black', slabY([[-0.16, -0.345], [0.16, -0.345], [0.225, -0.27], [0.235, -0.02], [0.16, 0.08], [-0.16, 0.08], [-0.235, -0.02], [-0.225, -0.27]], 0.022, 0.088, 0.016))
  add(root, 'dark', slab([[-0.325, 0.085], [-0.32, 0.125], [-0.1, 0.18], [0.3, 0.19], [0.32, 0.1], [0.28, 0.06], [-0.28, 0.06]], -0.16, 0.16, 0.02))
  add(root, 'shell', slab([[-0.318, 0.13], [-0.12, 0.23], [0.05, 0.25], [0.23, 0.242], [0.325, 0.18], [0.32, 0.14], [0.05, 0.17], [-0.12, 0.15], [-0.29, 0.108]], -0.176, 0.176, 0.048), ...both((e) => slab([[-0.24, 0.135], [-0.13, 0.19], [-0.02, 0.2], [-0.07, 0.13], [-0.15, 0.085], [-0.22, 0.1]], e * 0.12, e * 0.205, 0.02)))
  add(root, 'dark', slab([[-0.285, 0.155], [-0.125, 0.238], [0.09, 0.256], [0.12, 0.24], [-0.1, 0.2], [-0.27, 0.135]], -0.09, 0.09, 0.008))
  add(root, 'white', ...mark(0.085, onY(0, 0.2145, -0.18, -0.47)))
  add(root, 'black', ...both((e) => [slab([[-0.13, 0.226], [-0.11, 0.246], [0.0, 0.256], [0.03, 0.24]], e * 0.105, e * 0.128, 0.006), slab([[-0.2, 0.17], [-0.12, 0.215], [-0.1, 0.212], [-0.18, 0.16]], e * 0.17, e * 0.186, 0.004)]))
  add(root, 'accent', ...both((e) => [slab([[-0.115, 0.1], [-0.05, 0.158], [-0.01, 0.148], [-0.07, 0.092]], e * 0.16, e * 0.212, 0.006), slab([[-0.05, 0.158], [0.07, 0.176], [0.065, 0.15], [-0.03, 0.138]], e * 0.16, e * 0.206, 0.005)]), slab([[0.2, 0.236], [0.22, 0.262], [0.265, 0.252], [0.27, 0.225]], -0.06, 0.06, 0.006))
  add(root, 'dark', ...both((e) => slabY([[e * 0.06, -0.338], [e * 0.12, -0.33], [e * 0.192, -0.262], [e * 0.192, -0.2], [e * 0.06, -0.22]], 0.085, 0.142, 0.014)))
  lamps(k, root, 0.142, 0.119, -0.309, 0.1, 0.76, 0.22)
  camera(k, root, 0.106, -0.345, 0.03)
  // Navigation sensor, status beacon and the blade underneath
  add(root, 'black', cyl(0.074, 0.05, 0, 0.268, 0.035, 'y', 32, 0.068))
  add(root, 'glow', cyl(0.0735, 0.009, 0, 0.274, 0.035, 'y', 32, 0.0732))
  add(root, 'mid', cyl(0.06, 0.004, 0, 0.294, 0.035, 'y', 28))
  add(root, 'dark', cyl(0.016, 0.03, 0.12, 0.248, 0.23, 'y', 8), cyl(0.0085, 0.1, 0.12, 0.31, 0.23, 'y', 10))
  add(root, 'led', cyl(0.013, 0.034, 0.12, 0.375, 0.23, 'y', 12, 0.01))
  const blade = group(root, 0, 0.018, -0.1)
  add(blade, 'metal', box(0.32, 0.004, 0.03, 0, 0, 0), cyl(0.03, 0.01, 0, 0.004, 0, 'y', 14))
  const wheels = ([-1, 1] as const).map((i) => { const g = group(root, i * 0.215, 0.112, 0.17); wheel(k, g, 0.112, 0.075, i, 'accent', 18); add(g, 'white', ...mark(0.05, onX(i * 0.046, 0, 0))); return { g, i } })
  k.build()
  return (s: Motion) => {
    for (const w of wheels) w.g.rotation.x -= ((s.v * U + ((w.i < 0 ? 1 : -1) * s.w * PI * 0.215) / 180) * s.dt) / 0.112
    if (s.busy) blade.rotation.y += s.dt * 34
    m.led.emissiveIntensity = Math.sin(s.t * 4) > 0 ? 3 : 0.8
  }
}

/** The colour each unit was designed in, and the colour of its lamps. */
const PAINT: Record<Exclude<RobotKind, 'rover'>, [string, string]> = { mower: [ORIGINAL, '#dff1ff'], cleaner: ['#ff5f4b', '#35dfe0'], courier: ['#d9dcdf', '#e4f3ff'], dog: ['#f5a300', '#ffa200'], drone: ['#f59a00', '#ff9a00'], humanoid: ['#d3bd9b', '#fff0d2'], worker: ['#fcc21a', '#ffc400'], arm: ['#fcc21a', '#ffc400'] }
const MAKE = { drone, dog, humanoid: (k: Kit) => humanoid(k), worker: (k: Kit) => humanoid(k, true), arm, courier, cleaner, mower }
export function makeFamily(kind: Exclude<RobotKind, 'rover'>, low = false): RobotModel {
  const [paint, lamp] = PAINT[kind], k = kit(low, paint, lamp), tick = MAKE[kind](k), rest = kind === 'cleaner' ? '#ffa51f' : lamp
  return {
    root: k.root, parts: noParts(), wheels: [], tick,
    setFinish: (hex) => void k.m.accent.color.set(!hex || hex === ORIGINAL ? paint : hex),
    setExtra: () => {},
    setLight(c) {
      const on = !!c && c !== 'off', hex = LIGHTS[c] ?? (on ? c : rest)
      for (const l of kind === 'humanoid' || kind === 'worker' || kind === 'dog' || kind === 'drone' ? [k.m.led, k.m.glow] : [k.m.led]) { l.color.set(hex); l.emissive.set(hex); l.emissiveIntensity = on ? 3.4 : 1.5 }
    },
    setScreen: () => {},
    dispose: () => k.root.traverse((o) => { if (o instanceof T.Mesh || o instanceof T.LineSegments) o.geometry.dispose() }),
  }
}
/** Rough height of each robot in scene units, for framing the camera. */
export const STAND: Record<RobotKind, number> = { rover: 0.42, mower: 0.36, drone: 0.3, dog: 0.65, humanoid: 1.75, worker: 1.8, arm: 2.2, courier: 0.62, cleaner: 0.22 }

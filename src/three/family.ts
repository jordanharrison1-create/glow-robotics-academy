import * as T from 'three'
import type { RobotKind } from '../../engine/types.ts'
import { kit, type Kit } from './kit.ts'
import { makeWorker, WORKER } from './worker.ts'
import { mount, type Figure } from './figure.ts'
import { DOG, HOUND, makeDog } from './dog.ts'
import { makeDrone } from './field.ts'
import { HOME, makeHome } from './home.ts'
import type { Photo } from './photo.ts'
import { ARM, ARMOUR, flex, makeArm } from './robotarm.ts'
import { clamp, Feet, springs, Travel, turnBy } from './gait.ts'
import { LIGHTS, noParts, ORIGINAL, type Motion, type RobotModel } from './robot.ts'
import { COURIER, makeDisc, makeMow, makeVan, MOW, MOWER, VAN } from './rolling.ts'
import { U } from './units.ts'

// The other eight units, modelled from Jordan's spec sheets and working drawings. Every robot faces -Z. Their joints
// are worked out from where the simulator says the body is, so what you see is always what the program did.

const PI = Math.PI
const ease = (a: number, b: number, dt: number, k = 10) => a + (b - a) * (1 - Math.exp(-dt * k))
/** Two-part limb hanging from a joint. Returns the angles that put its end `fore` ahead and `down` below. */
export function bend(fore: number, down: number, a: number, b: number, side: 1 | -1): [number, number] {
  const d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, Math.hypot(fore, down)))
  const top = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))))
  const mid = Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b))))
  return [Math.atan2(fore, down) + side * top, -side * (PI - mid)]
}
/**
 * Puts a two-part leg so its ankle is exactly at a place, given in the space its hip hangs in. `yaw` is which way the
 * knee points. Sideways reach comes from the hip, forwards reach from hip and knee together.
 */
function legTo(leg: T.Group, shin: T.Group, x: number, y: number, z: number, yaw: number, l: { A: number; B: number; a0: number; k0: number; lat: number }, side: 1 | -1) {
  const s = Math.sin(yaw), c = Math.cos(yaw), u = x * c - z * s, fore = x * s + z * c, down = Math.sqrt(Math.max(1, u * u + y * y - l.lat * l.lat))
  const [a, b] = bend(fore, down, l.A, l.B, side)
  leg.rotation.set(l.a0 - a, yaw, Math.atan2(u, -y) - Math.atan2(l.lat, down), 'YZX')
  shin.rotation.x = l.k0 - b
}
const q1 = new T.Quaternion(), q2 = new T.Quaternion(), e1 = new T.Euler(), v1 = new T.Vector3()
/** Holds a foot at an angle to the ground, whatever the leg above it does. */
const level = (foot: T.Object3D, above: T.Object3D[], pitch: number, yaw: number) => {
  q1.identity()
  for (const g of above) q1.multiply(g.quaternion)
  foot.quaternion.copy(q1.invert()).multiply(q2.setFromEuler(e1.set(pitch, yaw, 0, 'YXZ')))
}

// Drawn facing +Z and turned round, so leaning forwards is a positive turn about x in here.

// ---------- Q-04 quadcopter ----------
const DS = 0.00094
function drone(k: Kit) {
  const carry = (k.root.userData.carry = new T.Vector3())
  const x = makeDrone(k.low), { body, cam, ...rotor } = x.joints
  mount(k, x, DS)
  const spins = Object.values(rotor), blur = new T.MeshBasicMaterial({ color: '#8f989f', transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })
  for (const r of spins) r.add(new T.Mesh(new T.RingGeometry(26, 210, 36).rotateX(-PI / 2), blur))
  const winch = new T.Mesh(new T.CylinderGeometry(4, 4, 1, 6).translate(0, -0.5, 0), new T.MeshStandardMaterial({ color: '#8f959b', metalness: 0.7, roughness: 0.4 }))
  winch.scale.y = 110; winch.position.y = -40
  body.add(winch)
  const b = new Travel(), p = springs({ tilt: [1.9, 0.62], roll: [1.9, 0.62], bob: [2.2, 0.55], swayF: [0.75, 0.16], swayS: [0.75, 0.16] })
  let spin = 0, power = 0, was = 0, climb = 0, hung = 0
  return (s: Motion) => {
    const up = s.z > 0.3 || s.busy, air = s.z > 0.3 ? 1 : 0
    if (b.move(s.dt, s)) p.rest()
    const vz = s.dt > 0.002 ? ((s.z - was) * U) / s.dt : 0
    climb = ease(climb, Math.abs(vz) > 6 ? 0 : vz, s.dt, 14)
    was = s.z
    power = ease(power, up ? 1 : 0, s.dt, up ? 5 : 1.6)
    spin += s.dt * power * (46 + clamp(climb * 9, 12))
    // Neighbours turn opposite ways, as on a real quadcopter
    spins.forEach((r, i) => (r.rotation.y = spin * (i === 0 || i === 3 ? 1 : -1)))
    blur.opacity = power * (0.26 + clamp(climb * 0.06, 0.08))
    // It can only push along its own rotors, so to speed up it has to tip forwards, to stop it has to rear back, and to
    // go round a bend it has to lean in. The angle is the one the push really needs, plus some for the air it meets.
    const G = 9.8, idle = air * (s.t ? 1 : 0), px = Math.sin(s.t * 0.83) * 0.022 + Math.sin(s.t * 1.71 + 1) * 0.009, pz = Math.sin(s.t * 0.67 + 2) * 0.02 + Math.sin(s.t * 1.43) * 0.01
    const tilt = p.tilt.step(air * clamp(Math.atan((b.pushF + b.fore * 0.55) / G) + idle * pz * 0.5, 0.44), s.dt), roll = p.roll.step(air * clamp(Math.atan((b.pushS + b.side * 0.55) / G) + idle * px * 0.5, 0.44), s.dt)
    body.rotation.set(tilt, 0, roll, 'YXZ')
    const bob = p.bob.step(-clamp(climb * 0.035, 0.05), s.dt), y = air * Math.min(1, s.z / 8) * (Math.sin(s.t * 2.3) * 0.01 + bob)
    body.position.set((-px * idle) / DS, x.at.body.y + y / DS, (pz * idle) / DS)
    // The camera is held steady against all of it
    cam.rotation.set(-tilt, 0, -roll, 'ZXY')
    winch.visible = s.hold > 0
    // What hangs from the winch swings like a weight on a line
    if (!s.hold) { p.swayF.rest(); p.swayS.rest(); hung = 0 } else hung = Math.min(1, hung + s.dt * 2)
    const sf = p.swayF.step(-clamp(b.pushF / G, 0.4), s.dt) * hung, ss = p.swayS.step(-clamp(b.pushS / G, 0.4), s.dt) * hung
    winch.rotation.set(-sf - tilt, 0, -ss - roll)
    const [ox, oz] = b.out(ss * 0.15 + px * idle, sf * 0.15 + pz * idle, 0, 0)
    carry.set(ox, y, oz)
  }
}

// ---------- K-09 quadruped ----------
const KS = 0.00095
function dog(k: Kit) {
  const x = makeDog(k.low), j = x.joints, A = DOG.thigh * KS, B = DOG.shin * KS, HZ = DOG.reach * KS, TALL = DOG.hip * KS, SIDE = DOG.side * KS
  mount(k, x, KS)
  const legs = (['F', 'B'] as const).flatMap((f) => (['R', 'L'] as const).map((e) => ({ thigh: j[`thigh${f}${e}`], shin: j[`shin${f}${e}`], foot: j[`foot${f}${e}`], i: e === 'R' ? -1 : 1, j: f === 'F' ? -1 : 1 })))
  const b = new Travel(), L = { A: DOG.thigh, B: DOG.shin, a0: DOG.a0, k0: DOG.k0, lat: 0 }, long = (A + B) * 0.985
  // A trot: each front leg goes with the back leg across from it. Faster means longer, quicker strides, and at a run all four leave the ground
  const feet = new Feet(legs.map((g) => [g.i * SIDE, g.j * -HZ, g.i * g.j > 0 ? 0 : 0.5]), { hz: (v) => 1.35 + v * 0.5, duty: (v) => Math.max(0.42, 0.62 - v * 0.075), long: 0.44, lift: 0.085 })
  const p = springs({ pitch: [2.4, 0.7], roll: [2.4, 0.7], high: [3, 0.8], land: [3.2, 0.75], slopeP: [2.6, 0.85], slopeR: [2.6, 0.85], fore: [2, 0.75], head: [2.2, 0.7], nod: [2.2, 0.6] })
  p.high.x = TALL
  for (const g of legs) g.foot.userData.foot = true
  return (s: Motion) => {
    const jump = b.move(s.dt, s), ground = (px: number, pz: number) => { const [r, f] = b.into(px, pz); return s.ground(r, -f) }
    if (jump) { p.rest(); p.high.x = TALL; feet.stand(b, ground); p.land.x = feet.list.reduce((n, f) => n + f.y / 4, 0) }
    feet.land = s.land
    feet.step(s.dt, b, ground, s.stance === 'climb' ? 0.2 : s.stance === 'crouch' ? 0.05 : 0.085)
    const f = feet.list, go = Math.min(1, Math.hypot(b.fore, b.side) / 0.5), base = f.map((g) => (g.q < 0 ? g.y : ground(g.x, g.z)))
    // The body follows the ground its feet are on, sits back to pull away, dips to stop, and leans into a bend
    const mean = p.land.step((base[0] + base[1] + base[2] + base[3]) / 4, s.dt), slope = p.slopeP.step(Math.atan2((base[0] + base[1] - base[2] - base[3]) / 2, HZ * 2) * 0.85, s.dt), cant = p.slopeR.step(Math.atan2((base[0] + base[2] - base[1] - base[3]) / 2, SIDE * 2) * 0.5, s.dt)
    const nose = slope + p.pitch.step(clamp(b.pushF * 0.016, 0.1), s.dt), lean = cant + p.roll.step(clamp(b.pushS * 0.022, 0.13), s.dt)
    const fore = p.fore.step(-clamp(b.pushF * 0.007, 0.04), s.dt), high = p.high.step((s.stance === 'crouch' ? 0.27 : s.stance === 'climb' ? TALL + 0.01 : TALL - go * 0.018) - clamp(Math.abs(b.pushF) * 0.004, 0.03), s.dt)
    let y = mean + high + (1 - go) * Math.sin(s.t * 1.8) * 0.004
    // Never so high that a foot on the ground would have to leave it
    const local = f.map((g) => b.into(g.x, g.z))
    f.forEach((g, i) => { const d = Math.hypot(local[i][0] - legs[i].i * SIDE, local[i][1] - fore - legs[i].j * -HZ); if (g.q < 0) y = Math.min(y, g.y + DOG.ankle * KS + Math.sqrt(Math.max(0.01, long * long - d * d)) + legs[i].j * HZ * Math.sin(nose)) })
    j.body.position.set(0, y / KS, fore / KS)
    j.body.rotation.set(-nose, 0, lean, 'YXZ')
    q2.copy(j.body.quaternion).invert()
    legs.forEach((g, i) => {
      v1.set(-local[i][0] / KS, f[i].y / KS + DOG.ankle, local[i][1] / KS).sub(j.body.position).applyQuaternion(q2).sub(g.thigh.position)
      legTo(g.thigh, g.shin, v1.x, v1.y, v1.z, 0, L, -1)
    })
    legs.forEach((g, i) => (g.foot.userData.down = f[i].q < 0 ? f[i].down : -1))
    legs.forEach((g, i) => level(g.foot, [j.body, g.thigh, g.shin], f[i].q < 0 ? 0 : Math.sin(f[i].q * PI) * (0.55 - f[i].q * 0.75) * go, 0))
    // The head stays level and looks where it is about to go
    j.head.rotation.set(nose * 0.7 + p.nod.step(clamp(-b.pushF * 0.012, 0.09), s.dt) + (go - 1) * Math.sin(s.t * 0.7) * 0.04, p.head.step(clamp(-b.w * 0.16, 0.38), s.dt) + (1 - go) * Math.sin(s.t * 0.45) * 0.2, -lean * 0.7, 'YXZ')
  }
}

// ---------- H-01 at home and X-01 on the factory floor ----------
/** Walking, carrying and stooping for a figure off the drawing board, worked out from its own resting pose. */
function walker(k: Kit, x: Figure, S: number, wide: number) {
  const carried = (k.root.userData.carry = new T.Vector3())
  mount(k, x, S)
  const j = x.joints, at = x.at, dir = (p: string, q: string): [number, number] => [Math.hypot(at[p].y - at[q].y, at[q].z - at[p].z), Math.atan2(at[q].z - at[p].z, at[p].y - at[q].y)]
  const [A, a0] = dir('legR', 'shinR'), [B, s0] = dir('shinR', 'footR'), k0 = s0 - a0, F = at.footR.y, HIP = at.legR.y, up0 = at.hips.y - HIP
  const LEG = { R: { A, B, a0, k0, lat: at.footR.x - at.legR.x }, L: { A, B, a0, k0, lat: at.footL.x - at.legL.x } }, long = (A + B) * 0.98, WIDE = at.footR.x * S, BACK = at.footR.z * S, TOE = 0.15, HEEL = 0.06, FY = F * S
  // Facing +Z here, so the left of the drawing is the robot's right
  const b = new Travel(), SIDES = ['R', 'L'] as const
  const feet = new Feet([[-WIDE, 0, 0], [WIDE, 0, 0.5]], { hz: (v) => 0.72 + v * 0.42, duty: (v) => Math.max(0.55, 0.64 - v * 0.05), long: 0.7, lift: 0.1 })
  const p = springs({ over: [1.7, 0.9], fore: [1.6, 0.8], lean: [1.8, 0.7], tip: [1.8, 0.75], high: [3.2, 0.85], twist: [2.6, 0.8], look: [2.1, 0.8], armR: [2.1, 0.6], armL: [2.1, 0.6], yaw: [2.4, 0.9] })
  p.high.x = HIP
  for (const n of SIDES) j[`foot${n}`].userData.foot = true
  let carry = 0, stoop = 0
  return (s: Motion) => {
    const flat = (px: number, pz: number) => { const [r, f] = b.into(px, pz); return s.ground(r, -f) }
    if (b.move(s.dt, s)) { p.rest(); p.high.x = HIP; feet.stand(b, flat) }
    feet.land = s.land
    feet.step(s.dt, b, flat)
    const f = feet.list, v = Math.hypot(b.fore, b.side), go = Math.min(1, v / 0.8), step = Math.min(1, v / 0.8 + Math.abs(b.w) * 0.4)
    carry = ease(carry, s.hold > 0 ? 1 : 0, s.dt, 6)
    stoop = ease(stoop, s.held, s.dt, 9)
    const reach = Math.max(carry, stoop), low = stoop * 150
    // Each foot rolls off its toe, swings through with the toe up, and comes down on its heel
    const legs = f.map((g) => {
      const roll = g.q >= 0 ? (g.q < 0.3 ? 0.42 * (1 - g.q / 0.3) : -0.24 * Math.min(1, (g.q - 0.3) / 0.4)) : g.down < 0.16 ? -0.24 * (1 - g.down / 0.16) : g.down > 0.7 ? 0.42 * ((g.down - 0.7) / 0.3) ** 2 : 0
      const t = roll * go * (b.fore < -0.05 ? -0.5 : 1), arm = t > 0 ? TOE : -HEEL, [r, fw] = b.into(g.x, g.z), yaw = turnBy(g.a - b.a), dz = FY * Math.sin(t) - arm * Math.cos(t) + arm
      return { x: -r / S + (Math.sin(yaw) * (dz + BACK)) / S, y: (g.y + FY * Math.cos(t) + arm * Math.sin(t)) / S, z: fw / S + (Math.cos(yaw) * (dz + BACK)) / S, t, yaw, fw, down: g.q < 0 }
    })
    // Its weight goes over the foot that is down before the other one lifts
    const on = legs.filter((g) => g.down), over = p.over.step((on.reduce((n, g) => n + g.x, 0) / (on.length || 1)) * 0.42 * step, s.dt)
    const fore = p.fore.step(at.hips.z - (clamp(b.pushF * 0.009, 0.045) / S) * (1 - carry * 0.6), s.dt) - low * 0.35
    const twist = p.twist.step(clamp((legs[1].fw - legs[0].fw) * 0.2, 0.16), s.dt), yaw = p.yaw.step(clamp((legs[0].yaw + legs[1].yaw) * 0.32, 0.5), s.dt)
    const lift = on.length === 1 ? (on[0] === legs[0] ? 1 : -1) * 0.035 * step : 0, tip = p.tip.step(lift + clamp(b.pushS * 0.02, 0.09), s.dt)
    j.hips.rotation.set(0.02 * go, yaw + twist, tip, 'YXZ')
    let y = p.high.step(HIP - 7 * go, s.dt) - low + (1 - go) * Math.sin(s.t * 1.5) * 1.2
    // Never so high that a foot would have to leave its place
    SIDES.forEach((n, i) => {
      v1.copy(j[`leg${n}`].position).applyQuaternion(j.hips.quaternion)
      const g = legs[i], dx = g.x - over - v1.x - LEG[n].lat, dz = g.z - fore - v1.z
      y = Math.min(y, g.y + Math.sqrt(Math.max(100, long * long - dx * dx - dz * dz)) - v1.y - up0)
    })
    j.hips.position.set(over, y + up0, fore)
    q2.copy(j.hips.quaternion).invert()
    SIDES.forEach((n, i) => {
      const g = legs[i]
      v1.set(g.x, g.y, g.z).sub(j.hips.position).applyQuaternion(q2).sub(j[`leg${n}`].position)
      legTo(j[`leg${n}`], j[`shin${n}`], v1.x, v1.y, v1.z, g.yaw - yaw - twist, LEG[n], 1)
    })
    SIDES.forEach((n, i) => (j[`foot${n}`].userData.down = f[i].q < 0 ? f[i].down : -1))
    SIDES.forEach((n, i) => level(j[`foot${n}`], [j.hips, j[`leg${n}`], j[`shin${n}`]], legs[i].t, legs[i].yaw))
    // The shoulders turn against the hips, and the chest leans into a start, back from a stop and into a bend
    const lean = p.lean.step(0.045 * go + clamp(b.pushF * 0.03, 0.15), s.dt)
    j.chest.rotation.set(lean + stoop * 0.62, -yaw * 0.7 - twist * 2.1 * (1 - reach * 0.8), -tip * 0.8, 'YXZ')
    j.head.rotation.set(-lean * 0.8 - stoop * 0.3 + carry * 0.12, p.look.step(clamp(-b.w * 0.2, 0.5), s.dt) + twist * 1.1 - yaw * 0.2 + (1 - go) * (1 - stoop) * Math.sin(s.t * 0.6) * 0.16, 0, 'YXZ')
    SIDES.forEach((n, i) => {
      // Each arm goes back as its own leg comes forward, a little late, because it hangs
      const swing = p[`arm${n}`].step(clamp(legs[i].fw * -1.15 - b.pushF * 0.006, 0.5), s.dt), e = n === 'R' ? 1 : -1
      j[`arm${n}`].rotation.set(-(swing + 0.02) * (1 - reach) - reach * (0.7 + stoop * 0.5), 0, e * (-wide * (1 - reach) - 0.3 * reach))
      j[`fore${n}`].rotation.x = -(0.1 * go + Math.max(0, swing) * 0.75) * (1 - reach) - reach * (0.62 - stoop * 0.6)
      j[`fore${n}`].rotation.z = -e * 0.2 * reach
    })
    const [ox, oz] = b.out((-over * S) * carry, (fore + low * 0.35 - at.hips.z) * S * carry, 0, 0)
    carried.set(ox, (y + low - HIP) * S * carry * 0.7, oz)
  }
}

/** H-01 at home and X-01 on the factory floor, both from their drawings. */
const humanoid = (k: Kit) => walker(k, makeHome(k.low), 0.00197, 0)
const worker = (k: Kit) => walker(k, makeWorker(k.low), 0.00197, 0.06)

// ---------- A-01 factory arm ----------
function arm(k: Kit) {
  const x = makeArm(k.low), { base, turret, upper, fore, wrist, fingerR, fingerL } = x.joints, S = ARM.scale
  const A = ARM.lower * S, B = ARM.upper * S, TOOL = ARM.tool * S
  // The hoses are drawn afresh as the arm moves, so the stiff ones stay out
  mount(k, { ...x, parts: x.parts.map((q) => (q.id.startsWith('hose') ? { ...q, solid: new T.BufferGeometry(), bare: new Float32Array() } : q)) }, S)
  const hoses = flex(x, new T.MeshStandardMaterial({ color: '#303236', roughness: 0.5, metalness: 0.25 }), k.low)
  // The links are stiff, but the gears give a little: the tool trails a start and settles after a stop
  const p = springs({ give: [3.4, 0.42], twist: [3.4, 0.42] })
  let grip = 0.2, r0 = 0, w0 = 0, v0 = 0, on = false, vr = 0, vw = 0
  return (s: Motion) => {
    if (s.dt > 0.002) {
      const v = on ? ((s.reach - r0) * U) / s.dt : 0, w = (s.w * PI) / 180, q = 1 - Math.exp(-s.dt * 16)
      vr += ((v - v0) / s.dt - vr) * q; vw += ((w - w0) / s.dt - vw) * q
      r0 = s.reach; v0 = Math.abs(v) > 4 ? 0 : v; w0 = w; on = true
      p.give.step(clamp(vr * 0.006, 0.035), s.dt); p.twist.step(clamp(vw * 0.0016, 0.014), s.dt)
    }
    // The base is bolted down, so it stays put while everything above it turns
    base.rotation.y = -k.root.rotation.y
    // Work back from where the gripper is to the angles of the shoulder and elbow
    const out = s.reach * U - ARM.out * S, up = s.z * U + TOOL - ARM.shoulder * S
    // Upwards is nothing and forwards is positive, for each link
    const d = Math.min(A + B - 1e-3, Math.hypot(out, up)), first = Math.atan2(out, up) - Math.acos(clamp((A * A + d * d - B * B) / (2 * A * d), 1)), bent = PI - Math.acos(clamp((A * A + B * B - d * d) / (2 * A * B), 1))
    upper.rotation.x = first - ARM.lean
    fore.rotation.x = bent - (ARM.bent - ARM.lean)
    wrist.rotation.x = -upper.rotation.x - fore.rotation.x + (s.t ? p.give.x : 0)
    turret.rotation.y = s.t ? p.twist.x : 0
    grip = ease(grip, s.hold > 0 ? s.hold * U * 0.5 + 0.005 : 0.17, s.dt, 14)
    fingerR.position.z = grip / S - ARM.open
    fingerL.position.z = -fingerR.position.z
    hoses()
  }
}

// ---------- D-02 delivery robot, M-01 mower, H-03 cleaner ----------
const MM = 0.001
/** Turns the wheels as far as the robot moves. Its right is our left in here, and forwards is a positive turn. */
const roll = (w: T.Group, side: number, s: Motion, track: number, r: number) => { w.rotation.x += (((s.v * U + (side * s.w * PI * track) / 180) * s.dt) / (r * MM)) }
function courier(k: Kit) {
  const x = makeVan(k.low), { body: _, ...w } = x.joints
  mount(k, x, MM)
  const wheels = Object.entries(w).filter(([n]) => n.startsWith('wheel'))
  for (const [n, g] of wheels) g.userData.link = { g: w[n.replace('wheel', 'link')], side: n.endsWith('R') ? 1 : -1, reach: 0.07 }
  k.root.userData.whip = w.whip
  k.root.userData.axles = wheels.map(([, g]) => g)
  return (s: Motion) => {
    // The drawing's right is the robot's left, the faster side in a right turn
    for (const [n, g] of wheels) roll(g, n.endsWith('R') ? 1 : -1, s, 0.18, VAN.y)
    k.m.led.emissiveIntensity = Math.sin(s.t * 4) > 0 ? 3 : 0.8
  }
}
function cleaner(k: Kit) {
  const x = makeDisc(k.low), { body, brushR, brushL } = x.joints
  mount(k, x, MM)
  k.m.led.color.set('#ffa51f'); k.m.led.emissive.set('#ff8a00'); k.m.led.emissiveIntensity = 0.4
  // Brushes take a moment to get up to speed and to run down. The shell floats on its bumper springs
  const b = new Travel(), p = springs({ nose: [3, 0.7], lean: [3, 0.7] })
  let on = 0
  return (s: Motion) => {
    if (b.move(s.dt, s)) p.rest()
    on = ease(on, s.busy ? 1 : 0, s.dt, s.busy ? 5 : 2)
    brushR.rotation.y -= s.dt * 13 * on; brushL.rotation.y += s.dt * 13 * on
    body.rotation.set(-p.nose.step(clamp(b.pushF * 0.006, 0.03), s.dt), 0, -p.lean.step(clamp(b.pushS * 0.008, 0.025), s.dt))
  }
}
function mower(k: Kit) {
  const x = makeMow(k.low), { wheelR, wheelL, blade, whip } = x.joints
  k.root.userData.whip = whip
  k.root.userData.axles = [wheelR, wheelL]
  let on = 0
  mount(k, x, MM)
  return (s: Motion) => {
    roll(wheelR, 1, s, 0.19, MOW.y); roll(wheelL, -1, s, 0.19, MOW.y)
    on = ease(on, s.busy ? 1 : 0, s.dt, s.busy ? 3 : 1.2)
    blade.rotation.y += s.dt * 34 * on
    k.m.led.emissiveIntensity = Math.sin(s.t * 4) > 0 ? 3 : 0.8
  }
}

/** The colour each unit was designed in, and the colour of its lamps. */
export const PAINT: Record<Exclude<RobotKind, 'rover'>, [string, string]> = { mower: [ORIGINAL, '#dff1ff'], cleaner: ['#ff5f4b', '#35dfe0'], courier: ['#f2f3f2', '#e4f3ff'], dog: ['#ffb000', '#ff9d00'], drone: ['#ffb000', '#ff9d00'], humanoid: ['#d3bd9b', '#fff0d2'], worker: ['#fcc21a', '#ffc400'], arm: ['#fcc21a', '#ffc400'] }
/** How big a scratch is, in the units each one is modelled in. */
export const UNIT: Partial<Record<RobotKind, number>> = { worker: 38, humanoid: 38, drone: 42, dog: 44, arm: 14, courier: 42, mower: 42, cleaner: 42 }
/** The robots that wear their own picture, and which one. */
export const WEARS: Partial<Record<RobotKind, Photo>> = { worker: WORKER, humanoid: HOME, dog: HOUND, arm: ARMOUR, courier: COURIER, mower: MOWER }
const MAKE = { drone, dog, humanoid, worker, arm, courier, cleaner, mower }
export function makeFamily(kind: Exclude<RobotKind, 'rover'>, low = false): RobotModel {
  const [paint, lamp] = PAINT[kind], k = kit(low, paint, lamp, UNIT[kind], WEARS[kind]), tick = MAKE[kind](k), rest = kind === 'cleaner' ? '#ffa51f' : lamp
  return {
    root: k.root, parts: noParts(), wheels: [], axles: k.root.userData.axles, tick,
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

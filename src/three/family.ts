import * as T from 'three'
import type { RobotKind } from '../../engine/types.ts'
import { kit, type Kit } from './kit.ts'
import { makeExo } from './exo.ts'
import { mount, type Figure } from './figure.ts'
import { DOG, makeDog, makeDrone } from './field.ts'
import { makeHome } from './home.ts'
import { ARM, makeArm } from './robotarm.ts'
import { LIGHTS, noParts, ORIGINAL, type Motion, type RobotModel } from './robot.ts'
import { makeDisc, makeMow, makeVan, MOW, VAN } from './rolling.ts'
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
/** A foot's place in the stride: how far ahead and how high. */
function stride(u: number): [number, number] {
  u -= Math.floor(u)
  if (u < 0.5) return [0.5 - u * 2, 0]
  const k = (u - 0.5) * 2
  return [-0.5 + k * k * (3 - 2 * k), Math.sin(k * PI)]
}

// Drawn facing +Z and turned round, so leaning forwards is a positive turn about x in here.

// ---------- Q-04 quadcopter ----------
const DS = 0.00094
function drone(k: Kit) {
  const x = makeDrone(k.low), { body, cam, ...rotor } = x.joints
  mount(k, x, DS)
  const spins = Object.values(rotor), blur = new T.MeshBasicMaterial({ color: '#8f989f', transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide })
  for (const r of spins) r.add(new T.Mesh(new T.RingGeometry(26, 210, 36).rotateX(-PI / 2), blur))
  const winch = new T.Mesh(new T.CylinderGeometry(4, 4, 1, 6).translate(0, -0.5, 0), new T.MeshStandardMaterial({ color: '#8f959b', metalness: 0.7, roughness: 0.4 }))
  winch.scale.y = 110; winch.position.y = -40
  body.add(winch)
  let spin = 0, tilt = 0, roll = 0, power = 0
  return (s: Motion) => {
    const up = s.z > 0.3 || s.busy
    power = ease(power, up ? 1 : 0, s.dt, up ? 5 : 1.6)
    spin += s.dt * power * 46
    // Neighbours turn opposite ways, as on a real quadcopter
    spins.forEach((r, i) => (r.rotation.y = spin * (i === 0 || i === 3 ? 1 : -1)))
    blur.opacity = power * 0.26
    tilt = ease(tilt, s.z > 0.3 ? s.v * 0.0085 : 0, s.dt, 6)
    roll = ease(roll, s.z > 0.3 ? s.w * 0.0012 : 0, s.dt, 6)
    body.rotation.set(tilt, 0, roll)
    body.position.y = x.at.body.y + (Math.min(1, s.z / 8) * Math.sin(s.t * 2.3) * 0.018) / DS
    cam.rotation.x = -tilt
    winch.visible = s.hold > 0
  }
}

// ---------- K-09 quadruped ----------
const KS = 0.00095
function dog(k: Kit) {
  const x = makeDog(k.low), j = x.joints, A = DOG.thigh * KS, B = DOG.shin * KS, HZ = DOG.reach * KS, TALL = DOG.hip * KS
  mount(k, x, KS)
  const legs = (['F', 'B'] as const).flatMap((f) => (['R', 'L'] as const).map((e) => ({ thigh: j[`thigh${f}${e}`], shin: j[`shin${f}${e}`], foot: j[`foot${f}${e}`], i: e === 'R' ? -1 : 1, j: f === 'F' ? -1 : 1, y: 0 })))
  let phase = 0, amp = 0, turn = 0, high = TALL, pitch = 0, lift = 0.09, y = 0
  return (s: Motion) => {
    const speed = Math.abs(s.v) * U, S = 0.3
    amp = ease(amp, Math.min(1, speed / 0.25), s.dt)
    turn = ease(turn, Math.min(1, Math.abs(s.w) / 60), s.dt)
    phase += (Math.max(speed, Math.abs(s.w) * 0.0055) * s.dt * Math.sign(s.v || 1)) / (S * 2)
    high = ease(high, s.stance === 'crouch' ? 0.27 : s.stance === 'climb' ? TALL + 0.015 : TALL, s.dt, 7)
    lift = ease(lift, s.stance === 'climb' ? 0.24 : s.stance === 'crouch' ? 0.045 : 0.085, s.dt)
    // The body leans to match the ground under its feet
    const front = s.ground(0, -HZ), rear = s.ground(0, HZ)
    pitch = ease(pitch, Math.atan2(front - rear, HZ * 2) * 0.8, s.dt, 7)
    y = ease(y || high, high + (front + rear) / 2, s.dt, 9)
    j.body.position.y = (y + (1 - amp) * Math.sin(s.t * 1.8) * 0.006) / KS
    j.body.rotation.set(-pitch, 0, -Math.sin(phase * PI * 4) * 0.02 * amp)
    for (const g of legs) {
      const [f, l] = stride(phase + (g.i * g.j > 0 ? 0 : 0.5))
      const fore = f * S * amp, up = l * lift * Math.max(amp, turn * 0.7)
      g.y = ease(g.y, s.ground(g.i * 0.16, g.j * HZ - fore), s.dt, 24)
      const hipY = y + Math.sin(pitch) * -g.j * HZ
      const [a, b] = bend(fore, hipY - g.y - up - DOG.ankle * KS, A, B, -1)
      g.thigh.rotation.x = -a + pitch
      g.shin.rotation.x = -b
      g.foot.rotation.x = a + b + (l ? 0.3 * amp * (f < 0 ? 1 : -0.7) : 0)
    }
    j.head.rotation.set((amp - 1) * Math.sin(s.t * 0.7) * 0.05 + pitch * 0.5, (1 - amp) * Math.sin(s.t * 0.45) * 0.22, 0)
  }
}

// ---------- H-01 at home and X-01 on the factory floor ----------
/** Walking, carrying and stooping for a figure off the drawing board, worked out from its own resting pose. */
function walker(k: Kit, x: Figure, S: number, wide: number) {
  mount(k, x, S)
  const j = x.joints, at = x.at, dir = (p: string, q: string): [number, number] => [Math.hypot(at[p].y - at[q].y, at[q].z - at[p].z), Math.atan2(at[q].z - at[p].z, at[p].y - at[q].y)]
  const [A, a0] = dir('legR', 'shinR'), [B, s0] = dir('shinR', 'footR'), k0 = s0 - a0, F = at.footR.y, HIP = at.legR.y, REST = at.footR.z - at.legR.z, up0 = at.hips.y - HIP
  let phase = 0, amp = 0, turn = 0, carry = 0, stoop = 0
  return (s: Motion) => {
    const speed = Math.abs(s.v) * U, L = 0.42
    amp = ease(amp, Math.min(1, speed / 0.4), s.dt, 8)
    turn = ease(turn, Math.min(1, Math.abs(s.w) / 60), s.dt, 8)
    phase += (Math.max(speed, Math.abs(s.w) * 0.006) * s.dt * Math.sign(s.v || 1)) / (L * 2)
    carry = ease(carry, s.hold > 0 ? 1 : 0, s.dt, 6)
    stoop = ease(stoop, s.held, s.dt, 9)
    const reach = Math.max(carry, stoop), low = stoop * 150, wave = Math.sin(phase * PI * 2)
    const y = HIP - 8 * amp - low + Math.cos(phase * PI * 4) * 9 * amp + (1 - amp) * Math.sin(s.t * 1.5) * 1.2
    j.hips.position.set(-wave * 10 * Math.max(amp, turn), y + up0, at.hips.z - low * 0.35)
    j.hips.rotation.y = wave * 0.08 * amp
    j.chest.rotation.set(0.05 * amp + stoop * 0.62, -wave * 0.15 * amp * (1 - reach), 0)
    j.head.rotation.set(-stoop * 0.3 + carry * 0.12, (1 - amp) * (1 - stoop) * Math.sin(s.t * 0.6) * 0.16, 0)
    // Facing +Z here, so the left of the drawing is the robot's right
    for (const [n, off] of [['R', 0], ['L', 0.5]] as const) {
      const [f, l] = stride(phase + off), fore = (f * L * amp) / S + low * 0.35, up = (l * (0.11 * amp + 0.05 * turn * (1 - amp))) / S
      const [a, b] = bend(fore + REST, y - F - up, A, B, 1)
      j[`leg${n}`].rotation.x = a0 - a
      j[`shin${n}`].rotation.x = k0 - b
      j[`foot${n}`].rotation.x = a + b - a0 - k0 + (l ? 0.25 * amp * (f < 0 ? 1 : -0.6) : 0)
      const swing = Math.sin((phase + off + 0.5) * PI * 2) * 0.46 * amp, e = n === 'R' ? 1 : -1
      j[`arm${n}`].rotation.set(-(swing + 0.02) * (1 - reach) - reach * (0.7 + stoop * 0.5), 0, e * (-wide * (1 - reach) - 0.3 * reach))
      j[`fore${n}`].rotation.x = -Math.max(0, swing) * 0.6 * (1 - reach) - reach * (0.62 - stoop * 0.6)
      j[`fore${n}`].rotation.z = -e * 0.2 * reach
    }
  }
}

/** H-01 at home and X-01 on the factory floor, both from their drawings. */
const humanoid = (k: Kit) => walker(k, makeHome(k.low), 0.00197, 0)
const worker = (k: Kit) => walker(k, makeExo(true, k.low), 0.00197, 0.06)

// ---------- A-01 factory arm ----------
export const SHOULDER = 30 * U
function arm(k: Kit) {
  const x = makeArm(k.low), { base, upper, fore, wrist, fingerR, fingerL } = x.joints, S = ARM.scale
  const A = ARM.link * S, TOOL = ARM.tool * S
  mount(k, x, S)
  let grip = 0.2
  return (s: Motion) => {
    // The base is bolted down, so it stays put while everything above it turns
    base.rotation.y = -k.root.rotation.y
    // Work back from where the gripper is to the angles of the shoulder and elbow
    const out = s.reach * U, up = s.z * U + TOOL - SHOULDER, d = Math.min(A * 2 - 1e-3, Math.hypot(out, up))
    const first = PI / 2 - (Math.atan2(up, out) + Math.acos(d / (2 * A))), second = PI - Math.acos(1 - (d * d) / (2 * A * A))
    upper.rotation.x = first
    fore.rotation.x = second
    wrist.rotation.x = -first - second
    grip = ease(grip, s.hold > 0 ? s.hold * U * 0.5 + 0.02 : 0.19, s.dt, 14)
    fingerR.position.x = grip / S
    fingerL.position.x = -grip / S
  }
}

// ---------- D-02 delivery robot, M-01 mower, H-03 cleaner ----------
const MM = 0.001
/** Turns the wheels as far as the robot moves. Its right is our left in here, and forwards is a positive turn. */
const roll = (w: T.Group, side: number, s: Motion, track: number, r: number) => { w.rotation.x += (((s.v * U + (side * s.w * PI * track) / 180) * s.dt) / (r * MM)) }
function courier(k: Kit) {
  const x = makeVan(k.low), { body, ...w } = x.joints
  mount(k, x, MM)
  const wheels = Object.entries(w)
  return (s: Motion) => {
    // The drawing's right is the robot's left, the faster side in a right turn
    for (const [n, g] of wheels) roll(g, n.endsWith('R') ? 1 : -1, s, 0.18, VAN.y)
    body.rotation.x = ease(body.rotation.x, s.v * 0.0004, s.dt)
    k.m.led.emissiveIntensity = Math.sin(s.t * 4) > 0 ? 3 : 0.8
  }
}
function cleaner(k: Kit) {
  const x = makeDisc(k.low), { brushR, brushL } = x.joints
  mount(k, x, MM)
  k.m.led.color.set('#ffa51f'); k.m.led.emissive.set('#ff8a00'); k.m.led.emissiveIntensity = 0.4
  return (s: Motion) => { if (s.busy) { brushR.rotation.y -= s.dt * 13; brushL.rotation.y += s.dt * 13 } }
}
function mower(k: Kit) {
  const x = makeMow(k.low), { wheelR, wheelL, blade } = x.joints
  mount(k, x, MM)
  return (s: Motion) => {
    roll(wheelR, 1, s, 0.19, MOW.y); roll(wheelL, -1, s, 0.19, MOW.y)
    if (s.busy) blade.rotation.y += s.dt * 34
    k.m.led.emissiveIntensity = Math.sin(s.t * 4) > 0 ? 3 : 0.8
  }
}

/** The colour each unit was designed in, and the colour of its lamps. */
export const PAINT: Record<Exclude<RobotKind, 'rover'>, [string, string]> = { mower: [ORIGINAL, '#dff1ff'], cleaner: ['#ff5f4b', '#35dfe0'], courier: ['#f2f3f2', '#e4f3ff'], dog: ['#ffb000', '#ff9d00'], drone: ['#ffb000', '#ff9d00'], humanoid: ['#d3bd9b', '#fff0d2'], worker: ['#fcc21a', '#ffc400'], arm: ['#fcc21a', '#ffc400'] }
/** How big a scratch is, in the units each one is modelled in. */
export const UNIT: Partial<Record<RobotKind, number>> = { worker: 38, humanoid: 38, drone: 42, dog: 44, arm: 14, courier: 42, mower: 42, cleaner: 42 }
const MAKE = { drone, dog, humanoid, worker, arm, courier, cleaner, mower }
export function makeFamily(kind: Exclude<RobotKind, 'rover'>, low = false): RobotModel {
  const [paint, lamp] = PAINT[kind], k = kit(low, paint, lamp, UNIT[kind]), tick = MAKE[kind](k), rest = kind === 'cleaner' ? '#ffa51f' : lamp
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

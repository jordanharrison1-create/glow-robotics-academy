import * as T from 'three'
import type { RobotKind } from '../../engine/types.ts'
import { both, box, cyl, hull, kit, mark, onX, onY, plain, ring, rod, slab, slabY, slabZ, wheel, type Kit } from './kit.ts'
import { makeExo } from './exo.ts'
import { mount, type Figure } from './figure.ts'
import { DOG, makeDog, makeDrone } from './field.ts'
import { makeHome } from './home.ts'
import { ARM, makeArm } from './robotarm.ts'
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
const PAINT: Record<Exclude<RobotKind, 'rover'>, [string, string]> = { mower: [ORIGINAL, '#dff1ff'], cleaner: ['#ff5f4b', '#35dfe0'], courier: ['#d9dcdf', '#e4f3ff'], dog: ['#ffb000', '#ff9d00'], drone: ['#ffb000', '#ff9d00'], humanoid: ['#d3bd9b', '#fff0d2'], worker: ['#fcc21a', '#ffc400'], arm: ['#fcc21a', '#ffc400'] }
/** How big a scratch is, in the units each one is modelled in. */
const UNIT: Partial<Record<RobotKind, number>> = { worker: 38, humanoid: 38, drone: 42, dog: 44, arm: 14 }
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

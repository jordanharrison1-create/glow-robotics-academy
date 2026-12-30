import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Obstacle } from '../../engine/types.ts'
import { U } from './units.ts'
import { dress, folk, restOf, type Folk, type Who } from './folk.ts'

// People on foot and on bikes, built from smooth cross-sections like a tailor's dummy with clothes on. Sizes are in
// metres for somebody 1.85 m tall, facing -Z, and the whole figure is scaled to the height the simulator gives it.
// Each joint is one mesh with its colours in the corners, so a person costs eleven draws. This drawn figure is the stand-in:
// it gives way to a realistic person (folk.ts), who hangs on the same joints and moves the same way.

const PI = Math.PI
type Mat = (colour: string, rough?: number, x?: object) => T.Material
type Ring = [y: number, rx: number, rz: number, z?: number, x?: number]

/** A smooth skin over a stack of ovals. `sq` above 2 makes them squarer, as a folded coat is. */
function skinOf(rings: Ring[], sq = 2, seg = 20) {
  const pos: number[] = [], ix: number[] = []
  for (const [y, rx, rz, z = 0, x = 0] of rings) for (let i = 0; i < seg; i++) {
    const a = (i / seg) * PI * 2, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** sq + Math.abs(s) ** sq) ** (-1 / sq)
    pos.push(x + c * k * rx, y, z + s * k * rz)
  }
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) {
    const a = r * seg + i, b = r * seg + ((i + 1) % seg), c = a + seg, d = b + seg
    if (rings[r][0] < rings[r + 1][0]) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c)
  }
  for (const [r, up] of [[0, rings[0][0] > rings[1][0]], [rings.length - 1, rings[rings.length - 1][0] > rings[rings.length - 2][0]]] as const) {
    const m = pos.length / 3, [y, , , z = 0, x = 0] = rings[r]
    pos.push(x, y, z)
    for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + ((i + 1) % seg); if (up) ix.push(a, m, b); else ix.push(a, b, m) }
  }
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}
const block = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.012) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)).translate(x, y, z)
const ball = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => new T.SphereGeometry(r, 14, 10).scale(sx, sy, sz).translate(x, y, z)
const bar = (a: number[], b: number[], r: number, seg = 8) => { const p = new T.Vector3(...a), d = new T.Vector3(...b).sub(p); return new T.CylinderGeometry(r, r, d.length(), seg).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())).translate(p.x + d.x / 2, p.y + d.y / 2, p.z + d.z / 2) }

const COATS = [['#33475b', '#22262d'], ['#5d6b57', '#2b2f35'], ['#7a3b34', '#25282e'], ['#8a8f96', '#2a3240'], ['#b08d57', '#30343b']], SKIN = ['#d6a27e', '#8d5a3c', '#c08a63', '#5d3a28', '#e0b594'], HAIR = ['#4a3020', '#120f0e', '#1d1511', '#17120f', '#7a4d26']
const WALKERS: Who[] = ['jacket', 'tee', 'vest', 'suit', 'shirt']

/** Two-part limb: angles that put its end at (z ahead, y down). `side` 1 bends like a knee, -1 like an elbow. */
function reach(ahead: number, down: number, a: number, b: number, side: 1 | -1): [number, number] {
  const d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, Math.hypot(ahead, down)))
  return [Math.atan2(ahead, down) + side * Math.acos((a * a + d * d - b * b) / (2 * a * d)), -side * (PI - Math.acos((a * a + b * b - d * d) / (2 * a * b)))]
}

/** A person walking, or someone on a bike. They turn to face the way they go. */
export function moving(o: Obstacle, mat: Mat, opt: { who?: Who; real?: boolean; turn?: number; ready?: () => void } = {}): [T.Group, (dt: number, x: number, z: number) => void] {
  const g = new T.Group(), S = (o.tall * U) / 1.85, bike = o.name === 'cyclist', man = new T.Group(), n = Math.abs(Math.round(o.x * 7 + o.y * 3 + (o.move?.wait ?? 0) * 5)) % 5
  let THIGH = 0.43, SHIN = 0.42, ARM = 0.285, FORE = 0.26, HANG = 0.02, SPREAD = 0.09
  man.scale.setScalar(S)
  g.add(man)
  const cloth = mat('#ffffff', 0.82, { vertexColors: true }), shine = mat('#ffffff', 0.35, { vertexColors: true })
  const [coat, leg] = bike ? ['#e5b413', '#23272e'] : COATS[n], face = SKIN[(n * 3 + 1) % 5], hair = HAIR[(n * 3 + 1) % 5], shoe = bike ? '#2b2f36' : ['#e7e6e2', '#3a2c22', '#23262b'][n % 3], sole = '#d9d8d3'
  let soft = true
  const put = (to: T.Object3D, m: T.Material, list: [string, ...T.BufferGeometry[]][]) => {
    const all: T.BufferGeometry[] = []
    for (const [c, ...l] of list) for (const q of l) {
      const f = q.index ? q.toNonIndexed() : q, k = f.getAttribute('position').count, a = new Float32Array(k * 3), col = new T.Color(c)
      for (let i = 0; i < k; i++) col.toArray(a, i * 3)
      f.setAttribute('color', new T.BufferAttribute(a, 3)); f.deleteAttribute('uv'); all.push(f)
    }
    const mesh = new T.Mesh(mergeGeometries(all), m)
    mesh.castShadow = true
    to.add(mesh)
    if (soft) drawn.push(mesh)
    all.forEach((q) => q.dispose())
  }
  const joint = (p: T.Object3D, x: number, y: number, z: number) => { const j = new T.Group(); j.position.set(x, y, z); p.add(j); return j }

  // ---- body, from the hips up ----
  let HIP = bike ? 1.0 : 0.9
  const drawn: T.Object3D[] = []
  const back = bike ? 0.2 : 0, body = joint(man, 0, HIP, back), dark = new T.Color(coat).multiplyScalar(0.62).getStyle()
  put(body, cloth, [
    [coat, skinOf([[-0.115, 0.176, 0.134], [-0.11, 0.184, 0.142], [-0.02, 0.182, 0.136], [0.05, 0.172, 0.124], [0.15, 0.158, 0.113], [0.28, 0.172, 0.121, -0.004], [0.4, 0.194, 0.122, 0.002], [0.48, 0.196, 0.108, 0.008], [0.53, 0.165, 0.094, 0.012], [0.565, 0.108, 0.082, 0.014], [0.6, 0.068, 0.066, 0.01], [0.604, 0.054, 0.054, 0.01]], 2.3, 26)],
    // Zip, seams, pockets and the hem
    [dark, skinOf(([[-0.09, -0.143], [-0.02, -0.137], [0.05, -0.125], [0.15, -0.113], [0.28, -0.125], [0.4, -0.12], [0.48, -0.1], [0.53, -0.082], [0.57, -0.066], [0.6, -0.056]] as const).map(([y, z]) => [y, 0.0045, 0.005, z] as Ring), 3, 6), skinOf([[-0.117, 0.176, 0.134], [-0.119, 0.187, 0.145], [-0.09, 0.187, 0.144], [-0.088, 0.178, 0.136]], 2.3, 26)],
    [leg, skinOf([[-0.14, 0.1, 0.09], [-0.1, 0.156, 0.106], [-0.04, 0.16, 0.11]], 2.4)],
    ...(bike
      ? ([['#e9edf0', skinOf([[0.17, 0.162, 0.117], [0.172, 0.165, 0.12], [0.21, 0.168, 0.122], [0.212, 0.163, 0.117]], 2.3, 26), skinOf([[0.32, 0.182, 0.124], [0.322, 0.185, 0.127], [0.36, 0.19, 0.128], [0.362, 0.186, 0.124]], 2.3, 26)]] as [string, ...T.BufferGeometry[]][])
      : ([
          // A hood lying on the back, and a bag for some of them
          [dark, skinOf([[0.5, 0.1, 0.05, 0.1], [0.53, 0.125, 0.062, 0.1], [0.585, 0.112, 0.056, 0.078], [0.61, 0.07, 0.04, 0.06]], 2.2)],
          ...(n % 2 ? [] : ([['#2f343b', block(0.26, 0.36, 0.13, 0, 0.3, 0.17, 0.045), block(0.2, 0.15, 0.05, 0, 0.21, 0.245, 0.02), ...[-1, 1].map((e) => skinOf([[0.12, 0.018, 0.008, -0.118], [0.3, 0.018, 0.008, -0.128], [0.44, 0.018, 0.012, -0.112], [0.535, 0.018, 0.02, -0.03], [0.53, 0.018, 0.02, 0.09]].map(([y, a, b, z]) => [y, a, b, z, e * 0.115] as Ring), 3, 8))]] as [string, ...T.BufferGeometry[]][])),
        ] as [string, ...T.BufferGeometry[]][])),
  ])

  // ---- head ----
  const head = joint(body, 0, 0.6, 0.006), cap = skinOf([[0.075, 0.081, 0.098, 0.016], [0.13, 0.085, 0.108, 0.012], [0.18, 0.084, 0.11, 0.01], [0.225, 0.072, 0.096, 0.01], [0.255, 0.046, 0.064, 0.01], [0.266, 0.012, 0.016, 0.01]], 2.1, 26)
  // The hair stops at the forehead, in front of the ears and above the collar
  { const p = cap.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i), line = z < -0.05 ? 0.205 : z < -0.02 ? 0.175 : z < 0.03 ? 0.15 : z < 0.07 ? 0.1 : 0.07; if (y < line) p.setXYZ(i, p.getX(i) * 0.86, y, z * 0.86) } cap.computeVertexNormals() }
  put(head, cloth, [
    [face, skinOf([[-0.06, 0.056, 0.058, 0.012], [0.02, 0.05, 0.052, 0.012], [0.05, 0.047, 0.05, 0.01]], 2), skinOf([[0.018, 0.022, 0.024, -0.048], [0.026, 0.038, 0.046, -0.036], [0.05, 0.056, 0.068, -0.018], [0.085, 0.066, 0.085, -0.006], [0.125, 0.072, 0.094, 0], [0.165, 0.0745, 0.0985, 0.002], [0.2, 0.072, 0.095, 0.006], [0.235, 0.056, 0.074, 0.01], [0.252, 0.028, 0.036, 0.01]], 2.15, 26),
      skinOf([[0.148, 0.006, 0.008, -0.092], [0.118, 0.01, 0.014, -0.1], [0.104, 0.0135, 0.015, -0.1], [0.097, 0.009, 0.008, -0.096]], 2, 10), ...[-1, 1].map((e) => ball(0.02, e * 0.076, 0.125, 0.012, 0.42, 1.25, 0.8))],
    [new T.Color(face).multiplyScalar(0.62).getStyle(), block(0.04, 0.006, 0.008, 0, 0.067, -0.0875, 0.003)],
    ['#1a1512', ...[-1, 1].map((e) => ball(0.0075, e * 0.029, 0.141, -0.0885, 1.2, 0.8, 0.6)), ...[-1, 1].map((e) => block(0.03, 0.006, 0.008, e * 0.03, 0.161, -0.0915, 0.003))],
    [hair, cap],
  ])
  soft = false
  const hat = bike ? new T.Group() : null
  if (hat) head.add(hat)
  if (hat) put(hat, shine, [
    ['#eceeef', skinOf([[0.172, 0.094, 0.13, 0.004], [0.18, 0.1, 0.138, 0.004], [0.225, 0.097, 0.136, 0.004], [0.265, 0.077, 0.112, 0.006], [0.288, 0.045, 0.07, 0.01], [0.295, 0.012, 0.02, 0.01]], 2.1, 26)],
    ['#1c2026', ...[-0.05, -0.018, 0.018, 0.05].map((x) => skinOf([[0.276 - Math.abs(x) * 0.4, 0.007, 0.03, -0.07, x], [0.303 - Math.abs(x) * 0.5, 0.007, 0.05, 0.005, x]], 2, 8)), bar([-0.072, 0.17, 0], [-0.03, 0.02, -0.04], 0.004), bar([0.072, 0.17, 0], [0.03, 0.02, -0.04], 0.004)],
  ])

  soft = true

  // ---- arms and legs ----
  const arms = [-1, 1].map((e) => {
    const a = joint(bike ? man : body, 0, 0, 0), f = joint(a, 0, -ARM, 0)
    put(a, cloth, [[coat, skinOf([[0.05, 0.022, 0.026, 0, -e * 0.02], [0.038, 0.044, 0.05, 0, -e * 0.012], [0, 0.055, 0.062], [-0.08, 0.053, 0.058], [-0.2, 0.048, 0.051], [-ARM - 0.01, 0.045, 0.048]], 2.1, 14)]])
    put(f, cloth, [
      [coat, skinOf([[0.03, 0.03, 0.03], [0.015, 0.044, 0.047], [-0.06, 0.046, 0.05], [-0.17, 0.038, 0.041], [-FORE + 0.045, 0.036, 0.038]], 2.1, 14)], [dark, skinOf([[-FORE + 0.055, 0.03, 0.03], [-FORE + 0.054, 0.039, 0.041], [-FORE + 0.02, 0.037, 0.039], [-FORE + 0.018, 0.03, 0.03]], 2.1, 14)],
      [bike ? '#22262d' : face, skinOf([[-FORE + 0.03, 0.022, 0.028], [-FORE - 0.02, 0.021, 0.038], [-FORE - 0.065, 0.02, 0.041], [-FORE - 0.11, 0.0165, 0.034], [-FORE - 0.15, 0.011, 0.02]], 2.4, 12), bar([-e * 0.012, -FORE - 0.015, -0.03], [-e * 0.022, -FORE - 0.08, -0.052], 0.0105)],
    ])
    return { a, f, e }
  })
  const legs = [-1, 1].map((e) => {
    const t = joint(man, e * 0.088, HIP - 0.02, back), s = joint(t, 0, -THIGH, 0), f = joint(s, 0, -SHIN, 0)
    put(t, cloth, [[leg, skinOf([[0.03, 0.04, 0.04], [0.01, 0.07, 0.076], [-0.06, 0.081, 0.09], [-0.2, 0.077, 0.085], [-0.36, 0.063, 0.068], [-THIGH - 0.02, 0.058, 0.063]], 2.2, 16)]])
    put(s, cloth, [[leg, skinOf([[0.04, 0.045, 0.045], [0.02, 0.057, 0.063], [-0.06, 0.057, 0.064, 0.004], [-0.16, 0.055, 0.063, 0.01], [-0.3, 0.05, 0.055, 0.006], [-SHIN + 0.035, 0.05, 0.056, 0.002], [-SHIN + 0.03, 0.04, 0.045]], 2.2, 16)]])
    put(f, cloth, [
      [shoe, skinOf([[0.06, 0.036, 0.042, 0.012], [0.02, 0.04, 0.056, 0.004], [-0.01, 0.044, 0.098, -0.032], [-0.035, 0.047, 0.126, -0.05]], 2.4, 18)], [sole, skinOf([[-0.034, 0.046, 0.126, -0.05], [-0.036, 0.051, 0.133, -0.051], [-0.062, 0.05, 0.132, -0.051], [-0.064, 0.044, 0.122, -0.05]], 2.4, 18)],
      [new T.Color(shoe).multiplyScalar(0.7).getStyle(), ...[0, 1, 2].map((i) => block(0.05, 0.005, 0.008, 0, 0.004 - i * 0.008, -0.052 - i * 0.02, 0.002))],
    ])
    return { t, s, f, e }
  })

  soft = false

  /** Both hands on the bars: `wide` and `up` say where the shoulders are on the body. */
  function hold(wide: number, up: number, lean = 0, grip = [0.4, 1.04, 0.06], twist = 0) {
    for (const { a, f, e } of arms) {
      const y = HIP + Math.cos(0.72) * up + Math.sin(0.72) * lean, z = back - Math.sin(0.72) * up + Math.cos(0.72) * lean, [p, q] = reach(grip[0] + z, y - grip[1], ARM, FORE + grip[2], -1)
      a.position.set(e * wide, y, z)
      a.rotation.set(p, 0, e * 0.06); f.rotation.set(q, e * twist, 0)
    }
  }

  // ---- the bike ----
  const wheels: T.Object3D[] = [], BB = [0.3, 0.02], WR = 0.335
  let crank: T.Group | null = null
  if (bike) {
    const steel = '#3b4148', red = '#b3261e'
    for (const z of [-0.54, 0.46]) {
      const w = joint(man, 0, WR, z)
      put(w, shine, [['#17191c', new T.TorusGeometry(WR - 0.018, 0.019, 10, 48).rotateY(PI / 2)], ['#b9bec3', new T.TorusGeometry(WR - 0.045, 0.009, 6, 48).rotateY(PI / 2), bar([-0.045, 0, 0], [0.045, 0, 0], 0.018, 12)], ['#8d9399', ...Array.from({ length: 16 }, (_, i) => { const a = (i * PI) / 8; return bar([i % 2 ? 0.03 : -0.03, 0, 0], [0, Math.cos(a) * (WR - 0.05), Math.sin(a) * (WR - 0.05)], 0.0022, 4) })]])
      wheels.push(w)
    }
    const f = joint(man, 0, 0, 0), b2 = [0, BB[0], BB[1]], seat = [0, 0.84, 0.2], headT = [0, 0.86, -0.36], headB = [0, 0.7, -0.4]
    put(f, shine, [
      [red, bar(b2, headB, 0.021, 12), bar(b2, seat, 0.018, 12), bar([0, 0.8, 0.185], headT, 0.018, 12), bar(headB, headT, 0.023, 12), ...[-1, 1].flatMap((e) => [bar([e * 0.02, BB[0], BB[1]], [e * 0.05, WR, 0.46], 0.011), bar([e * 0.014, 0.79, 0.19], [e * 0.05, WR, 0.46], 0.009), bar([e * 0.045, 0.66, -0.415], [e * 0.05, WR, -0.54], 0.013)]), bar([-0.05, 0.67, -0.41], [0.05, 0.67, -0.41], 0.014)],
      [steel, bar(headT, [0, 0.97, -0.39], 0.015), bar([0, 0.97, -0.39], [0, 0.99, -0.45], 0.014), bar([-0.27, 1.0, -0.42], [0.27, 1.0, -0.42], 0.0125), bar(seat, [0, 0.93, 0.225], 0.014)],
      ['#1b1e22', skinOf([[0.925, 0.012, 0.13, 0.2], [0.935, 0.05, 0.14, 0.215], [0.955, 0.045, 0.138, 0.215], [0.965, 0.02, 0.12, 0.215]], 2, 16), bar([-0.29, 1.0, -0.42], [-0.18, 1.0, -0.42], 0.017), bar([0.29, 1.0, -0.42], [0.18, 1.0, -0.42], 0.017), new T.TorusGeometry(WR + 0.018, 0.012, 6, 20, PI * 0.8).rotateY(PI / 2).rotateX(0.2).translate(0, WR, 0.46)],
      ['#f6f3e6', block(0.05, 0.05, 0.05, 0, 0.92, -0.47, 0.02)], ['#ff3b2f', block(0.04, 0.05, 0.02, 0, 0.8, 0.27, 0.01)],
    ])
    crank = joint(man, 0, BB[0], BB[1])
    put(crank, shine, [['#2a2e33', new T.TorusGeometry(0.09, 0.009, 6, 28).rotateY(PI / 2).translate(0.045, 0, 0)], ['#9aa0a6', bar([0.06, 0, 0], [0.075, 0.165, 0], 0.011), bar([-0.06, 0, 0], [-0.075, -0.165, 0], 0.011)]])
    body.rotation.x = -0.72
    head.rotation.x = 0.55
    hold(0.19, 0.49)
  } else for (const { a, e } of arms) a.position.set(e * 0.19, 0.455, 0.008)

  /** The realistic person takes over the joints, which move to where theirs are. */
  function become(f: Folk) {
    const at = (j: Parameters<typeof restOf>[1]) => restOf(f.at, j), hip = at('body'), len = (a: T.Vector3, b: T.Vector3) => a.distanceTo(b), v = (q: number[]) => new T.Vector3(...q), thigh = at('thighR')
    THIGH = len(thigh, at('shinR')); SHIN = len(at('shinR'), at('footR')); ARM = len(at('armR'), at('foreR')); FORE = len(at('foreR'), v(f.at.wristR)); HANG = 0; SPREAD = 0.02
    if (!bike) HIP = hip.y
    body.position.y = HIP
    head.position.copy(at('head').sub(hip))
    for (const { a, f: fore, e } of arms) {
      const [up, low] = e < 0 ? (['armL', 'foreL'] as const) : (['armR', 'foreR'] as const)
      if (!bike) a.position.copy(at(up).sub(hip))
      fore.position.copy(at(low).sub(at(up)))
    }
    for (const { t, s, f: foot, e } of legs) {
      const [a, b, c] = e < 0 ? (['thighL', 'shinL', 'footL'] as const) : (['thighR', 'shinR', 'footR'] as const)
      t.position.set(at(a).x, HIP, back); s.position.copy(at(b).sub(at(a))); foot.position.copy(at(c).sub(at(b)))
    }
    if (bike) { const q = at('armR').sub(hip); hold(Math.abs(q.x), q.y, q.z, [0.37, 1.0, 0.03], 1.25); hat!.position.set(0, -0.066, -0.022); hat!.scale.set(1.1, 1.14, 1.13) }
    for (const d of drawn) { d.removeFromParent(); (d as T.Mesh).geometry.dispose() }
    const map = new T.Texture(f.art)
    map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true
    const [l, r] = arms, [tl, tr] = legs
    dress(f, man, { body, head, armL: l.a, foreL: l.f, armR: r.a, foreR: r.f, thighL: tl.t, shinL: tl.s, footL: tl.f, thighR: tr.t, shinR: tr.s, footR: tr.f }, mat('#ffffff', 0.82, { map, alphaTest: 0.45, side: T.DoubleSide }))
  }
  if (opt.real) void folk(opt.who ?? (bike ? 'rider' : WALKERS[n])).then((f) => { if (f) { become(f); opt.ready?.() } })

  let lx = NaN, lz = 0, p = n, amp = 0, way = opt.turn ?? (o.move && o.move.dx > 0 ? -PI / 2 : PI / 2)
  if (opt.turn != null) g.rotation.y = opt.turn
  return [g, (dt, x, z) => {
    if (Number.isNaN(lx)) { lx = x; lz = z }
    const dx = x - lx, dz = z - lz, d = Math.hypot(dx, dz), go = d > 0.0005 && d < 1
    lx = x; lz = z
    g.position.set(x, 0, z)
    if (go) way = Math.atan2(-dx, -dz)
    const turn = Math.atan2(Math.sin(way - g.rotation.y), Math.cos(way - g.rotation.y))
    g.rotation.y += turn * Math.min(1, dt * 9)
    amp += ((go ? 1 : 0) - amp) * Math.min(1, dt * 7)
    if (d > 1) return
    if (bike) {
      wheels.forEach((w) => (w.rotation.x -= d / (WR * S)))
      p += d / (WR * S * 2.4)
      crank!.rotation.x = -p
      for (const { t, s, f, e } of legs) {
        // The pedals sit at opposite ends of the crank
        const a = -p + (e > 0 ? 0 : PI), y = BB[0] + Math.cos(a) * 0.165 + 0.085, q = BB[1] + Math.sin(a) * 0.165 + 0.05, [k, m] = reach(back - q, HIP - HANG - y, THIGH, SHIN, 1)
        t.rotation.x = k; s.rotation.x = m; f.rotation.x = -k - m - 0.12
      }
      return
    }
    p += (d * PI) / (0.84 * S)
    const calm = 1 - amp
    legs.forEach(({ t, s, f }, i) => {
      const u = p + i * PI, a = (Math.sin(u) * 0.46 + 0.06) * amp, k = -(0.1 + 0.95 * Math.max(0, Math.cos(u)) ** 1.6) * amp - 0.02
      t.rotation.x = a; s.rotation.x = k; f.rotation.x = -(a + k) * 0.75 - Math.max(0, -Math.sin(u) - 0.5) * 0.5 * amp
    })
    arms.forEach(({ a, f, e }, i) => { const u = Math.sin(p + (1 - i) * PI); a.rotation.set(u * 0.4 * amp + 0.03, 0, e * SPREAD); f.rotation.x = 0.1 + 0.12 * amp + Math.max(0, u) * 0.4 * amp })
    body.rotation.set(-0.045 * amp, Math.sin(p) * 0.07 * amp, 0)
    head.rotation.set(0.04 * amp, -Math.sin(p) * 0.06 * amp + calm * Math.sin(performance.now() * 0.0005 + n) * 0.35, 0)
    man.position.y = (-0.012 + Math.abs(Math.cos(p)) * 0.022) * S * amp
  }]
}

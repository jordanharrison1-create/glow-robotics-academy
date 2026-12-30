import * as T from 'three'
import { cyl, hull, rod, type Geo, type P2 } from './kit.ts'
import { cutX, figure, flank, flip, panel, sheet, spin, twin, type Figure, type Hues, type V } from './figure.ts'
import { carve, wear, type Line, type Photo, type Wear } from './photo.ts'

// A-01, the factory arm, built over the two elevations on Jordan's spec sheet, in the pose they show, and wearing them.
// Numbers are read off the sheet: 589 is the middle of the base in the big elevation, 1055 the middle of the arm in the
// narrow one, and 839 is the floor. The arm reaches towards +Z.

const Y = (y: number) => 839 - y, Z = (x: number) => x - 589, PI = Math.PI
const W = 1264, H = 1152, s = 1.6
const big = (z: number, y: number): P2 => [((z + 589 - 385) * s) / W, 1 - ((839 - y - 125) * s) / H], thin = (sx: number, y: number): P2 => [(872 + (sx - 895) * s) / W, 1 - ((839 - y - 130) * s) / H]
const S: P2 = [714, 576], E: P2 = [504, 284], Q: P2 = [859, 180], TOOL = Z(Q[0]), far = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1])
/** The real base is as long as it is wide, though the sheet draws it longer from one side than from the other. */
const ROUND = { base: [0.733, 1.2, 1018], ring: [0.885, 1.5, 1015] } as const
export const ARMOUR: Photo = {
  file: 'arm', metal: true, side: big,
  // The narrow view is from behind, with the thick cheek on its left, so both sides take that half
  front: (x, y) => thin(1055 - Math.abs(x), y), back: (x, y) => thin(1055 - x, y),
  more: { base: (z, y) => big(z / ROUND.base[0], y), ring: (z, y) => big(z / ROUND.ring[0], y), left: (z, y) => big(TOOL * 2 - z, y) },
  fronts: { base: (x, y) => thin(1018 - x / ROUND.base[1], y), ring: (x, y) => thin(1015 - x / ROUND.ring[1], y), tool: (x, y) => big(TOOL + x, y) },
}
const HUES: Hues = { mid: ['#5a5b61', 'cast'], dark: ['#3e3f43', 'satin'], black: ['#1f2023', 'plastic'], hose: ['#2a2b2e', 'rubber'], metal: ['#999da2', 'metal'], steel: ['#5d6066', 'metal'], gold: ['#fcc21a', 'paint'] }
/**
 * Sizes for working out its angles. `out` is how far the shoulder stands in front of the middle of the base, `lean` and
 * `bent` the angles the two links are drawn at, and `open` how far each finger is drawn from the middle.
 */
export const ARM = { shoulder: Y(S[1]), out: Z(S[0]), lower: far(S, E), upper: far(E, Q), tool: 190, scale: 0.0053, lean: Math.atan2(E[0] - S[0], S[1] - E[1]), bent: Math.atan2(Q[0] - E[0], E[1] - Q[1]), open: 28 }

/** Where the hoses run, and which joint each point of one follows, so that they can bend with the arm. */
export const HOSES: [string, V][][] = [
  [['turret', [0, 690, 500]], ['turret', [0, 648, 489]], ['turret', [0, 610, 492]], ['turret', [0, 582, 514]], ['turret', [0, 556, 548]], ['upper', [0, 532, 570]], ['upper', [0, 508, 567]], ['upper', [0, 470, 548]], ['upper', [0, 430, 526]], ['upper', [0, 396, 508]]],
  [['upper', [0, 400, 510]], ['upper', [0, 380, 484]], ['upper', [0, 352, 440]], ['upper', [0, 318, 414]], ['upper', [0, 280, 409]], ['fore', [0, 240, 420]], ['fore', [0, 210, 446]], ['fore', [0, 192, 484]], ['fore', [0, 182, 524]], ['fore', [0, 158, 560]], ['fore', [0, 148, 594]], ['fore', [0, 158, 628]], ['fore', [0, 163, 662]], ['fore', [0, 156, 692]]],
  [['fore', [0, 138, 752]], ['fore', [0, 126, 778]], ['fore', [0, 116, 812]], ['fore', [0, 118, 840]], ['wrist', [0, 132, 862]], ['wrist', [0, 150, 868]]],
].map((l) => (l as [string, V][]).map(([j, [x, y, z]]) => [j, [x, Y(y), Z(z)]] as [string, V]))
export const PIPE = 9.5
/** A ribbed hose along a curve. */
const hose = (pts: V[], ribs: number, seg: number) => {
  const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), n = ribs * 4, X = new T.Vector3(1, 0, 0), t = new T.Vector3(), up = new T.Vector3(), rows: V[][] = []
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n), k = PIPE * (i % 4 < 2 ? 1 : 0.84)
    up.crossVectors(c.getTangentAt(i / n, t), X).normalize()
    rows.push(Array.from({ length: seg + 1 }, (_, j) => { const a = (j / seg) * PI * 2; return [p.x + Math.cos(a) * k, p.y + up.y * Math.sin(a) * k, p.z + up.z * Math.sin(a) * k] as V }))
  }
  return sheet(rows, true)
}

export function makeArm(low = false): Figure {
  const f = figure(HUES, low, 'gold', 28, ARMOUR), { joint, make, pair } = f, seg = low ? 22 : 44
  const at = (p: P2): V => [0, Y(p[1]), Z(p[0])]
  joint('base', null, [0, 0, 0]); joint('turret', null, [0, 0, 0]); joint('upper', 'turret', at(S)); joint('fore', 'upper', at(E)); joint('wrist', 'fore', at(Q))
  joint('fingerR', 'wrist', at(Q)); joint('fingerL', 'wrist', at(Q))
  const P = (l: number[][]): P2[] => l.map(([x, y]) => [Z(x), Y(y)]), on = (how: string, more: Omit<Wear, 'how'>, ...g: Geo[]) => wear(how, g, more)
  const plate = (l: number[][], a: number, b: number, bevel: number) => cutX(P(l), a, b, bevel), slab = (l: number[][], w: number, bevel: number) => flank(P(l), -w, w, bevel, true)
  const square = (l: P2[]): Line => l.map(([y, h]) => [Y(y), -h, h]), block = (l: P2[], rim = 2) => carve(square(l), square(l), [0.3, 0.3], rim)
  const disc = (r: number, a: number, b: number, p: P2, n = seg) => spin([[0, a], [r, a], [r * 1.02, a + 2], [r * 1.02, b - 4], [r * 0.95, b], [0, b]], 0, Y(p[1]), Z(p[0]), 'x', n)

  // ---------- base ----------
  make('base', 'Base / rotation unit', 'base', [
    ['dark', ...on('SIFB', { from: 'base' }, block([[820, 138], [839, 139]]), block([[744, 88], [747, 104], [759, 113], [820, 127]], 1))],
    ['black', cyl(88, 18, 0, Y(738), 0, 'y', seg)],
    ['steel', ...[0, 1, 2, 3].flatMap((i) => twin(cyl(5.5, 7, 90, Y(817.5), 90, 'y', 6).rotateY((i * PI) / 2)))],
  ], [0, -1, 0])
  make('ring', 'Slew ring', 'turret', [
    ['mid', ...on('SIFB', { from: 'ring' }, spin([[0, Y(730)], [106, Y(730)], [108, Y(728)], [108, Y(707)], [106, Y(705)], [0, Y(705)]], 0, 0, 0, 'y', seg))],
    ['black', cyl(98, 10, 0, Y(701), 0, 'y', seg)],
    ['steel', ...Array.from({ length: 12 }, (_, i) => cyl(3, 3, Math.sin((i * PI) / 6) * 102, Y(704), Math.cos((i * PI) / 6) * 102, 'y', 6))],
  ], [0, -1, 0])

  // ---------- turret: two cheeks holding the shoulder ----------
  make('turret', 'Turret', 'turret', [
    ['black', slab([[512, 698], [548, 655], [560, 610], [592, 555], [608, 552], [640, 610], [690, 640], [704, 662], [688, 698]], 46, 8), cyl(66, 90, 0, Y(S[1]), Z(S[0]), 'x', seg)],
    ['dark', slab([[503, 697], [514, 662], [532, 650], [556, 650], [560, 697]], 40, 6), ...on('S', {}, ...twin(plate([[661, 697], [676, 668], [702, 640], [745, 652], [716, 667], [699, 697]], 36, 50, 5)))],
    ['steel', ...[0, 1, 2, 3].map((i) => rod([-30, Y(664 + i * 7), Z(508 - i * 2.4)], [30, Y(664 + i * 7), Z(508 - i * 2.4)], 1.8, 6))],
  ], [0, 0, -1])
  pair('cheek', 'Shoulder actuator', 'turret', [
    ['mid', ...on('SFR', {}, plate([[495, 697], [506, 654], [518, 648], [524, 627], [533, 621], [562, 601], [612, 598], [625, 572], [633, 530], [656, 503.5], [690, 502], [715, 507], [742, 513], [762, 529], [775, 551], [781, 578], [777, 606], [764, 632], [742, 651], [736, 651], [725, 639], [702, 640], [666, 672], [658, 697]], 45, 70, 7))],
    ['dark', ...on('SFR', {}, disc(51, 66, 82, S))],
  ], [1, 0, 0])

  // ---------- lower link ----------
  make('lower', 'Lower link', 'upper', [
    ['mid', ...on('S', {}, slab([[547, 401], [565, 373], [548, 325], [562, 314], [655, 417.5], [706, 467.5], [738, 494], [749, 517], [736, 522], [700, 506], [656, 505], [627, 525.5], [585, 461]], 40, 9))],
    ['gold', ...on('A', { front: [Y(468), Y(418), Y(524), Y(456)] }, hull([[657.6, 414.8], [709, 464.8], [650, 424], [702, 474]].flatMap(([x, y]) => [[-31, Y(y), Z(x)], [31, Y(y), Z(x)]])), hull([[582.6, 462.7], [624.6, 527.7], [592, 457], [634, 522]].flatMap(([x, y]) => [[-31, Y(y), Z(x)], [31, Y(y), Z(x)]])))],
    ['dark', slab([[590, 470], [650, 440], [742, 520], [762, 585], [714, 626], [664, 590]], 36, 8), slab([[500, 372], [530, 366], [548, 398], [612, 516], [606, 577], [592, 548]], 21, 5), panel([[-22, Y(330), Z(576)], [22, Y(330), Z(576)], [26, Y(404), Z(643)], [-26, Y(404), Z(643)]], 4, 5, [0, Y(420), Z(560)])],
    ['black', panel([[-9, Y(338), Z(583)], [9, Y(338), Z(583)], [9, Y(394), Z(634)], [-9, Y(394), Z(634)]], 6, 3, [0, Y(420), Z(560)])],
  ], [0, 0, 1])
  pair('elbow', 'Elbow actuator', 'upper', [
    ['black', cyl(70, 26, 13, Y(E[1]), Z(E[0]), 'x', seg)],
    ['mid', ...on('SFR', {}, plate([[444, 285], [447, 262], [456, 243], [470, 230], [490, 222], [528, 210], [540, 201], [582, 191], [586, 194], [556, 238], [572, 280], [553, 314], [543, 318], [538, 336], [528, 342], [520, 343], [549, 399], [546, 409], [503, 365], [474, 348], [455, 322], [446, 302]], 41, 55, 4))],
    ['dark', ...on('SFR', {}, disc(47, 52, 66, E))],
  ], [1, 0, 0])

  // ---------- upper link ----------
  make('upper', 'Upper link', 'fore', [
    ['mid', ...on('S', {}, slab([[556, 296], [558, 240], [596, 199], [688, 165.5], [734, 162], [757, 199], [700, 217], [660, 286], [600, 303], [566, 311]], 33, 6), ...twin(plate([[597, 203], [606, 196.5], [640, 188.5], [655, 191], [668, 200], [690, 221], [688, 229], [670, 266], [660, 277], [598, 291], [572, 271], [579, 250]], 30, 40, 5)))],
    ['mid', ...on('S', {}, slab([[689, 157], [768, 137], [781, 143], [800, 159], [801, 180], [792, 190], [756, 199], [737, 167], [727, 162], [690, 161.5]], 36, 6), slab([[780, 144], [804, 146], [809, 155], [809, 205], [804, 211], [790, 216], [776, 220], [782, 190]], 31, 5), slab([[694, 247], [702, 217], [790, 190], [780, 214], [758, 235]], 22, 4))],
    ['gold', panel([[-26, Y(155), Z(694)], [26, Y(155), Z(694)], [26, Y(137.4), Z(764)], [-26, Y(137.4), Z(764)]], 2.5, 3, [0, Y(180), Z(740)])],
    ['dark', cyl(62, 66, 0, Y(E[1]), Z(E[0]), 'x', seg), panel([[-24, Y(192), Z(612)], [24, Y(192), Z(612)], [24, Y(168), Z(680)], [-24, Y(168), Z(680)]], 3, 4, [0, Y(230), Z(650)]), ...twin(panel([[4, Y(136.4), Z(772)], [28, Y(136.4), Z(772)], [28, Y(150), Z(792)], [4, Y(150), Z(792)]], 2, 3, [0, Y(180), Z(740)]))],
    ['black', ...on('S', {}, slab([[804, 150], [838, 145], [842, 212], [806, 208]], 24, 5)), slab([[484, 208], [500, 199], [534, 193], [540, 210], [500, 224]], 20, 5)],
  ], [0, 1, 0])
  make('wristjoint', 'Wrist', 'wrist', [
    ['dark', ...on('S', {}, slab([[824, 206], [830, 170], [840, 148], [870, 145], [886, 155], [898, 173], [900, 200], [898, 220], [892, 225], [828, 225], [821, 214]], 33, 8), ...twin(disc(28, 31, 42, [857.5, 180.5], 32)))],
    ['gold', panel([[-22, Y(158), Z(888)], [22, Y(158), Z(888)], [22, Y(198), Z(900)], [-22, Y(198), Z(900)]], 3, 4, [0, Y(180), TOOL])],
  ], [1, 0, 0])

  // ---------- tool ----------
  const turned = (l: P2[]) => spin([[0, Y(l[0][1])], ...l.map(([r, y]): P2 => [r, Y(y)]), [0, Y(l[l.length - 1][1])]], 0, 0, TOOL, 'y', 28)
  make('gripper', 'End effector', 'wrist', [
    ['mid', ...on('SIFB', { from: 'tool' }, turned([[29, 224], [29, 232], [34.5, 232], [34.5, 250], [28, 250], [28, 254], [31, 254], [35, 265], [41, 266], [41, 283], [35, 283]]))],
    ['dark', ...on('SFB', { from: 'tool' }, carve(square([[283, 34], [300, 28], [313, 17], [318, 12]]).map(([y, a, b]) => [y, a * 0.7, b * 0.7]), [[Y(283), TOOL - 37, TOOL + 37], [Y(301), TOOL - 26, TOOL + 26], [Y(318), TOOL - 14, TOOL + 14]], [0.25, 0.2], 2))],
  ], [0, -1, 0])
  const jaw = (from: string): Geo[] => {
    const g = [cutX(P([[888, 292], [905, 291.5], [917, 298], [921, 310], [922, 335], [917, 339], [916, 341], [900, 382], [891, 391.5], [886, 391.5], [886, 384], [888, 341], [894, 337], [900, 332], [900, 318], [893, 306], [886, 302]]), -9, 9, 2.5), cutX(P([[898, 314], [922, 308], [924, 330], [920, 336], [902, 336], [899, 330]]), -12.5, 12.5, 2)]
    return on('SI', { from }, ...(from === 'left' ? g.map((q) => flip(q.translate(0, 0, -TOOL).rotateY(PI)).applyMatrix4(new T.Matrix4().makeTranslation(0, 0, TOOL))) : g))
  }
  make('fingerR', 'Gripper finger', 'fingerR', [['mid', ...jaw('')], ['metal', ...[0, 1, 2, 3, 4].map((i) => cyl(2, 12, 0, Y(346 + i * 8), Z(888.5) - i * 0.4, 'x', 6))]], [0, -0.6, 1])
  make('fingerL', 'Gripper finger', 'fingerL', [['mid', ...jaw('left')], ['metal', ...[0, 1, 2, 3, 4].map((i) => cyl(2, 12, 0, Y(346 + i * 8), TOOL * 2 - Z(888.5) + i * 0.4, 'x', 6))]], [0, -0.6, -1])

  // ---------- hoses ----------
  const [a, b, c] = HOSES.map((l, i) => hose(l.map((p) => p[1]), low ? [9, 12, 6][i] : [22, 34, 14][i], low ? 7 : 12))
  /** A yellow clip round a hose: where, and which way the hose runs there. */
  const clip = (x: number, y: number, tilt: number) => spin([[8, -6], [12.5, -6], [12.5, 6], [8, 6]], 0, 0, 0, 'y', 8).rotateX(tilt).translate(0, Y(y), Z(x))
  make('hose1', 'Power and signal hose', 'upper', [['hose', a, b], ['gold', clip(511, 416, -0.5), clip(554, 497, -0.45)]], [0, 0, -1])
  make('hose2', 'Tool hose', 'fore', [['hose', c], ['gold', clip(511, 189, 1.25), clip(629, 160, 1.75)]], [0, 0, -1])
  return f
}

/** The hoses again, but bending with the arm: each point follows its own joint, and the ribs are laid along the new curve. */
export function flex(x: Figure, m: T.Material, low: boolean) {
  const v = new T.Vector3(), t = new T.Vector3(), up = new T.Vector3(), X = new T.Vector3(1, 0, 0), seg = low ? 6 : 10
  const all = HOSES.map((l, h) => {
    const ribs = low ? [9, 13, 6][h] : [24, 36, 15][h], n = ribs * 4, pts = l.map(() => new T.Vector3()), curve = new T.CatmullRomCurve3(pts, false, 'centripetal')
    const pos = new Float32Array((n + 1) * seg * 3), nor = new Float32Array(pos.length), idx: number[] = []
    for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg); idx.push(a, b, a + seg, b, b + seg, a + seg) }
    const g = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(pos, 3)).setAttribute('normal', new T.BufferAttribute(nor, 3)).setIndex(idx), o = new T.Mesh(g, m)
    o.castShadow = true; o.frustumCulled = false
    x.root.add(o)
    return { rest: l.map(([j, p]) => ({ j: x.joints[j], p: new T.Vector3(...p).sub(x.at[j]) })), pts, curve, n, pos, nor, g }
  })
  let last = ''
  return () => {
    const key = ['turret', 'upper', 'fore', 'wrist'].map((j) => { const r = x.joints[j].rotation; return `${r.x.toFixed(3)},${r.y.toFixed(3)}` }).join()
    if (key === last) return
    last = key
    for (const j of ['turret', 'upper', 'fore', 'wrist']) { const o = x.joints[j]; o.updateMatrix(); if (j === 'turret') o.userData.m = o.matrix.clone(); else o.userData.m = new T.Matrix4().multiplyMatrices((o.parent as T.Object3D).userData.m, o.matrix) }
    const side = X.clone().applyEuler(x.joints.turret.rotation)
    for (const h of all) {
      h.rest.forEach((r, i) => h.pts[i].copy(r.p).applyMatrix4(r.j.userData.m))
      h.curve.updateArcLengths()
      for (let i = 0; i <= h.n; i++) {
        h.curve.getPointAt(i / h.n, v); h.curve.getTangentAt(i / h.n, t); up.crossVectors(t, side).normalize()
        const k = PIPE * (i % 4 < 2 ? 1 : 0.84), tip = (i % 4 === 0 ? -1 : i % 4 === 1 ? 1 : 0) * 0.7
        for (let j = 0; j < seg; j++) {
          const a = (j / seg) * PI * 2, c = Math.cos(a), s = Math.sin(a), q = (i * seg + j) * 3
          for (const [e, w] of ['x', 'y', 'z'].entries() as unknown as [number, 'x' | 'y' | 'z'][]) { const d = side[w] * c + up[w] * s; h.pos[q + e] = v[w] + d * k; h.nor[q + e] = d + t[w] * tip }
        }
      }
      h.g.attributes.position.needsUpdate = h.g.attributes.normal.needsUpdate = true
    }
  }
}

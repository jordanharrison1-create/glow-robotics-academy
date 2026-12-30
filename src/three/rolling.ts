import { box, cyl, hull, ring, rod, type Geo, type P2 } from './kit.ts'
import { eye } from './field.ts'
import { wear, type Photo } from './photo.ts'
import { cutX, figure, flank, lie, panel, seam, shield, spin, stud, twin, type Figure, type Hues, type Row, type V } from './figure.ts'

// The four that roll: R-01 rover, D-02 delivery robot, M-01 mower and H-03 cleaner, from Jordan's spec sheets and
// working drawings. One unit is a thousandth of a scene unit, facing +Z.

const PI = Math.PI
const HUES: Hues = { shell: ['#d8d7d3', 'gloss'], pale: ['#b9bcc0', 'gloss'], mid: ['#5b5e63', 'cast'], dark: ['#3c3f44', 'satin'], black: ['#1f2125', 'plastic'], rubber: ['#2a2b2d', 'rubber'], metal: ['#a2a6ab', 'metal'], steel: ['#5f646a', 'metal'], paint: ['#d8382c', 'paint'], lens: ['#17465a', 'gloss'], glass: ['#0a0c0e', 'gloss'], white: ['#f2f3f2', 'decal'], ink: ['#25272a', 'decal'] }
type Place = (g: Geo) => Geo

/** The three offset bars every unit carries, slanted, lying face up along x until they are placed. */
const unitMark = (s: number, to: Place) => ([[0.07, 0.27, 0.46], [0, 0, 1], [-0.07, -0.27, 0.46]] as const).map(([x, y, w]) => { const h = s * 0.085, k = s * 0.05; return to(hull([[-w / 2, -1], [w / 2, -1], [w / 2, 1], [-w / 2, 1]].flatMap(([a, b]) => [-0.8, 0.8].map((z) => [(a + x) * s + b * k, y * s + b * h, z])))) })
const DOWN: V = [0, -1, 0]
const flatUp: Place = (g) => g.rotateX(-PI / 2)
const right = (x: number, y: number, z: number): Place => (g) => g.rotateY(PI / 2).translate(x, y, z)

/** A tyre with staggered blocks that wrap over its shoulders, and a dished hub facing +x. */
const tyre = (at: V, r: number, w: number, rim: string, n: number, low: boolean): Row[] => {
  const [x, y, z] = at, seg = low ? 24 : 44, to: Place = (g) => g.translate(x, y, z), lugs: Geo[] = [], a = (PI / n) * 0.7, sp = (l: P2[]) => spin(l, x, y, z, 'x', seg)
  const p = (u: number, q: number, t: number) => [u * w, Math.cos(t) * q * r, Math.sin(t) * q * r]
  for (let i = 0; i < n; i++) for (const e of [1, -1]) {
    const t = ((i + (e > 0 ? 0 : 0.5)) * PI * 2) / n
    lugs.push(to(hull([-1, 1].flatMap((q) => [p(e * 0.05, 1, t + q * a * 0.75), p(e * 0.4, 0.985, t + q * a), p(e * 0.52, 0.9, t + q * a), p(e * 0.52, 0.79, t + q * a * 0.8), p(e * 0.05, 0.9, t + q * a * 0.75), p(e * 0.4, 0.84, t + q * a)]))))
  }
  return [
    ['rubber', sp([[0.6, -0.44], [0.8, -0.5], [0.93, -0.38], [0.945, 0], [0.93, 0.38], [0.8, 0.5], [0.64, 0.47], [0.6, 0.4]].map(([a0, b]): P2 => [a0 * r, b * w])), ...lugs],
    ['black', sp([[0, -0.4], [0.62, -0.42], [0.62, 0.36], [0.5, 0.3], [0, 0.3]].map(([a0, b]): P2 => [a0 * r, b * w]))],
    [rim, sp([[0.6, 0.36], [0.6, 0.485], [0.665, 0.5], [0.665, 0.42]].map(([a0, b]): P2 => [a0 * r, b * w]))],
    ['dark', sp([[0, 0.38], [0.46, 0.38], [0.53, 0.42], [0.56, 0.36], [0.56, 0.28], [0, 0.28]].map(([a0, b]): P2 => [a0 * r, b * w]))],
    ['mid', sp([[0, 0.48], [0.2, 0.48], [0.25, 0.43], [0.27, 0.36], [0, 0.36]].map(([a0, b]): P2 => [a0 * r, b * w]))],
    ['steel', ...[0, 1, 2, 3, 4, 5].map((i) => to(cyl(r * 0.03, 3, w * 0.4, Math.cos((i * PI) / 3) * r * 0.39, Math.sin((i * PI) / 3) * r * 0.39, 'x', 6))), to(cyl(r * 0.07, 4, w * 0.48, 0, 0, 'x', 10)), to(cyl(r * 0.14, w * 0.3, -w * 0.45, 0, 0, 'x', 14))],
  ]
}
/** A spring over a damper. */
const spring = (a: V, b: V, r: number, low: boolean): Row[] => {
  const n = low ? 0 : 5, at = (t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  return [['metal', rod(a, b, r * 0.5, 10)], ['mid', rod(a, at(0.22), r, 12), rod(at(0.8), b, r, 12), ...Array.from({ length: n }, (_, i) => rod(at(0.28 + i * 0.1), at(0.33 + i * 0.1), r * 0.95, 14))]]
}
const beacon = (x: number, y0: number, y1: number, z: number, r: number): Row[] => [
  ['black', spin([[0, y0 - 6], [r * 2, y0 - 6], [r * 2, y0 + 14], [r * 1.5, y0 + 22], [0, y0 + 22]], x, 0, z, 'y', 8), cyl(r, y1 - y0, x, (y0 + y1) / 2, z, 'y', 14)], ['dark', cyl(r * 1.35, 9, x, y1 - 3, z, 'y', 14)],
  ['sign', spin([[0, y1 + 1], [r * 1.35, y1 + 1], [r * 1.35, y1 + 20], [r * 1.05, y1 + 28], [0, y1 + 32]], x, 0, z, 'y', 14)],
]

// ---------- R-01 ----------
export const ROVER = { x: 192, y: 100, z: 222 }
/** A picture of front, side and perhaps rear views next to each other. `k` is how many units one dot of the sheet is, or how many across, up and along, and each view is [its middle, its floor, where its cutting starts across and down, where that sits in the picture]. */
type Look = { file: string; k: number | [number, number, number]; s: number; w: number; h: number; front: number[]; side: number[]; rear?: number[]; wheel: number[]; own?: Photo['more'] }
const looks = ({ file, k, s, w, h, front: f, side: d, rear: r, wheel: c, own }: Look): Photo => {
  const [kx, ky, kz] = typeof k === 'number' ? [k, k, k] : k, at = (v: number[], a: number, y: number): P2 => [(v[4] + (v[0] + a - v[2]) * s) / w, 1 - ((v[1] - y / ky - v[3]) * s) / h]
  return { file, metal: false, front: (x, y) => at(f, x / kx, y), side: (z, y) => at(d, -z / kz, y), ...(r ? { back: (x: number, y: number) => at(r, -x / kx, y) } : {}), more: {
    // Every wheel wears the same one: [its middle in the side view, how big it is drawn, the real wheel]
    wheel: (z, y) => [(d[4] + (c[0] + z - d[2]) * s) / w, 1 - ((c[1] - y - d[3]) * s) / h], ...own } }
}
/** Gives the parts of a wheel that face outwards their place in the picture. They are turned about their own middle. */
const wheelOf = (rows: Row[], at: V, size: number, bare = ''): Row[] => rows.map(([hue, ...g]) => [hue, ...(hue === 'rubber' || hue === 'steel' || hue === bare ? g : wear('S', g, { from: 'wheel', about: [at[2], at[1], size] }))])
export const CRAWLER = looks({ file: 'rover', k: 1.79, s: 3, w: 1920, h: 717, front: [554, 928, 424, 695, 0], side: [965, 932.9, 770, 695, 780], wheel: [841, 877] })
/** Each joint is one of the parts a student fits, so they can be put on one at a time. */
export function makeRover(low = false): Figure {
  const f = figure(HUES, low, 'paint', 28, CRAWLER), { joint, make } = f, K = 1.79
  for (const j of ['frame', 'hub', 'motors', 'distance', 'colour', 'bumper', 'beacon', 'bars', 'mast']) joint(j, null, [0, 0, 0])
  joint('whip', 'hub', [62 * K, 294, (965 - 1082) * K])
  for (const [k, z] of [['Front', 1], ['Rear', -1]] as const) for (const [e, s] of [['R', 1], ['L', -1]] as const) joint(`arm${k}${e}`, 'motors', [94 * s, 161, ROVER.z * z * 0.52])
  const { x: WX, y: R, z: WZ } = ROVER, S = (l: number[][]): P2[] => l.map(([x, y]) => [(965 - x) * K, (932.9 - y) * K]), h3 = (x: number, y: number, w: number): V => [w * K, (932.9 - y) * K, (965 - x) * K]
  const plate = (l: number[][], a: number, b: number, bevel: number) => cutX(S(l), a * K, b * K, bevel), slab = (l: number[][], w: number, bevel: number) => flank(S(l), -w * K, w * K, bevel, true), both = (l: number[][]) => hull(l.flatMap(([x, y, w]) => [h3(x, y, w), h3(x, y, -w)]))
  make('frame', 'Chassis', 'frame', [
    ['dark', slab([[826, 836], [850, 822], [1090, 820], [1108, 836], [1060, 866], [870, 866]], 50, 14)],
    ['black', ...wear('S', [slab([[915, 829], [1018, 829], [1005, 874], [1000, 879], [930, 879], [923, 872]], 58, 9)]), box(200, 18, 60, 0, 180, 100), box(200, 18, 60, 0, 180, -110)],
    ['mid', panel([[-60, 170, -262], [60, 170, -262], [52, 128, -214], [-52, 128, -214]], 5, 5), ...[0, 1, 2].map((i) => box(70, 5, 4, 0, 160 - i * 11, -262 + i * 12))],
  ], [0, -1, 0])

  // ---------- upper body ----------
  const bonnet = both([[777, 797, 31], [779, 807, 30], [806, 777.5, 42], [840, 762.5, 47], [890, 744, 46], [919, 744, 45], [925, 751, 46], [922, 764, 56], [858, 780, 60], [806, 790, 54], [790, 806, 38], [900, 790, 60], [830, 800, 56]])
  const deck = both([[924, 776, 60], [967, 771.5, 60], [1098, 771.5, 60], [1119, 789, 58], [1119, 802, 60], [940, 779, 84], [1096, 776, 84], [1112, 790, 82], [940, 800, 84], [1100, 800, 84]])
  make('body', 'Upper body', 'hub', [
    ['shell', ...wear('F', [bonnet]), ...wear('SF', twin(plate([[843.5, 798], [848, 793], [900, 770.5], [908, 771], [926.5, 783], [901, 812.5], [846, 813]], 82, 105, 14), plate([[902, 812], [927.5, 783.5], [922, 777.5], [967, 774], [969, 771.5], [1098, 771.5], [1121, 790], [1121, 802], [1102, 802], [1088, 783], [1013, 783], [992, 807], [933, 808.5], [916, 824]], 78, 101, 11))), deck],
    ['ink', ...seam(deck, DOWN, [h3(1010, 0, -84), h3(1010, 0, 84)], [h3(1085, 0, -84), h3(1085, 0, 84)])],
    ['dark', ...wear('S', twin(plate([[919, 829], [933, 808.5], [992, 807], [1013, 783], [1088, 783], [1102, 802], [1120, 802.5], [1109, 823], [1060, 820], [1036, 803], [1016, 829]], 70, 96, 8))),
      // Bars over the bonnet, and the braces that hold them
      ...wear('SF', twin(plate([[851, 766], [856, 762], [893, 749], [909, 751], [918, 761], [905, 771], [864, 783], [858, 771]], 57, 79, 8), plate([[828, 781], [836, 774], [857, 768.5], [864, 783], [846, 796]], 58, 80, 7), plate([[902, 768], [918, 760], [946, 756], [966, 770], [964, 778], [918, 778]], 50, 74, 7))),
      panel([h3(797, 784, 31), h3(797, 784, -31), h3(811, 775.4, -30), h3(811, 775.4, 30)], 5, 4), panel([h3(813, 774.4, 30), h3(813, 774.4, -30), h3(872, 751, -28), h3(872, 751, 28)], 5, 5), panel([[-74, 262, -276], [74, 262, -276], [64, 200, -264], [-64, 200, -264]], 8, 7)],
    ['black', panel([h3(930, 776, 44), h3(930, 776, -44), h3(966, 772, -44), h3(966, 772, 44)], 5, 4), ...[0, 1, 2, 3].map((i) => box(120, 4, 7, 0, (932.9 - 771) * K + 3, (965 - 1092 - i * 0) * K + 24 - i * 13)), ...twin(box(4, 20, 6, 60, 226, -276)), flank(S([[840, 800], [930, 780], [1108, 790], [1104, 822], [850, 824]]), -72 * K, 72 * K, 10, true)],
    ['white', ...unitMark(74, (g) => lie(bonnet, DOWN, h3(842, 0, 0), 5.8)(g.rotateX(-PI / 2)))],
    ['steel', ...twin(...stud(bonnet, DOWN, 3.4, h3(818, 0, 26), h3(866, 0, 25)), cyl(4, 4, 101 * K, (932.9 - 790) * K, (965 - 1112) * K, 'x', 8)), box(60, 5, 5, 0, 242, -285)],
    ['sign', ...twin(box(58, 13, 6, 112, 262, -284))],
  ], [0, 1, 0])
  make('handle', 'Roof handle', 'hub', [
    ['black', ...wear('S', twin(cutX(S([[967, 771], [981, 750.5], [987, 747.5], [1054, 747.5], [1061, 750.5], [1071, 767], [1070, 772], [1053, 772], [1047, 760.5], [990, 760.5], [984, 772]]), 34 * K, 46 * K, 4)))],
    ['black', ...[991, 1048].map((x) => rod(h3(x, 754, -36), h3(x, 754, 36), 10, 10))],
  ], [0, 1, 0])
  make('aerial', 'Beacon', 'whip', beacon(62 * K, 294, 388, (965 - 1082) * K, 11), [0, 1, 0])

  // ---------- running gear ----------
  for (const j of [1, -1]) {
    const z = WZ * j, s = j > 0 ? 'Front' : 'Rear', o = f.pair
    o(`arm${s}`, `${s} suspension`, `arm${s}`, [
      ['mid', hull([[84, 176, z * 0.52], [104, 176, z * 0.52], [84, 146, z * 0.52], [104, 146, z * 0.52], [132, 112, z * 0.94], [150, 112, z * 0.94], [132, 84, z * 0.94], [150, 84, z * 0.94], [134, 106, z * 1.05], [148, 106, z * 1.05]])],
      ...spring([96, 214, z * 0.72], [138, 116, z * 0.99], 13, low), ['metal', cyl(20, 44, WX - 48, R, z, 'x', 18)], ['dark', cyl(28, 20, WX - 58, R, z, 'x', 18)],
    ], [1, 0, 0])
    joint(`tyre${s}R`, null, [WX, R, z]); joint(`tyre${s}L`, null, [-WX, R, z])
    o(`tyre${s}`, `${s} wheel`, `tyre${s}`, wheelOf(tyre([WX, R, z], R, 98, 'paint', low ? 13 : 17, low), [WX, R, z], 53 / R), [1, 0, 0])
  }

  // ---------- face ----------
  make('face', 'Distance sensor', 'distance', [
    ['dark', ...wear('FS', twin(hull([[777, 804, 36], [776.5, 836, 40], [782, 839, 45], [828, 781.5, 73], [832, 782, 79], [842, 793, 92], [843, 806, 92], [806, 834, 72], [800, 796, 46], [842, 800, 50], [800, 838, 44]].map(([x, y, h]) => h3(x, y, h))))), slab([[776, 838], [779, 850], [798, 860], [826, 850], [826, 836]], 34, 6)],
    ['black', ...wear('F', [shield(([[-33, 803], [33, 803], [39, 814], [39, 838], [27, 856], [-27, 856], [-39, 838], [-39, 814]] as P2[]).map(([x, y]) => [x * K, (932.9 - y) * K]), (965 - 812) * K, (965 - 776) * K, 4)])],
    ['lamp', ...twin(panel([h3(782.6, 811.6, 43), h3(782.6, 821, 43), h3(823.5, 803, 76.5), h3(823.5, 793.6, 76.5)], 5, 2.5, [100, 200, 200]))],
    ...eye((932.9 - 828) * K, (965 - 776) * K + 13, 34, low ? 18 : 28),
  ], [0, 0, 1])
  make('colour', 'Colour sensor', 'colour', [['black', shield([[-34, 100], [34, 100], [34, 56], [-34, 56]], 202, 272, 6)], ['lamp', cyl(18, 6, 0, 53, 238, 'y', 18)], ['mid', ring(22, 3, 0, 56, 238, 'y', 20)]], [0, -1, 0.4])
  make('bumper', 'Touch bumper', 'bumper', [['black', hull([-1, 1].flatMap((e) => [[e * 96, 142, 352], [e * 96, 116, 352], [e * 158, 142, 302], [e * 158, 116, 302], [e * 152, 146, 288], [e * 152, 112, 288], [e * 90, 146, 330], [e * 90, 112, 330]]))], ['mid', ...twin(rod([70, 130, 326], [66, 142, 240], 10, 8)), box(150, 8, 4, 0, 129, 352)]], [0, 0, 1])

  // ---------- extras a student can win ----------
  make('x1', 'Beacon', 'beacon', [['dark', spin([[0, 302], [32, 302], [32, 314], [26, 320], [0, 320]], -112, 0, -210, 'y', 18)], ['sign', spin([[0, 318], [25, 318], [23, 344], [14, 354], [0, 356]], -112, 0, -210, 'y', 18)]], [0, 1, 0])
  make('x2', 'Roll bars', 'bars', [['black', ...twin(rod([142, 286, 130], [120, 424, 52], 11, 10), rod([120, 424, 52], [120, 424, -140], 11, 10), rod([120, 424, -140], [142, 280, -240], 11, 10)), rod([-120, 424, 52], [120, 424, 52], 11, 10), rod([-120, 424, -140], [120, 424, -140], 11, 10)]], [0, 1, 0])
  make('x3', 'Sensor mast', 'mast', [['metal', cyl(10, 170, -104, 392, -200, 'y', 12)], ['dark', shield([[-140, 478], [-132, 460], [-76, 460], [-68, 478], [-68, 510], [-78, 526], [-130, 526], [-140, 510]], -236, -160, 6)], ['lamp', box(50, 9, 4, -104, 500, -158)]], [0, 1, 0])
  return f
}

// ---------- D-02 ----------
export const VAN = { x: 198, y: 108, z: 220 }
export const COURIER = looks({ file: 'courier', k: 2.64, s: 3, w: 1911, h: 585, front: [515, 922.5, 423, 730, 0], side: [795.5, 922.5, 660, 730, 555], rear: [1076, 921, 985, 735, 1350], wheel: [795.6, 882] })
export function makeVan(low = false): Figure {
  const f = figure(HUES, low, 'paint', 28, COURIER), { joint, make, pair } = f, K = 2.64
  joint('body', null, [0, 0, 0])
  /** A place on the spec sheet: across and down the side view, and how far out it is in the front view. */
  const at = (x: number, y: number, w: number): V => [w * K, (922.5 - y) * K, (795.5 - x) * K], S = (l: number[][]): P2[] => l.map(([x, y]) => [(795.5 - x) * K, (922.5 - y) * K]), both = (...l: [number, number, number][]) => hull(l.flatMap(([x, y, w]) => [at(x, y, w), at(x, y, -w)]))
  make('body', 'Structural frame', 'body', [
    ['dark', ...wear('FSR', [both([667, 789, 30], [667, 807, 30], [693, 786, 68], [718, 785, 79], [748, 773, 80], [906, 773, 80], [919.5, 775, 64], [919.5, 784, 64], [914, 826, 52], [906, 797, 80], [880, 828, 80], [874, 836, 73], [735, 836, 73], [704, 829, 79], [716, 797, 80], [690, 838, 60], [671, 812, 42], [672, 843, 30])]),
      ...wear('FR', [both([671, 830, 32], [677, 862, 27], [680, 892, 24], [690, 895, 22], [900, 895, 22], [908, 892, 24], [912, 828, 34], [908, 862, 27])])],
    ['black', flank(S([[690, 829], [905, 829], [896, 884], [698, 884]]), -118, 118, 10, true)],
  ], [0, -1, 0])
  pair('hatch', 'Cargo compartment', 'body', [
    ['dark', ...wear('S', [cutX(S([[752, 778.5], [880, 778.5], [887, 786], [887, 797], [876, 822], [870, 825.5], [748, 826.5], [740, 817], [740, 789]]), 74 * K, 82 * K, 4)])],
    ['white', ...unitMark(108, right(82 * K + 0.6, (922.5 - 801.5) * K, (795.5 - 814) * K))],
    ['steel', ...[[750, 788], [877, 785], [750, 818], [870, 816]].map(([a, b]) => cyl(4.4, 4, 82 * K, (922.5 - b) * K, (795.5 - a) * K, 'x', 10))],
    ['lamp', cutX(S([[702, 822], [703, 826.5], [729, 825], [730, 821]]), 74 * K, 80.8 * K, 1.5)],
  ], [1, 0, 0])
  const lid: [number, number, number][] = [[667.5, 787.5, 30], [670, 785, 30], [693, 784.5, 68], [718, 783.5, 79], [749, 771.5, 80], [906, 771.5, 80], [917.5, 773, 64], [917.5, 771, 60], [700, 770, 38], [722, 757.5, 39], [742, 749, 39], [760, 745, 39], [772, 744, 39], [868, 744, 39], [878, 747, 39], [905, 763, 41]]
  const top = both(...lid)
  make('lid', 'Top access panel', 'body', [
    ['pale', ...wear('FSR', [top])],
    ['ink', ...seam(top, DOWN, [at(752, 0, 38), at(890, 0, 38)], [at(752, 0, -38), at(890, 0, -38)], [at(796, 0, -74), at(796, 0, 74)])],
    // The carrying bar on the roof, and the two hand holds let into it
    ['black', both([818, 746, 20], [824, 737, 19], [828, 734.5, 17], [862, 734.5, 17], [868, 737, 19], [874, 746, 20]), panel([at(692.5, 774, -21), at(692.5, 774, 21), at(700, 769.6, 19), at(700, 769.6, -19)], 6, 4), panel([at(885, 751, 16), at(885, 751, -16), at(896, 757.4, -18), at(896, 757.4, 18)], 5, 4)],
    ['dark', both([834, 735, 12], [838, 733.4, 11], [852, 733.4, 11], [856, 735, 12])],
    ['steel', ...twin(...stud(top, DOWN, 4, at(697, 0, 56), at(760, 0, 66), at(860, 0, 66), at(900, 0, 62)))],
  ], [0, 1, 0])
  make('light', 'Illumination strip', 'body', [
    ['lamp', box(60 * K, 6 * K, 6, 0, (922.5 - 802.5) * K, (795.5 - 667) * K), ...twin(panel([at(667, 799.5, 30), at(667, 805.5, 30), at(692, 794.5, 66.5), at(692, 788.5, 66.5)], 4, 2, [0, 260, 0]))],
    ['sign', ...twin(panel([at(919.5, 780.5, 42), at(919.5, 786, 42), at(918, 786, 70), at(918, 780.5, 70)], 5, 1.5, [0, 260, 0]))],
  ], [0, 0, 1])
  make('sensor', 'Sensor array', 'body', [
    ['black', ...wear('F', [hull([[27, 812.5], [41, 812.5], [28, 851]].flatMap(([w, y]) => [at(676, y, w), at(676, y, -w), at(669, y + (y > 830 ? -1 : 1), w - 2), at(669, y + (y > 830 ? -1 : 1), 2 - w)]))])],
    ...eye((922.5 - 830) * K, (795.5 - 669) * K + 12, 38, low ? 18 : 28), ['steel', ...twin(ring(10, 2.2, 28 * K, (922.5 - 824) * K, (795.5 - 669) * K + 1, 'z', 16))], ['lens', ...twin(cyl(9, 5, 28 * K, (922.5 - 824) * K, (795.5 - 669) * K, 'z', 16))],
  ], [0, 0, 1])
  make('rear', 'Power system', 'body', [['dark', ...wear('R', [hull([[38, 783], [43, 788], [43, 822], [38, 831]].flatMap(([w, y]) => [w, -w].flatMap((q) => [at(908, y, q), at(921 - (y - 783) * 0.11, y, q * 0.98)])))])]], [0, 0, -1])
  const az = (795.5 - 889) * K, ay = (922.5 - 760) * K, tall = (922.5 - 682) * K
  joint('whip', 'body', [111, ay, az])
  make('aerial', 'Antenna and beacon', 'whip', [...beacon(111, ay, tall, az, 8.5), ['dark', cutX([[az - 8, tall - 14], [az - 62, tall - 32], [az - 80, tall - 38], [az - 80, tall - 58], [az - 8, tall - 72]], 109, 113, 0.8)], ['white', ...[-1, 1].flatMap((e) => [0, 1].map((i) => box(1, 6, 26, 111 + e * 2.4, tall - 38 - i * 13, az - 38 + i * 3)))]], [0, 1, 0])
  for (const [k, j] of [['F', 1], ['M', 0], ['B', -1]] as const) {
    const z = VAN.z * j
    joint(`wheel${k}R`, null, [VAN.x, VAN.y, z]); joint(`wheel${k}L`, null, [-VAN.x, VAN.y, z])
    pair(`wheel${k}`, 'All-terrain wheel', `wheel${k}`, wheelOf(tyre([VAN.x, VAN.y, z], VAN.y, 98, 'paint', low ? 12 : 18, low), [VAN.x, VAN.y, z], 40.5 / VAN.y, 'paint'), [1, 0, 0])
    joint(`link${k}R`, 'body', [92, 146, z - 40]); joint(`link${k}L`, 'body', [-92, 146, z - 40])
    pair(`link${k}`, 'Suspension', `link${k}`, [['mid', hull([[84, 160, z - 40], [100, 160, z - 40], [84, 132, z - 40], [100, 132, z - 40], [140, 120, z + 12], [156, 120, z + 12], [140, 92, z + 12], [156, 92, z + 12], [140, 120, z - 12], [156, 92, z - 12]])], ...spring([118, 226, z], [144, 122, z], 13, low), ['steel', cyl(17, 40, 146, VAN.y, z, 'x', 16)]], [1, 0, 0])
  }
  return f
}

// ---------- M-01 ----------
export const MOW = { x: 188, y: 121, z: -183 }
const MX = 1.95, MY = 2.06, MZ = 1.75
export const MOWER = looks({ file: 'mower', k: [MX, MY, MZ], s: 2.6, w: 1586, h: 411, front: [565.6, 736, 450, 580, 0], side: [944.4, 736, 748, 580, 603], wheel: [1049, 677] })
export function makeMow(low = false): Figure {
  const f = figure(HUES, low, 'paint', 28, MOWER), { joint, make, pair } = f
  joint('body', null, [0, 0, 0]); joint('blade', 'body', [0, 20, 70])
  // The drawing is a little longer than the robot has room to be, so it is drawn in along its length
  const Y = (y: number) => (736 - y) * MY, Z = (x: number) => (944.4 - x) * MZ, S = (l: number[][]): P2[] => l.map(([x, y]) => [Z(x), Y(y)]), at = (x: number, y: number, w: number): V => [w * MX, Y(y), Z(x)], both = (...l: [number, number, number][]) => hull(l.flatMap(([x, y, w]) => [at(x, y, w), at(x, y, -w)])), plate = (l: number[][], a: number, b: number, bevel: number) => cutX(S(l), a * MX, b * MX, bevel)
  make('chassis', 'Chassis structure', 'body', [
    ['dark', ...wear('S', [both([984, 640, 74], [1060, 606, 74], [1079, 605, 72], [1086, 608, 66], [1103, 612, 62], [1120, 633, 56], [1121, 694, 56], [1114, 704, 60], [1090, 715, 70], [984, 722, 74])])],
    ['black', both([800, 690, 60], [800, 727, 66], [840, 670, 76], [900, 636, 76], [1010, 616, 74], [1000, 650, 80], [1000, 727, 84], [820, 727, 84]), box(150, 60, 10, 0, 120, Z(1121)), ...twin(box(6, 40, 24, 100, 90, Z(1118)))],
    ['mid', panel([at(1087, 608, -44), at(1087, 608, 44), at(1118, 632, 46), at(1118, 632, -46)], 5, 5), ...[0, 1, 2].map((i) => box(120, 5, 4, 0, 104 + i * 14, Z(1121) - 6))],
  ], [0, -1, 0])
  const hood = both([757, 656, 42], [768, 658, 50], [779, 641, 50], [790, 645, 72], [828, 615, 52], [828, 621, 78], [819, 646, 92], [846, 666, 95], [855, 666, 96], [868, 605.5, 56], [868, 612, 84], [930, 603, 60], [930, 608, 86], [1006, 602, 60], [1006, 606, 86], [888, 641, 98], [988, 633, 98], [1016, 613.5, 94], [1078, 613, 86], [1078, 604, 60])
  make('shell', 'Upper armour panel', 'body', [
    ['shell', ...wear('FS', [hood], { side: [Y(602), Y(660), Y(608), Y(660)] })],
    ['ink', ...twin(...seam(hood, DOWN, [at(1010, 0, 40), at(1016, 0, 90)], [at(905, 0, 42), at(1004, 0, 42)]))],
    ['mid', panel([at(781, 640.5, 36), at(781, 640.5, -36), at(795, 632, -50), at(827, 615.6, -50), at(827, 615.6, 50), at(795, 632, 50)], 6, 6), panel([at(830, 614.6, 50), at(830, 614.6, -50), at(866, 606, -50), at(898, 604.4, -38), at(898, 604.4, 38), at(866, 606, 50)], 6, 5)],
    ['dark', box(76 * MX, 4, 92 * MZ, 0, Y(602.6) + 1, Z(952))],
    ['white', ...unitMark(86, (g) => lie(hood, DOWN, at(818, 0, 0), 7)(flatUp(g)))],
    // The slots in its shoulders, sunk into whatever slope is there
    ['black', ...twin(...[[838, 864], [864, 893]].map(([a, b]) => hull([a, b].flatMap((x) => [[-3, -4], [3, -4], [-2, 4], [2, 4]].map(([w, u]) => { const g = lie(hood, DOWN, at(x, 0, 78 + (x - 838) * 0.05 + w), x === 864 ? u : u * 0.4)(box(0.01, 0.01, 0.01, 0, 0, 0)).getAttribute('position'); return [g.getX(0), g.getY(0), g.getZ(0)] })))))],
    ['steel', ...twin(...stud(hood, DOWN, 4.4, at(790, 0, 60), at(935, 0, 90), at(1000, 0, 90), at(1066, 0, 76)))],
    ['paint', both([1016, 603, 27], [1021, 598, 25], [1052, 598, 25], [1060, 604, 27])],
  ], [0, 1, 0])
  make('face', 'Front sensor array', 'body', [
    ['black', ...wear('FS', [both([757, 656.5, 41], [757, 691, 41], [819, 646.5, 92], [830, 652, 94], [850, 672, 95], [825, 681, 94], [800, 691, 82], [765, 691, 58])])],
    ['mid', ...wear('F', [hull([-1, 1].flatMap((e) => [[28, 665], [30, 667.5]].flatMap(([w, y]) => [at(757, y, e * w), at(752, y, e * w)])))])],
    ['lamp', ...twin(panel([at(766.5, 663.5, 48), at(766.5, 672, 48), at(815, 656.5, 87), at(815, 649.5, 87)], 5, 2.5, [80, 120, 180]))],
    ...eye(Y(679), Z(755) + 4, 22, low ? 18 : 28),
  ], [0, 0, 1])
  make('bumper', 'Impact bumper', 'body', [
    ['dark', ...wear('F', [both([751, 694, 68], [751, 717, 68], [755, 690.5, 68], [756, 720, 68], [772, 690.5, 96], [772, 720, 98], [800, 692, 92], [800, 720, 92])]),
      ...wear('SF', twin(plate([[781, 721], [785, 700], [800, 688], [825, 680], [855, 675.5], [873, 675], [892, 680], [905, 700], [977, 699.5], [981, 706], [978, 718.5]], 86, 105, 9))), ...wear('F', twin(hull([at(772, 678, 92), at(762, 690, 74), at(762, 718, 71), at(782, 676, 100), at(788, 686, 104), at(784, 718, 104), at(800, 680, 90), at(800, 718, 88)])))],
    ['steel', ...twin(cyl(6, 4, 43 * MX, Y(711), Z(751), 'z', 12), ...[[812, 685], [872, 681]].map(([a, b]) => cyl(3.6, 4, 105 * MX, Y(b), Z(a), 'x', 10)))],
  ], [0, -0.3, 1])
  pair('side', 'Control module enclosure', 'body', [
    ['paint', ...wear('S', [plate([[853, 672.5], [888, 643.5], [974, 638], [969, 648], [900, 652.5], [877, 673]], 88, 103, 6)])],
    ['dark', ...wear('S', [plate([[880, 674], [902, 654], [968, 648.5], [964, 686], [957, 697], [905, 699], [893, 680]], 86, 100, 4), plate([[969, 648], [976, 639.5], [985, 643], [983, 656], [977, 700], [957, 698.5], [965, 686]], 84, 103, 5)])],
    ['white', ...unitMark(62, right(100 * MX + 0.6, Y(675), Z(927)))],
  ], [1, 0, 0])
  const lz = Z(962), lt = (l: P2[]) => spin(l.map(([a, b]): P2 => [a, b + Y(602)]), 0, 0, lz, 'y', low ? 24 : 48)
  make('lidar', 'Navigation sensor unit', 'body', [
    ['black', lt([[0, 0], [62, 0], [62, 12], [58, 14], [58, 20], [61, 21], [60, 27], [53, 32], [0, 34]])], ['lamp', lt([[58, 14], [60.5, 14.6], [60.5, 19.4], [58, 20]])], ['mid', lt([[0, 32], [44, 33], [44, 36], [41, 37], [0, 37.5]])],
  ], [0, 1, 0])
  joint('whip', 'body', [113, Y(609), Z(1089)])
  make('aerial', 'Status beacon', 'whip', beacon(113, Y(609), Y(578), Z(1089), 8.5), [0, 1, 0])
  make('cutter', 'Cutting deck', 'blade', [['metal', box(280, 3, 26, 0, 20, 70)], ['steel', cyl(24, 10, 0, 24, 70, 'y', 16)]], [0, -1, 0])
  joint('wheelR', null, [MOW.x, MOW.y, MOW.z]); joint('wheelL', null, [-MOW.x, MOW.y, MOW.z])
  pair('wheel', 'Drive system', 'wheel', wheelOf(tyre([MOW.x, MOW.y, MOW.z], MOW.y, 74, 'paint', low ? 16 : 24, low), [MOW.x, MOW.y, MOW.z], 60 / MOW.y), [1, 0, 0])
  pair('caster', 'Front caster', 'body', [['rubber', cyl(24, 26, 110, 24, Z(840), 'x', 18)]], [0, -1, 0])
  return f
}

// ---------- H-03 ----------
export function makeDisc(low = false): Figure {
  const f = figure({ ...HUES, shell: ['#f4f3f0', 'gloss'], black: ['#20242b', 'plastic'], paint: ['#ff5f4b', 'paint'] }, low, 'paint', 40), { joint, make } = f, n = low ? 40 : 96, R = 288
  joint('body', null, [0, 0, 0]); joint('brushR', 'body', [186, 20, 196]); joint('brushL', 'body', [-186, 20, 196])
  /** Part of the rim, `half` degrees either side of the front, or of the back. */
  const arc = (line: P2[], half: number, back = false) => spin(line, 0, 0, 0, 'y', Math.max(8, Math.round((n * half) / 180)), ((back ? 180 : 0) - half) * (PI / 180), (half * PI) / 90)
  make('shell', 'Top shell', 'body', [
    ['shell', spin([[0, 164], [252, 164], [268, 162], [280, 156], [287, 146], [R, 134], [R, 66], [285, 62], [0, 62]], 0, 0, 0, 'y', n)],
    ['pale', spin([[258, 163.6], [260, 165.4], [263, 163.4]], 0, 0, 0, 'y', n)],
    ['paint', arc([[R - 2, 110], [R + 1.6, 109], [R + 1.6, 97], [R - 2, 96]], 82, true)],
    ['black', arc([[R - 2, 138], [R + 1.5, 137], [R + 1.5, 86], [R - 2, 85]], 98), spin([[0, 60], [286, 60], [282, 38], [266, 20], [0, 18]], 0, 0, 0, 'y', n), arc([[270, 80], [R + 3, 78], [R + 3, 40], [262, 24]], 34, true)],
    ['lamp', arc([[R, 121], [R + 3.6, 119.6], [R + 3.6, 112.4], [R, 111]], 72)],
    ['mid', ...[0, 1, 2].map((i) => arc([[R + 2, 69 - i * 9], [R + 5, 68 - i * 9], [R + 5, 65 - i * 9], [R + 2, 64 - i * 9]], 26, true)), arc([[R - 1, 143], [R + 2, 142], [R + 2, 139], [R - 1, 138]], 8, true)],
  ], [0, 1, 0])
  make('lidar', 'Mapping sensor', 'body', [
    ['black', spin([[0, 160], [92, 160], [92, 198], [88, 206], [84, 208], [0, 208]], 0, 0, -92, 'y', low ? 28 : 56), spin([[0, 206], [70, 206], [70, 209], [68, 210], [0, 210]], 0, 0, -92, 'y', low ? 28 : 56)],
    ['paint', spin([[70, 206], [70, 211], [74, 213], [83, 212], [87, 208], [87, 205]], 0, 0, -92, 'y', low ? 28 : 56)],
  ], [0, 1, 0])
  make('button', 'Start button', 'body', [['sign', spin([[0, 163], [28, 163], [28, 170], [25, 173], [0, 174]], 0, 0, 92, 'y', 30)], ['pale', spin([[28, 163], [31, 163], [31, 166], [28, 166.5]], 0, 0, 92, 'y', 30)]], [0, 1, 0])
  f.pair('brush', 'Cleaning brush', 'brush', [['black', spin([[0, 40], [18, 38], [25, 28], [25, 12], [0, 10]], 186, 0, 196, 'y', 16), ...[0, 1, 2].map((i) => hull([[14, 26, -7], [14, 26, 7], [14, 18, -7], [14, 18, 7], [70, 14, -9], [70, 14, 9], [70, 8, -9], [70, 8, 9], [128, 3, -13], [128, 3, 13], [128, 0, -13], [128, 0, 13]]).rotateY((i * PI * 2) / 3).translate(186, 0, 196))]], [1, -1, 0])
  make('under', 'Wheels', 'body', [['rubber', ...twin(cyl(30, 34, 170, 30, -10, 'x', 20))]], [0, -1, 0])
  return f
}

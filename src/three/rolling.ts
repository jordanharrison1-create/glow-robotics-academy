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
/** A picture of front, side and perhaps rear views next to each other. `k` is how many units one dot of the sheet is, and each view is [its middle, its floor, where its cutting starts across and down, where that sits in the picture]. */
type Look = { file: string; k: number; s: number; w: number; h: number; front: number[]; side: number[]; rear?: number[]; wheel: number[]; own?: Photo['more'] }
const looks = ({ file, k, s, w, h, front: f, side: d, rear: r, wheel: c, own }: Look): Photo => {
  const at = (v: number[], a: number, y: number): P2 => [(v[4] + (v[0] + a / k - v[2]) * s) / w, 1 - ((v[1] - y / k - v[3]) * s) / h]
  return { file, metal: false, front: (x, y) => at(f, x, y), side: (z, y) => at(d, -z, y), ...(r ? { back: (x: number, y: number) => at(r, -x, y) } : {}), more: {
    // Every wheel wears the same one: [its middle in the side view, how big it is drawn, the real wheel]
    wheel: (z, y) => [(d[4] + (c[0] + z - d[2]) * s) / w, 1 - ((c[1] - y - d[3]) * s) / h], ...own } }
}
/** Gives the parts of a wheel that face outwards their place in the picture. They are turned about their own middle. */
const wheelOf = (rows: Row[], at: V, size: number): Row[] => rows.map(([hue, ...g]) => [hue, ...(hue === 'rubber' || hue === 'steel' ? g : wear('S', g, { from: 'wheel', about: [at[2], at[1], size] }))])
export const CRAWLER = looks({ file: 'rover', k: 1.79, s: 3, w: 1920, h: 717, front: [554, 928, 424, 695, 0], side: [965, 932.9, 770, 695, 780], wheel: [841, 877] })
/** Each joint is one of the parts a student fits, so they can be put on one at a time. */
export function makeRover(low = false): Figure {
  const f = figure(HUES, low, 'paint', 28, CRAWLER), { joint, make } = f, K = 1.79
  for (const j of ['frame', 'hub', 'motors', 'distance', 'colour', 'bumper', 'beacon', 'bars', 'mast']) joint(j, null, [0, 0, 0])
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
  make('aerial', 'Beacon', 'hub', beacon(62 * K, 294, 388, (965 - 1082) * K, 11), [0, 1, 0])

  // ---------- running gear ----------
  for (const j of [1, -1]) {
    const z = WZ * j, s = j > 0 ? 'Front' : 'Rear', o = f.pair
    o(`arm${s}`, `${s} suspension`, 'motors', [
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
export function makeVan(low = false): Figure {
  const f = figure(HUES, low, 'paint', 28), { joint, make, pair } = f
  joint('body', null, [0, 0, 0])
  /** A place on the working drawing: the upper body is drawn to the shorter height of the colour elevations. */
  const P = (x: number, y: number): P2 => [(757 - x) * 0.9, y > 640 ? (918 - y) * 0.76 : 211 + (640 - y) * 0.655], S = (l: P2[]) => l.map(([x, y]) => P(x, y)), at = (x: number, y: number, w: number): V => { const [z, v] = P(x, y); return [w, v, z] }, both = (...l: [number, number, number][]) => hull(l.flatMap(([x, y, w]) => [at(x, y, w), at(x, y, -w)]))
  make('body', 'Structural frame', 'body', [
    ['dark', both([308, 474, 136], [308, 508, 128], [400, 420, 194], [560, 402, 200], [1050, 400, 200], [1128, 396, 172], [1130, 470, 176], [1088, 628, 146], [1050, 600, 172], [420, 610, 168], [440, 640, 150], [330, 590, 100])],
    ['black', flank(S([[430, 630], [1080, 630], [1050, 740], [470, 740]]), -112, 112, 12, true), both([326, 520, 112], [346, 640, 92], [380, 745, 74], [500, 520, 112], [560, 745, 74])],
    ['mid', ...twin(cutX(S([[640, 650], [700, 650], [716, 690], [624, 690]]), 108, 116, 3), cutX(S([[886, 650], [946, 650], [962, 690], [870, 690]]), 108, 116, 3))],
  ], [0, -1, 0])
  pair('hatch', 'Cargo compartment', 'body', [
    ['black', cutX(S([[566, 436], [612, 398], [1042, 398], [1074, 440], [1056, 560], [1018, 604], [630, 604], [590, 560]]), 160, 201, 5)],
    ['dark', cutX(S([[588, 442], [622, 412], [1030, 412], [1056, 442], [1042, 548], [1010, 586], [642, 586], [608, 548]]), 190, 206, 4)],
    ['white', ...unitMark(118, right(206.4, P(0, 496)[1], P(826, 0)[0]))],
    ['steel', ...[[640, 440], [1012, 440], [655, 556], [984, 556]].map(([a, b]) => { const [z, y] = P(a, b); return cyl(5, 4, 206, y, z, 'x', 10) })],
    ['lamp', cutX(S([[486, 588], [492, 570], [588, 566], [582, 584]]), 160, 182, 1.5)],
  ], [1, 0, 0])
  const lid: [number, number, number][] = [[312, 470, 140], [318, 452, 136], [366, 414, 122], [500, 336, 112], [620, 292, 106], [770, 278, 104], [960, 281, 104], [1060, 318, 112], [1112, 366, 134], [1128, 394, 168], [410, 424, 196], [560, 396, 206], [1050, 392, 206], [420, 440, 192], [560, 410, 200], [1050, 408, 200]]
  const top = both(...lid)
  make('lid', 'Top access panel', 'body', [
    ['pale', top],
    ['ink', ...seam(top, DOWN, [at(330, 0, -118), at(620, 0, -96), at(1120, 0, -96)], [at(330, 0, 118), at(620, 0, 96), at(1120, 0, 96)], [at(620, 0, -180), at(620, 0, 180)], [at(775, 0, -190), at(775, 0, 190)])],
    // A dark seam all round, and a second lid plate proud of the first
    ['black', both([306, 478, 140], [306, 470, 140], [408, 430, 200], [560, 402, 206], [1050, 398, 206], [1134, 400, 170], [1134, 408, 170], [1050, 412, 206], [560, 416, 206], [408, 442, 200]), panel([at(392, 398, -64), at(392, 398, 64), at(446, 366, 56), at(446, 366, -56)], 6, 4), both([806, 284, 74], [818, 262, 66], [972, 262, 66], [990, 284, 74])],
    ['dark', both([838, 262, 48], [846, 254, 42], [946, 254, 42], [956, 262, 48])],
    ['steel', ...twin(...stud(top, DOWN, 4.5, at(400, 0, 150), at(596, 0, 170), at(800, 0, 178), at(1010, 0, 178), at(1080, 0, 140)))],
  ], [0, 1, 0])
  make('light', 'Illumination strip', 'body', [
    ['black', ...twin(panel([at(308, 474, 100), at(308, 508, 96), at(396, 486, 192), at(400, 436, 193)], 3, 3, [0, 260, 0])), box(236, 28, 12, 0, P(0, 492)[1], P(312, 0)[0])],
    ['lamp', box(214, 13, 6, 0, P(0, 494)[1], P(303, 0)[0]), ...twin(panel([at(308, 484, 112), at(308, 503, 110), at(392, 470, 189), at(394, 446, 190)], 6, 2, [0, 260, 0]))],
    ['sign', ...twin(box(74, 12, 6, 120, P(0, 440)[1], P(1130, 0)[0]))],
  ], [0, 0, 1])
  const [ez, ey] = P(318, 584)
  make('sensor', 'Sensor array', 'body', [
    ['black', hull([[-106, ey + 34, ez], [106, ey + 34, ez], [-74, ey - 40, ez - 16], [74, ey - 40, ez - 16], [-98, ey + 28, ez + 9], [98, ey + 28, ez + 9], [-68, ey - 34, ez - 6], [68, ey - 34, ez - 6]])], ...eye(ey, ez + 16, 36, low ? 18 : 28),
    ['steel', ...twin(ring(10, 2.4, 66, ey + 10, ez + 6, 'z', 16))], ['lens', ...twin(cyl(9, 5, 66, ey + 10, ez + 5, 'z', 16))], ['glass', ...twin(cyl(7, 5, 60, ey - 16, ez, 'z', 12))],
    ['dark', hull([[-72, 176, 372], [72, 176, 372], [-58, 122, 344], [58, 122, 344], [-66, 172, 382], [66, 172, 382], [-52, 126, 354], [52, 126, 354]])],
    ['mid', hull([[-46, 164, 380], [46, 164, 380], [-38, 136, 362], [38, 136, 362], [-42, 160, 384], [42, 160, 384], [-34, 139, 366], [34, 139, 366]])],
  ], [0, 0, 1])
  const rz = P(1118, 0)[0]
  make('rear', 'Power system', 'body', [['dark', shield([[-96, 344], [96, 344], [108, 328], [92, 226], [-92, 226], [-108, 328]], 0, 14, 5).rotateY(PI).translate(0, 0, rz)], ['white', ...unitMark(84, (g) => g.rotateY(PI).translate(0, 288, rz - 15))]], [0, 0, -1])
  const [az, ay] = P(1040, 338)
  make('aerial', 'Antenna and beacon', 'body', [...beacon(118, ay, 700, az, 9), ['dark', cyl(12.5, 130, 118, ay + 78, az, 'y', 14), cutX([[az - 12, 684], [az - 70, 668], [az - 80, 656], [az - 78, 640], [az - 12, 622]], 116, 120, 0.8)], ['white', ...[-1, 1].flatMap((e) => [0, 1].map((i) => box(1, 6, 26, 118 + e * 2.4, 658 - i * 11, az - 42 + i * 3)))]], [0, 1, 0])
  for (const [k, j] of [['F', 1], ['M', 0], ['B', -1]] as const) {
    const z = VAN.z * j
    joint(`wheel${k}R`, null, [VAN.x, VAN.y, z]); joint(`wheel${k}L`, null, [-VAN.x, VAN.y, z])
    pair(`wheel${k}`, 'All-terrain wheel', `wheel${k}`, tyre([VAN.x, VAN.y, z], VAN.y, 90, 'paint', low ? 12 : 18, low), [1, 0, 0])
    pair(`link${k}`, 'Suspension', 'body', [['mid', hull([[104, 160, z - 40], [118, 160, z - 40], [104, 138, z - 40], [118, 138, z - 40], [140, 120, z + 12], [156, 120, z + 12], [140, 92, z + 12], [156, 92, z + 12], [140, 120, z - 12], [156, 92, z - 12]])], ...spring([128, 226, z], [146, 122, z], 13, low), ['steel', cyl(17, 40, 150, VAN.y, z, 'x', 16)]], [1, 0, 0])
  }
  return f
}

// ---------- M-01 ----------
export const MOW = { x: 188, y: 121, z: -183 }
export function makeMow(low = false): Figure {
  const f = figure(HUES, low, 'paint', 28), { joint, make, pair } = f
  joint('body', null, [0, 0, 0]); joint('blade', 'body', [0, 20, 70])
  const P = (x: number, y: number): P2 => [(739 - x) * 0.62, (805 - y) * 0.62], S = (l: P2[]) => l.map(([x, y]) => P(x, y)), at = (x: number, y: number, w: number): V => { const [z, v] = P(x, y); return [w, v, z] }, both = (...l: [number, number, number][]) => hull(l.flatMap(([x, y, w]) => [at(x, y, w), at(x, y, -w)]))
  make('chassis', 'Chassis structure', 'body', [
    ['dark', flank(S([[880, 430], [1160, 345], [1238, 405], [1258, 490], [1250, 680], [1205, 710], [880, 700]]), -126, 126, 14, true), both([330, 600, 120], [560, 560, 150], [860, 470, 150], [860, 700, 150], [330, 700, 120])],
    ['black', flank(S([[420, 700], [860, 700], [830, 772], [440, 772]]), -140, 140, 8, true), ...twin(box(6, 40, 24, 112, 90, -324)), box(150, 60, 10, 0, 120, -322)],
    ['mid', panel([at(1166, 352, -86), at(1166, 352, 86), at(1234, 408, 92), at(1234, 408, -92)], 5, 5), ...[0, 1, 2].map((i) => box(120, 5, 4, 0, 104 + i * 14, -328))],
  ], [0, -1, 0])
  const hood = both([284, 526, 112], [298, 490, 108], [345, 452, 102], [520, 351, 98], [610, 333, 100], [960, 331, 102], [1110, 344, 100], [400, 512, 160], [500, 500, 178], [640, 500, 187], [880, 452, 188], [980, 412, 186], [1120, 404, 178], [1130, 380, 160], [560, 552, 174])
  make('shell', 'Upper armour panel', 'body', [
    ['shell', hood, ...twin(hull([at(1100, 342, 60), at(1100, 342, 104), at(1096, 396, 178), at(1128, 408, 176), at(1168, 356, 98), at(1244, 416, 124), at(1246, 456, 128), at(1168, 356, 60), at(1190, 440, 150)]))],
    ['ink', ...twin(...seam(hood, DOWN, [at(560, 0, 90), at(640, 0, 176)], [at(900, 0, 90), at(960, 0, 184)], [at(300, 0, 100), at(420, 0, 146), at(560, 0, 160)]))],
    ['mid', panel([at(338, 459, -64), at(338, 459, 64), at(400, 418, 82), at(516, 356, 84), at(516, 356, -84), at(400, 418, -82)], 6, 6), panel([at(522, 350, -84), at(522, 350, 84), at(606, 334, 80), at(606, 334, -80)], 6, 4)],
    ['dark', box(156, 4, 150, 0, P(0, 332)[1] + 1, P(760, 0)[0])],
    ['white', ...unitMark(92, (g) => lie(hood, DOWN, at(436, 0, 0), 7.2)(flatUp(g)))],
    ['black', ...twin(...[[480, 520], [520, 640], [640, 690]].map(([a, b]) => { const p = (x: number, w: number, u: number): number[] => { const g = lie(hood, DOWN, at(x, 0, w), u)(box(0.01, 0.01, 0.01, 0, 0, 0)).getAttribute('position'); return [g.getX(0), g.getY(0), g.getZ(0)] }, t = (x: number) => (x < 500 ? 3 : x > 680 ? 5 : 13); return hull([a, b].flatMap((x) => [p(x, 124, -4), p(x, 146, -4), p(x, 128, t(x)), p(x, 142, t(x))])) }), ...stud(hood, DOWN, 1, at(960, 0, 120)))],
    ['steel', ...twin(...stud(hood, DOWN, 5, at(330, 0, 104), at(590, 0, 176), at(860, 0, 180), at(1010, 0, 176)))],
    ['paint', both([930, 334, 62], [948, 312, 56], [1062, 312, 56], [1092, 338, 62])],
  ], [0, 1, 0])
  make('face', 'Front sensor array', 'body', [
    ['black', ...twin(hull([at(284, 528, 52), at(296, 640, 52), at(286, 526, 112), at(298, 636, 116), at(470, 500, 178), at(480, 610, 180), at(560, 548, 180), at(560, 606, 180), at(480, 640, 60)])), box(120, 60, 60, 0, P(0, 590)[1], P(345, 0)[0])],
    ['dark', hull([[-62, 172, 280], [62, 172, 280], [-50, 160, 284], [50, 160, 284], [-62, 172, 260], [62, 172, 260], [-50, 158, 260], [50, 158, 260]]), ...twin(hull([[50, 160, 284], [64, 170, 282], [40, 116, 284], [66, 112, 280], [50, 160, 262], [64, 170, 262], [40, 116, 262], [66, 112, 262]]))],
    ['lamp', ...twin(panel([at(290, 552, 116), at(293, 576, 117), at(452, 536, 175), at(450, 512, 174)], 6, 2.5, [80, 120, 180]))],
    ...eye(P(0, 590)[1] + 2, 288, 25, low ? 18 : 28),
  ], [0, 0, 1])
  make('bumper', 'Impact bumper', 'body', [
    ['dark', hull([-1, 1].flatMap((e) => [[e * 104, 104, 306], [e * 110, 92, 316], [e * 110, 44, 316], [e * 104, 36, 306], [e * 160, 104, 272], [e * 168, 92, 276], [e * 168, 44, 276], [e * 160, 36, 270], [e * 110, 108, 240], [e * 110, 36, 240]])), ...twin(hull([[112, 108, 288], [168, 106, 262], [190, 96, 226], [194, 60, 226], [170, 34, 266], [112, 34, 300], [120, 124, 180], [180, 124, 176], [194, 110, 160], [196, 60, -52], [190, 34, -60], [112, 34, -60], [186, 118, 34], [120, 124, 30], [194, 76, -50]]))],
    ['mid', ...twin(cutX(S([[404, 742], [412, 716], [836, 712], [846, 742]]), 186, 203, 4))],
    ['black', ...twin(cutX(S([[540, 706], [560, 678], [648, 676], [630, 706]]), 190, 197, 1), box(2, 44, 6, 112, 70, 314))],
    ['steel', ...twin(...[[440, 738], [657, 736], [800, 738]].map(([a, b]) => { const [z, y] = P(a, b); return cyl(4.6, 4, 203, y, z, 'x', 10) }), cyl(7, 4, 146, 70, 290, 'z', 12), cyl(6, 3, 150, 118, 230, 'y', 12))],
  ], [0, -0.3, 1])
  pair('side', 'Control module enclosure', 'body', [
    ['paint', cutX(S([[534, 606], [544, 564], [640, 508], [822, 488], [834, 516], [656, 540], [592, 606]]), 140, 196, 6)],
    ['dark', cutX(S([[600, 610], [662, 546], [832, 522], [838, 690], [730, 640], [700, 606]]), 130, 188, 4)], ['mid', cutX(S([[650, 600], [700, 548], [798, 540], [790, 632], [728, 640], [712, 606]]), 180, 192, 3)],
    ['white', ...unitMark(40, right(192.6, P(0, 588)[1], P(736, 0)[0]))],
  ], [1, 0, 0])
  const [lz] = P(785, 0)
  make('lidar', 'Navigation sensor unit', 'body', [
    ['black', spin([[0, 286], [66, 286], [66, 304], [62, 307], [62, 322], [66, 324], [66, 333], [58, 341], [0, 343]], 0, 0, lz, 'y', low ? 24 : 48)], ['lamp', spin([[62, 308], [64.5, 309], [64.5, 319], [62, 320]], 0, 0, lz, 'y', low ? 24 : 48)], ['mid', spin([[0, 340], [50, 341], [50, 345], [46, 346.5], [0, 347]], 0, 0, lz, 'y', low ? 24 : 48)],
  ], [0, 1, 0])
  make('aerial', 'Status beacon', 'body', beacon(108, 288, 394, P(1118, 0)[0], 8.5), [0, 1, 0])
  make('cutter', 'Cutting deck', 'blade', [['metal', box(280, 3, 26, 0, 20, 70)], ['steel', cyl(24, 10, 0, 24, 70, 'y', 16)]], [0, -1, 0])
  joint('wheelR', null, [MOW.x, MOW.y, MOW.z]); joint('wheelL', null, [-MOW.x, MOW.y, MOW.z])
  const w = tyre([MOW.x, MOW.y, MOW.z], MOW.y, 74, 'paint', low ? 16 : 24, low)
  pair('wheel', 'Drive system', 'wheel', [...w, ['white', ...unitMark(42, right(MOW.x + 36.6, MOW.y, MOW.z))]], [1, 0, 0])
  pair('caster', 'Front caster', 'body', [['rubber', cyl(22, 26, 90, 22, 200, 'x', 18)]], [0, -1, 0])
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
    ['lamp', arc([[R, 121], [R + 3.6, 119.6], [R + 3.6, 112.4], [R, 111]], 58)],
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

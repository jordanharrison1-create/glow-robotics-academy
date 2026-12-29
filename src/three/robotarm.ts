import * as T from 'three'
import { box, cyl, hull, plain, ring, type Geo, type P2 } from './kit.ts'
import { bow, cutX, figure, flank, panel, sheet, spin, twin, type Figure, type Hues, type Row, type V } from './figure.ts'

// A-01, the factory arm, from Jordan's elevations. Both links are drawn standing straight up from their joints,
// and the tool hanging straight down from the wrist.

const PI = Math.PI
const HUES: Hues = { mid: ['#6f7176', 'cast'], dark: ['#494b50', 'satin'], black: ['#232427', 'plastic'], hose: ['#2a2b2e', 'rubber'], metal: ['#999da2', 'metal'], steel: ['#5d6066', 'metal'], silver: ['#b9bcc0', 'satin'], gold: ['#fcc21a', 'paint'], white: ['#f2f3f2', 'decal'] }
export const ARM = { shoulder: 260, link: 502.7, tool: 121.3, scale: 30 / 27 / 260 }

/** A ribbed hose along a curve. */
export const hose = (pts: V[], r: number, ribs: number, seg = 12) => {
  const c = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), n = ribs * 4, f = c.computeFrenetFrames(n), rows: V[][] = []
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n), k = r * (i % 4 < 2 ? 1 : 0.8)
    rows.push(Array.from({ length: seg + 1 }, (_, j) => { const a = (j / seg) * PI * 2, q = p.clone().addScaledVector(f.normals[i], Math.cos(a) * k).addScaledVector(f.binormals[i], Math.sin(a) * k); return [q.x, q.y, q.z] }))
  }
  return sheet(rows, true)
}

export function makeArm(low = false): Figure {
  const f = figure(HUES, low, 'gold', 28), { joint, make, pair } = f, seg = low ? 22 : 44, ribs = low ? 10 : 1
  const SH = ARM.shoulder, L = ARM.link, EL = SH + L, WR = EL + L
  joint('base', null, [0, 0, 0]); joint('turret', null, [0, 0, 0]); joint('upper', 'turret', [0, SH, 0]); joint('fore', 'upper', [0, EL, 0]); joint('wrist', 'fore', [0, WR, 0])
  joint('fingerR', 'wrist', [0, WR, 0]); joint('fingerL', 'wrist', [0, WR, 0])
  const pipe = (p: V[], n: number) => (low ? hose(p, 11, ribs, 7) : hose(p, 11, n))
  /** Round cover with six bolts and a flat, on the outside of a joint. */
  const cap = (y: number, r: number, x: number): Row[] => [
    ['black', cyl(r * 1.07, 5, x, y, 0, 'x', seg)], ['dark', spin([[0, 0], [r, 0], [r, 7], [r * 0.93, 11], [0, 11]], x, y, 0, 'x', seg)],
    ['steel', ...[0, 1, 2, 3, 4, 5].map((i) => cyl(r * 0.05, 3, x + 11.5, y + Math.cos((i * PI) / 3 + 0.4) * r * 0.78, Math.sin((i * PI) / 3 + 0.4) * r * 0.78, 'x', 8))],
    ['black', box(1.6, r * 0.2, r * 0.13, x + 11.4, y + r * 0.72, 0), ring(r * 0.86, r * 0.012, x + 11, y, 0, 'x', seg)],
  ]

  // ---------- base ----------
  const oct = (r: number, c = 0.46): P2[] => [[-r, -r * c], [-r * c, -r], [r * c, -r], [r, -r * c], [r, r * c], [r * c, r], [-r * c, r], [-r, r * c]]
  const R0 = 128, R1 = 98, q = (g: Geo, i: number) => plain(g.clone()).rotateY((i * PI) / 2), four = (...g: Geo[]) => [0, 1, 2, 3].flatMap((i) => g.map((x) => q(x, i)))
  /** A point on the sloping face of the base that looks forwards: across, and height. */
  const face = (x: number, y: number): V => [x, y, R0 + ((R1 - R0) * (y - 16)) / 82]
  make('base', 'Base / rotation unit', 'base', [
    ['black', hull([...oct(138).flatMap(([x, z]) => [[x, 0, z], [x, 13, z]]), ...oct(134).map(([x, z]) => [x, 17, z])])],
    ['dark', hull([...oct(R0).map(([x, z]) => [x, 16, z]), ...oct(R1).map(([x, z]) => [x, 90, z]), ...oct(R1 - 7).map(([x, z]) => [x, 97, z])])],
    ['gold', ...four(...twin(panel([face(56, 26), face(40, 26), face(34, 78), face(44, 78)], 3.5, 2, [0, 50, 0]), panel([face(44, 78), face(44, 65), face(16, 65), face(12, 78)], 3.5, 2, [0, 50, 0])), ...[0, 1, 2].map((i) => panel([face(-13 + i * 10, 26), face(-7 + i * 10, 26), face(-1 + i * 10, 36), face(-7 + i * 10, 36)], 1.6, 0.6, [0, 50, 0])))],
    ['mid', ...four(...twin(panel([[128, 24, 48], [128, 24, 34], [104, 82, 30], [104, 82, 38]], 2.5, 2, [0, 50, 0])))],
    ['black', ...four(panel([face(-14, 42), face(14, 42), face(13, 58), face(-13, 58)], 2, 1.5, [0, 50, 0]))],
    ['steel', ...four(...[0, 1, 2].map((i) => box(22, 2, 3, 0, 46 + i * 4.4, face(0, 46 + i * 4.4)[2] + 1.4)), ...twin(cyl(5, 6, 74, 18, 118, 'y', 6), cyl(5, 6, 118, 18, 74, 'y', 6)))],
    ['black', cyl(86, 14, 0, 100, 0, 'y', seg)],
  ], [0, -1, 0])
  make('ring', 'Slew ring', 'turret', [
    ['mid', spin([[0, 104], [100, 104], [103, 107], [103, 119], [99, 123], [0, 123]], 0, 0, 0, 'y', seg)],
    ['black', cyl(90, 12, 0, 127, 0, 'y', seg), ...(low ? [] : Array.from({ length: 16 }, (_, i) => box(8, 7, 2, 0, 113, 103).rotateY((i * PI) / 8 + 0.1)))],
    ['steel', ...Array.from({ length: 12 }, (_, i) => cyl(3, 4, Math.sin((i * PI) / 6) * 94, 124, Math.cos((i * PI) / 6) * 94, 'y', 6))],
  ], [0, -1, 0])

  // ---------- turret: two cheeks holding the shoulder ----------
  const y = (l: P2[], d = SH): P2[] => l.map(([a, b]) => [a, b + d])
  make('turret', 'Turret', 'turret', [
    ['dark', flank(y([[-104, -128], [-96, -78], [-60, -56], [70, -70], [84, -128]]), -58, 58, 9, true)],
    ['black', cyl(74, 82, 0, SH, 0, 'x', seg), box(60, 40, 40, 0, 168, -70), ...[0, 1, 2].map((i) => box(121, 3, 20, 0, SH - 108 + i * 7, -72))],
    ['steel', ...twin(...[[-90, -112], [-84, -86], [70, -112], [60, -86]].map(([z, b]) => cyl(4, 4, 58.5, SH + b, z, 'x', 8)))],
    ['gold', ...twin(cutX(y([[34, -122], [58, -122], [72, -96], [48, -96]]), 57, 61, 2)), box(30, 18, 24, 34, 160, -98)],
  ], [0, 0, -1])
  pair('cheek', 'Shoulder actuator', 'turret', [
    ['dark', cutX(y([...bow(0, 0, 80, 140, -75, 20), [-86, -46], [-100, -84], [-92, -126], [44, -126]]), 44, 74, 8)],
    ['gold', cutX(y([...bow(0, 0, 87, 150, -78, 24), [-92, -32], [-108, -46], [-104, -76], [-74, -76], [-60, -36], ...bow(0, 0, 66, -105, 150, 24)]), 50, 80, 5)],
    ...cap(SH, 62, 74),
  ], [1, 0, 0])

  // ---------- lower link ----------
  const u = (l: P2[]) => y(l, SH), band = (a: number, b: number, w: number) => { const z = (v: number) => 73 - v * 0.055; return flank(u([[-z(a) + 4, a], [z(a), a], [z(b), b], [-z(b) + 4, b]]), -w, w, 4, true) }
  make('lower', 'Lower link', 'upper', [
    ['dark', cyl(70, 86, 0, SH, 0, 'x', seg), flank(u([[-58, 10], [58, 10], [57, 110], [36, 440], [-34, 440], [-54, 110]]), -38, 38, 9, true)],
    ['mid', flank(u([[-14, 64], [66, 64], [60, 180], [42, 380], [20, 420], [-4, 300]]), -43, 43, 8, true)],
    ['gold', band(96, 130, 47), band(164, 198, 46)], ['silver', band(130, 164, 46.4)],
    ['black', flank(u([[-48, 40], [-60, 60], [-50, 400], [-34, 420]]), -20, 20, 4, true), ...twin(cutX(u([[-6, 214], [22, 214], [16, 330], [-4, 330]]), 42, 45, 1.5))],
    ['steel', ...twin(...[[-40, 230], [-34, 360], [40, 240], [28, 366]].map(([z, b]) => cyl(4, 4, b > 300 && z > 0 ? 43 : 41, SH + b, z, 'x', 8)))],
  ], [0, 0, 1])
  make('hose1', 'Power and signal hose', 'upper', [
    ['hose', pipe([[0, SH + 30, -78], [0, SH + 70, -96], [0, SH + 150, -92], [0, SH + 230, -74], [0, SH + 330, -76], [0, SH + 410, -104], [0, SH + 480, -112], [0, SH + 545, -92]], 46)],
    ['gold', ...[[80, -90], [236, -70], [440, -104]].map(([a, z]) => box(34, 17, 32, 0, SH + a, z + 6)), box(30, 26, 26, 0, SH + 552, -76)],
    ['steel', ...[[80, -90], [236, -70], [440, -104]].map(([a, z]) => cyl(4, 38, 0, SH + a, z - 6, 'x', 8))],
  ], [0, 0, -1])
  pair('elbow', 'Elbow actuator', 'upper', [
    ['dark', cutX([...bow(0, EL, 68, 140, -140, 24), [-30, EL - 130], [28, EL - 130]], 38, 60, 7)],
    ['gold', cutX([...bow(0, EL, 76, 118, -112, 24), [-66, EL - 60], [-38, EL - 176], [-22, EL - 150], [-38, EL - 60], ...bow(0, EL, 57, -120, 118, 24)], 44, 66, 4)],
    ...cap(EL, 53, 60),
  ], [1, 0, 0])

  // ---------- upper link ----------
  const v = (l: P2[]) => y(l, EL), fore = (g: Geo) => g.rotateZ(-PI / 2).rotateY(PI / 2).translate(55.4, EL + 118, 4)
  make('upper', 'Upper link', 'fore', [
    ['dark', cyl(60, 74, 0, EL, 0, 'x', seg), flank(v([[-62, 30], [-58, 176], [-42, 206], [48, 206], [60, 170], [64, 30]]), -42, 42, 10, true), flank(v([[-46, 196], [46, 196], [36, 330], [-36, 330]]), -34, 34, 7, true)],
    ['black', cyl(64, 60, 0, EL, 0, 'x', seg), flank(v([[-56, 60], [-70, 84], [-66, 168], [-48, 180]]), -26, 26, 5, true)],
    ['mid', ...twin(cutX(v([[-28, 62], [32, 62], [54, 96], [50, 168], [30, 196], [-26, 196], [-48, 168], [-46, 92]]), 40, 53, 6), cutX(v([[-20, 218], [24, 218], [18, 300], [-18, 300]]), 32, 38, 3))],
    ['gold', flank(v([[-44, 312], [42, 312], [36, 420], [22, 440], [-24, 440], [-38, 420]]), -38, 38, 8, true), ...twin(cutX(v([[-60, 34], [-34, 50], [-50, 92], [-52, 132], [-66, 100]]), 40, 50, 3)), ...twin(...[0, 1, 2].map((i) => fore(hull([[-15, 0], [-5, 0], [7, 15], [-3, 15]].flatMap(([a, b]) => [-1, 0.6].map((c) => [a + 40 + (i - 1) * 15 - 8, b - 30, c]))))))],
    // The factory sign, reading along the link
    ['white', ...twin(...[box(44, 13, 1.4, 0, 2, 0), box(7, 40, 1.4, 18.5, 15, 0), ...[-1, 0, 1].map((i) => hull([[-6, 7], [6, 7], [6, 18]].flatMap(([a, b]) => [-0.7, 0.7].map((c) => [a + i * 12 - 4, b, c]))))].map((g) => fore(g.translate(-10, -4, 0))))],
    ['steel', ...twin(...[[-34, 84], [40, 88], [40, 172], [-34, 176]].map(([z, b]) => cyl(3.4, 3, 53, EL + b, z, 'x', 8)), ...[[-26, 330], [28, 330], [20, 420]].map(([z, b]) => cyl(3.4, 3, 38.5, EL + b, z, 'x', 8)))],
    ['black', flank(v([[-26, 436], [26, 436], [22, L - 20], [-22, L - 20]]), -30, 30, 4, true)],
  ], [0, 1, 0])
  make('hose2', 'Tool hose', 'fore', [
    ['hose', pipe([[0, EL - 6, -72], [0, EL + 60, -96], [0, EL + 130, -98], [0, EL + 200, -72], [0, EL + 300, -62], [0, EL + 370, -64], [0, EL + 440, -84], [0, EL + 500, -66], [0, WR + 24, -34]], 44)],
    ['gold', ...[[122, -96], [300, -58]].map(([a, z]) => box(32, 17, 32, 0, EL + a, z + 4)), box(26, 22, 26, 0, WR + 26, -26)],
    ['steel', ...[[122, -96], [300, -58]].map(([a, z]) => cyl(4, 36, 0, EL + a, z - 6, 'x', 8))],
  ], [0, 0, -1])
  make('wristjoint', 'Wrist', 'fore', [
    ['dark', cyl(38, 84, 0, WR, 0, 'x', seg)], ...cap(WR, 29, 42).map(([h, ...g]): Row => [h, ...twin(...g)]),
    ['gold', ...twin(cutX([...bow(0, WR, 42, 120, -120, 20), ...bow(0, WR, 32, -120, 120, 20)], 32, 48, 3))],
  ], [1, 0, 0])

  // ---------- tool ----------
  make('gripper', 'End effector', 'wrist', [
    ['dark', cyl(30, 70, 0, WR, 0, 'x', 24), spin([[0, WR - 41], [31, WR - 41], [31, WR - 47], [25, WR - 50], [0, WR - 50]], 0, 0, 0, 'y', 32), hull([[-34, WR - 62], [34, WR - 62], [40, WR - 68], [40, WR - 75], [-40, WR - 75], [-40, WR - 68]].flatMap(([a, b]) => [[a, b, -14], [a, b, 14]]))],
    ['mid', cyl(24, 24, 0, WR - 30, 0, 'y', 24), box(22, 14, 34, 0, WR - 68, 0)], ['metal', cyl(33, 4, 0, WR - 52, 0, 'y', 32)],
    ['gold', spin([[0, WR - 54], [32, WR - 54], [34, WR - 56], [34, WR - 61], [32, WR - 63], [0, WR - 63]], 0, 0, 0, 'y', 32)],
    ['steel', ...[-1, 1].map((e) => cyl(2.6, 100, 0, WR - 71, e * 9, 'x', 8)), ...Array.from({ length: 8 }, (_, i) => cyl(2, 3, Math.sin((i * PI) / 4) * 34, WR - 58.5, Math.cos((i * PI) / 4) * 34, i % 4 === 0 ? 'z' : 'x', 6))],
  ], [0, -1, 0])
  const jaw = (p: P2[], w: number) => hull(p.flatMap(([a, b]) => [[a, WR + b, -w], [a, WR + b, w]]))
  pair('finger', 'Gripper finger', 'finger', [
    ['mid', jaw([[-3, -64], [12, -62], [16, -78], [-3, -80]], 13), hull([[2, -76, 11], [13, -76, 11], [16, -104, 9.5], [30, -104, 9.5], [34, -96, 9.5], [16, -70, 11]].flatMap(([a, b, w]) => [[a, WR + b, -w], [a, WR + b, w]]))],
    ['dark', hull([[14, -98, 10], [32, -98, 10], [34, -108, 10], [12, -110, 10], [-2, -144, 5], [3, -147, 5]].flatMap(([a, b, w]) => [[a, WR + b, -w], [a, WR + b, w]]))],
    ['metal', cyl(6.5, 23, 24, WR - 101, 0, 'z', 14), ...[0, 1, 2, 3].map((n) => box(3, 3, 12, 0.6 + n * 3, WR - 141 + n * 8, 0))],
    ['gold', jaw([[4, -66], [12, -65], [14, -76], [5, -76]], 14.5)],
  ], [1, -0.6, 0])
  return f
}

import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { dress, FINISH } from './skin.ts'
import { cyl, hull, loft, plain, ring, rod, tube, box, type Geo, type P2, type Ring } from './kit.ts'

// The EXO unit from Jordan's working drawings: front (with its fourteen labels), rear, the side elevation it shares
// with the X-01, and the head profile. One unit here is one pixel of the front drawing, 2.6 mm, so numbers can be read
// straight off it: x from the centre line, y up from the floor. It faces +Z. Only the front page uses it.

export type ExoPart = {
  id: string; name: string
  /** Hangs from this joint, and is moved by it. */
  joint: T.Group
  /** All the shapes, already in the joint's own space, with colours, and with `out_`, the way the outline grows. */
  solid: Geo; lamp: Geo | null; edges: Float32Array
  /** Middle of the part in the joint's space, and the way it leaves the body when it comes apart. */
  mid: T.Vector3; away: T.Vector3
}
export type Exo = { root: T.Group; parts: ExoPart[]; joints: Record<string, T.Group> }

/** Colour and finish of each kind of surface. */
const HUES = { plate: ['#9ba0a7', 'satin'], light: ['#bfc3c8', 'satin'], steel: ['#666c74', 'cast'], dark: ['#41464d', 'satin'], deep: ['#33373d', 'metal'], black: ['#1c1f23', 'plastic'], metal: ['#b4b9bf', 'metal'], yellow: ['#fcbf1a', 'paint'], white: ['#f6f7f7', 'decal'] } satisfies Record<string, [string, keyof typeof FINISH]>
type Hue = keyof typeof HUES | 'lamp'
type V = [number, number, number]
const PI = Math.PI

/** A plate seen from the front whose face curves away to the sides, cut back all round. */
const shield = (pts: P2[], z0: number, z1: number, cut: number, curve = 0, tip = 0) => {
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length, cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, out: number[][] = []
  for (const [x, y] of pts) {
    const d = Math.hypot(cx - x, cy - y) || 1, k = Math.min(0.5, cut / d), ix = x + (cx - x) * k, iy = y + (cy - y) * k
    const b = (u: number, v: number) => -curve * u * u + tip * (v - cy)
    out.push([x, y, z0 + b(x, y)], [x, y, z1 - cut * 0.8 + b(x, y)], [ix, iy, z1 + b(ix, iy)])
  }
  return hull(out)
}
/** The same, seen from the side: outline as [z, y], between two values of x. */
const flank = (pts: P2[], x0: number, x1: number, cut: number, inner = false) => {
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length, cz = pts.reduce((s, p) => s + p[0], 0) / pts.length, s = Math.sign(x1 - x0), out: number[][] = []
  for (const [z, y] of pts) {
    const d = Math.hypot(cz - z, cy - y) || 1, k = Math.min(0.5, cut / d), iz = z + (cz - z) * k, iy = y + (cy - y) * k
    out.push([x0 + (inner ? s * cut * 0.8 : 0), y, z], [x1 - s * cut * 0.8, y, z], [x1, iy, iz])
    if (inner) out.push([x0, iy, iz])
  }
  return hull(out)
}
const bolt = (x: number, y: number, z: number, axis: 'x' | 'z' = 'z', r = 2.6) => cyl(r, 2.4, x, y, z, axis, 10)
/** Left-hand copy of a right-hand shape. */
const flip = (g: Geo) => {
  const n = plain(g.clone()), p = n.getAttribute('position') as T.BufferAttribute, a = p.array as Float32Array
  for (let i = 0; i < a.length; i += 3) a[i] = -a[i]
  for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) { const t = a[i + 3 + j]; a[i + 3 + j] = a[i + 6 + j]; a[i + 6 + j] = t }
  return n
}
/** Lays a shape modelled hanging down from the origin along the line from a to b. */
const lay = (a: V, b: V) => {
  const p = new T.Vector3(...a), d = new T.Vector3(...b).sub(p).normalize(), z = new T.Vector3(0, 0, 1)
  const y = d.clone().negate(), x = y.clone().cross(z).normalize(), m = new T.Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(p)
  return (g: Geo) => g.applyMatrix4(m)
}
const span = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

export function makeExo(): Exo {
  const root = new T.Group(), joints: Record<string, T.Group> = {}, at: Record<string, T.Vector3> = {}, parts: ExoPart[] = []
  const joint = (id: string, up: string | null, p: V) => {
    const g = (joints[id] = new T.Group()), v = (at[id] = new T.Vector3(...p))
    g.position.copy(v)
    if (up) { g.position.sub(at[up]); joints[up].add(g) } else root.add(g)
  }
  const make = (id: string, name: string, on: string, list: [Hue, ...Geo[]][], away: V) => {
    const solid: Geo[] = [], lamp: Geo[] = [], lines: number[] = [], o = at[on], c = new T.Color(), box3 = new T.Box3()
    for (const [hue, ...geos] of list) for (const raw of geos) {
      const g = plain(raw.clone().translate(-o.x, -o.y, -o.z))
      g.computeVertexNormals()
      // Paint has no thickness, so it is not outlined
      const flat = hue === 'white'
      const e = new T.EdgesGeometry(g, 24).getAttribute('position').array
      for (let i = 0; i < e.length; i++) lines.push(e[i])
      if (hue === 'lamp') { lamp.push(g); continue }
      dress(g, FINISH[HUES[hue][1]], 0.88, 1)
      if (flat) (g.getAttribute('out_').array as Float32Array).fill(0)
      const p = g.getAttribute('position') as T.BufferAttribute, col = new Float32Array(p.count * 3)
      g.computeBoundingBox()
      const bb = g.boundingBox!, tall = Math.max(1, bb.max.y - bb.min.y)
      box3.union(bb)
      c.set(HUES[hue][0])
      for (let i = 0; i < p.count; i++) {
        // Painted shading: each plate is a little darker towards its lower edge
        const k = 0.74 + 0.3 * ((p.getY(i) - bb.min.y) / tall)
        col.set([c.r * k, c.g * k, c.b * k], i * 3)
      }
      g.setAttribute('color', new T.BufferAttribute(col, 3))
      solid.push(g)
    }
    parts.push({ id, name, joint: joints[on], solid: mergeGeometries(solid), lamp: lamp.length ? mergeGeometries(lamp) : null, edges: new Float32Array(lines), mid: box3.getCenter(new T.Vector3()), away: new T.Vector3(...away).normalize() })
  }
  const mark3 = () => [box(17, 6.4, 2, 3.4, 685, 97), box(39, 6.4, 2, 0, 673, 96.6), box(17, 6.4, 2, -3.4, 661, 96)]
  /** One part for each side, modelled once. */
  const pair = (id: string, name: string, on: string, list: [Hue, ...Geo[]][], [x, y, z]: V) => {
    const to = (e: string) => (joints[on] ? on : on + e)
    make(`${id}R`, name, to('R'), list, [x, y, z])
    make(`${id}L`, name, to('L'), list.map(([h, ...g]) => [h, ...g.map(flip)]), [-x, y, z])
  }
  const twin = (...g: Geo[]) => g.flatMap((q) => [q, flip(q)])

  // ---------- joints, read off the front drawing and the side elevation ----------
  const S: V = [120, 762, 2], E: V = [188, 602, -12], W: V = [238, 474, 30], H: V = [66, 512, -8], K: V = [106, 296, 20], A: V = [122, 78, -40]
  const m = (v: V): V => [-v[0], v[1], v[2]]
  joint('hips', null, [0, 520, 0]); joint('chest', 'hips', [0, 590, -6]); joint('head', 'chest', [0, 800, 14])
  for (const [k, f] of [['R', (v: V) => v], ['L', m]] as const) { joint(`arm${k}`, 'chest', f(S)); joint(`fore${k}`, `arm${k}`, f(E)); joint(`hand${k}`, `fore${k}`, f(W)); joint(`leg${k}`, 'hips', f(H)); joint(`shin${k}`, `leg${k}`, f(K)); joint(`foot${k}`, `shin${k}`, f(A)) }

  // ---------- head, from the left profile ----------
  {
    // Profile pixels to our space: the ear is at (398, 464), and one of its pixels is 0.171 of ours
    const p = (x: number, y: number): P2 => [38 + (398 - x) * 0.171, 846 + (464 - y) * 0.171]
    const top = [p(-14, 368), p(60, 238), p(130, 160), p(185, 130), p(432, 57), p(655, 137), p(725, 222), p(722, 290), p(500, 300), p(230, 345), p(24, 402)]
    /** Skull plate: narrow along the crown and widest above the ear, so the head tapers the way the front drawing does. */
    const skull = (pts: P2[], x0: number, grow = 0) => hull(pts.flatMap(([z, y]) => { const f = Math.max(0, (z - 60) / 44), x = (y > 893 ? 27 : y > 880 ? 36 : 43) - f * 12 + grow; return [[x0, y, z], [x, y, z]] }))
    make('head', 'Head & optical sensor array', 'head', [
      ['plate', flank(top, -19, 19, 4, true), ...twin(skull([p(6, 378), p(40, 300), p(130, 195), p(400, 95), p(620, 160), p(690, 235), p(680, 290), p(580, 245), p(380, 215), p(240, 352)], 14))],
      ['light', shield([[-13, 897], [13, 897], [17, 870], [-17, 870]], 60, 90, 2.5, 0.004, -1).translate(0, 0, 4.5), ...twin(hull([[p(385, 222), 38.6], [p(545, 244), 38.6], [p(505, 296), 44.6], [p(270, 334), 43.6], [p(290, 280), 40]].flatMap(([q, x]) => { const [z, y] = q as P2; return [[(x as number) - 4, y, z], [x as number, y, z]] })))],
      ['steel', hull([[-24, 900, -8], [24, 900, -8], [28, 872, -20], [-28, 872, -20], [-24, 896, -4], [24, 896, -4], [-20, 852, -17], [20, 852, -17]])],
      // Dark core that shows between the housings
      ['black', flank([p(48, 380), p(230, 335), p(560, 290), p(600, 480), p(420, 600), p(170, 660), p(90, 600)], -31, 31, 8, true)],
      // Two eyes, slanted, folding round the corner of the visor
      ['lamp', ...twin(hull([[7, 852, 101.5], [27, 858, 95], [28.5, 851, 94], [9, 844.5, 101.5], [7, 852, 92], [27, 858, 84], [28.5, 851, 84], [9, 844.5, 92]]), hull([[29.5, 858.5, 94], [38.5, 863, 72], [38.5, 856, 72], [30.5, 851, 93], [27, 858, 84], [35, 862, 66], [35, 855, 66], [28, 850, 84]]))],
      // Front panel: a tall mask with a slot, folded back along the jaw
      ['plate', shield([[-6, 847], [6, 847], [25, 840], [23, 818], [16, 799], [-16, 799], [-23, 818], [-25, 840]], 74, 106, 4, 0.012, 0.18), ...twin(hull([[27, 845, 93], [41, 851, 68], [42, 838, 58], [37, 812, 54], [19, 797, 80], [21, 806, 92], [26, 830, 95], [20, 840, 78], [34, 846, 58], [28, 808, 54]]))],
      ['steel', shield([[-15, 836], [15, 836], [12, 821], [-12, 821]], 86, 107, 2, 0.012, 0.18)],
      ['black', shield([[-11, 816], [11, 816], [8, 809], [-8, 809]], 80, 104, 1.4, 0.012, 0.18)],
      ['steel', ...twin(flank([p(255, 440), p(300, 385), p(480, 330), p(585, 370), p(575, 480), p(420, 570), p(330, 580), p(265, 500)], 34, 42, 4)), ...twin(flank([p(590, 300), p(655, 380), p(645, 470), p(585, 520), p(560, 380)], 24, 38, 4))],
      // Rotary joint at the ear
      ['deep', ...twin(cyl(17.4, 9, 45, 846, 38, 'x', 28))], ['metal', ...twin(ring(15, 1.7, 49.5, 846, 38, 'x', 32))], ['light', ...twin(cyl(9.6, 3, 50.4, 846, 38, 'x', 24))], ['dark', ...twin(cyl(5, 3, 51.4, 846, 38, 'x', 18))],
      ['black', ...[0, 1, 2, 3, 4].map((i) => box(30, 2.4, 4, 0, 892 - i * 5, -10 - i * 2.2))],
      ['steel', ...twin(bolt(35, 826, 76, 'z', 1.8))],
    ], [0, 1, 0.25])
    make('neck', 'Neck interface', 'chest', [
      ['black', cyl(24, 66, 0, 786, 6, 'y', 20), ...[0, 1, 2, 3].map((i) => ring(25, 3, 0, 762 + i * 13, 6, 'y', 24)), tube([[0, 836, -22], [0, 822, -46], [0, 790, -52], [0, 760, -40]], 9)],
      ['steel', shield([[-20, 798], [20, 798], [26, 764], [-26, 764]], 10, 34, 4, 0.006), ...twin(rod([40, 832, 22], [44, 772, -14], 6.4, 14), cyl(9.5, 11, 41, 832, 22, 'x', 20), cyl(10.5, 12, 45, 772, -14, 'x', 20))],
      ['metal', ...twin(rod([30, 806, 34], [36, 768, 30], 3, 10), rod([41, 822, 15], [43, 792, -2], 7.6, 14))],
    ], [0, 1, -0.5])
  }

  // ---------- body ----------
  make('chest', 'Reinforced torso housing', 'chest', [
    ['black', ...loft([[770, 58, 44, -12], [730, 96, 62, -8], [660, 88, 58, -4], [612, 56, 44, 0]], 0.4)],
    ['plate', shield([[-50, 764], [50, 764], [74, 750], [90, 716], [84, 696], [48, 626], [38, 620], [-38, 620], [-48, 626], [-84, 696], [-90, 716], [-74, 750]], 34, 92, 9, 0.0036, 0.05)],
    ['light', shield([[-52, 708], [52, 708], [62, 692], [36, 640], [28, 634], [-28, 634], [-36, 640], [-62, 692]], 74, 95.5, 3, 0.0036, 0.05)],
    ['steel', shield([[-34, 770], [34, 770], [38, 748], [30, 738], [-30, 738], [-38, 748]], 66, 98, 5, 0.0036, 0.03)],
    ['black', shield([[-28, 731], [28, 731], [24, 718], [-24, 718]], 70, 97.5, 2.5, 0.0036, 0.05)],
    // Ribs below the arms, front and side
    ['steel', ...twin(hull([[76, 694, 52], [108, 686, 18], [108, 682, -20], [80, 652, 56], [106, 646, 22], [106, 644, -18], [70, 660, 40], [92, 640, -10], [88, 694, 0]]))],
    ['plate', ...twin(hull([[72, 646, 54], [102, 640, 20], [102, 638, -16], [62, 612, 50], [92, 604, 18], [92, 604, -14], [58, 620, 30], [80, 602, -8], [84, 646, 0]]))],
    ['yellow', ...twin(hull([[92, 690, 38], [100, 688, 29], [96, 652, 36.5], [88, 654, 47], [90, 688, 32], [97, 686, 25], [93, 654, 30], [86, 656, 40]]))],
    // Shoulder sockets
    ['deep', ...twin(cyl(26, 34, 102, 762, 0, 'x', 24), rod([70, 742, 26], [112, 730, 20], 7, 12))], ['metal', ...twin(ring(20, 3, 120, 762, 0, 'x', 28), rod([84, 740, 32], [106, 732, 27], 9, 12))],
    // The three bars every unit carries
    ['white', ...mark3()],
    ['steel', ...twin(bolt(60, 744, 74), bolt(74, 712, 66), bolt(34, 628, 88))],
  ], [0, 0.15, 1])
  pair('yoke', 'Shoulder articulation assembly', 'chest', [
    ['plate', hull([[40, 772, 30], [58, 768, 40], [76, 806, 18], [58, 814, 10], [46, 770, -20], [66, 768, -24], [80, 800, -26], [62, 810, -26]])],
    ['steel', hull([[48, 782, 34], [56, 780, 38], [70, 802, 22], [62, 806, 20], [50, 780, 28], [60, 778, 30], [70, 798, 16], [62, 802, 14]])],
    ['black', tube([[60, 800, -18], [92, 800, -26], [112, 782, -20], [118, 764, -8]], 7), tube([[64, 756, 34], [84, 752, 44], [104, 748, 34], [114, 752, 16]], 4.4)],
    ['metal', rod([72, 780, 4], [112, 776, 4], 8, 16)],
  ], [0.5, 1, 0])
  make('core', 'Core frame', 'chest', [
    ['black', ...loft([[640, 48, 40, -4], [590, 44, 38, -4], [548, 50, 42, -6]], 0.5)],
    ['steel', ...[0, 1, 2].map((i) => shield([[-34 + i * 2, 634 - i * 24], [34 - i * 2, 634 - i * 24], [30 - i * 2, 612 - i * 24], [-30 + i * 2, 612 - i * 24]], 20, 62 - i * 3, 3.5, 0.008, 0.12))],
    ['dark', ...twin(...[0, 1, 2].map((i) => hull([[38 - i, 630 - i * 24, 38], [50 - i, 628 - i * 24, 12], [50 - i, 610 - i * 24, 10], [36 - i, 610 - i * 24, 36], [40, 626 - i * 24, -10], [40, 612 - i * 24, -10]])))],
    ['metal', ...twin(rod([62, 612, 18], [42, 556, 24], 6.5, 14), rod([54, 620, -34], [40, 560, -40], 6, 12))], ['black', ...twin(rod([54, 592, 20], [42, 556, 24], 9, 14))],
  ], [0, -0.2, 1])
  make('power', 'Central power system', 'hips', [
    ['black', ...loft([[560, 60, 40, -8], [510, 62, 46, -8], [462, 30, 34, -6]], 0.45)],
    ['plate', shield([[-58, 566], [58, 566], [62, 552], [44, 528], [26, 524], [-26, 524], [-44, 528], [-62, 552]], 24, 62, 6, 0.005, 0.1)],
    ['steel', shield([[-36, 530], [36, 530], [30, 500], [18, 452], [-18, 452], [-30, 500]], 16, 56, 6, 0.006, 0.3)],
    ['black', shield([[-22, 540], [22, 540], [18, 530], [-18, 530]], 40, 65.5, 2, 0.004, 0.1)],
    ['yellow', ...twin(hull([[44, 558, 53], [56, 556, 46], [54, 550, 46], [40, 552, 54], [44, 558, 48], [56, 556, 41], [54, 550, 41], [40, 552, 49]]))],
    // Seat plate at the back, a shield pointing down
    ['plate', shield([[-34, 560], [34, 560], [44, 540], [22, 470], [-22, 470], [-44, 540]], 20, 58, 6, 0.004, 0.2).rotateY(PI).translate(0, 0, -12)],
    ['steel', ...twin(bolt(46, 545, 51), bolt(24, 548, -69.5), bolt(14, 484, -56))],
  ], [0, 0, 1])
  make('pack', 'Backpack power unit', 'chest', [
    ['dark', flank([[-54, 790], [-94, 786], [-118, 760], [-118, 640], [-96, 596], [-50, 600]], -56, 56, 9, true)],
    ['plate', shield([[-40, 780], [40, 780], [44, 768], [44, 700], [36, 688], [-36, 688], [-44, 700], [-44, 768]], 90, 130, 7).rotateY(PI), ...twin(flank([[-60, 770], [-96, 766], [-104, 740], [-104, 650], [-84, 622], [-58, 640]], 48, 70, 7))],
    ['steel', shield([[-32, 680], [32, 680], [40, 664], [30, 606], [-30, 606], [-40, 664]], 88, 124, 6).rotateY(PI)],
    ['black', ...[0, 1, 2, 3, 4, 5].map((i) => box(40, 3.4, 4, 0, 668 - i * 9, -123)), ...twin(tube([[50, 640, -92], [58, 596, -84], [52, 560, -62], [38, 540, -46]], 7), tube([[34, 792, -80], [38, 822, -62], [36, 832, -30], [40, 834, 2]], 5.5))],
    ['light', shield([[-28, 770], [28, 770], [28, 704], [-28, 704]], 120, 133, 4).rotateY(PI)],
    ['metal', ...twin(bolt(22, 762, -133.5), bolt(22, 712, -133.5))],
  ], [0, 0.1, -1])

  // ---------- arms ----------
  const ua = lay(S, E), UL = span(S, E), fa = lay(E, W), FL = span(E, W)
  // The big shoulder plate, wrapped from the front round to the back
  pair('shoulder', 'Shoulder articulation assembly', 'arm', [
    ['plate',
      hull(([[84, 806, 26], [110, 824, 18], [146, 806, 30], [116, 796, 50], [88, 790, 46], [84, 806, -26], [110, 824, -20], [146, 806, -30], [116, 796, -48], [88, 790, -42], [178, 768, 24], [178, 768, -26], [150, 770, 53], [150, 770, -52]] as V[])),
      hull(([[116, 796, 50], [150, 770, 53], [138, 706, 46], [112, 752, 53], [178, 768, 24], [208, 700, 22], [190, 700, 45], [178, 768, -26], [208, 700, -24], [190, 700, -46], [150, 770, -52], [138, 706, -46], [112, 752, -50], [116, 796, -48]] as V[])),
      hull(([[138, 706, 46], [190, 700, 45], [208, 700, 22], [208, 700, -24], [190, 700, -46], [138, 706, -46], [208, 668, 18], [208, 668, -20], [190, 646, 22], [176, 640, 20], [150, 676, 38], [176, 640, -22], [190, 646, -24], [150, 676, -38]] as V[]))],
    ['light', hull(([[120, 790, 53], [146, 770, 55.5], [138, 716, 50], [116, 752, 55.5], [120, 790, 46], [146, 770, 46], [138, 716, 42], [116, 752, 46]] as V[]))],
    ['black', hull(([[100, 818, 24], [112, 822, 20], [128, 812, 26], [116, 806, 36], [100, 810, 18], [112, 814, 14], [128, 806, 18], [116, 800, 30]] as V[])), ...[52.5, -51].map((z) => hull(([[166, 740, 0], [178, 728, -1.5], [176, 708, -4], [164, 696, -4], [152, 710, -2], [154, 730, 0]] as V[]).flatMap(([x, y, d]) => [[x, y, z + d * Math.sign(z)], [x, y, z * 0.8]])))],
    ['steel', bolt(188, 660, 33), bolt(124, 778, 55), bolt(156, 758, 53.5), cyl(9, 6, 208, 720, 0, 'x', 6)],
    ['yellow', hull(([[152, 802, 24], [180, 766, 21], [180, 766, -21], [152, 802, -24], [150, 806, 18], [178, 770, 16], [178, 770, -18], [150, 806, -20], [183, 762, 16], [183, 762, -16]] as V[]))],
  ], [1, 0.45, 0.15])
  pair('upper', 'Upper arm actuators', 'arm', [
    ['deep', ...[...loft([[10, 20, 22], [-UL + 24, 20, 22]], 0.5)].map(ua)],
    ['plate', ...loft([[-58, 30, 32], [-84, 35, 38], [-112, 35, 37]] as Ring[], 0.5).map(ua)], ['steel', ...loft([[-114, 34, 36], [-134, 31, 33], [-142, 26, 28]] as Ring[], 0.5).map(ua)],
    ['metal', ...[rod([-18, -40, 30], [-14, -UL + 22, 24], 5, 12), rod([18, -40, -30], [14, -UL + 22, -24], 5, 12)].map(ua)],
  ], [1, 0, 0.5])
  pair('elbow', 'Elbow articulation', 'fore', [
    ['deep', cyl(21, 62, 0, 0, 0, 'x', 24)], ['plate', shield([[-15, 24], [15, 24], [18, 10], [15, -20], [-15, -20], [-18, 10]], 6, 30, 5)], ['steel', cyl(24, 13, 33, 0, 0, 'x', 24), cyl(24, 13, -33, 0, 0, 'x', 24)],
    ['metal', ring(15, 2, 40, 0, 0, 'x', 28), ring(15, 2, -40, 0, 0, 'x', 28)], ['yellow', cyl(6, 3, 40.4, 0, 0, 'x', 16), cyl(6, 3, -40.4, 0, 0, 'x', 16)],
  ].map(([h, ...g]) => [h, ...(g as Geo[]).map(fa)] as [Hue, ...Geo[]]), [0.8, -0.1, 0.7])
  pair('forearm', 'Forearm assembly', 'fore', [
    ['black', ...loft([[-14, 18, 20], [-FL - 4, 17, 19]], 0.5).map(fa)],
    ['plate', ...loft([[-20, 26, 30, -4], [-40, 38, 42, -2], [-62, 38, 41]] as Ring[], 0.55).map(fa), ...loft([[-64, 37.4, 40.4], [-90, 34, 36], [-94, 33, 35]] as Ring[], 0.55).map(fa)],
    ['steel', ...loft([[-96, 32.5, 34.5], [-122, 27, 29], [-FL + 4, 24, 26]] as Ring[], 0.55).map(fa)],
    ['light', ...[flank([[-18, -34], [14, -38], [18, -84], [-10, -84]], 30, 41, 4)].map(fa)],
    ['yellow', ...[flank([[-8, -46], [-2, -46], [-2, -74], [-8, -74]], 34, 42.4, 1.5)].map(fa)], ['dark', ...[box(3, 3, 22, 34, -104, 0), box(3, 3, 22, 33, -111, 0)].map(fa)],
  ], [1, -0.4, 0.4])
  // Hands: palm, thumb and four fingers of three joints, a little curled
  {
    const T0: V = [W[0] + 12, W[1] - 100, W[2] + 22], h = lay(W, T0)
    const finger = (z: number, l: number, c: number): Geo[] => { const a = [2, -46, z], b = [-1, -46 - l * 0.42, z * 1.06 + 1], d = [-8 - c, -46 - l * 0.74, z * 1.08 + 3], e = [-19 - c, -46 - l, z * 1.06 + 5]; return [rod(a, b, 5.6, 8, 5.4), rod(b, d, 5.2, 8, 4.8), rod(d, e, 4.7, 8, 3.4)] }
    pair('hand', 'Articulated manipulator hands', 'hand', [
      ['black', h(cyl(14, 20, 0, -4, 0, 'y', 16))],
      ['metal', h(ring(16, 2.6, 0, -4, 0, 'y', 24))],
      ['plate', h(flank([[-22, -12], [20, -12], [25, -30], [22, -46], [-22, -46], [-26, -30]], -10, 13, 4, true))],
      ['steel', h(flank([[-15, -16], [14, -16], [17, -40], [-17, -40]], 8, 16, 3)), ...[[-18, 44, 0], [-6, 52, 1], [6, 50, 2], [17, 40, 3]].flatMap(([z, l, c]) => finger(z, l, c)).map(h)],
      ['dark', ...[-18, -6, 6, 17].map((z) => h(cyl(6.6, 11, 2, -46, z, 'z', 14))), h(rod([0, -22, 22], [-6, -38, 36], 6.6, 8, 5.8)), h(rod([-6, -38, 36], [-14, -56, 38], 5.4, 8, 4)), h(cyl(7.4, 12, 0, -22, 22, 'x', 14))],
    ], [0.7, -1, 0.3])
  }

  // ---------- legs ----------
  const ul = lay(H, K), TL = span(H, K), ll = lay(K, A), SL = span(K, A)
  pair('hip', 'Hip articulation', 'hips', [
    ['deep', cyl(26, 56, 84, 514, -8, 'x', 24), rod([48, 540, -30], [92, 536, -28], 9, 14)],
    ['plate', hull(([[88, 560, 26], [118, 552, 10], [122, 520, 8], [112, 490, 16], [90, 512, 34], [88, 560, -30], [118, 552, -26], [122, 520, -28], [112, 490, -30], [88, 500, -30]] as V[]))],
    ['steel', hull(([[60, 558, 40], [88, 556, 30], [90, 530, 32], [64, 526, 42], [60, 558, 20], [88, 556, 12], [90, 530, 12], [64, 526, 20]] as V[])), cyl(15, 6, 124, 520, -10, 'x', 24)], ['metal', ring(10, 1.8, 127, 520, -10, 'x', 24), bolt(106, 540, 20)],
  ], [1, 0.3, 0.2])
  pair('thigh', 'Thigh armour', 'leg', [
    ['black', ...loft([[0, 30, 34], [-TL + 20, 24, 28]], 0.5).map(ul), ul(tube([[-26, -10, 26], [-36, -50, 32], [-32, -100, 24], [-22, -140, 16]], 5)), ul(tube([[-20, -8, 32], [-28, -50, 40], [-26, -92, 30]], 4))],
    ['plate', ul(hull([[-20, 2, 46], [30, 0, 44], [44, -20, 20], [50, -60, 26], [36, -80, 58], [-24, -76, 58], [-36, -62, 24], [-24, -8, 14], [44, -20, -30], [50, -60, -34], [28, -80, -46], [-30, -70, -40], [-20, -6, -32], [28, -4, -36]])),
      ...loft([[-80, 48, 56, 2, 4], [-124, 45, 50, 2, 4], [-146, 40, 45, 4, 3]] as Ring[], 0.55).map(ul)],
    ['light', ul(hull([[-14, -10, 50], [24, -10, 49], [30, -68, 61], [-18, -66, 61], [-14, -10, 42], [24, -10, 42], [30, -68, 52], [-18, -66, 52]]))],
    ['steel', ...loft([[-148, 39, 43, 5, 3], [-166, 34, 38, 7, 2], [-176, 28, 32, 8, 2]] as Ring[], 0.55).map(ul),
      // Kit pouches on the outside of the thigh
      ul(flank([[-30, -26], [16, -26], [18, -58], [14, -84], [-28, -84], [-34, -58]], 42, 64, 6))],
    ['yellow', ul(flank([[17, -30], [23, -32], [24, -78], [17, -82]], 44, 62, 2)), ...loft([[-100, 48.6, 55, 2, 4], [-111, 48, 53.6, 2, 4]] as Ring[], 0.55).map(ul)],
    ['dark', ul(box(3, 3, 40, 62, -54, -8)), ul(flank([[-16, 2], [4, 2], [4, -16], [-16, -16]], 40, 58, 4))],
  ], [0.8, 0.2, 0.8])
  pair('knee', 'Knee joint mechanism', 'shin', [
    ['deep', cyl(25, 66, 0, 0, 0, 'x', 26)], ['steel', cyl(27, 12, 36, 0, 0, 'x', 26), cyl(27, 12, -36, 0, 0, 'x', 26)], ['metal', ring(17, 2.6, 42.6, 0, 0, 'x', 28), ring(17, 2.6, -42.6, 0, 0, 'x', 28)], ['dark', cyl(9, 4, 42.6, 0, 0, 'x', 18), cyl(9, 4, -42.6, 0, 0, 'x', 18)],
    ['plate', shield([[-26, 44], [26, 44], [34, 26], [32, -8], [22, -30], [-22, -30], [-32, -8], [-34, 26]], 14, 52, 8, 0.006, 0.12)],
    ['light', shield([[-15, 2], [15, 2], [18, -8], [13, -24], [-13, -24], [-18, -8]], 30, 55, 4, 0.005, 0.12)],
  ].map(([h, ...g]) => [h, ...(g as Geo[]).map(ll)] as [Hue, ...Geo[]]), [0.2, 0.1, 1])
  pair('shin', 'Lower leg assembly', 'shin', [
    ['black', ...loft([[-10, 22, 24], [-SL + 6, 18, 20]], 0.5).map(ll)],
    ['plate', ll(hull([[-28, -34, 40], [28, -34, 40], [40, -48, 14], [36, -96, 28], [-36, -96, 28], [-38, -48, 14], [22, -100, 48], [-22, -100, 48]])), ...loft([[-94, 36, 36, 14], [-126, 32, 32, 14], [-150, 28, 28, 14], [-172, 26, 26, 14]] as Ring[], 0.55).map(ll),
      // Calf plates, standing off either side
      ll(flank([[-46, -12], [-14, -2], [14, -24], [16, -62], [-8, -98], [-40, -84], [-52, -48]], 34, 52, 7)), ll(flank([[-46, -12], [-14, -2], [14, -24], [16, -62], [-8, -98], [-40, -84], [-52, -48]], -34, -50, 7))],
    ['light', ll(hull([[-16, -40, 44], [16, -40, 44], [16, -92, 51], [-16, -92, 51], [-16, -40, 36], [16, -40, 36], [16, -92, 42], [-16, -92, 42]]))],
    ['steel', ll(flank([[-44, -18], [-20, -10], [-10, -40], [-30, -78], [-46, -46]], 48, 55, 3)), ll(hull([[-20, -20, -30], [20, -20, -30], [22, -60, -48], [-22, -60, -48], [16, -90, -36], [-16, -90, -36], [-18, -30, -20], [18, -30, -20]]))],
    ['yellow', ll(flank([[-24, -34], [-18, -30], [-14, -48], [-20, -58]], 50, 56.4, 1.2)), ...loft([[-132, 33, 33, 14], [-141, 31.6, 31.6, 14]] as Ring[], 0.55).map(ll)],
    ['metal', ll(rod([14, -84, -34], [12, -SL + 10, -8], 5.6, 12)), ll(rod([-14, -84, -34], [-12, -SL + 10, -8], 5.6, 12))], ['deep', ll(rod([14, -84, -34], [13, -132, -23], 8.4, 12)), ll(rod([-14, -84, -34], [-13, -132, -23], 8.4, 12))],
  ], [0.6, -0.1, 0.8])
  const fx = A[0] + 2
  pair('ankle', 'Ankle articulation', 'foot', [
    ['deep', cyl(17, 58, fx, 80, -36, 'x', 22)], ['metal', ring(11, 2, fx + 30, 80, -36, 'x', 22), ring(11, 2, fx - 30, 80, -36, 'x', 22)],
    ['steel', cyl(19, 7, fx + 26, 80, -36, 'x', 22), cyl(19, 7, fx - 26, 80, -36, 'x', 22)],
    ['plate', hull([[-19, 108, -2], [19, 108, -2], [27, 66, 30], [-27, 66, 30], [-19, 104, -14], [19, 104, -14], [29, 56, 20], [-29, 56, 20], [-25, 56, 38], [25, 56, 38]].map(([x, y, z]) => [x + fx, y, z]))],
    ['light', hull([[-11, 100, 5], [11, 100, 5], [16, 66, 32], [-16, 66, 32], [-11, 98, -2], [11, 98, -2], [16, 62, 24], [-16, 62, 24]].map(([x, y, z]) => [x + fx, y, z]))],
  ], [0.4, 0.4, 1])
  pair('foot', 'Foot & balance sensors', 'foot', [
    ['black', slabFoot(fx, 0, 9, 54, 82, -106)],
    ['plate', hull([[-44, 10, 78], [44, 10, 78], [50, 10, 30], [40, 34, 74], [-40, 34, 74], [-50, 10, 30], [44, 46, 26], [-44, 46, 26], [30, 60, 4], [-30, 60, 4], [48, 12, -10], [-48, 12, -10]].map(([x, y, z]) => [x + fx, y, z])), hull([[-40, 12, -30], [40, 12, -30], [44, 14, -96], [-44, 14, -96], [34, 56, -86], [-34, 56, -86], [36, 58, -50], [-36, 58, -50], [40, 30, -104], [-40, 30, -104]].map(([x, y, z]) => [x + fx, y, z]))],
    ['steel', hull([[-26, 24, 80], [26, 24, 80], [28, 12, 83], [-28, 12, 83], [-22, 42, 62], [22, 42, 62], [-22, 32, 58], [22, 32, 58]].map(([x, y, z]) => [x + fx, y, z])), cyl(17, 102, fx, 26, -58, 'x', 22)],
    ['yellow', ...[-1, 1].map((e) => hull([[50, 10, 32], [52, 10, -28], [50, 17, -28], [48, 18, 28], [46, 10, 32], [48, 10, -28], [46, 17, -28], [44, 18, 28]].map(([x, y, z]) => [x * e + fx, y, z]))), ring(12, 2.4, fx + 52, 26, -58, 'x', 22), ring(12, 2.4, fx - 52, 26, -58, 'x', 22)], ['black', cyl(6, 106, fx, 26, -58, 'x', 14), box(40, 3.4, 4, fx, 30, -103)],
  ], [0.3, -0.5, 1])
  return { root, parts, joints }
}
const slabFoot = (x: number, y0: number, y1: number, w: number, front: number, back: number) => hull([[-w + 8, front], [w - 8, front], [w, front - 16], [w, back + 14], [w - 10, back], [-w + 10, back], [-w, back + 14], [-w, front - 16]].flatMap(([a, z]) => [[a + x, y0, z], [a + x, y1, z]]))

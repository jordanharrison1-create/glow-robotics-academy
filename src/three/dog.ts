import { box, cyl, hull, rod, tube, type Geo, type P2 } from './kit.ts'
import { cutX, figure, flank, panel, spin, twin, type Figure, type Hues, type V } from './figure.ts'
import { carve, wear, type Line, type Photo } from './photo.ts'

// K-09, the robot dog, built over the front and side elevations on Jordan's spec sheet and wearing them. Numbers are
// read off the sheet: in the side view x runs from nose to tail and 960 is halfway between the hips, in the front view
// 545.5 is the middle, and 904 is the floor. The legs are drawn as they stand, knees bent. It faces +Z.

const K = 2.486, X = (h: number) => h * K, Y = (y: number) => (904 - y) * K, Z = (x: number) => (960 - x) * K
const W = 1950, H = 885
const REAR = 240
/** The picture: the front view, then the side view, at three times the size of the sheet. */
export const HOUND: Photo = {
  file: 'dog', metal: true,
  front: (x, y): P2 => [((x / K + 545.5 - 455) * 3) / W, 1 - ((904 - y / K - 630) * 3) / H],
  side: (z, y): P2 => [(555 + (960 - z / K - 705) * 3) / W, 1 - ((904 - y / K - 615) * 3) / H],
  // The back legs are the front ones over again
  more: { rear: (z, y): P2 => [(555 + (960 - z / K - REAR - 705) * 3) / W, 1 - ((904 - y / K - 615) * 3) / H] },
}
const HUES: Hues = { mid: ['#5b5c5e', 'cast'], dark: ['#37383a', 'satin'], black: ['#1b1c1e', 'plastic'], rubber: ['#1d1f22', 'rubber'], metal: ['#8f959b', 'metal'], steel: ['#5d636a', 'metal'], gold: ['#ffb000', 'paint'] }

const HIP: P2 = [840, 718], KNEE: P2 = [877, 794], ANKLE: P2 = [799, 872], long = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]) * K, turn = (a: P2, b: P2) => Math.atan2(a[0] - b[0], b[1] - a[1])
/** Lengths for its walk, and the angles its legs are drawn at. */
export const DOG = { hip: Y(HIP[1]), thigh: long(HIP, KNEE), shin: long(KNEE, ANKLE), ankle: Y(ANKLE[1]), reach: Z(HIP[0]), side: X(60), a0: turn(HIP, KNEE), k0: turn(KNEE, ANKLE) - turn(HIP, KNEE) }

const S = (l: number[][], d = 0): P2[] => l.map(([x, y]) => [Z(x + d), Y(y)])
const h3 = (x: number, y: number, h: number): V => [X(h), Y(y), Z(x)]
/** A solid from points down one side: [x along the side view, y, half width]. */
const wide = (l: number[][]) => hull(l.flatMap(([x, y, h]) => [h3(x, y, h), h3(x, y, -h)]))
const half = (l: P2[]): Line => l.map(([y, h]) => [Y(y), X(-h), X(h)]), sd = (l: Line): Line => l.map(([y, a, b]) => [Y(y), Z(b), Z(a)])

export function makeDog(low = false): Figure {
  const f = figure(HUES, low, 'gold', 26, HOUND), { joint, make, pair } = f, seg = low ? 18 : 34
  joint('body', null, [0, DOG.hip, 0]); joint('head', 'body', [0, Y(694), Z(806)])
  for (const [k, d] of [['F', 0], ['B', REAR]] as const) for (const [e, s] of [['R', 1], ['L', -1]] as const) {
    const at = (p: P2): V => [DOG.side * s, Y(p[1]), Z(p[0] + d)]
    joint(`thigh${k}${e}`, 'body', at(HIP)); joint(`shin${k}${e}`, `thigh${k}${e}`, at(KNEE)); joint(`foot${k}${e}`, `shin${k}${e}`, at(ANKLE))
  }

  // ---------- body ----------
  make('frame', 'Structural frame', 'body', [
    ['dark', flank(S([[832, 684], [846, 668], [884, 667], [1062, 669], [1086, 677], [1096, 690], [1098, 716], [1070, 736], [850, 738], [834, 722]]), X(-36), X(36), 16, true)],
    ['mid', flank(S([[842, 672], [847, 667], [889, 667], [891, 676], [842, 680]]), X(-31), X(31), 5, true), flank(S([[1021, 673], [1024, 668], [1061, 669], [1064, 678], [1021, 680]]), X(-31), X(31), 5, true)],
    ['dark', ...wear('S', [carve(half([[662, 30], [666, 34], [676, 42], [730, 42], [742, 36], [752, 28]]), sd([[662, 888, 984], [676, 876, 984], [734, 876, 984], [752, 888, 974]]), [0.12, 0.05], 5)])],
    ['black', ...wear('S', [flank(S([[1000, 738], [1030, 734], [1028, 742], [1023, 747], [1008, 747]]), X(-16), X(16), 5, true)])],
    ['black', ...wear('F', [carve(half([[694, 32], [736, 34], [750, 29], [757, 20]]), sd([[694, 822, 870], [740, 824, 880], [757, 842, 884]]), [0.2, 0.2], 5)])],
    // Its back and the deck behind the collar, which the sheet never shows but the camera following it always does
    ['mid', panel([h3(1024, 668.6, 22), h3(1024, 668.6, -22), h3(1058, 669, -20), h3(1058, 669, 20)], 4, 5), panel([h3(1066, 670.4, 24), h3(1066, 670.4, -24), h3(1084, 676.6, -21), h3(1084, 676.6, 21)], 4, 4), panel([h3(1097, 692, 20), h3(1097, 692, -20), h3(1098, 713, -17), h3(1098, 713, 17)], 6, 5)],
    ['black', panel([h3(1098, 696, 15), h3(1098, 696, -15), h3(1099, 709, -13), h3(1099, 709, 13)], 7, 2), panel([h3(1084, 729, 16), h3(1084, 729, -16), h3(1072, 735, -13), h3(1072, 735, 13)], 3, 3), ...[0, 1, 2, 3].map((i) => box(X(26), 3, X(1.6), 0, Y(666.8), Z(1033 + i * 5.4)))],
    ['steel', ...[0, 1, 2].map((i) => box(X(22), 3.4, 3, 0, Y(699.4 + i * 3.3), Z(1098) - 9)), ...twin(...[[1027, 667], [1055, 667.4]].map(([x, y]) => cyl(3.6, 3, X(18), Y(y), Z(x), 'y', 8)), ...[694.5, 711].map((y) => cyl(3.4, 3, X(17), Y(y), Z(1097) - 7, 'z', 8)))],
    ['lamp', ...twin(hull([h3(1092.5, 684, 14), h3(1094.5, 687.5, 14), h3(1092.5, 684, 26), h3(1094.5, 687.5, 27), h3(1094, 683.4, 14), h3(1096.6, 687.4, 14), h3(1094, 683.4, 25), h3(1096.6, 687.4, 26)]))],
  ], [0, 1, 0])
  make('power', 'Power system', 'body', [
    ['black', ...wear('S', [flank(S([[886, 732], [980, 732], [984, 743], [972, 752.5], [890, 752.5], [884, 744]]), X(-33), X(33), 7, true)])],
  ], [0, -1, 0])
  pair('pod', 'Payload interface', 'body', [
    ['mid', ...wear('S', [cutX(S([[892.5, 688], [901, 678], [973, 678], [978, 685], [978, 713], [972, 719.5], [905, 720], [900, 728], [893, 718]]), X(38), X(54), 8)])],
  ], [1, 0, 0])
  make('band', 'Rear collar', 'body', [
    ['dark', ...wear('S', [flank(S([[980, 665], [986, 662], [1010, 662], [1018, 668], [1019, 718], [1008, 733], [1001, 741], [982, 741], [979, 730]]), X(-49), X(49), 12, true)])],
    ['gold', flank(S([[983, 664], [986, 661], [1010, 661], [1015, 665]]), X(-41), X(41), 4, true)],
  ], [0, 1, -0.3])
  make('handle', 'Lifting handle', 'body', [
    ['black', ...twin(tube([h3(866, 668, 20), h3(870, 661, 20), h3(878, 655, 20), h3(890, 654, 20), h3(955, 654, 20), h3(966, 656, 20), h3(974, 664, 20)], 8, low ? 14 : 28)), ...[882, 962].map((x) => rod(h3(x, 654.5, -20), h3(x, 654.5, 20), 7, 10))],
    ['dark', ...wear('S', [flank(S([[866, 668], [878, 653], [908, 652.5], [908, 656], [882, 659], [875, 668]]), X(-22), X(22), 4, true)])],
  ], [0, 1, 0])
  {
    const mast = (x: number, h: number): Geo[] => [rod(h3(x, 672, h), h3(x + 6, 656, h), 13, 10, 11), rod(h3(x + 5, 658, h), h3(x + 18, 624, h), 9.5, 10, 7.5)]
    make('aerials', 'Communication antennas', 'body', [['black', ...mast(1053, 22), ...mast(1078, -22)], ['steel', rod(h3(1058.5, 657, 22), h3(1059.5, 654.5, 22), 11, 10), rod(h3(1083.5, 657, -22), h3(1084.5, 654.5, -22), 11, 10)]], [0, 1, -0.5])
  }

  // ---------- head ----------
  make('neck', 'Neck actuator', 'body', [
    ['black', ...wear('S', [flank(S([[772, 692], [769, 713], [774, 717], [786, 720], [796, 722], [826, 716], [834, 690], [826, 678], [800, 680]]), X(-22), X(22), 10, true)]), ...[0, 1, 2].map((i) => rod(h3(786 + i * 10, 712 - i * 4, 0), h3(790 + i * 10, 710 - i * 4, 0), X(24), 20))],
  ], [0, 0, 1])
  make('head', 'Sensor head unit', 'head', [
    ['mid', ...wear('FS', [wide([[711, 693, 29], [712.5, 686, 29], [718, 699.5, 30], [728, 676, 27], [748, 664, 27], [770, 655, 27], [798, 644, 26], [806, 644, 26], [826, 654, 25], [831, 659, 26], [831, 670, 29], [822, 679, 32], [806, 681, 38], [738, 684, 39], [744, 671, 38.5], [772, 662, 39], [774, 690, 38], [802, 652, 36], [750, 697, 36]])])],
    ['dark', ...wear('FS', [wide([[719, 698, 27], [726, 728, 21], [730, 731.5, 19], [752, 731.5, 19], [763, 722, 23], [768, 698, 31], [774, 690, 33], [724, 712, 26], [764, 706, 30]])])],
    ['dark', ...wear('S', twin(spin([[0, 0], [X(11.5), 0], [X(12.5), 3], [X(12), 16], [X(9), 24], [0, 24]], X(37), Y(677), Z(791.5), 'x', seg)))],
    // The light bars down its brow
    ['lamp', ...twin(hull([[725, 690, 35.4], [729, 694, 36], [762, 677, 39.4], [764, 673.5, 39.4], [761, 673, 39.4]].flatMap(([x, y, h]) => [h3(x, y, h - 1.6), h3(x, y, h + 0.5)])))],
  ], [0, 0.3, 1])

  // ---------- legs ----------
  for (const [k, d] of [['F', 0], ['B', REAR]] as const) {
    const nm = k === 'F' ? 'Front' : 'Rear', c = (p: P2): [number, number] => [Y(p[1]), Z(p[0] + d)], from = d ? { from: 'rear' } : {}, on = (how: string, ...g: Geo[]) => wear(how, g, from), cut = (l: number[][], a: number, b: number, bevel: number) => cutX(S(l, d), X(a), X(b), bevel)
    pair(`socket${k}`, `${nm} hip joint`, 'body', [
      ['black', spin([[0, 0], [X(37), 0], [X(37), 16], [X(33), 26], [0, 26]], X(32), Y(716), Z(836 + d), 'x', seg)],
      ['mid', spin([[X(34), 0], [X(39), 0], [X(40), 5], [X(39), 11], [X(34), 12]], X(34), Y(716), Z(836 + d), 'x', seg)],
    ], [1, 0, 0])
    pair(`thigh${k}`, `${nm} leg actuation`, `thigh${k}`, [
      ['mid', ...on('SIFB', cut([[808, 718], [811, 707], [819, 697], [830, 691.5], [842, 690.5], [855, 694], [866, 703], [873, 716], [877, 735], [889, 769], [887, 775], [872, 777], [861, 785], [856, 783], [845, 770], [832, 754], [824, 750], [814, 739], [809, 728]], 45, 84, 16))],
      ['black', cyl(X(25), X(14), X(41), ...c(HIP), 'x', seg), ...on('F', cut([[846, 766], [856, 784], [868, 796], [886, 794], [890, 774]], 47, 68, 8))],
    ], [1, 0.2, 0])
    pair(`knee${k}`, `${nm} articulation joint`, `shin${k}`, [
      ['black', cyl(X(17), X(34), X(57.5), Y(793), Z(881 + d), 'x', seg), ...on('SF', cut([[847, 791], [851, 787], [857, 786], [864, 790], [864, 804], [850, 802]], 45, 70, 8))],
      ['metal', ...on('SIFB', spin([[0, 0], [X(17), 0], [X(17.6), 4], [X(17.6), X(41) - 4], [X(17), X(41)], [0, X(41)]], X(37), Y(794.5), Z(876.5 + d), 'x', seg))],
    ], [1, 0, 0])
    pair(`shin${k}`, `${nm} lower leg`, `shin${k}`, [
      ['mid', ...on('SIFB', cut([[846, 797], [858, 795], [872, 800], [876, 812], [868, 817], [850, 828], [833, 841], [822, 855], [815, 862], [808, 859], [800, 858], [794, 851], [795, 846], [808, 831], [811, 824], [824, 810]], 41, 72, 10))],
      ['black', ...on('SIFB', cut([[781, 870], [792, 855], [798, 852], [812, 858], [810, 872], [800, 882], [786, 876]], 46, 66, 7)), ...on('SI', cyl(X(9.8), X(27), X(56), ...c(ANKLE), 'x', 24))],
    ], [1, -0.3, 0])
    pair(`foot${k}`, `${nm} terrain foot`, `foot${k}`, [
      ['mid', ...on('SIFB', cut([[752, 902], [755, 891], [760, 886], [768, 883], [778, 873], [785, 875], [788, 884], [800, 880], [803, 888], [802, 897], [797, 903], [754, 903]], 38, 77, 11))],
      ['black', cyl(X(8), X(22), X(56), ...c(ANKLE), 'x', 22)],
      ['rubber', ...[758, 770, 782, 794].map((x) => box(X(32), 5, X(5), X(57.5), 2, Z(x + d)))],
    ], [1, -1, 0])
  }
  return f
}

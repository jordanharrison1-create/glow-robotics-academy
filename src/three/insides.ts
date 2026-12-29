import type { RobotKind } from '../../engine/types.ts'
import { box, cyl, hull, tube, type Geo } from './kit.ts'
import { figure, type Hues, type Part, type Row } from './figure.ts'

// What is under the lid: a battery made of cells and a circuit board. Only the workshop needs them, so the robots in
// the games don't carry the weight. Where they sit is chosen so that they are out of sight until a robot comes apart.

const HUES: Hues = { wrap: ['#e2a514', 'plastic'], cap: ['#b4b8bc', 'metal'], tray: ['#26292d', 'plastic'], card: ['#17503f', 'satin'], chip: ['#15171a', 'plastic'], gold: ['#c79a3b', 'metal'], fin: ['#9aa0a6', 'metal'], red: ['#b3261e', 'plastic'], blue: ['#2458a6', 'plastic'], print: ['#dfe7e2', 'decal'] }
/** Middle x, bottom y, middle z, width and depth of each, in the robot's own units. */
type Spot = [x: number, y: number, z: number, w: number, d: number]
const SPOTS: Partial<Record<RobotKind, { cells: Spot; board: Spot }>> = {
  rover: { cells: [0, 186, -90, 150, 150], board: [0, 196, 78, 130, 130] },
  mower: { cells: [0, 176, -150, 170, 120], board: [0, 180, 30, 150, 130] },
  courier: { cells: [0, 334, -140, 210, 170], board: [0, 338, 110, 190, 170] },
  cleaner: { cells: [0, 48, -120, 230, 120], board: [0, 52, 70, 210, 150] },
}
const cells = ([x, y, z, w, d]: Spot): Row[] => {
  const nx = Math.round(w / 34), nz = Math.round(d / 34), sx = w / nx, sz = d / nz, r = Math.min(sx, sz) * 0.44, body: Geo[] = [], caps: Geo[] = [], h = Math.min(52, w * 0.36)
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x - w / 2 + (i + 0.5) * sx, b = z - d / 2 + (j + 0.5) * sz; body.push(cyl(r, h - 8, a, y + h / 2, b, 'y', 14)); caps.push(cyl(r * 0.42, 5, a, y + h - 2, b, 'y', 10)) }
  return [
    ['tray', box(w + 10, 7, d + 10, x, y + 3.5, z), box(w + 10, 5, 4, x, y + h * 0.62, z + d / 2 + 3), box(w + 10, 5, 4, x, y + h * 0.62, z - d / 2 - 3), box(4, 5, d + 10, x + w / 2 + 3, y + h * 0.62, z), box(4, 5, d + 10, x - w / 2 - 3, y + h * 0.62, z)],
    ['wrap', ...body], ['cap', ...caps, ...Array.from({ length: nx }, (_, i) => box(sx * 0.2, 1.6, d * 0.86, x - w / 2 + (i + 0.5) * sx, y + h + 1, z))],
    ['red', tube([[x + w * 0.4, y + h, z + d * 0.4], [x + w * 0.42, y + h + 12, z + d * 0.52], [x + w * 0.3, y + h * 0.5, z + d * 0.62]], 3)], ['chip', tube([[x + w * 0.28, y + h, z + d * 0.4], [x + w * 0.3, y + h + 10, z + d * 0.54], [x + w * 0.18, y + h * 0.5, z + d * 0.62]], 3)],
  ]
}
const board = ([x, y, z, w, d]: Spot): Row[] => {
  const at = (u: number, v: number) => [x + u * w, z + v * d] as const, block = (u: number, v: number, a: number, b: number, h: number) => { const [p, q] = at(u, v); return box(a * w, h, b * d, p, y + 4 + h / 2, q) }
  return [
    ['card', hull([[-0.5, -0.42], [-0.42, -0.5], [0.42, -0.5], [0.5, -0.42], [0.5, 0.42], [0.42, 0.5], [-0.42, 0.5], [-0.5, 0.42]].flatMap(([u, v]) => [0, 4].map((h) => [x + u * w, y + h, z + v * d])))],
    ['chip', block(-0.16, -0.1, 0.36, 0.36, 5), block(0.3, 0.2, 0.18, 0.12, 5), block(0.3, 0.02, 0.18, 0.12, 5), block(-0.3, 0.32, 0.14, 0.14, 5), block(0, -0.42, 0.5, 0.08, 12)],
    ['fin', ...Array.from({ length: 7 }, (_, i) => block(-0.16 - 0.135 + i * 0.045, -0.1, 0.018, 0.32, 17))],
    ['gold', ...Array.from({ length: 9 }, (_, i) => block(-0.2 + i * 0.05, -0.36, 0.02, 0.03, 3)), ...([[-0.44, -0.44], [0.44, -0.44], [-0.44, 0.44], [0.44, 0.44]] as const).map(([u, v]) => { const [p, q] = at(u, v); return cyl(w * 0.026, 2.5, p, y + 5, q, 'y', 14) })],
    ['cap', ...[0, 1, 2].map((i) => { const [p, q] = at(0.36 - i * 0.11, -0.24); return cyl(w * 0.04, 15, p, y + 11, q, 'y', 14) })],
    ['blue', block(0.08, 0.38, 0.2, 0.1, 13)], ['red', block(0.34, 0.38, 0.16, 0.1, 13)],
    ['print', block(-0.05, 0.22, 0.22, 0.012, 0.6), block(-0.05, 0.26, 0.16, 0.012, 0.6)],
    ['lamp', block(-0.42, 0.1, 0.03, 0.03, 4), block(-0.42, 0.02, 0.03, 0.03, 4)],
  ]
}
export function insides(kind: RobotKind, low: boolean): Part[] {
  const s = SPOTS[kind]
  if (!s) return []
  const f = figure(HUES, low, '', 30)
  f.joint('inside', null, [0, 0, 0])
  f.make('cells', 'Battery', 'inside', cells(s.cells), [0, 1, 0])
  f.make('board', 'Circuit board', 'inside', board(s.board), [0, 1, 0])
  return f.parts
}

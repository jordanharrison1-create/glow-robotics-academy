import * as T from 'three'
import type { Leaf } from './surface.ts'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

/** Gathers simple shapes by material, so a whole site is drawn in a handful of calls. */
export class Batch {
  geos = new Map<string, T.BufferGeometry[]>()
  /** Drawn as sprays of real leaves, all together. */
  leaves: Leaf[] = []
  put(m: string, g: T.BufferGeometry) {
    const n = g.index ? g.toNonIndexed() : g
    n.deleteAttribute('uv')
    const l = this.geos.get(m)
    if (l) l.push(n)
    else this.geos.set(m, [n])
  }
  /** How thick the leaves are: thinner, and a little bigger, on middling devices. */
  lush = 1
  box(m: string, w: number, h: number, d: number, x: number, y: number, z: number, rot = 0, r = 0) {
    const g: T.BufferGeometry = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d)
    if (rot) g.rotateY(rot)
    this.put(m, g.translate(x, y, z))
  }
  rod(m: string, r: number, h: number, x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'y', seg = 12) {
    const g = new T.CylinderGeometry(r, r, h, seg)
    if (axis === 'x') g.rotateZ(Math.PI / 2)
    if (axis === 'z') g.rotateX(Math.PI / 2)
    this.put(m, g.translate(x, y, z))
  }
}
/** Leaves: a loose cloud of sprays inside an oval, or over the faces of a clipped box for a hedge. A dark core stops you seeing through. */
export function foliage(b: Batch, R: () => number, x: number, y: number, z: number, rx: number, ry: number, rz: number, n: number, size: number, clipped = false) {
  if (!clipped) b.put('core', new T.IcosahedronGeometry(1, 1).scale(rx * 0.74, ry * 0.74, rz * 0.74).translate(x, y, z))
  else b.box('core', rx * 1.86, ry * 1.8, rz * 1.86, x, y, z)
  // Enough sprays to cover it, however big it is. `n` only caps it on weaker devices.
  const area = clipped ? 4 * rx * rz + 8 * ry * (rx + rz) : 12.6 * ((rx * ry + ry * rz + rx * rz) / 3)
  n = Math.min(n * 5, Math.round((area / (size * size)) * (clipped ? 0.5 : 0.45) * b.lush))
  for (let i = 0; i < n; i++) {
    let px, py, pz, nx, ny, nz
    if (clipped) {
      px = R() * 2 - 1; py = R() * 2 - 1; pz = R() * 2 - 1
      // Spread over the top and sides by how big each face is
      const top = rx * rz, front = rx * ry * 2, side = rz * ry * 2, f = R() * (top + front + side)
      nx = ny = nz = 0
      if (f < top) py = ny = 1
      else if (f < top + front) pz = nz = pz > 0 ? 1 : -1
      else px = nx = px > 0 ? 1 : -1
    } else { const a = R() * 6.283, c = R() * 2 - 1, s = Math.sqrt(1 - c * c), k = 0.72 + R() * 0.32; nx = Math.cos(a) * s; ny = c; nz = Math.sin(a) * s; px = nx * k; py = c * k; pz = nz * k }
    b.leaves.push({ x: x + px * rx, y: y + py * ry, z: z + pz * rz, r: size * (b.lush < 1 ? 1.22 : 1) * (1.15 + R() * 0.75), nx, ny, nz, c: GREENS[Math.min(4, Math.floor((py * 0.5 + 0.5) * 2.4 + R() * 2.6))], sway: clipped ? 0.004 : 0.012 })
  }
}
const GREENS = ['#51643f', '#5f7547', '#6f8650', '#82985c', '#94a768']
/** Name: colour, roughness, metalness. */
export const PAINT: Record<string, [string, number, number?, object?]> = {
  c0: ['#a5463a', 0.6, 0.1], c1: ['#4d6f82', 0.6, 0.1], c2: ['#e0a526', 0.6, 0.1], c3: ['#353a42', 0.6, 0.1], c4: ['#dfe0de', 0.6, 0.1],
  auto0: ['#8e2f27', 0.22, 0.35], auto1: ['#33566b', 0.22, 0.4], auto2: ['#2b2f35', 0.2, 0.5], auto3: ['#c9ccce', 0.24, 0.5],
  core: ['#3f4f33', 1], leaf: ['#667653', 1], leaf2: ['#7f9655', 1], soil: ['#594838', 1], hay: ['#b9a578', 1], hay2: ['#a59266', 1], barn: ['#6d5148', 0.9], barn2: ['#5d443c', 0.9], roof: ['#43474c', 0.7, 0.2], white: ['#eeeeeb', 0.6], pane: ['#d3dfe3', 0.2, 0.1, { transparent: true, opacity: 0.5 }],
  sheet: ['#f4f5f4', 0.85], blanket: ['#7d95a0', 0.95], blanket2: ['#a3abad', 0.95], rail: ['#b6babd', 0.3, 0.7], unit: ['#d9dcdc', 0.6], unit2: ['#8d959b', 0.55], top: ['#f0f0ee', 0.5], curtain: ['#b9c6c9', 0.95], door: ['#8c9297', 0.7],
  render: ['#e6dfd2', 0.95], slab2: ['#bdbfbf', 0.95], window: ['#3f4c56', 0.12, 0.4], sky: ['#dfe9ee', 0.4, 0, { emissive: '#dfe9ee', emissiveIntensity: 0.6 }], lit2: ['#f3dfb4', 0.4, 0, { emissive: '#f0c987', emissiveIntensity: 0.6 }],
  steel2: ['#5b6066', 0.42, 0.5], deck2: ['#83888d', 0.55, 0.3], pipeA: ['#b9bdc0', 0.32, 0.6], pipeB: ['#4d5a62', 0.42, 0.4], pipeC: ['#e0a526', 0.45, 0.15], tankA: ['#e6e7e6', 0.32, 0.3], tankB: ['#c9ccce', 0.32, 0.35],
  wood2: ['#9b8168', 0.7], sofaA: ['#6b7075', 0.98], sofaB: ['#7f8489', 0.98], unitW: ['#efede8', 0.7], unitD: ['#3a3f46', 0.6], curtA: ['#c9c3b8', 0.98], curtB: ['#b9b2a6', 0.98], brickA: ['#93614e', 0.98], brickB: ['#7d5242', 0.98], far: ['#a3b08c', 1], pane2: ['#dbe6ec', 0.12, 0.1, { transparent: true, opacity: 0.2 }],
  hull: ['#7c3a35', 0.7, 0.2], hull2: ['#2b3036', 0.7, 0.2], crane: ['#e9ae22', 0.55, 0.2], tar: ['#4c5055', 0.9], lit: ['#fff3da', 0.4, 0, { emissive: '#ffe6b4', emissiveIntensity: 1.8 }], cool: ['#f4f8fa', 0.4, 0, { emissive: '#eef6fa', emissiveIntensity: 1.4 }], warnA: ['#c4402f', 0.6], warnB: ['#f2f2ef', 0.6],
}

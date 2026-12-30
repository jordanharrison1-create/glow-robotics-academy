import * as T from 'three'
import type { Leaf } from './surface.ts'
import type { Placed } from './props.ts'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

/** Gathers simple shapes by material, so a whole site is drawn in a handful of calls. */
export class Batch {
  geos = new Map<string, T.BufferGeometry[]>()
  /** Drawn as sprays of real leaves, all together. */
  leaves: Leaf[] = []
  private count = 0.31
  /** Properly modelled things to fetch, and the plain shapes that stand in for them until they come. */
  real = false
  props: Placed[] = []
  spare: Batch | null = null
  get aside(): Batch { if (!this.real) return this; if (!this.spare) { this.spare = new Batch(); this.spare.lush = this.lush } return this.spare }
  /** Puts a modelled thing in a space: the middle of its base, then its width, height and depth. `turn` faces it away from +Z. */
  prop(name: string, x: number, y: number, z: number, w: number, h: number, d: number, turn = 0, tint = '#ffffff') { if (this.real) this.props.push({ name, x, y, z, w, h, d, turn, tint }) }
  put(m: string, g: T.BufferGeometry) {
    const n = g.index ? g.toNonIndexed() : g, k = n.getAttribute('position').count, uv = n.getAttribute('uv'), size = g.userData.size as [number, number, number] | undefined
    // Which way it is longest, a number of its own, and how far each corner is from the edges of its face: see surface.ts
    n.computeBoundingBox()
    const d = n.boundingBox!.getSize(new T.Vector3()), long = d.y >= d.x && d.y >= d.z ? 1 : d.x >= d.z ? 0 : 2, lie = new Float32Array(k * 2), rim = new Float32Array(k * 4), seed = (this.count = (this.count * 0.618034 + 0.137) % 1)
    for (let i = 0; i < k; i++) {
      lie[i * 2] = long; lie[i * 2 + 1] = seed
      if (size && uv) { const f = Math.floor((i / k) * 6), w = f < 2 ? size[2] : size[0], h = f === 2 || f === 3 ? size[2] : size[1]; rim.set([uv.getX(i) * w, uv.getY(i) * h, w, h], i * 4) }
    }
    n.setAttribute('lie', new T.BufferAttribute(lie, 2))
    n.setAttribute('rim', new T.BufferAttribute(rim, 4))
    n.deleteAttribute('uv')
    const l = this.geos.get(m)
    if (l) l.push(n)
    else this.geos.set(m, [n])
  }
  /** How thick the leaves are: thinner, and a little bigger, on middling devices. */
  lush = 1
  box(m: string, w: number, h: number, d: number, x: number, y: number, z: number, rot = 0, r = 0) {
    const g: T.BufferGeometry = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d)
    g.userData.size = [w, h, d]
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
/** Cartons on a pallet, or straight on whatever is under them. */
export function cartons(b: Batch, R: () => number, x: number, y: number, z: number, w: number, h: number, d: number, pallet = true) {
  const base = pallet && h > 0.3 ? 0.07 : 0, nx = Math.max(1, Math.round(w / 0.42)), nz = Math.max(1, Math.round(d / 0.42)), ny = Math.max(1, Math.round((h - base) / 0.4)), hh = (h - base) / ny
  if (base) b.prop('pallet', x, y, z, w, base, d)
  for (let k = 0; k < ny; k++) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.prop('crate', x - w / 2 + ((i + 0.5) * w) / nx + (R() - 0.5) * 0.008, y + base + k * hh, z - d / 2 + ((j + 0.5) * d) / nz + (R() - 0.5) * 0.008, w / nx - 0.012, hh - 0.003, d / nz - 0.012, Math.floor(R() * 4) * (Math.PI / 2), BOARD[Math.floor(R() * 4)])
}
const BOARD = ['#ffffff', '#efe4d6', '#d9cdbd', '#fff3e2']
/** Leaves: a loose cloud of sprays inside an oval, or over the faces of a clipped box for a hedge. A dark core stops you seeing through. */
export function foliage(b: Batch, R: () => number, x: number, y: number, z: number, rx: number, ry: number, rz: number, n: number, size: number, clipped = false) {
  if (!clipped) b.put('core', new T.IcosahedronGeometry(1, 1).scale(rx * 0.74, ry * 0.74, rz * 0.74).translate(x, y, z))
  else b.box('core', rx * 1.86, ry * 1.8, rz * 1.86, x, y, z)
  // Enough sprays to cover it, however big it is. `n` only caps it on weaker devices.
  const area = clipped ? 4 * rx * rz + 8 * ry * (rx + rz) : 12.6 * ((rx * ry + ry * rz + rx * rz) / 3)
  n = Math.min(n * 5, Math.round((area / (size * size)) * (clipped ? 0.5 * Math.max(b.lush, 0.9) : 0.45 * b.lush)))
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
/** A tree as they grow: a trunk that leans and splits, limbs that reach out and up, and leaves gathered round the end of each. */
export function growTree(b: Batch, R: () => number, x: number, z: number, h: number, wide: number) {
  const limb = (a: T.Vector3, c: T.Vector3, r0: number, r1: number) => { const d = c.clone().sub(a), g = new T.CylinderGeometry(r1, r0, d.length(), 8, 1, true).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); b.put('trunk', g.translate(a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2)) }
  const r = h * 0.034, V = (px: number, py: number, pz: number) => new T.Vector3(x + px, py, z + pz), knee = V((R() - 0.5) * 0.05, h * 0.24, (R() - 0.5) * 0.05), fork = V((R() - 0.5) * 0.1, h * 0.42, (R() - 0.5) * 0.1), top = V((R() - 0.5) * 0.12, h * 0.8, (R() - 0.5) * 0.12)
  // It flares where it meets the ground
  b.put('trunk', new T.CylinderGeometry(r * 1.02, r * 1.75, h * 0.07, 9, 1, true).translate(x, h * 0.03, z))
  limb(V(0, h * 0.05, 0), knee, r * 1.05, r * 0.9); limb(knee, fork, r * 0.92, r * 0.74); limb(fork, top, r * 0.66, r * 0.2)
  const n = 6, turn = R() * 6, clump = (p: T.Vector3, k: number) => foliage(b, R, p.x, p.y, p.z, wide * k, wide * k * 0.72, wide * k, 60, 0.115)
  clump(top, 0.56)
  for (let i = 0; i < n; i++) {
    const a = turn + i * 2.4, up = 0.5 + (i / n) * 0.27 + R() * 0.04, out = wide * (0.62 - (i / n) * 0.18 + R() * 0.12), from = fork.clone().lerp(top, (i / n) * 0.6 - 0.12), end = V(Math.cos(a) * out, h * up, Math.sin(a) * out)
    limb(from, end, r * 0.42, r * 0.12)
    clump(end, 0.42 + R() * 0.12)
  }
}
const GREENS = ['#4a5a3c', '#586a44', '#687b4c', '#7b8d58', '#8f9d66']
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

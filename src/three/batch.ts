import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

/** Gathers simple shapes by material, so a whole site is drawn in a handful of calls. */
export class Batch {
  geos = new Map<string, T.BufferGeometry[]>()
  put(m: string, g: T.BufferGeometry) {
    const n = g.index ? g.toNonIndexed() : g
    n.deleteAttribute('uv')
    const l = this.geos.get(m)
    if (l) l.push(n)
    else this.geos.set(m, [n])
  }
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
/** Name: colour, roughness, metalness. */
export const PAINT: Record<string, [string, number, number?, object?]> = {
  c0: ['#ff6f5b', 0.55, 0.1], c1: ['#27b9c0', 0.55, 0.1], c2: ['#ffbf2e', 0.55, 0.1], c3: ['#24387c', 0.55, 0.1], c4: ['#e6ebf2', 0.55, 0.1],
  leaf: ['#5f9a3e', 1], leaf2: ['#7bb04a', 1], soil: ['#5a4130', 1], hay: ['#d9b45c', 1], hay2: ['#c59d45', 1], barn: ['#9c3f33', 0.9], barn2: ['#8a362c', 0.9], roof: ['#4a4f5a', 0.7, 0.2], white: ['#f2f4f6', 0.6], pane: ['#cfe6ea', 0.2, 0.1, { transparent: true, opacity: 0.55 }],
  sheet: ['#f6fafc', 0.8], blanket: ['#6fb7c4', 0.9], blanket2: ['#8fa9d9', 0.9], rail: ['#b9c4cf', 0.35, 0.6], unit: ['#c5d1dc', 0.6], unit2: ['#7f9bb5', 0.6], top: ['#eef2f5', 0.5], curtain: ['#9fd0d6', 0.95], door: ['#6d8fae', 0.7],
  render: ['#f7ead6', 0.9], slab2: ['#c3ccda', 0.9], window: ['#4a7fae', 0.15, 0.3], sky: ['#bfe9ff', 0.4, 0, { emissive: '#a7dcf7', emissiveIntensity: 0.7 }], lit2: ['#ffe2a6', 0.4, 0, { emissive: '#ffc96b', emissiveIntensity: 0.8 }],
  steel2: ['#5d6d92', 0.45, 0.4], deck2: ['#7f8fb0', 0.6, 0.2], pipeA: ['#ff8a5c', 0.42, 0.15], pipeB: ['#27b9c0', 0.42, 0.15], pipeC: ['#ffc234', 0.42, 0.15], tankA: ['#eef2f8', 0.38, 0.15], tankB: ['#c9d5ea', 0.38, 0.15],
  wood2: ['#c9935c', 0.7], sofaA: ['#1f9aa3', 0.95], sofaB: ['#35b6be', 0.95], unitW: ['#f4f1ea', 0.7], unitD: ['#2c4a9a', 0.6], curtA: ['#ffb8a6', 0.95], curtB: ['#ff9f8a', 0.95], brickA: ['#c8674f', 0.95], brickB: ['#a9523f', 0.95], far: ['#9cc98b', 1], pane2: ['#cfe6ff', 0.15, 0.1, { transparent: true, opacity: 0.22 }],
  hull: ['#7a2f34', 0.7, 0.2], hull2: ['#1f2f4d', 0.7, 0.2], crane: ['#ffbf2e', 0.6, 0.2], tar: ['#5d6a85', 0.9], lit: ['#fff3cf', 0.4, 0, { emissive: '#ffdf9a', emissiveIntensity: 2.2 }], cool: ['#e8fbff', 0.4, 0, { emissive: '#bff4ff', emissiveIntensity: 1.8 }], warnA: ['#f0806f', 0.6], warnB: ['#f7f7f7', 0.6],
}

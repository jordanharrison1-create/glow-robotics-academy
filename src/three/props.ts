import * as T from 'three'

// Properly modelled things: containers, beds, furniture, vehicles, houses. Each is one mesh with one picture that already
// holds its colours, wear and soft shade (scripts/props makes them; credits in public/art/world/CREDITS.txt). Every copy of
// a thing in a scene is drawn in one go, stretched to the size the simulator gave it, so what looks solid is what is solid.
// The picture's see-through channel says where the game's colour tints it, and each corner says how dull and how metallic it is.

export type PropName = string
export type Placed = { name: PropName; x: number; y: number; z: number; w: number; h: number; d: number; turn: number; tint: string }
type Prop = { shape: T.BufferGeometry; art: HTMLImageElement; lo: number[]; hi: number[]; cut: boolean }

const BASE = (import.meta as unknown as { env?: { BASE_URL: string } }).env?.BASE_URL ?? ''
const have = new Map<string, Promise<Prop | null>>()
let waiting = 0
/** True once everything that has been asked for is here. */
export const stocked = () => waiting === 0

export function prop(name: PropName): Promise<Prop | null> {
  let p = have.get(name)
  if (!p) {
    waiting++
    p = (async () => {
      const art = new Image()
      art.src = `${BASE}art/world/props/${name}.webp`
      const [raw] = await Promise.all([fetch(`${BASE}art/world/props/${name}.bin`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))), art.decode()])
      const n = new Uint32Array(raw, 0, 1)[0], { v, t, r, lo, hi, a } = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))) as { v: number; t: number; r: number; lo: number[]; hi: number[]; a: number }
      let o = 4 + n
      const p16 = new Int16Array(raw, o, v * 3), pos = new Float32Array(v * 3), shape = new T.BufferGeometry()
      for (let i = 0; i < pos.length; i++) pos[i] = (p16[i] / 32767) * r
      shape.setAttribute('position', new T.BufferAttribute(pos, 3)); o += v * 6
      shape.setAttribute('uv', new T.BufferAttribute(new Uint16Array(raw, o, v * 2), 2, true)); o += v * 4
      shape.setAttribute('normal', new T.BufferAttribute(new Int8Array(raw, o, v * 3), 3, true)); o += v * 3
      shape.setAttribute('how', new T.BufferAttribute(new Uint8Array(raw, o, v * 3), 3, true)); o += v * 3
      shape.setIndex(new T.BufferAttribute(new Uint16Array(raw, o, t), 1))
      return { shape, art, lo, hi, cut: !!a }
    })().catch(() => null).finally(() => waiting--)
    have.set(name, p)
  }
  return p
}

/** All the copies of one thing. `mat` makes a material the way the scene likes them. */
function copies(p: Prop, list: Placed[], mat: (x: object) => T.Material, last: (m: T.Material) => T.Material) {
  const map = new T.Texture(p.art)
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true
  const m = mat({ map, ...(p.cut ? { alphaTest: 0.5, side: T.DoubleSide } : {}) })
  m.onBeforeCompile = (s) => {
    s.vertexShader = `attribute vec3 how,hue; varying vec3 vHow,vHue;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHow=how; vHue=hue;')
    s.fragmentShader = `varying vec3 vHow,vHue;\n${s.fragmentShader}`
      .replace('#include <map_fragment>', '#include <map_fragment>\n '+(p.cut?'':'diffuseColor.rgb*=mix(vec3(1.),vHue,vHow.y*diffuseColor.a); diffuseColor.a=1.;'))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=clamp(vHow.x,.06,1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor=vHow.z;')
  }
  m.customProgramCacheKey = () => (p.cut ? 'prop-cut' : 'prop')
  const g = p.shape.clone(), hue = new Float32Array(list.length * 3), mesh = new T.InstancedMesh(g, last(m), list.length), o = new T.Object3D(), c = new T.Color(), size = [0, 1, 2].map((i) => p.hi[i] - p.lo[i])
  list.forEach((q, i) => {
    // Quarter turns swap which side of the space is which side of the thing
    const side = Math.abs(Math.sin(q.turn)) > 0.7, [w, d] = side ? [q.d, q.w] : [q.w, q.d]
    o.position.set(q.x, q.y, q.z); o.rotation.y = q.turn; o.scale.set(w / size[0], q.h / size[1], d / size[2])
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
    c.set(q.tint).toArray(hue, i * 3)
  })
  g.setAttribute('hue', new T.InstancedBufferAttribute(hue, 3))
  mesh.castShadow = mesh.receiveShadow = true
  mesh.computeBoundingSphere()
  return mesh
}

/** Fetches everything in the list and gives back its meshes, or nothing at all if any of it can't be had. */
export async function furnish(list: Placed[], mat: (x: object) => T.Material, last: (m: T.Material) => T.Material = (m) => m): Promise<T.Object3D[] | null> {
  const by = new Map<string, Placed[]>()
  for (const q of list) { const l = by.get(q.name); if (l) l.push(q); else by.set(q.name, [q]) }
  const got = await Promise.all([...by].map(async ([n, l]) => [await prop(n), l] as const))
  return got.every(([p]) => p) ? got.map(([p, l]) => copies(p!, l, mat, last)) : null
}

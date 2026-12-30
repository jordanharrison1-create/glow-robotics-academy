import * as T from 'three'

// Realistic people: a body, clothes, hair and face with one photograph each (scripts/people makes them, the credits are in
// public/art/world/CREDITS.txt). They are fetched only when somebody is about to be on screen, and hang on the joints that
// people.ts already moves. Until one arrives, or if it never does, the plain drawn figure stays.

export type Who = 'jacket' | 'tee' | 'vest' | 'suit' | 'works' | 'shirt' | 'rider'
export const JOINTS = ['body', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'] as const
export type Joints = Record<(typeof JOINTS)[number], T.Object3D>
type Places = Record<'hip' | 'neck' | 'armL' | 'foreL' | 'wristL' | 'thighL' | 'shinL' | 'footL' | 'armR' | 'foreR' | 'wristR' | 'thighR' | 'shinR' | 'footR', [number, number, number]>
export type Folk = { shape: T.BufferGeometry; art: HTMLImageElement; at: Places }

const BASE = (import.meta as unknown as { env?: { BASE_URL: string } }).env?.BASE_URL ?? ''
const have = new Map<Who, Promise<Folk | null>>()
let waiting = 0
/** True once everybody who has been asked for is here. */
export const gathered = () => waiting === 0

export function folk(who: Who): Promise<Folk | null> {
  let p = have.get(who)
  if (!p) {
    waiting++
    p = (async () => {
      const art = new Image()
      art.src = `${BASE}art/world/people/${who}.webp`
      const [raw] = await Promise.all([fetch(`${BASE}art/world/people/${who}.bin`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))), art.decode()])
      const n = new Uint32Array(raw, 0, 1)[0], { v, t, r, at } = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))) as { v: number; t: number; r: number; at: Places }
      let o = 4 + n
      const cut = <A>(make: (at: number) => A, bytes: number) => { const a = make(o); o += bytes; return a }
      const p16 = cut((q) => new Int16Array(raw, q, v * 3), v * 6), pos = new Float32Array(v * 3)
      for (let i = 0; i < pos.length; i++) pos[i] = (p16[i] / 32767) * r
      const shape = new T.BufferGeometry()
      shape.setAttribute('position', new T.BufferAttribute(pos, 3))
      shape.setAttribute('uv', new T.BufferAttribute(cut((q) => new Uint16Array(raw, q, v * 2), v * 4), 2, true))
      shape.setAttribute('normal', new T.BufferAttribute(cut((q) => new Int8Array(raw, q, v * 3), v * 3), 3, true))
      shape.setAttribute('skinIndex', new T.BufferAttribute(cut((q) => new Uint8Array(raw, q, v * 4), v * 4), 4))
      shape.setAttribute('skinWeight', new T.BufferAttribute(cut((q) => new Uint8Array(raw, q, v * 4), v * 4), 4, true))
      if ((v * 11) % 2) o++
      shape.setIndex(new T.BufferAttribute(new Uint16Array(raw, o, t), 1))
      return { shape, art, at }
    })().catch(() => null).finally(() => waiting--)
    have.set(who, p)
  }
  return p
}

/** Where a joint is when the person stands straight. */
export const restOf = (at: Places, j: (typeof JOINTS)[number]) => new T.Vector3(...(j === 'body' ? at.hip : j === 'head' ? at.neck : at[j]))

/** Hangs a person on joints that already move. `root` is the group that holds them, feet at its origin. */
export function dress(f: Folk, root: T.Object3D, joints: Joints, mat: T.Material) {
  const mesh = new T.SkinnedMesh(f.shape.clone(), mat)
  mesh.castShadow = true
  // They lean, bend and ride, so go by a size that covers all of it
  mesh.frustumCulled = false
  root.add(mesh)
  mesh.bind(new T.Skeleton(JOINTS.map((j) => joints[j]) as unknown as T.Bone[], JOINTS.map((j) => { const p = restOf(f.at, j); return new T.Matrix4().makeTranslation(-p.x, -p.y, -p.z) })), new T.Matrix4())
  return mesh
}

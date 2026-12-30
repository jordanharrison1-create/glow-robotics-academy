// The Arena crowd as one picture: seven people across; sitting, clapping and up with their arms in the air down the page.
import * as T from 'three'
import { dress, folk, restOf, type Joints, type Who } from '../../src/three/folk.ts'
const who: Who[] = ['jacket', 'tee', 'vest', 'suit', 'shirt', 'works', 'rider'], CW = 160, CH = 320, W = CW * 7, H = CH * 3
const c = document.querySelector('canvas')!, r = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }), s = new T.Scene()
r.setPixelRatio(1); r.setSize(W, H); r.setClearColor('#000', 0); r.toneMapping = T.NeutralToneMapping; r.autoClear = false
s.add(new T.HemisphereLight('#dfe9f5', '#2a2c30', 1.5)); const sun = new T.DirectionalLight('#fff1dc', 2.6); sun.position.set(-1.5, 5, -4); s.add(sun)
const rim = new T.DirectionalLight('#a9c8ff', 1.6); rim.position.set(3, 3, 3); s.add(rim)
const cam = new T.OrthographicCamera(-0.55, 0.55, 1.1, -1.1, 0.1, 20)
void (async () => {
  for (const [i, w] of who.entries()) {
    const f = (await folk(w))!, root = new T.Group(), G = () => new T.Group(), at = (j: keyof Joints) => restOf(f.at, j)
    const J = { body: G(), head: G(), armL: G(), foreL: G(), armR: G(), foreR: G(), thighL: G(), shinL: G(), footL: G(), thighR: G(), shinR: G(), footR: G() } as Joints
    const up: Partial<Record<keyof Joints, keyof Joints>> = { head: 'body', armL: 'body', armR: 'body', foreL: 'armL', foreR: 'armR', shinL: 'thighL', shinR: 'thighR', footL: 'shinL', footR: 'shinR' }
    for (const k of Object.keys(J) as (keyof Joints)[]) { const p = up[k]; (p ? J[p] : root).add(J[k]); J[k].position.copy(at(k)); if (p) J[k].position.sub(at(p)) }
    const map = new T.Texture(f.art); map.colorSpace = T.SRGBColorSpace; map.needsUpdate = true
    dress(f, root, J, new T.MeshStandardMaterial({ map, roughness: 0.85, alphaTest: 0.45, side: T.DoubleSide }))
    s.add(root)
    for (let pose = 0; pose < 3; pose++) {
      for (const k of Object.keys(J) as (keyof Joints)[]) J[k].rotation.set(0, 0, 0)
      const v = (i * 0.37) % 1, sit = pose < 2, drop = sit ? at('body').y - 0.48 : 0
      root.position.y = -drop; root.rotation.y = (v - 0.5) * 0.5
      if (sit) for (const e of ['L', 'R'] as const) { const q = e === 'L' ? -1 : 1; J[`thigh${e}`].rotation.set(1.42, q * -(0.1 + v * 0.18), 0); J[`shin${e}`].rotation.x = -1.4 - v * 0.2; J[`foot${e}`].rotation.x = 0.1 }
      J.body.rotation.x = pose === 0 ? (v > 0.5 ? -0.28 : 0.06) : pose === 1 ? -0.16 : 0.05
      J.head.rotation.set(pose === 2 ? 0.12 : -0.08, (v - 0.5) * 0.7, 0)
      for (const e of ['L', 'R'] as const) {
        const q = e === 'L' ? -1 : 1, a = J[`arm${e}`], fo = J[`fore${e}`]
        if (pose === 0) { a.rotation.set(0.45 + (v > 0.5 ? 0.35 : 0), 0, q * 0.1); fo.rotation.set(0.85, 0, -q * 0.25) }
        else if (pose === 1) { a.rotation.set(0.75, 0, q * 0.12); fo.rotation.set(1.15, 0, -q * 0.62) }
        else { a.rotation.set(2.75 - v * 0.3, 0, q * (0.25 + v * 0.2)); fo.rotation.set(0.35 + (q > 0 ? v * 0.5 : 0), 0, -q * 0.1) }
      }
      cam.position.set(0, 1.1 + 2.2, -8); cam.lookAt(0, 1.08, 0)
      r.setViewport(i * CW, (2 - pose) * CH, CW, CH); r.setScissor(i * CW, (2 - pose) * CH, CW, CH); r.setScissorTest(true)
      r.render(s, cam)
    }
    s.remove(root)
  }
  document.title = 'done'
})()

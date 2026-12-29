import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { makeFamily, STAND } from '../../src/three/family.ts'
import { makeRobot } from '../../src/three/robot.ts'
const q = new URLSearchParams(location.search), W = +(q.get('w') ?? 640), H = +(q.get('h') ?? 480)
const kinds = (q.get('k') ?? 'rover').split(','), views = (q.get('v') ?? '0.7').split(',').map(Number), low = q.has('low')
const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
r.setSize(W, H, false); r.toneMapping = T.NeutralToneMapping; r.shadowMap.enabled = true
const pm = new T.PMREMGenerator(r)
for (const k of kinds) for (const v of views) {
  const s = new T.Scene(); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.55
  const l = new T.DirectionalLight('#fff6e6', 2.6); l.position.set(-3, 6, 4); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -2, right: 2, top: 2.6, bottom: -2 }); l.shadow.normalBias = 0.01; s.add(l)
  const m = k === 'rover' ? makeRobot(low) : makeFamily(k as never, low)
  m.root.traverse((o) => { if (o instanceof T.Mesh) { o.castShadow = o.receiveShadow = !(o.material as T.Material).transparent } })
  const st = { v: 0, w: 0, z: 0, reach: k === 'arm' ? 58 : 45, stance: 'walk', hold: 0, held: 0, busy: false, dt: 1, t: 0, ground: () => 0 }
  for (let i = 0; i < 30; i++) m.tick?.({ ...st, z: k === 'arm' ? 60 : 0 } as never)
  if (q.has('go')) for (let i = 0; i < 20; i++) m.tick?.({ ...st, v: 22, busy: true, dt: 0.03, t: i * 0.03 } as never)
  const g = new T.Group(); g.add(m.root); g.rotation.y = v; s.add(g)
  const f = new T.Mesh(new T.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.25 })); f.receiveShadow = true; s.add(f)
  const b = new T.Box3().setFromObject(m.root), c = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3())
  const cam = new T.PerspectiveCamera(24, W / H, 0.1, 60), top = q.has('top')
  const R = Math.max(z.y, Math.max(z.x, z.z) * (H / W)) * 1.12 / 2 / Math.tan(0.2094) + Math.max(z.x, z.z) / 2
  cam.position.set(0, c.y + R * (top ? 1 : +(q.get('e') ?? 0.3)), top ? 0.01 : R); cam.lookAt(0, c.y, 0)
  r.render(s, cam)
  const i = document.createElement('canvas'); i.width = W; i.height = H; i.getContext('2d')!.drawImage(r.domElement, 0, 0); document.body.append(i)
  console.log(k, 'size', z.x.toFixed(2), z.y.toFixed(2), z.z.toFixed(2), 'stand', STAND[k as never], 'calls', r.info.render.calls, 'tris', r.info.render.triangles)
}
document.title = 'done'

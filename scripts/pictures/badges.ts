import * as T from 'three'
import { badge, insignia, type Grade } from '../../src/three/badge.ts'
import { studio } from '../../src/three/skin.ts'
// Pictures of every badge and rank. shoot('perfect', 2), shoot('rank', 4); grade 0 (or a minus rank) is for the drawing.
const N = 640, c = document.createElement('canvas'), r = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true })
r.setSize(N, N, false); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.05; document.body.append(c)
r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap
const env = studio(r)
;(window as any).shoot = (id: string, g: number, what = '') => {
  const s = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 0.1, 20), rank = id === 'rank', o = rank ? insignia(Math.abs(g)) : badge(id, (g || 1) as Grade), line = g <= 0
  s.environment = env; s.environmentIntensity = 0.95; cam.position.set(0, 0, 6.35)
  o.rotation.set(-0.1, -0.3, 0); if (rank) o.scale.setScalar(0.94)
  const key = new T.DirectionalLight('#fff3e0', 2.6), rim = new T.DirectionalLight('#cfe6ff', 1.4)
  key.position.set(-2.4, 3.4, 4.2); rim.position.set(3, -1, 2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.normalBias = 0.012; Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8 })
  s.add(o, key, rim)
  let n = 0
  // For the drawing: which way each surface faces, then which piece it is. badges.py draws a line wherever either changes.
  o.traverse((m) => { if (!(m instanceof T.Mesh)) return; const glass = (m.material as T.Material).transparent; m.castShadow = m.receiveShadow = !glass && !line; n++; if (line) (m as any).material = what === 'id' ? new T.MeshBasicMaterial({ color: new T.Color().setHSL((n * 0.618) % 1, 1, 0.3 + (n % 5) * 0.1), side: T.DoubleSide, toneMapped: false }) : new T.MeshNormalMaterial({ side: T.DoubleSide }) })
  r.render(s, cam)
  return c.toDataURL('image/png')
}
document.title = 'done'

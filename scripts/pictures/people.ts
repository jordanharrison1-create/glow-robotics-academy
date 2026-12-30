// A line-up of everybody, standing, walking and riding, to check how they hold together. ?real=0 shows the drawn stand-ins.
import * as T from 'three'
import { moving } from '../../src/three/people.ts'
import { gathered, type Who } from '../../src/three/folk.ts'
import { U } from '../../src/three/units.ts'
const q = new URLSearchParams(location.search), c = document.querySelector('canvas')!, r = new T.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }), s = new T.Scene(), W = innerWidth, H = innerHeight
r.setPixelRatio(devicePixelRatio); r.setSize(W, H); r.shadowMap.enabled = true; r.toneMapping = T.ACESFilmicToneMapping; s.background = new T.Color('#cfd6dd')
s.add(new T.HemisphereLight('#eef4fa', '#8a8577', 1.6)); const sun = new T.DirectionalLight('#fff2dd', 3); sun.position.set(-3, 6, -5); s.add(sun)
const who: (Who | 'bike')[] = ['jacket', 'tee', 'vest', 'suit', 'shirt', 'works', 'bike'], real = q.get('real') !== '0', gap = 1.1, k = (185 / 185) * 1.85
who.forEach((w, i) => {
  const o = { x: 0, y: 0, w: 1, h: 1, tall: k / U, name: w === 'bike' ? 'cyclist' : 'person', move: { dx: 1, dy: 0, every: 1, wait: i } } as never
  const [g, f] = moving(o, (col, ro = 0.7, x = {}) => new T.MeshStandardMaterial({ color: col, roughness: ro, ...x }), { real, who: w === 'bike' ? undefined : w })
  s.add(g)
  const box = new T.Group(); box.position.set((i - (who.length - 1) / 2) * gap, 0, 0); s.add(box); box.add(g)
  const n = +(q.get('step') ?? 0) * 60 + 1; for (let j = 0; j < n; j++) f(1 / 60, 0, -(j * +(q.get('v') ?? 1.3)) / 60)
  g.position.set(0, 0, 0); g.rotation.y = +(q.get('turn') ?? 0)
})
const cam = new T.PerspectiveCamera(20, W / H, 0.1, 50); cam.position.set(+(q.get('x') ?? 0), 1.5, -(+(q.get('far') ?? 12))); cam.lookAt(+(q.get('x') ?? 0), +(q.get('y') ?? 0.95), 0)
const id = setInterval(() => { if (!gathered()) return; clearInterval(id); setTimeout(() => { r.render(s, cam); document.title = 'done' }, 100) }, 100)

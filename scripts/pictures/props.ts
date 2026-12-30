// Finished things as the site draws them. ?p=container,crate:#a5463a&az=0.6&el=0.4
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { furnish, prop } from '../../src/three/props.ts'
const q = new URLSearchParams(location.search), c = document.querySelector('canvas')!, r = new T.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }), s = new T.Scene(), W = innerWidth, H = innerHeight
r.setPixelRatio(devicePixelRatio); r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; s.background = new T.Color('#cfd6dd')
s.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.6
const sun = new T.DirectionalLight('#fff2dd', 3); sun.position.set(-3, 6, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 4, bottom: -4 }); s.add(sun)
const f = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#a9adb0', roughness: 0.9 })); f.receiveShadow = true; s.add(f)
const names = q.get('p')!.split(','), n = names.length, gap = 2.3
const list = await Promise.all(names.map(async (t, i) => { const [name, tint] = t.split(':'), p = (await prop(name))!, z = [0, 1, 2].map((k) => p.hi[k] - p.lo[k]), k = 1.9 / Math.max(...z); return { name, tint: tint ?? '#ffffff', x: (i - (n - 1) / 2) * gap, y: 0, z: 0, w: z[0] * k, h: z[1] * k, d: z[2] * k, turn: 0 } }))
for (const m of (await furnish(list, (x) => new T.MeshStandardMaterial(x)))!) s.add(m)
s.traverse(() => {})
const az = +(q.get('az') ?? 0.6), el = +(q.get('el') ?? 0.35), far = +(q.get('far') ?? n * 2.6 + 3), cam = new T.PerspectiveCamera(28, W / H, 0.1, 80)
cam.position.set(Math.sin(az) * Math.cos(el) * far, 0.7 + Math.sin(el) * far, Math.cos(az) * Math.cos(el) * far); cam.lookAt(+(q.get('x') ?? 0), +(q.get('y') ?? 0.6), 0)
r.render(s, cam); document.title = 'done'

// Saves the 3D robots and small sets of their places as .glb files, so Blender can path-trace them.
// node scripts/art3d/family.mjs outdir   (with `npm run dev` running)
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
const { chromium } = createRequire('/opt/node-tools/')('playwright')
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await b.newPage()
p.on('pageerror', (e) => console.log('ERR', e.message))
await p.goto((process.env.BASE || 'http://127.0.0.1:5199') + '/#home')
await p.waitForTimeout(1500)
const files = await p.evaluate(async () => {
  const at = async (u) => import(/* @vite-ignore */ u)
  const mod = await (await fetch('/src/three/family.ts')).text()
  const three = await at(mod.match(/from "([^"]*three\.js[^"]*)"/)[1])
  const T = three
  const { makeFamily } = await at('/src/three/family.ts'), { makeRobot } = await at('/src/three/robot.ts')
  const { Batch, PAINT } = await at('/src/three/batch.ts'), { placeObstacle, item, moving } = await at('/src/three/places.ts')
  const ex = await at('/node_modules/three/examples/jsm/exporters/GLTFExporter.js').then((m) => m.GLTFExporter)
  const U = 1 / 27, PI = Math.PI
  const base = { ...PAINT, steel: ['#24387c', 0.45, 0.3], beam: ['#ff6f5b', 0.5], wood: ['#a97f4e', 0.9], hedge: ['#2f9f4c', 0.9], hedge2: ['#46b65a', 0.9], trunk: ['#6e5642', 1], stripeB: ['#1b222e', 0.7], stripeY: ['#ffbf2e', 0.6], rubC: ['#2a3040', 0.9], leaf: ['#6cbf48', 0.9], tar: ['#5d6a85', 0.9], card0: ['#c8935a', 0.85] }
  const mats = {}
  const mat = (color, roughness = 0.6, x = {}) => (mats[color + roughness] ??= new T.MeshStandardMaterial({ color, roughness, ...x }))
  const set = (seed = 1) => {
    const root = new T.Group()
    let s = seed
    const R = () => ((s = (s * 16807) % 2147483647) / 2147483647)
    const group = (x, z, rot) => { const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rot; root.add(g); return g }
    const batch = (g, f) => { const b = new Batch(); f(b); for (const [k, l] of b.geos) { const [c, r, m = 0, x = {}] = base[k] ?? ['#c9d3e2', 0.6]; for (const q of l) g.add(new T.Mesh(q, mats[k] ??= new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...x }))) } }
    return {
      root,
      ob(kind, w, d, h, x, z, rot = 0, o = {}) { const g = group(x, z, rot); batch(g, (b) => placeObstacle({ b, R, low: false, add: (q) => g.add(q), life: (f) => f(0, 0) }, { kind, name: kind, ...o }, 0, 0, w, d, h)); return g },
      raw(f) { batch(root, f) },
      item(look, name, colour, size, x, y, z, rot = 0) { const g = item({ look, name, colour, size }, mat); g.position.set(x, y, z); g.rotation.y = rot; root.add(g); return g },
      person(name, tall, x, z, rot) { const [g, f] = moving({ name, tall, kind: 'person', move: { dx: 1, dy: 0 } }, mat); f(0, x, z); for (let i = 1; i < 12; i++) f(0.05, x + i * 0.05, z); g.position.set(x, 0, z); g.rotation.y = rot; root.add(g); return g },
      bot(kind, x, z, rot, m = {}, y = 0) {
        const r = kind === 'rover' ? makeRobot(false) : makeFamily(kind, false)
        r.setFinish('#ff7a66')
        const n = m.steps ?? 30
        for (let i = 0; i < n; i++) r.tick?.({ dt: 0.04, t: i * 0.04, busy: true, v: 0, w: 0, z: 0, reach: 45, stance: 'walk', hold: 0, held: 0, ground: () => 0, ...m })
        r.root.position.set(x, y, z); r.root.rotation.y = rot; root.add(r.root)
        return r.root
      },
    }
  }
  const out = {}
  const one = (name, kind, m, y, more) => { const s = set(); s.bot(kind, 0, 0, 0, m, y); more?.(s); out[name] = s.root }
  one('bot-rover', 'rover')
  one('bot-drone', 'drone', { z: 20 }, 0.2)
  one('bot-dog', 'dog', { v: 24, steps: 37 })
  one('bot-humanoid', 'humanoid', { v: 20, steps: 40 })
  one('bot-arm', 'arm', { reach: 58, z: 38, hold: 10 }, 0, (s) => s.item('part', 'part', 'blue', 10, 0, 28 * U, -58 * U))
  one('bot-courier', 'courier', { v: 20 })
  one('bot-cleaner', 'cleaner', { v: 20 })
  // Places. The camera looks from the front left, towards +z.
  let s = set(3)
  s.ob('turbine', 0.55, 0.55, 2.5, 0.75, 1.0, PI); s.ob('house', 1.1, 0.9, 0.85, -1.2, 1.05, PI); s.ob('tree', 0.8, 0.8, 1.15, -1.7, -0.5); s.ob('tree', 0.8, 0.8, 0.95, 1.7, 0.1); s.ob('tree', 0.7, 0.7, 0.8, 1.5, -1.4)
  s.raw((b) => { b.rod('tar', 0.52, 0.04, -0.35, 0.02, -1.15, 'y', 48); b.rod('white', 0.44, 0.045, -0.35, 0.022, -1.15, 'y', 48); b.rod('tar', 0.38, 0.05, -0.35, 0.024, -1.15, 'y', 48); b.box('white', 0.07, 0.056, 0.4, -0.5, 0.027, -1.15); b.box('white', 0.07, 0.056, 0.4, -0.2, 0.027, -1.15); b.box('white', 0.3, 0.056, 0.07, -0.35, 0.027, -1.15) })
  s.bot('drone', -0.35, -0.95, 0.3, { z: 40, v: 14 }, 1.15); s.item('box', 'parcel', 'red', 7, -0.35, 1.0, -0.95, 0.3)
  out.wind = s.root
  s = set(5)
  s.ob('tank', 1.9, 0.95, 1.7, 0.6, 1.25, PI); s.ob('pipe', 1.9, 0.5, 1.05, -0.95, 0.3, PI / 2 + PI, { under: 14 }); s.ob('step', 1.3, 1.1, 0.42, 0.5, -0.5); s.ob('step', 1.3, 0.55, 0.84, 0.5, 0.32)
  s.bot('dog', 0.5, -0.5, 0.25, { v: 20, steps: 37 }, 0.42)
  out.plant = s.root
  s = set(7)
  s.ob('belt', 2.9, 0.62, 0.62, 0, 1.15); s.ob('table', 0.9, 0.9, 0.45, -1.0, -0.75); s.ob('table', 0.9, 0.9, 0.45, 1.05, -0.75)
  ;[['red', -1.1], ['blue', -0.35], ['yellow', 0.45], ['green', 1.15]].forEach(([c, x]) => s.item('part', 'part', c, 9, x, 0.62, 1.15, 0.1))
  s.item('part', 'part', 'blue', 9, -1.0, 0.45, -0.75, 0.1); s.item('part', 'part', 'blue', 9, -1.0, 0.45 + 9 * U * 0.96, -0.75, 0.25); s.item('part', 'part', 'red', 9, 1.05, 0.45, -0.75)
  s.raw((b) => { for (let i = 0; i < 10; i++) for (const z of [-1.5, 1.72]) b.box(i % 2 ? 'stripeB' : 'stripeY', 0.34, 0.012, 0.09, -1.53 + i * 0.34, 0.006, z) })
  s.bot('arm', 0, 0.2, 0.9, { reach: 38, z: 42, hold: 9 }); { const a = 0.9, r = 38 * U; s.item('part', 'part', 'yellow', 9, -Math.sin(a) * r, 42 * U - 9 * U, 0.2 - Math.cos(a) * r, a) }
  out.factory = s.root
  s = set(9)
  s.ob('kitchen', 2.6, 0.7, 1.05, 0.25, 1.3, PI); s.ob('sofa', 1.7, 0.85, 0.8, -1.25, -0.1, -PI / 2); s.ob('table', 0.8, 0.8, 0.62, 1.15, -0.65)
  s.item('cup', 'cup', 'yellow', 6, 1.05, 0.62, -0.75, 2.2); s.item('medicine', 'medicine', 'red', 7, 1.3, 0.62, -0.5, PI + 0.3); s.item('cup', 'cup', 'red', 6, 0.9, 1.05, 1.15); s.item('box', 'box', 'blue', 9, -0.3, 1.05, 1.3)
  s.raw((b) => { b.rod('c2', 0.72, 0.012, -0.05, 0.006, -0.55, 'y', 64); b.rod('white', 0.62, 0.014, -0.05, 0.0075, -0.55, 'y', 64) })
  s.bot('humanoid', 0.0, -0.4, 0.25, { v: 18, steps: 41, hold: 7 })
  s.bot('cleaner', -0.95, -1.35, -0.7, { v: 10 })
  out.home = s.root
  s = set(11)
  s.ob('house', 3.3, 0.8, 1.35, 0, 1.4, PI); s.ob('tree', 0.8, 0.8, 1.25, 1.45, 0.55); s.ob('bench', 0.9, 0.35, 0.36, -1.1, 0.62, PI)
  s.raw((b) => { b.box('slab2', 3.5, 0.07, 1.75, 0, 0.035, 0.25); b.box('tar', 3.5, 0.02, 1.15, 0, 0.01, -1.2); for (let i = 0; i < 6; i++) b.box('white', 0.24, 0.024, 1.0, -0.62 + i * 0.4 - 0.4, 0.012, -1.2); b.box('stripeY', 3.5, 0.012, 0.05, 0, 0.073, -0.56) })
  const q = s.bot('courier', 0.05, -0.12, 0.35, { v: 20 }, 0.07); q.scale.setScalar(1.35)
  s.person('person', 36, 0.95, -0.05, 1.3).position.y = 0.07
  s.ob('car', 1.45, 0.66, 0.6, 1.05, -1.2)
  out.street = s.root
  // One small set for each module that brings in a new robot, so the robot fills the picture
  s = set(21)
  s.raw((b) => { b.rod('tar', 0.62, 0.05, 0, 0.025, -0.1, 'y', 64); b.rod('white', 0.53, 0.056, 0, 0.028, -0.1, 'y', 64); b.rod('tar', 0.47, 0.062, 0, 0.031, -0.1, 'y', 64); for (const x of [-0.17, 0.17]) b.box('white', 0.09, 0.07, 0.5, x, 0.035, -0.1); b.box('white', 0.3, 0.07, 0.09, 0, 0.035, -0.1); b.box('hedge', 1.9, 0.42, 0.26, 0, 0.21, 0.95, 0, 0.07); for (let i = 0; i < 9; i++) b.put(i % 2 ? 'hedge2' : 'hedge', new T.IcosahedronGeometry(0.14, 2).translate(-0.84 + i * 0.21, 0.42, 0.95)) })
  s.bot('drone', 0, -0.1, 0.35, { z: 40, v: 10 }, 0.72).scale.setScalar(1.55); s.item('box', 'parcel', 'red', 9, -0.02, 0.5, -0.1, 0.35)
  out.m2 = s.root
  s = set(23)
  s.raw((b) => { b.box('slab2', 2.4, 0.08, 1.35, 0, 0.04, 0.52); b.box('tar', 2.4, 0.02, 1.02, 0, 0.01, -0.68); for (let i = 0; i < 5; i++) b.box('white', 0.24, 0.026, 0.86, -0.86 + i * 0.43, 0.013, -0.68); b.box('stripeY', 2.4, 0.014, 0.07, 0, 0.085, -0.1); b.box('render', 1.1, 1.25, 0.12, -0.45, 0.7, 1.1); b.box('white', 0.5, 0.98, 0.05, -0.45, 0.57, 1.03); b.box('c1', 0.42, 0.9, 0.06, -0.45, 0.53, 1.02); b.box('c0', 1.2, 0.09, 0.42, -0.45, 1.36, 0.95, 0, 0.02) })
  s.bot('courier', 0.1, 0.18, 0.3, { v: 20 }, 0.08).scale.setScalar(1.9); s.ob('tree', 0.7, 0.7, 1.2, 0.85, 0.85)
  out.m5 = s.root
  s = set(25)
  s.ob('step', 1.7, 1.2, 0.36, 0, 0.1); s.ob('pipe', 1.5, 0.34, 0.95, 0, 0.98, PI, { under: 17 })
  s.bot('dog', 0, 0.05, 0.3, { v: 22, steps: 37 }, 0.36).scale.setScalar(1.35)
  out.m6 = s.root
  s = set(27)
  s.ob('table', 0.8, 0.8, 0.3, -0.62, -0.62); s.ob('table', 0.8, 0.8, 0.3, 0.68, -0.62)
  for (const [i, y] of [[0, 0], [1, 1]]) s.item('part', 'part', ['blue', 'yellow'][i], 9, -0.62, 0.3 + y * 9 * U * 0.96, -0.62, 0.1 + i * 0.2)
  s.item('part', 'part', 'red', 9, 0.68, 0.3, -0.62)
  { const x = 0.05, z = 0.55, a = Math.atan2(x + 0.62, z + 0.62), r = Math.hypot(x + 0.62, z + 0.62); s.bot('arm', x, z, a, { reach: r / U, z: 44, hold: 9 }); s.item('part', 'part', 'green', 9, -0.62, 44 * U - 9 * U, -0.62, a) }
  out.m8 = s.root
  s = set(29)
  s.ob('sofa', 1.15, 0.8, 0.72, -0.62, 0.72, PI); s.ob('table', 0.62, 0.62, 0.6, 0.78, 0.5); s.item('cup', 'cup', 'yellow', 6, 0.78, 0.6, 0.45, 2.2)
  s.raw((b) => { b.rod('c2', 0.66, 0.012, 0.05, 0.006, -0.35, 'y', 64); b.rod('white', 0.57, 0.014, 0.05, 0.0075, -0.35, 'y', 64) })
  { const r = s.bot('humanoid', 0.05, -0.2, 0.2, { v: 0, steps: 41, hold: 7 }); window.__h = r; s.item('medicine', 'medicine', 'red', 8, 0.05 - Math.sin(0.2) * 0.42, 1.0, -0.2 - Math.cos(0.2) * 0.42, 0.2 + PI) }
  out.m10 = s.root
  const res = {}
  for (const [k, g] of Object.entries(out)) {
    g.updateMatrixWorld(true)
    const buf = await new ex().parseAsync(g, { binary: true })
    let t = ''
    const u = new Uint8Array(buf)
    for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768))
    res[k] = btoa(t)
  }
  return res
})
for (const [k, v] of Object.entries(files)) { writeFileSync(`${process.argv[2]}/${k}.glb`, Buffer.from(v, 'base64')); console.log(k, Math.round(v.length * 0.75 / 1024) + 'KB') }
await b.close()

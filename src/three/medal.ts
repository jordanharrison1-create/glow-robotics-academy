import * as T from 'three'
import { studio } from './skin.ts'

// A badge as an object: a machined plate with a bevel, the emblem cut into the front and the owner's rank and the
// academy's name engraved on the back. It is thrown with a finger, keeps turning and settles with a face to you.

const OCT = [[34, 4], [86, 4], [116, 34], [116, 86], [86, 116], [34, 116], [4, 86], [4, 34]]
const N = 512, S = N / 120
type Face = (g: CanvasRenderingContext2D, what: 'colour' | 'height' | 'shine') => void
const sheet = (f: Face, what: 'colour' | 'height' | 'shine') => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true })!; g.scale(S, S); g.lineCap = g.lineJoin = 'round'; f(g, what); return c }
/** Bends the light where the height changes, so a flat picture reads as cut metal. */
function relief(c: HTMLCanvasElement) {
  const a = c.getContext('2d')!.getImageData(0, 0, N, N).data, out = new ImageData(N, N), h = (x: number, y: number) => a[((Math.max(0, Math.min(N - 1, y)) * N + Math.max(0, Math.min(N - 1, x))) * 4)] / 255
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * 1.5, dy = (h(x, y + 1) - h(x, y - 1)) * 1.5, l = 1 / Math.hypot(dx, dy, 1)
    out.data.set([(-dx * l * 0.5 + 0.5) * 255, (dy * l * 0.5 + 0.5) * 255, (l * 0.5 + 0.5) * 255, 255], (y * N + x) * 4)
  }
  c.getContext('2d')!.putImageData(out, 0, 0)
  return new T.CanvasTexture(c)
}
export type MedalView = { dispose(): void; turn(by: number): void }
export function medal(box: HTMLElement, o: { emblem: string; rare: boolean; name: string; by: string }): MedalView {
  const canvas = document.createElement('canvas'), r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  canvas.setAttribute('aria-hidden', 'true')
  r.toneMapping = T.NeutralToneMapping
  r.setPixelRatio(Math.min(2, devicePixelRatio))
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 20), env = studio(r), g = new T.Group()
  scene.environment = env
  scene.environmentIntensity = o.rare ? 0.85 : 1.15
  cam.position.z = 5.4
  const key = new T.DirectionalLight('#fff3dc', 2.4)
  key.position.set(-2, 3, 4)
  scene.add(g, key)
  const steel = o.rare ? '#2a2f36' : '#eceeef', ink = '#22262d', gold = '#fcbf1a'
  const plate: Face = (c, w) => { c.fillStyle = w === 'height' ? '#999' : w === 'shine' ? '#4a4a4a' : steel; c.fillRect(0, 0, 120, 120); if (w !== 'height') for (let i = 0; i < 900; i++) { const y = Math.random() * 120, x = Math.random() * 120; c.strokeStyle = w === 'shine' ? `rgba(${Math.random() < 0.5 ? '30,30,30' : '150,150,150'},.12)` : `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},.035)`; c.lineWidth = 0.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 14 + Math.random() * 40, y); c.stroke() } }
  const edge: Face = (c, w) => { c.strokeStyle = w === 'height' ? '#333' : w === 'shine' ? '#999' : o.rare ? gold : '#7d838a'; c.lineWidth = 1.4; c.stroke(new Path2D('M37.5 12h45L108 37.500v45L82.500 108h-45L12 82.500v-45z')) }
  const front: Face = (c, w) => {
    plate(c, w); edge(c, w)
    for (const [x, y] of [[25, 25], [95, 25], [25, 95], [95, 95]]) { c.fillStyle = w === 'height' ? '#eee' : w === 'shine' ? '#333' : '#b9bdc1'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); c.strokeStyle = w === 'height' ? '#222' : '#4b5159'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(x - 2.2, y + 2.2); c.lineTo(x + 2.2, y - 2.2); c.stroke() }
    c.fillStyle = w === 'height' ? '#3a3a3a' : w === 'shine' ? '#8c8c8c' : o.rare ? gold : ink; c.beginPath(); c.arc(60, 56, 31, 0, 7); c.fill()
    c.strokeStyle = w === 'height' ? '#e0e0e0' : w === 'shine' ? '#3c3c3c' : o.rare ? '#8a6a12' : '#9aa0a6'; c.lineWidth = 1.2
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; c.beginPath(); c.moveTo(60 + Math.sin(a) * 27, 56 - Math.cos(a) * 27); c.lineTo(60 + Math.sin(a) * 29.8, 56 - Math.cos(a) * 29.8); c.stroke() }
    c.save(); c.translate(37.2, 33.2); c.scale(1.9, 1.9); c.strokeStyle = w === 'height' ? '#fff' : w === 'shine' ? '#2c2c2c' : o.rare ? '#17191d' : gold; c.lineWidth = 1.9; c.stroke(new Path2D(o.emblem)); c.restore()
    c.fillStyle = w === 'height' ? '#e6e6e6' : w === 'shine' ? '#2c2c2c' : gold; c.fill(new Path2D('M47 101l6-8h6l-6 8zM57 101l6-8h6l-6 8zM67 101l6-8h6l-6 8z'))
  }
  const back: Face = (c, w) => {
    plate(c, w); edge(c, w)
    c.fillStyle = w === 'height' ? '#2a2a2a' : w === 'shine' ? '#aaa' : o.rare ? gold : '#3b4149'; c.textAlign = 'center'; c.textBaseline = 'middle'
    const words = o.name.toUpperCase().split(' '), rows: string[] = []
    for (const q of words) if (rows.length && `${rows[rows.length - 1]} ${q}`.length <= 12) rows[rows.length - 1] += ` ${q}`; else rows.push(q)
    const size = Math.min(12, 118 / Math.max(...rows.map((q) => q.length)))
    c.font = `700 ${size}px Goldman, Barlow, sans-serif`
    rows.forEach((q, i) => c.fillText(q, 60, 52 + (i - (rows.length - 1) / 2) * size * 1.15))
    c.font = '600 5.4px Barlow, sans-serif'
    c.fillText('ROBOTICS & CODING ACADEMY', 60, 22); c.fillText(o.by, 60, 92)
    c.fillRect(48, 82, 24, 0.9)
  }
  const face = (f: Face) => {
    const map = new T.CanvasTexture(sheet(f, 'colour')), roughnessMap = new T.CanvasTexture(sheet(f, 'shine'))
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = roughnessMap.anisotropy = 8
    return new T.MeshPhysicalMaterial({ map, roughnessMap, normalMap: relief(sheet(f, 'height')), normalScale: new T.Vector2(1.3, 1.3), roughness: 1, metalness: o.rare ? 0.75 : 0.9, clearcoat: 0.35, clearcoatRoughness: 0.2 })
  }
  const shape = new T.Shape(OCT.map(([x, y]) => new T.Vector2((x - 60) / 60, (60 - y) / 60)))
  const body = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 4 }).translate(0, 0, -0.05), new T.MeshStandardMaterial({ color: o.rare ? gold : '#c4c8cb', roughness: 0.2, metalness: 1 }))
  const flat = new T.ShapeGeometry(shape), p = flat.attributes.position, uv = flat.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 2 + 0.5, p.getY(i) / 2 + 0.5)
  const f = new T.Mesh(flat, face(front)), b = new T.Mesh(flat, face(back))
  f.position.z = 0.0865
  b.position.z = -0.0865
  b.rotation.y = Math.PI
  g.add(body, f, b)
  box.prepend(canvas)

  let ry = -9.6, rx = 0.5, vy = 13, vx = 0, down = false, lx = 0, ly = 0, lt = 0, raf = 0, last = performance.now(), idle = 0
  // Which face it comes to rest on: the front to begin with, then whichever is nearest once it has been thrown
  let side: number | null = 0
  const size = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }
  const draw = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!down) {
      idle += dt
      // Free turning with a little drag, then a soft pull so that it always rests with a face to you
      const rest = (side === null ? Math.round(ry / Math.PI) * Math.PI : Math.round((ry - side) / (Math.PI * 2)) * Math.PI * 2 + side) + Math.sin(idle * 0.7) * 0.22, pull = Math.max(0, 1 - Math.abs(vy) / 5)
      vy += ((rest - ry) * 16 * pull - vy * (0.9 + pull * 3.4)) * dt
      vx += ((Math.sin(idle * 0.53) * 0.1 - rx) * 22 - vx * 5) * dt
      ry += vy * dt; rx += vx * dt
    }
    g.rotation.set(rx, ry, 0)
    g.position.y = Math.sin(idle * 1.1) * 0.02
    // A lamp crosses the face now and then
    key.position.x = Math.sin(idle * 0.6 + 2) * 5
    r.render(scene, cam)
    raf = requestAnimationFrame(draw)
  }
  const on = (e: PointerEvent) => { down = true; side = null; lx = e.clientX; ly = e.clientY; lt = e.timeStamp; vy = vx = 0; canvas.setPointerCapture(e.pointerId) }
  const move = (e: PointerEvent) => {
    if (!down) return
    const k = 5.2 / box.clientHeight, dx = (e.clientX - lx) * k, dy = (e.clientY - ly) * k, dt = Math.max(0.004, (e.timeStamp - lt) / 1000)
    ry += dx; rx = Math.max(-1.2, Math.min(1.2, rx + dy))
    vy = vy * 0.6 + Math.max(-26, Math.min(26, dx / dt)) * 0.4; vx = dy / dt * 0.3
    lx = e.clientX; ly = e.clientY; lt = e.timeStamp
  }
  const off = (e: PointerEvent) => { if (down && e.timeStamp - lt > 90) vy = vx = 0; down = false }
  canvas.addEventListener('pointerdown', on); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', off); canvas.addEventListener('pointercancel', off)
  const ro = new ResizeObserver(size)
  ro.observe(box)
  size()
  raf = requestAnimationFrame(draw)
  return {
    turn: (by) => { side = Math.abs(Math.round(ry / Math.PI)) % 2 ? 0 : Math.PI; vy += by * 9 },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); canvas.remove(); env.dispose()
      for (const m of [f.material, b.material]) { m.map?.dispose(); m.normalMap?.dispose(); m.roughnessMap?.dispose(); m.dispose() }
      body.geometry.dispose(); body.material.dispose(); flat.dispose(); r.dispose(); r.forceContextLoss()
    },
  }
}

import * as T from 'three'
import { badge, drop, type Grade } from './badge.ts'
import { studio } from './skin.ts'

// A badge in the hand: the same object its picture was taken from, with its name engraved on the back. It is thrown with
// a finger, keeps turning and settles with a face to you.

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
export function medal(box: HTMLElement, o: { id: string; look: Grade; name: string; by: string }): MedalView {
  const canvas = document.createElement('canvas'), r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  canvas.setAttribute('aria-hidden', 'true')
  r.toneMapping = T.NeutralToneMapping
  r.setPixelRatio(Math.min(2, devicePixelRatio))
  r.shadowMap.enabled = true
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 20), env = studio(r), g = new T.Group(), body = badge(o.id, o.look)
  scene.environment = env
  scene.environmentIntensity = 0.95
  cam.position.z = 6.2
  const key = new T.DirectionalLight('#fff3dc', 2.4)
  key.position.set(-2, 3, 4)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.015
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6 })
  body.traverse((m) => { if (m instanceof T.Mesh) m.castShadow = m.receiveShadow = !(m.material as T.Material).transparent })
  scene.add(g, key)
  const back: Face = (c, w) => {
    c.fillStyle = w === 'height' ? '#999' : w === 'shine' ? '#5a5a5a' : ['#d8dcdf', '#f0bb4c', '#2f353c'][o.look - 1]; c.fillRect(0, 0, 120, 120)
    if (w !== 'height') for (let i = 0; i < 900; i++) { const y = Math.random() * 120, x = Math.random() * 120; c.strokeStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},.05)`; c.lineWidth = 0.3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 14 + Math.random() * 40, y); c.stroke() }
    c.strokeStyle = c.fillStyle = w === 'height' ? '#2a2a2a' : w === 'shine' ? '#aaa' : o.look === 3 ? '#fcbf1a' : '#2b3037'
    c.lineWidth = 1.2; c.beginPath(); c.arc(60, 60, 55, 0, 7); c.stroke()
    c.textAlign = 'center'; c.textBaseline = 'middle'
    const rows: string[] = []
    for (const q of o.name.toUpperCase().split(' ')) if (rows.length && `${rows[rows.length - 1]} ${q}`.length <= 12) rows[rows.length - 1] += ` ${q}`; else rows.push(q)
    const size = Math.min(12, 112 / Math.max(...rows.map((q) => q.length)))
    c.font = `700 ${size}px Goldman, Barlow, sans-serif`
    rows.forEach((q, i) => c.fillText(q, 60, 57 + (i - (rows.length - 1) / 2) * size * 1.15))
    c.font = '600 5px Barlow, sans-serif'
    c.fillText('ROBOTICS & CODING', 60, 24); c.fillText('ACADEMY', 60, 30); c.fillText(o.by, 60, 96)
    c.fillRect(48, 86, 24, 0.9)
  }
  const map = new T.CanvasTexture(sheet(back, 'colour')), roughnessMap = new T.CanvasTexture(sheet(back, 'shine')), normalMap = relief(sheet(back, 'height'))
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = roughnessMap.anisotropy = 8
  const b = new T.Mesh(new T.CircleGeometry(0.8, 64), new T.MeshPhysicalMaterial({ map, roughnessMap, normalMap, normalScale: new T.Vector2(1.3, 1.3), roughness: 1, metalness: 0.85, clearcoat: 0.35, clearcoatRoughness: 0.2 }))
  b.position.z = -0.166
  b.rotation.y = Math.PI
  g.add(body, b)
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
      map.dispose(); normalMap.dispose(); roughnessMap.dispose(); drop(g); r.dispose(); r.forceContextLoss()
    },
  }
}

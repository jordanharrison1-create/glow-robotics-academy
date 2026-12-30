import { flushSync } from 'react-dom'

// Movement for the whole site, in one place. Everything here does nothing when "Less movement" is on.
// It is all native browser work: no animation library to download.

export const moving = () => document.documentElement.dataset.motion !== 'off'

// ---------- page changes ----------
type Doc = Document & { startViewTransition?: (f: () => void) => { finished: Promise<void>; ready: Promise<void> } }
/** Steps in a module slide the way you are going. Other pages lift into place, and pictures travel with you. */
const place = (h: string) => { const m = /^(m\d+)-(\d+)$/.exec(h); return m ? { m: m[1], n: +m[2] } : null }
let from = typeof location === 'undefined' ? '' : location.hash.slice(1)
export function movePage(update: () => void) {
  const to = location.hash.slice(1), d = document as Doc, a = place(from), b = place(to)
  from = to
  if (!d.startViewTransition || !moving() || document.hidden || scrollY > innerHeight * 1.5) return update()
  d.documentElement.dataset.go = a && b && a.m === b.m ? (b.n > a.n ? 'next' : 'prev') : 'page'
  // A quick second tap cuts the first change short, which the browser reports as an error. It isn't one.
  const t = d.startViewTransition(() => flushSync(update))
  t.ready.catch(() => null)
  t.finished.catch(() => null)
}

// ---------- things arriving as you scroll, and light that follows the pointer ----------
/** Marks the page when text is much larger than usual, whether the browser or our own setting made it so. */
export function watchTextSize() {
  const probe = document.createElement('div'), root = document.documentElement
  probe.setAttribute('aria-hidden', 'true')
  probe.style.cssText = 'position:absolute;width:1rem;height:0;top:0;left:0;visibility:hidden;pointer-events:none'
  document.body.append(probe)
  new ResizeObserver(() => root.classList.toggle('big-text', probe.getBoundingClientRect().width >= 21)).observe(probe)
}
export function startMotion() {
  const seen = new IntersectionObserver((list) => {
    let i = 0
    for (const e of list) if (e.isIntersecting) { const el = e.target as HTMLElement; el.style.setProperty('--wait', `${Math.min(i++, 8) * 70}ms`); el.classList.add('in'); el.querySelectorAll<HTMLImageElement>('img[loading=lazy]').forEach((p) => (p.loading = 'eager')); seen.unobserve(el) }
  }, { rootMargin: '0px 0px -6% 0px' })
  const scan = (n: ParentNode) => n.querySelectorAll('[data-rise]:not(.in)').forEach((e) => seen.observe(e))
  scan(document)
  new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n instanceof HTMLElement) { if (n.matches('[data-rise]:not(.in)')) seen.observe(n); scan(n) } }).observe(document.getElementById('root')!, { childList: true, subtree: true })
  let hot: HTMLElement | null = null, raf = 0, x = 0, y = 0
  const LIT = '.ucard,.shot'
  const paint = () => {
    raf = 0
    if (!hot?.isConnected) return
    const r = hot.getBoundingClientRect(), px = (x - r.left) / r.width, py = (y - r.top) / r.height
    hot.style.setProperty('--mx', `${px * 100}%`)
    hot.style.setProperty('--my', `${py * 100}%`)
    hot.style.setProperty('--ry', `${(px - 0.5) * 4}deg`)
    hot.style.setProperty('--rx', `${(0.5 - py) * 4}deg`)
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !moving()) return
    const el = (e.target as Element).closest?.<HTMLElement>(LIT) ?? null
    if (el !== hot) { hot?.classList.remove('lit'); hot = el; el?.classList.add('lit') }
    x = e.clientX; y = e.clientY
    if (el && !raf) raf = requestAnimationFrame(paint)
  }, { passive: true })
  startRocking()
  // A button gives under the finger and springs back when it is let go
  addEventListener('pointerup', (e) => {
    const b = (e.target as Element).closest?.<HTMLElement>('.btn,.opt,.chip,.tabbar a,.seg button,.ib')
    if (b && moving() && !b.matches(':disabled')) b.animate([{ scale: '.955' }, { scale: '1.028' }, { scale: '.992' }, { scale: '1' }], { duration: 420, easing: 'cubic-bezier(.3,.6,.3,1)' })
  }, { passive: true })
}

// ---------- robots on their springs ----------
/** Fling the page and every robot on it leans with the throw, rocks and settles, as a machine on suspension would. */
function startRocking() {
  const shown = new Set<HTMLElement>(), WHO = '.shot > img, .u-pic .unit, .last .unit'
  const io = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) shown.add(e.target as HTMLElement); else { shown.delete(e.target as HTMLElement); (e.target as HTMLElement).style.rotate = '' } })
  const known = new WeakSet<Element>()
  let y = scrollY, v = 0, a = 0, va = 0, last = 0, raf = 0
  const step = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000) || 0.016
    last = now
    const nv = (scrollY - y) / dt
    y = scrollY
    const push = Math.max(-1, Math.min(1, (nv - v) / 2600))
    v = nv
    for (let left = dt; left > 1e-5; left -= 1 / 120) { const h = Math.min(left, 1 / 120); va += (push * 1300 - 210 * a - 6.5 * va) * h; a += va * h }
    a = Math.max(-5, Math.min(5, a))
    let i = 0
    for (const el of shown) if (el.isConnected) el.style.rotate = Math.abs(a) < 0.02 ? '' : `${(a * (i++ % 2 ? 0.8 : 1)).toFixed(2)}deg`; else shown.delete(el)
    if (Math.abs(a) > 0.02 || Math.abs(va) > 0.2 || Math.abs(v) > 4) raf = requestAnimationFrame(step)
    else { raf = 0; v = a = va = 0; for (const el of shown) el.style.rotate = '' }
  }
  addEventListener('scroll', () => {
    if (raf || !moving()) return
    document.querySelectorAll(WHO).forEach((e) => { if (!known.has(e)) { known.add(e); io.observe(e) } })
    last = performance.now()
    raf = requestAnimationFrame(step)
  }, { passive: true })
}

// ---------- celebrations ----------
const SHAPES = ['M-3 6 3-6', 'M-6 6 0-6M0 6 6-6', 'M-4-4H4V4H-4Z', 'M-5 0H5', 'M-3 6 3-6', 'M0-5V5M-5 0H5']
const COLOURS = ['#fcbf1a', '#22262d', '#8b9197', '#fcbf1a']
/** Sparks: bars and squares from the logo, thrown from a point on the screen. */
export function burst(x: number, y: number, n = 34, power = 1) {
  if (!moving()) return
  const c = document.createElement('canvas'), s = Math.min(2, devicePixelRatio)
  c.width = innerWidth * s; c.height = innerHeight * s
  c.setAttribute('aria-hidden', 'true')
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:90;pointer-events:none'
  document.body.append(c)
  const g = c.getContext('2d')
  if (!g) return c.remove()
  const paths = SHAPES.map((d) => new Path2D(d))
  const bits = Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.5, v = (300 + Math.random() * 460) * power; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6, vr: (Math.random() - 0.5) * 9, p: paths[i % 6], k: COLOURS[(i * 7) % 4], z: 0.9 + Math.random() * 0.9 } })
  const t0 = performance.now()
  let last = t0
  const f = (t: number) => {
    const dt = Math.min(0.04, (t - last) / 1000), age = (t - t0) / 1000
    last = t
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, c.width, c.height)
    g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round'
    g.globalAlpha = Math.max(0, Math.min(1, (1.9 - age) * 1.6))
    for (const b of bits) {
      b.vy += 900 * dt; b.vx *= 1 - 1.1 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt
      const q = b.z * s
      g.setTransform(Math.cos(b.r) * q, Math.sin(b.r) * q, -Math.sin(b.r) * q, Math.cos(b.r) * q, b.x * s, b.y * s)
      g.strokeStyle = b.k
      g.stroke(b.p)
    }
    if (age < 1.9) requestAnimationFrame(f)
    else c.remove()
  }
  requestAnimationFrame(f)
}
/** XP leaves the result and lands on the counter at the top. */
export function flyXp(n: number) {
  const to = document.querySelector('.lv .xp-n')?.getBoundingClientRect()
  if (!to || !moving()) return
  const from = (document.querySelector('.result .stars, .won, .opt.right, main .btn.main') ?? document.querySelector('main'))?.getBoundingClientRect()
  if (!from) return
  const e = document.createElement('b')
  e.className = 'xp-fly'
  e.textContent = `+${n}`
  e.setAttribute('aria-hidden', 'true')
  document.body.append(e)
  const x0 = from.left + from.width / 2, y0 = Math.min(innerHeight - 80, from.top), x1 = to.left + to.width / 2, y1 = to.top + to.height / 2
  e.animate([{ transform: `translate(${x0}px,${y0}px) scale(.4)`, opacity: 0 }, { transform: `translate(${x0}px,${y0 - 46}px) scale(1.5)`, opacity: 1, offset: 0.3 }, { transform: `translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) + 20}px) scale(1.2)`, opacity: 1, offset: 0.7 }, { transform: `translate(${x1}px,${y1}px) scale(.5)`, opacity: 0.2 }], { duration: 1150, delay: 350, fill: 'both', easing: 'cubic-bezier(.3,.7,.3,1)' }).finished.finally(() => e.remove())
}

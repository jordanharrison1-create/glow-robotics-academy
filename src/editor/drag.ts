import { useEffect, useRef, type RefObject } from 'react'
import type { Cursor } from './ops.ts'
import { moving } from '../ui/motion.ts'
import { settings } from '../store.ts'

// Dragging, for people who expect it. Tapping still does everything, so this only adds a shortcut.
// Mouse: press and move. Touch: hold a block for a moment, or pull a block up out of the tray.

export type Held = { kind: 'block'; id: string } | { kind: 'chip'; chip: string }
type Drop = (h: Held, to: Cursor | 'bin') => void
const HOLD = 230

export function useDrag(root: RefObject<HTMLDivElement | null>, on: boolean, drop: Drop) {
  const fn = useRef(drop)
  fn.current = drop
  useEffect(() => {
    const box = root.current
    if (!box || !on) return
    let held: Held | null = null, src: HTMLElement | null = null, fly: HTMLElement | null = null, hot: HTMLElement | null = null
    let sx = 0, sy = 0, dx = 0, dy = 0, x = 0, y = 0, timer = 0, raf = 0, pid = -1, last = 0, touch = false, bin = false
    const tray = () => box.querySelector<HTMLElement>('.palette')
    const scroller = () => box.closest<HTMLElement>('.lab-code')

    // Where the block is, how fast it goes and how far it swings: it hangs from the finger on a spring
    const at = { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0, k: 1, vk: 0 }
    const lift = () => {
      if (!src || fly || !held) return
      const r = src.getBoundingClientRect()
      dx = sx - r.left; dy = sy - r.top
      fly = src.cloneNode(true) as HTMLElement
      fly.classList.add('b-fly')
      fly.setAttribute('aria-hidden', 'true')
      fly.querySelectorAll('[data-b]').forEach((e) => e.removeAttribute('data-b'))
      fly.style.width = `${r.width}px`
      document.body.append(fly)
      if (held.kind === 'block') src.classList.add('lifted')
      box.classList.add('dragging')
      Object.assign(at, { x: r.left, y: r.top, vx: 0, vy: 0, a: 0, va: 0, k: 1, vk: 1.6 })
      fly.style.transformOrigin = `${dx}px ${dy}px`
      last = performance.now()
      if (touch && settings.get().buzz) navigator.vibrate?.(8)
      raf = requestAnimationFrame(follow)
    }
    const aim = () => {
      const t = tray()?.getBoundingClientRect()
      bin = !!t && y > t.top
      box.classList.toggle('to-bin', bin && held?.kind === 'block')
      let best: HTMLElement | null = null, near = 1e9
      if (!bin) for (const d of box.querySelectorAll<HTMLElement>('.drop')) {
        if (held?.kind === 'block' && src!.contains(d)) continue
        const r = d.getBoundingClientRect(), far = Math.abs(r.top - (y - dy)) + Math.max(0, Math.abs(r.left - (x - dx)) - 6) * 0.3
        if (far < near) { near = far; best = d }
      }
      if (best === hot) return
      hot?.classList.remove('hot')
      best?.classList.add('hot')
      hot = best
    }
    const follow = () => {
      if (!fly) return
      const s = scroller(), t = tray()?.getBoundingClientRect()
      if (s) {
        const r = s.getBoundingClientRect(), low = (t?.top ?? r.bottom) - 34
        if (y < r.top + 54) s.scrollTop -= 7
        else if (y > low && !bin) s.scrollTop += 7
      }
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000), tx = x - dx, ty = y - dy
      last = now
      if (moving()) for (let left = dt; left > 1e-5; left -= 1 / 240) {
        const h = Math.min(left, 1 / 240)
        at.vx += ((tx - at.x) * 1500 - at.vx * 62) * h; at.vy += ((ty - at.y) * 1500 - at.vy * 62) * h
        at.x += at.vx * h; at.y += at.vy * h
        // Pulled sideways it trails behind like something with weight, and swings when it stops
        at.va += ((Math.max(-14, Math.min(14, at.vx * 0.011)) - 1.2 - at.a) * 190 - at.va * 11) * h; at.a += at.va * h
        at.vk += (((bin ? 0.86 : 1.05) - at.k) * 420 - at.vk * 20) * h; at.k += at.vk * h
      } else Object.assign(at, { x: tx, y: ty, a: -1.6, k: 1.03 })
      fly.style.transform = `translate(${at.x}px, ${at.y}px) rotate(${at.a}deg) scale(${at.k})`
      aim()
      raf = requestAnimationFrame(follow)
    }
    const end = (ok: boolean) => {
      clearTimeout(timer); cancelAnimationFrame(raf)
      if (fly) {
        const to = hot?.dataset.c, h = held!
        const free = fly, mine = src
        src?.classList.remove('lifted'); hot?.classList.remove('hot'); box.classList.remove('dragging', 'to-bin')
        // The browser still sends a click after a drag. It must not count as a tap.
        const eat = (e: Event) => { e.stopPropagation(); e.preventDefault() }
        addEventListener('click', eat, { capture: true, once: true })
        setTimeout(() => removeEventListener('click', eat, true), 60)
        // It flies into the gap it was dropped in, drops into the tray, or goes back where it came from
        const go = !moving() ? null : ok && bin ? { t: `translate(${at.x}px, ${at.y + 150}px) rotate(${at.a + 24}deg) scale(.3)`, o: 0, ms: 240, e: 'cubic-bezier(.5,0,.9,.5)' } : ok && hot ? { t: `translate(${hot.getBoundingClientRect().left}px, ${hot.getBoundingClientRect().top}px)`, o: 0, ms: 130, e: 'ease-out' } : mine?.isConnected ? { t: `translate(${mine.getBoundingClientRect().left}px, ${mine.getBoundingClientRect().top}px)`, o: 0.4, ms: 260, e: 'cubic-bezier(.2,.9,.3,1.2)' } : null
        if (go) free.animate([{ transform: free.style.transform, opacity: 1 }, { transform: go.t, opacity: go.o }], { duration: go.ms, easing: go.e, fill: 'forwards' }).finished.finally(() => free.remove()); else free.remove()
        if (ok && to && !bin && moving()) thump(box)
        if (ok && bin) { if (h.kind === 'block') fn.current(h, 'bin') } else if (ok && to) fn.current(h, JSON.parse(to) as Cursor)
      }
      held = src = fly = hot = null; pid = -1; bin = false
    }
    const down = (e: PointerEvent) => {
      if (e.button || held) return
      const t = e.target as HTMLElement, chip = t.closest<HTMLElement>('[data-chip]'), main = t.closest<HTMLElement>('.b-main')
      const wrap = main?.closest<HTMLElement>('.b-wrap'), id = main?.closest<HTMLElement>('[data-b]')?.dataset.b
      if (chip) { held = { kind: 'chip', chip: chip.dataset.chip! }; src = chip } else if (wrap && id) { held = { kind: 'block', id }; src = wrap } else return
      sx = x = e.clientX; sy = y = e.clientY; pid = e.pointerId; touch = e.pointerType !== 'mouse'
      if (touch && !chip) timer = window.setTimeout(lift, HOLD)
    }
    const moved = (e: PointerEvent) => {
      if (e.pointerId !== pid || !held) return
      x = e.clientX; y = e.clientY
      if (fly) return
      const mx = Math.abs(x - sx), my = Math.abs(y - sy)
      if (held.kind === 'chip') { if (touch ? sy - y > 9 && my > mx : mx + my > 6) lift(); else if (touch && mx > 12) end(false) }
      else if (!touch) { if (mx + my > 6) lift() }
      else if (mx + my > 10) end(false) // that was a scroll
    }
    const up = (e: PointerEvent) => { if (e.pointerId === pid) end(true) }
    const lost = (e: PointerEvent) => { if (e.pointerId === pid) end(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && fly) end(false) }
    const still = (e: TouchEvent) => { if (fly && e.cancelable) e.preventDefault() }
    const menu = (e: Event) => { if (held && touch) e.preventDefault() }
    box.addEventListener('pointerdown', down)
    box.addEventListener('touchmove', still, { passive: false })
    box.addEventListener('contextmenu', menu)
    addEventListener('pointermove', moved); addEventListener('pointerup', up); addEventListener('pointercancel', lost); addEventListener('keydown', esc)
    return () => {
      end(false)
      box.removeEventListener('pointerdown', down); box.removeEventListener('touchmove', still); box.removeEventListener('contextmenu', menu)
      removeEventListener('pointermove', moved); removeEventListener('pointerup', up); removeEventListener('pointercancel', lost); removeEventListener('keydown', esc)
    }
  }, [on, root])
}

/** The list takes the knock when a block lands: the ones nearest give way most, and spring back. */
function thump(box: HTMLElement) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const all = [...box.querySelectorAll<HTMLElement>('.b-list .b-main')], now = all.findIndex((e) => e.closest('.b-wrap')?.matches('.sel, .on')), mid = now < 0 ? all.length - 1 : now
    all.forEach((e, i) => { const d = i - mid, k = 7 / (1 + Math.abs(d)); if (Math.abs(d) < 6) e.animate([{ translate: '0 0' }, { translate: d ? `0 ${Math.sign(d) * k}px` : '0 0', scale: d ? '1' : '1.03 .94' }, { translate: `0 ${-Math.sign(d) * k * 0.35}px`, scale: d ? '1' : '.99 1.02' }, { translate: '0 0', scale: '1' }], { duration: 380, delay: Math.abs(d) * 22, easing: 'cubic-bezier(.3,.7,.3,1)' }) })
  }))
}

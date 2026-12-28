import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Bot } from '../lab/SiteMap.tsx'
import { moving } from './motion.ts'

/** The twelve weeks as a route. A small robot drives it as the page scrolls, and each week lights up as it passes. */
export function Route({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), path = useRef<SVGPathElement>(null), done = useRef<SVGPathElement>(null), bot = useRef<SVGGElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0, d: '' })
  useEffect(() => {
    const el = box.current!
    const cards = () => [...el.querySelectorAll<HTMLElement>('.wk')]
    const measure = () => {
      const o = el.getBoundingClientRect()
      const pts = cards().map((c) => { const r = c.getBoundingClientRect(); return { x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2, gap: c.closest('li')!.getBoundingClientRect().top - o.top - 17 } })
      // Along each row, then round the end and back along the next, like a mower
      const rows: (typeof pts)[] = []
      for (const p of pts) { const r = rows[rows.length - 1]; if (r && Math.abs(r[0].y - p.y) < 20) r.push(p); else rows.push([p]) }
      let d = ''
      rows.forEach((r, i) => { const last = r[r.length - 1], next = rows[i + 1]?.[0]; d += i ? '' : `M${r[0].x} ${r[0].y}`; if (r.length > 1) d += `L${last.x} ${last.y}`; if (next) { const mid = next.gap; d += r.length > 1 ? `L${o.width - 14} ${last.y}L${o.width - 14} ${mid}L${next.x} ${mid}L${next.x} ${next.y}` : `L${next.x} ${next.y}` } })
      setSize({ w: o.width, h: o.height, d })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const el = box.current!, p = path.current, on = [...el.querySelectorAll<HTMLElement>('li')]
    if (!p || !size.d) return
    if (!moving()) { on.forEach((c) => c.classList.add('passed')); return }
    const len = p.getTotalLength(), o = el.getBoundingClientRect()
    // How far along the route each week sits
    const at = on.map((c) => { const r = c.querySelector('.wk')!.getBoundingClientRect(), x = r.left - o.left + r.width / 2, y = r.top - o.top + r.height / 2; let best = 0, bd = 1e9; for (let l = 0; l <= len; l += 8) { const q = p.getPointAtLength(l), k = Math.hypot(q.x - x, q.y - y); if (k < bd) { bd = k; best = l } } return best })
    let raf = 0, cur = -1
    const f = () => {
      raf = 0
      const r = el.getBoundingClientRect(), want = Math.max(0, Math.min(1, (innerHeight * 0.82 - r.top) / (r.height + innerHeight * 0.22))) * len
      cur = cur < 0 ? want : cur + (want - cur) * 0.14
      const a = p.getPointAtLength(cur), b = p.getPointAtLength(Math.min(len, cur + 2)), c = p.getPointAtLength(Math.max(0, cur - 2))
      bot.current?.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${(Math.atan2(b.y - c.y, b.x - c.x) * 180) / Math.PI + 90}) scale(2)`)
      done.current?.setAttribute('stroke-dasharray', `${cur} ${len + 10}`)
      on.forEach((c2, i) => c2.classList.toggle('passed', at[i] <= cur + 6))
      if (Math.abs(want - cur) > 0.6) raf = requestAnimationFrame(f)
    }
    const go = () => { if (!raf) raf = requestAnimationFrame(f) }
    addEventListener('scroll', go, { passive: true })
    go()
    return () => { removeEventListener('scroll', go); cancelAnimationFrame(raf) }
  }, [size])
  return (
    <div className="route" ref={box}>
      {children}
      <svg width={size.w} height={size.h} aria-hidden="true"><path ref={path} d={size.d} className="r-base" /><path ref={done} d={size.d} className="r-done" /><g ref={bot} className="r-bot"><Bot /></g></svg>
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { moving } from './motion.ts'

/** A number that runs up to its new value. */
export function CountUp({ to, ms = 900, start = to }: { to: number; ms?: number; start?: number }) {
  const [v, setV] = useState(() => (moving() ? start : to))
  const now = useRef(v)
  useEffect(() => {
    const a = now.current
    if (a === to) return
    const set = (n: number) => { now.current = n; setV(n) }
    if (!moving()) return set(to)
    let raf = 0
    const t0 = performance.now()
    const f = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); set(Math.round(a + (to - a) * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(f) }
    raf = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return <>{v}</>
}

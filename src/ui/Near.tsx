import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'

/** Loads its content only when it is about to be seen. */
export function Near({ children, height }: { children: ReactNode; height: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setOn(true); o.disconnect() } }, { rootMargin: '300px' })
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [])
  return <div ref={ref} style={{ minHeight: on ? undefined : height }}>{on && <Suspense fallback={<div style={{ height }} />}>{children}</Suspense>}</div>
}

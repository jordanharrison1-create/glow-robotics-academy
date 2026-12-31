import { useCallback, useRef, useState } from 'react'
import { toast } from '../store.ts'

// Tablets short of memory can take the 3D picture away. It is started again, and if that keeps
// happening the page falls back to its flat view. Programs and runs live outside the picture, so nothing is lost.

/** Calls back once when the browser takes this canvas's 3D away. */
export function onLost(c: HTMLCanvasElement, f: () => void) {
  c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (c.isConnected) f() }, { once: true })
}
/** `n` goes in the list of things that rebuild the picture. `watch` goes on every new canvas. */
export function useRevive(giveUp: () => void) {
  const [n, setN] = useState(0), [away, setAway] = useState(false), times = useRef<number[]>([]), end = useRef(giveUp)
  end.current = giveUp
  const watch = useCallback((c: HTMLCanvasElement, hit?: () => void) => onLost(c, () => {
    const t = Date.now()
    times.current = [...times.current.filter((x) => t - x < 120_000), t]
    hit?.()
    if (times.current.length > 2) { toast('Showing the flat view', 'This device ran out of room for 3D. Your work is safe'); end.current(); return }
    setAway(true)
    // A page in the background is not given a new one, so wait until it is back in front
    const back = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', back); setTimeout(() => { setAway(false); setN((x) => x + 1) }, 700) }
    document.addEventListener('visibilitychange', back)
    back()
  }), [])
  return { n, away, watch }
}

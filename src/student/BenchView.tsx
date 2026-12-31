import { useEffect, useRef, useState } from 'react'
import type { PartId } from '../../content/modules.ts'
import { FINISHES } from '../../content/game.ts'
import { levelNow, settings, useProgress } from '../store.ts'
import type { Bench } from '../three/bench.ts'
import { asset } from '../ui/ui.tsx'
import { useRevive } from '../ui/lost.ts'

export function BenchView({ parts, added, test = null }: { parts?: PartId[]; added?: PartId; test?: PartId | null }) {
  const box = useRef<HTMLDivElement>(null)
  const bench = useRef<Bench | null>(null)
  const [fail, setFail] = useState(false)
  const [ready, setReady] = useState(false)
  const look = useProgress((p) => p.look)
  const hex = FINISHES.find((f) => f.id === look.finish)?.hex ?? '#d8382c'
  const { n, watch } = useRevive(() => setFail(true))
  useEffect(() => {
    if (fail) return
    let dead = false
    const c = document.createElement('canvas')
    c.setAttribute('aria-hidden', 'true')
    Promise.all([import('../three/bench.ts'), import('../three/world.ts')]).then(([m, w]) => {
      if (dead || !box.current) return
      if (!w.webglWorks()) return setFail(true)
      box.current!.append(c)
      watch(c)
      try { bench.current = new m.Bench(c, levelNow(w.guessLevel) !== 'high', !settings.get().motion, hex, look.part); setReady(true) } catch { setFail(true) }
    }, () => setFail(true))
    return () => { dead = true; bench.current?.dispose(); bench.current = null; c.remove(); setReady(false) }
  }, [n, watch, fail]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => bench.current?.show(parts ?? ['hub', 'motors', 'wheels', 'caster', 'distance', 'colour', 'bumper'], added), [parts, added, ready])
  useEffect(() => bench.current?.test(test), [test, ready])
  useEffect(() => bench.current?.look(hex, look.part), [hex, look.part, ready])
  return <div className="stage bench" ref={box}>{fail && <img src={asset('art/m1.webp')} alt="The finished robot" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}</div>
}

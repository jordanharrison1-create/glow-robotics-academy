import { useRef } from 'react'
import type { RobotKind } from '../../../engine/types.ts'
import { Icon } from '../../ui/icons.tsx'
import type { Controls } from './controls.ts'

const R = 54

/** The stick appears wherever the left thumb lands, so nobody has to look for it. */
export function Pad({ c, kind }: { c: Controls; kind: RobotKind }) {
  const box = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null), knob = useRef<HTMLElement>(null)
  const from = useRef<{ id: number; x: number; y: number } | null>(null)
  const set = (dx: number, dy: number) => {
    const l = Math.hypot(dx, dy), k = l > R ? R / l : 1
    c.pad = { x: (dx * k) / R, y: (dy * k) / R }
    if (knob.current) knob.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`
  }
  const end = () => { from.current = null; set(0, 0); ring.current?.classList.remove('on'); if (ring.current) ring.current.style.left = ring.current.style.top = '' }
  const hold = (k: string) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); c.used = 'touch'; c.touch.add(k); e.currentTarget.classList.add('on') },
    onPointerUp: (e: React.PointerEvent) => { c.touch.delete(k); e.currentTarget.classList.remove('on') },
    onPointerCancel: (e: React.PointerEvent) => { c.touch.delete(k); e.currentTarget.classList.remove('on') },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })
  const btns: [string, string, string][] = kind === 'drone' ? [['up', 'Up', 'up'], ['down', 'Down', 'down']]
    : kind === 'dog' ? [['main', 'Climb', 'up'], ['second', 'Crouch', 'down']]
    : kind === 'arm' ? [['up', 'Up', 'up'], ['down', 'Down', 'down'], ['main', 'Grab', 'hand']]
    : kind === 'worker' || kind === 'humanoid' ? [['main', 'Grab', 'hand']] : []
  return (
    <div className="pad">
      <div className="pad-l" ref={box} onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (from.current) return
          e.preventDefault()
          e.currentTarget.setPointerCapture(e.pointerId)
          const b = box.current!.getBoundingClientRect(), r = ring.current!
          from.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
          r.style.left = `${e.clientX - b.left}px`
          r.style.top = `${e.clientY - b.top}px`
          r.classList.add('on')
          c.used = 'touch'
        }}
        onPointerMove={(e) => { const f = from.current; if (f?.id === e.pointerId) set(e.clientX - f.x, e.clientY - f.y) }}
        onPointerUp={end} onPointerCancel={end}>
        <div className="ring" ref={ring}><i ref={knob} /></div>
      </div>
      {btns.length > 0 && <div className="pad-r">{btns.map(([k, n, i]) => <button key={k} className={k === 'main' && kind !== 'dog' ? 'main' : ''} {...hold(k)}><Icon id={i} size={24} />{n}</button>)}</div>}
    </div>
  )
}

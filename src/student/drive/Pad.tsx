import { useRef } from 'react'
import { POWER } from '../../../engine/sim.ts'
import type { RobotKind } from '../../../engine/types.ts'
import { settings } from '../../store.ts'
import { Icon } from '../../ui/icons.tsx'
import { cx } from '../../ui/ui.tsx'
import { buttonsFor, type Button, type Controls } from './controls.ts'

const R = 50

/** The sticks appear wherever a thumb lands, so nobody has to look for them. If the thumb runs on, the stick follows it. */
function Thumb({ c, which, label, far }: { c: Controls; which: 'pad' | 'pad2'; label: string; /** For the person across the table: on a tall screen their end is drawn upside down. */ far?: boolean }) {
  const box = useRef<HTMLDivElement>(null), ring = useRef<HTMLDivElement>(null), knob = useRef<HTMLElement>(null)
  const from = useRef<{ id: number; x: number; y: number } | null>(null), edge = useRef(false)
  const turned = () => !!far && matchMedia('(orientation: portrait)').matches
  const set = (dx: number, dy: number) => {
    const l = Math.hypot(dx, dy), k = l > R ? R / l : 1
    c[which] = { x: (dx * k) / R, y: (dy * k) / R }
    // A light tap when the stick reaches the end of its travel, so full speed can be felt
    if (l >= R !== edge.current) { edge.current = l >= R; if (edge.current) c.buzz(6) }
    if (knob.current) { const q = turned() ? -k : k; knob.current.style.transform = `translate(${dx * q}px, ${dy * q}px)` }
  }
  const place = (x: number, y: number) => { const b = box.current!.getBoundingClientRect(), r = ring.current!, t = turned(); r.style.left = `${t ? b.right - x : x - b.left}px`; r.style.top = `${t ? b.bottom - y : y - b.top}px` }
  const end = (e: React.PointerEvent) => { if (from.current?.id !== e.pointerId) return; from.current = null; set(0, 0); ring.current?.classList.remove('on'); if (ring.current) ring.current.style.left = ring.current.style.top = '' }
  return (
    <div className={`pad-z ${which}`} ref={box} onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (from.current) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        from.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
        place(e.clientX, e.clientY)
        ring.current!.classList.add('on')
        c.used = 'touch'
      }}
      onPointerMove={(e) => {
        const f = from.current
        if (f?.id !== e.pointerId) return
        const dx = e.clientX - f.x, dy = e.clientY - f.y, l = Math.hypot(dx, dy)
        if (l > R * 1.35) { const k = 1 - (R * 1.35) / l; f.x += dx * k; f.y += dy * k; place(f.x, f.y) }
        set(e.clientX - f.x, e.clientY - f.y)
      }}
      onPointerUp={end} onPointerCancel={end}>
      <div className="ring" ref={ring}><i ref={knob} /><small>{label}</small></div>
    </div>
  )
}

/** Two people, one screen. Each has an end of it: left and right when it is wide, bottom and top when it is tall. */
export function DuoPad({ pads, buttons }: { pads: [Controls, Controls]; buttons: Button[] }) {
  return (
    <div className="pad duo-pad">
      {pads.map((c, i) => (
        <div key={i} className={`seat s${i}`}>
          <Thumb c={c} which="pad" label={`Player ${i + 1}`} far={i === 1} />
          <div className={cx('seat-b', `n${buttons.length}`)}>{buttons.map((b) => (
            <button key={b.id} className={b.id === 'boost' ? 'own' : 'main'} tabIndex={-1} onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); c.used = 'touch'; c.touch.add(b.id); c.buzz(12); e.currentTarget.classList.add('on') }}
              onPointerUp={(e) => { c.touch.delete(b.id); e.currentTarget.classList.remove('on') }}
              onPointerCancel={(e) => { c.touch.delete(b.id); e.currentTarget.classList.remove('on') }}><Icon id={b.icon} size={24} fill={b.icon === 'bolt'} /><span>{b.name}</span></button>
          ))}</div>
        </div>
      ))}
    </div>
  )
}

export function Pad({ c, kind, look, buttons }: { c: Controls; kind: RobotKind; /** Other buttons than the robot's own. */ buttons?: Button[]; look: (dx: number, dy: number, held: boolean) => void }) {
  const s = settings.use((x) => x), two = s.sticks === 'two', drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const hold = (k: string) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); c.used = 'touch'; c.touch.add(k); c.buzz(12); e.currentTarget.classList.add('on') },
    onPointerUp: (e: React.PointerEvent) => { c.touch.delete(k); e.currentTarget.classList.remove('on') },
    onPointerCancel: (e: React.PointerEvent) => { c.touch.delete(k); e.currentTarget.classList.remove('on') },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  })
  const btns = buttons ?? buttonsFor(kind, two, POWER[kind].name)
  return (
    <div className={cx('pad', two && 'two', s.thumb === 'right' && 'flip')}>
      {/* Anywhere that is not a stick or a button turns the camera while it is held */}
      <div className="pad-look" onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => { if (drag.current) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; look(0, 0, true) }}
        onPointerMove={(e) => { const d = drag.current; if (d?.id !== e.pointerId) return; look(e.clientX - d.x, e.clientY - d.y, true); d.x = e.clientX; d.y = e.clientY }}
        onPointerUp={(e) => { if (drag.current?.id === e.pointerId) { drag.current = null; look(0, 0, false) } }}
        onPointerCancel={(e) => { if (drag.current?.id === e.pointerId) { drag.current = null; look(0, 0, false) } }} />
      <Thumb c={c} which="pad" label={two ? (kind === 'drone' ? 'Height and turn' : kind === 'arm' ? 'Lift and turn' : 'Steer') : 'Drive'} />
      {two && <Thumb c={c} which="pad2" label={kind === 'arm' ? 'Reach' : 'Go'} />}
      <div className={cx('pad-r', `n${btns.length}`)}>{btns.map((b, i) => <button key={b.id} data-b={kind === 'dog' ? b.name.toLowerCase() : undefined} className={cx(!i && 'main', b.id === 'boost' && 'own')} tabIndex={-1} {...hold(b.id)}><Icon id={b.icon} size={i ? 22 : 28} fill={b.icon === 'bolt'} /><span>{b.name}</span></button>)}</div>
    </div>
  )
}

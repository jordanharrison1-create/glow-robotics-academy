import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Course as CourseT } from '../../content/drive.ts'
import { markAt, tape, type Leg, type Spot } from '../../engine/drive.ts'
import { robotOf, type RobotKind, type Site } from '../../engine/types.ts'
import { Pad } from '../student/drive/Pad.tsx'
import { useDrive } from '../student/drive/useDrive.ts'
import type { CameraMode, World } from '../three/world.ts'
import { Icon } from '../ui/icons.tsx'
import { tick, wakeSound } from '../ui/sound.ts'
import { cx } from '../ui/ui.tsx'
import { Stage, type Course } from './Stage.tsx'

// Scouting: drive round the site by hand with a measuring tape before writing the program, the way an
// installer walks a new warehouse. It measures. Turning the numbers into code is still the student's job.

const NONE: never[] = []
/** A note in words, so it has to be read and thought about before it becomes blocks. */
export function noteOf(kind: RobotKind, l: Leg) {
  const parts = [Math.abs(l.turn) > 1 ? `turn ${l.turn > 0 ? 'right' : 'left'} ${Math.abs(l.turn)}°` : '', l.cm ? (kind === 'arm' ? `reach ${l.cm > 0 ? 'out' : 'in'} ${Math.abs(l.cm)} cm` : `${l.cm} cm`) : '', Math.abs(l.up) > 1 ? `${l.up > 0 ? 'up' : 'down'} ${Math.abs(l.up)} cm` : ''].filter(Boolean)
  return parts.join(', ')
}
const CAMS: [CameraMode, string][] = [['chase', 'behind the robot'], ['site', 'whole site'], ['eye', 'what the robot sees']]

export function Scout({ site, title, task, notes, onNotes, onClose }: { site: Site; title: string; task: string; notes: string[]; onNotes: (n: string[]) => void; onClose: () => void }) {
  const kind = robotOf(site)
  const track = useMemo(() => ({ site, gates: NONE, max: 3600, free: true, kind, key: 'scout', name: title, line: '', how: '', times: [1, 1, 1] }) as CourseT, [site, kind, title])
  const [cam, setCam] = useState(kind === 'arm' ? 1 : 0)
  const [lost, setLost] = useState('')
  const from = useRef<Spot>({ x: site.start.x, y: site.start.y, z: 0, h: site.start.h, reach: 0 })
  const startRef = useRef<() => void>(() => {})
  const onOver = useCallback((d: { over: string | null }) => { setLost(d.over === 'wet' ? 'Into the water. Back to the start.' : 'Off the site. Back to the start.'); setTimeout(() => startRef.current(), 900) }, [])
  const { run, phase, start, controls, drive } = useDrive(track, { quick: true, rules: NONE, rival: null, onOver })
  const begin = useCallback(() => { start(); const s = drive.current.sim; from.current = { x: s.x, y: s.y, z: s.z, h: s.h, reach: s.reach } }, [start, drive])
  startRef.current = begin
  useEffect(() => { wakeSound(); begin() }, [begin])
  useEffect(() => { if (!lost) return; const t = setTimeout(() => setLost(''), 2600); return () => clearTimeout(t) }, [lost])
  const [used, setUsed] = useState(controls.used)
  useEffect(() => { const t = setInterval(() => setUsed(controls.used), 400); return () => clearInterval(t) }, [controls])

  const box = useRef<HTMLDivElement>(null), world = useRef<World | null>(null), held = useRef(false)
  const here = (): Spot => { const s = drive.current.sim; return { x: s.x, y: s.y, z: s.z, h: s.h, reach: s.reach } }
  const mark = () => {
    const l = tape(kind, from.current, here()), t = noteOf(kind, l)
    if (!t) return
    from.current = markAt(kind, from.current, here())
    tick()
    controls.buzz(20)
    onNotes([...notes, t].slice(-8))
  }
  const markRef = useRef(mark)
  markRef.current = mark
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Enter' && !/BUTTON|A/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); markRef.current() } else if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose() } }
    addEventListener('keydown', k, true)
    box.current?.focus({ preventScroll: true })
    return () => removeEventListener('keydown', k, true)
  }, [onClose])
  const look = useCallback((dx: number, dy: number, on: boolean) => { held.current = on; if (dx || dy) world.current?.orbit(-dx * 0.008, dy * 0.005) }, [])
  const last = useRef(0)
  // The task steps aside once it has been read
  const [told, setTold] = useState(false)
  useEffect(() => { const t = setTimeout(() => setTold(true), 7000); return () => clearTimeout(t) }, [])
  const course = useMemo<Course>(() => ({
    gates: [], next: () => 0,
    frame: (w) => {
      const now = performance.now(), dt = Math.min(0.1, (now - last.current) / 1000)
      last.current = now
      world.current = w
      if (w) { if (controls.look.x || controls.look.y) w.orbit(-controls.look.x * dt * 2.6, controls.look.y * dt * 1.4); else if (!held.current && w.turnedBy) { const k = Math.exp(-dt * 3.2); w.view.yaw = (((w.view.yaw + Math.PI) % (2 * Math.PI)) - Math.PI) * k; w.view.pitch *= k } }
      const l = tape(kind, from.current, here()), put = (k: string, v: string) => { const e = box.current?.querySelector(`[data-k="${k}"]`); if (e && e.textContent !== v) e.textContent = v }
      put('turn', Math.abs(l.turn) < 2 ? '0°' : `${Math.abs(l.turn)}° ${l.turn > 0 ? 'right' : 'left'}`)
      put('cm', `${l.cm} cm`)
      put('up', `${l.up} cm`)
      const d = drive.current.sim.distance
      put('gap', d > 190 ? 'clear' : `${Math.round(d)} cm`)
    },
  }), [kind, controls, drive]) // eslint-disable-line react-hooks/exhaustive-deps

  return createPortal(
    <div className={cx('scout drive', `ph-${phase}`, used === 'touch' && 'touch')} ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Scout the site: ${title}`}>
      <Stage run={run} title={title} bare camera={CAMS[cam][0]} course={course} />
      <div className="tape" role="group" aria-label="Measuring tape">
        <div><small>Turn</small><b className="mono" data-k="turn">0°</b></div>
        <div><small>{kind === 'arm' ? 'Reach' : 'Tape'}</small><b className="mono" data-k="cm">0 cm</b></div>
        {kind === 'arm' || kind === 'drone' ? <div><small>Up</small><b className="mono" data-k="up">0 cm</b></div> : <div><small>Ahead</small><b className="mono" data-k="gap">--</b></div>}
      </div>
      <div className="scout-notes" aria-live="polite">{lost ? <p>{lost}</p> : notes.length ? <ol>{notes.map((t, i) => <li key={i}>{t}</li>)}</ol> : <p>{told ? 'Drive to a corner, then press Mark to note the turn and the distance.' : task}</p>}</div>
      <div className="stage-tools">
        <button onClick={onClose} aria-label="Back to the program"><Icon id="x" /></button>
        <button onClick={() => setCam((cam + 1) % CAMS.length)} aria-label={`Camera: ${CAMS[cam][1]}. Tap to change.`}><Icon id="camera" /></button>
        <button onClick={begin} aria-label="Back to the start"><Icon id="undo" /></button>
      </div>
      <Pad c={controls} kind={kind} look={look} />
      <button className="mark" onClick={mark}><Icon id="flag" size={20} />Mark{used === 'keys' && <kbd>Enter</kbd>}</button>
    </div>, document.body)
}

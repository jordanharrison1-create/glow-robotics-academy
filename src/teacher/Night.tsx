import { useEffect, useState } from 'react'
import { litRooms, ROOMS } from '../../content/team.ts'
import { Building } from '../student/Team.tsx'
import { ls } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { chime, win } from '../ui/sound.ts'
import { cx } from '../ui/ui.tsx'
import { useClass } from './data.ts'

// The board for Rescue night: one building for the whole class, and a clock. No names, only rooms.

const LONG = 30 * 6e4
const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

export function NightBoard() {
  const { cls, pupils, demo, reload } = useClass(), key = `glow-night:${cls?.id ?? ''}`, [from, setFrom] = useState(0), [now, setNow] = useState(Date.now())
  useEffect(() => setFrom(+(ls.get(key) ?? 0)), [key])
  const on = from > 0, left = LONG - (now - from), over = on && left <= 0
  useEffect(() => { if (!on) return; const t = setInterval(() => setNow(Date.now()), 1000), r = setInterval(() => { if (!demo) reload() }, 6000); return () => { clearInterval(t); clearInterval(r) } }, [on, demo, reload])
  const rooms = !on ? [] : demo ? ROOMS.map((r, i) => ({ id: r.id, n: now - from > (1 + ((i * 5) % 12)) * 5000 ? 1 + (i % 3) : 0 })) : litRooms((pupils ?? []).map((s) => s.p.done), from)
  const lit = new Set(rooms.filter((r) => r.n > 0).map((r) => r.id)), n = lit.size
  useEffect(() => { if (n === 12) win(); else if (n) chime() }, [n])
  const start = () => { const t = Date.now(); ls.set(key, String(t)); setFrom(t); setNow(t) }
  return (
    <div className={cx('wrap night night-board', n === 12 && 'all')}>
      <a className="btn ghost sm" href="#teacher-extra-night"><Icon id="back" size={16} />The plan</a>
      <header className="row spread"><div><p className="kick mono">{cls?.name ?? 'Your class'}</p><h1>Rescue night</h1></div>
        {on ? <div className="nb-clock"><small className="mono">{n === 12 ? 'Every light is on' : over ? 'Time' : 'Left'}</small><b className="mono" role="timer">{clock(left)}</b><button className="btn sm" onClick={() => { ls.set(key, '0'); setFrom(0) }}>End the night</button></div> : <button className="btn main" onClick={start}><Icon id="play" size={18} />Cut the power</button>}</header>
      <Building lit={on ? lit : new Set(ROOMS.map((r) => r.id))} note={(id) => { const r = rooms.find((x) => x.id === id); return !on ? 'Power on' : r?.n ? `Solved by ${r.n}` : 'Dark' }} />
      <p className="nb-count" role="status">{!on ? <>Students open <b>Play</b>, then <b>Rescue night</b>. You have 30 minutes from the moment you cut the power. Rooms solved before tonight don't count.</> : <><b>{n} of 12</b> rooms have their lights back.{demo && ' This is the sample class, so the lights come on by themselves.'}</>}</p>
    </div>
  )
}

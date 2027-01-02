import { useCallback, useEffect, useState } from 'react'
import { addWeeks, BLOCK, type CrewsDesk } from '../../content/crews.ts'
import { leagueMission, SMALL, weekOf } from '../../content/daily.ts'
import type { LeagueDesk } from '../api/client.ts'
import { ask } from '../api/play.ts'
import { updateClass } from '../api/sync.ts'
import { toast } from '../store.ts'
import { CrewBars } from '../student/League.tsx'
import { Icon } from '../ui/icons.tsx'
import { cx, Switch } from '../ui/ui.tsx'
import { demoClass, useClass } from './data.ts'

// Crews and matches, for the teacher: who is with whom, this week's League in full, and who has been playing.

function useDesk() {
  const { cls, demo } = useClass(), id = cls?.id, on = cls?.settings.crews, [d, setD] = useState<CrewsDesk | null>(null), [err, setErr] = useState('')
  const load = useCallback(() => { if (id) ask<CrewsDesk>(demo, `/api/classes/${id}/crews`).then((x) => { setD(x); setErr('') }, (e: Error) => setErr(e.message)) }, [id, demo, on]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden && !demo) load() }, 20_000); return () => clearInterval(t) }, [load, demo])
  const put = (body: unknown) => void ask<CrewsDesk>(demo, `/api/classes/${id}/crews`, { method: 'PUT', body }).then(setD, (e: Error) => toast('That did not work', e.message))
  return { cls, demo, d, err, put }
}
const day = (s: string) => new Date(`${s}T12:00:00Z`).toLocaleDateString('en-IE', { day: 'numeric', month: 'long' })
const STATE: Record<string, string> = { open: 'Waiting for an answer', done: 'Played', declined: 'Turned down' }
function ago(t: number) { const h = Math.floor((Date.now() - t) / 36e5); return h < 1 ? 'Just now' : h < 24 ? `${h} hour${h === 1 ? '' : 's'} ago` : `${Math.floor(h / 24)} day${h < 48 ? '' : 's'} ago` }

export function CrewDesk() {
  const { cls, demo, d, err, put } = useDesk(), [l, setL] = useState<LeagueDesk | null>(null), [sure, setSure] = useState(false), id = cls?.id
  useEffect(() => { if (id) ask<LeagueDesk>(demo, `/api/classes/${id}/league`).then(setL, () => null) }, [id, demo])
  if (!cls) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>Crews and matches</h1><p>Make a class first.</p><a className="btn main" href="#teacher-setup-new">Make a class</a></div>
  const s = cls.settings, set = (crews: boolean) => { if (demo) demoClass.set({ ...cls, settings: { ...s, crews } }); else void updateClass(cls.id, { settings: { crews } }).catch((e: Error) => toast('That did not work', e.message)) }
  return (
    <div className="wrap cd">
      <a className="btn ghost sm" href="#teacher-setup"><Icon id="back" size={16} />Class set-up</a>
      <header className="page-head"><h1>Crews and matches</h1><p className="lead">Three or four students share a score for four weeks. Each can earn the same three points a week, whatever they are working on.</p></header>
      {err && <p className="note warn" role="alert">{err}</p>}
      <section className="card"><Switch on={s.crews} onChange={set} label="Crews" line="The class sees crew totals. Only you see who earned what." />
        {d?.on && <><div className="row spread"><h2>Week {d.week + 1} of {BLOCK}</h2><div className="row"><a className="btn main sm" href="#teacher-crews-show">Put it on the board</a>{sure ? <><button className="btn warn sm" onClick={() => { put({ mix: true }); setSure(false) }}>Yes, mix them and start from nought</button><button className="btn sm" onClick={() => setSure(false)}>Keep these</button></> : <button className="btn sm" onClick={() => setSure(true)}>Mix new crews</button>}</div></div>
          <CrewBars rows={d.rows} week={d.week} />
          <p className="note">They mix themselves again on {day(addWeeks(d.start, BLOCK))}, and avoid putting people back with somebody they were just with. Move anybody below.</p></>}
      </section>
      {d && d.people.length > 0 && <section className="card sec"><h2>Students</h2><p className="mute">Mark somebody away and their crew's average leaves them out this week. Pause somebody and they can't send or get challenges. Only they are told why.</p>
        <div className="scroll"><table className="cd-people"><thead><tr><th>Student</th>{d.on && <><th>Crew</th><th className="num">This week</th><th>Away</th></>}{s.matches !== 'off' && <th>Matches</th>}</tr></thead><tbody>{d.people.map((p) => <tr key={p.id}><td><a href={`#teacher-student-${p.id}`}>{p.name}</a></td>
          {d.on && <><td><select aria-label={`Crew for ${p.name}`} value={p.crew ?? ''} onChange={(e) => put({ student: p.id, crew: e.target.value })}>{!p.crew && <option value="">None</option>}{[...d.rows].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></td><td className="num mono">{p.away ? 'Away' : `${p.n} of 3`}</td><td><button className="pill" aria-pressed={p.away} onClick={() => put({ student: p.id, away: !p.away })}>{p.away ? 'Away' : 'Here'}</button></td></>}
          {s.matches !== 'off' && <td><button className="pill" aria-pressed={p.paused} onClick={() => put({ student: p.id, paused: !p.paused })}>{p.paused ? 'Paused' : 'Playing'}</button></td>}</tr>)}</tbody></table></div></section>}
      <div className="two even sec">
        {s.league && <section className="card"><h2>This week's League</h2><p className="mute">{leagueMission(weekOf()).title}. {l ? `${l.rows.length} of ${l.of} have finished.` : ''} Students see only the top three, themselves and the people beside them{l && l.of < SMALL ? ', and nothing at all in a class under eight' : ''}. You see everybody.</p>
          {l && l.rows.length > 0 ? <div className="scroll" tabIndex={0} role="group" aria-label="This week's League, everybody"><table><thead><tr><th>Student</th><th className="num">First</th><th className="num">Best</th><th className="num">Blocks</th><th>On the board</th></tr></thead><tbody>{l.rows.map((r) => <tr key={r.id}><td>{r.name}</td><td className="num mono">{r.first.toFixed(1)}</td><td className="num mono">{r.time.toFixed(1)}</td><td className="num mono">{r.blocks}</td><td>{r.posted ? 'Yes' : 'No'}</td></tr>)}</tbody></table></div> : <p>Nobody has finished it yet.</p>}</section>}
        {s.matches !== 'off' && <section className="card"><h2>Recent matches</h2><p className="mute">The last fortnight. There are no messages between students, only challenges and three fixed replies.</p>{d?.matches.length ? <ul className="cd-list">{d.matches.slice(0, 14).map((m, i) => <li key={i} className={cx(m.state)}><b>{m.a} and {m.b}</b><span>{m.what}</span><small>{STATE[m.state]}. {ago(m.t)}</small></li>)}</ul> : <p>Nobody has played one yet.</p>}</section>}
      </div>
    </div>
  )
}

/** For the big screen: crews and totals, and no student's name. */
export function CrewBoard() {
  const { cls, d } = useDesk()
  return (
    <div className="wrap crew-board">
      <a className="btn ghost sm no-print" href="#teacher-crews"><Icon id="back" size={16} />Crews and matches</a>
      <header className="row spread"><div><p className="kick mono">{cls?.name}</p><h1>Crews</h1></div>{d?.on && <p className="mono">Week {d.week + 1} of {BLOCK}</p>}</header>
      {d?.on ? <CrewBars rows={d.rows} week={d.week} big /> : <p>{d ? 'Crews are switched off for this class.' : 'Loading'}</p>}
      <ul className="crew-how"><li><b>1</b>Finish a module</li><li><b>1</b>Finish the League mission</li><li><b>1</b>Beat your own earlier result</li></ul>
    </div>
  )
}

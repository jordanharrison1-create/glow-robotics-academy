import { useCallback, useEffect, useMemo, useState } from 'react'
import { leagueMission, weekOf } from '../../content/daily.ts'
import type { Level } from '../../content/levels.ts'
import { parsePython } from '../../engine/python.ts'
import { ROBOTS } from '../../content/robots.ts'
import { SITE_KINDS } from '../../content/sites.ts'
import { robotOf } from '../../engine/types.ts'
import type { Program, RobotKind, Site } from '../../engine/types.ts'
import { api, student, useBackend, type LeagueRow } from '../api/client.ts'
import { Lab } from '../lab/Lab.tsx'
import { SiteMap } from '../lab/SiteMap.tsx'
import { ls, recordPass, toast, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, Hex, Seg } from '../ui/ui.tsx'
import { XP } from '../../content/game.ts'
import { go } from '../nav.ts'

const REACTS: [string, string][] = [['clever', 'Clever'], ['fast', 'Quick'], ['clean', 'Tidy code']]
const kindOf = robotOf
const unitOf = (s: Site) => ROBOTS.find((r) => r.kind === kindOf(s))!
const TONE: Record<RobotKind, string> = { rover: 'blue', drone: 'teal', dog: 'amber', arm: 'blue', mower: 'coral', worker: 'amber', humanoid: 'coral', courier: 'teal', cleaner: 'coral' }
type Board = 'time' | 'blocks' | 'clean'

export function leagueLevel(week: string): Level {
  const m = leagueMission(week)
  return { ...m, id: `league-${week}`, module: 9, sites: [m.site], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 12 }], hints: ['What does this mission reward: speed, short code or no bumps?', 'Get any version to finish first. Then improve one thing at a time.', 'Look back at the module that used the same site. The same idea works here.'], wrong: ['', '', ''], start: '' }
}

const KEEP = 'glow-league-board'
export function League({ playing }: { playing?: boolean }) {
  const week = weekOf()
  const mission = useMemo(() => leagueMission(week), [week])
  const after = useMemo(() => leagueMission(weekOf(new Date(Date.parse(`${week}T12:00:00Z`) + 7 * 864e5))), [week])
  const level = useMemo(() => leagueLevel(week), [week])
  const me = useBackend(student)
  const on = !me || me.class.settings.league
  const mine = useProgress((p) => p.best[level.id])
  const [rows, setRows] = useState<LeagueRow[] | null>(null), [sum, setSum] = useState<{ done: number; of: number; best: number | null; half: boolean } | null>(null)
  const [board, setBoard] = useState<Board>('time'), [old, setOld] = useState(0)
  const [ghost, setGhost] = useState<{ id: string; name: string; p: Program } | null>(null)
  const load = useCallback(() => { if (me && on) api<{ rows: LeagueRow[]; total: { done: number; of: number }; best: number | null; half: boolean }>(`/api/league?week=${week}`).then((r) => { setRows(r.rows); setOld(0); setSum({ ...r.total, best: r.best, half: r.half }); ls.set(KEEP, JSON.stringify({ who: me.user!.id, week, t: Date.now(), rows: r.rows })) }, () => { try { const k = JSON.parse(ls.get(KEEP) ?? '') as { who: string; week: string; t: number; rows: LeagueRow[] }; if (k.who === me.user!.id && k.week === week) { setRows(k.rows); setOld(k.t) } } catch { /* nothing kept */ } }) }, [me?.user?.id, on, week]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load])
  if (!on) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>The league is off</h1><p>Your teacher has switched the league off for your class. Your own bests are still saved on each challenge.</p><a className="btn main" href="#home">Back to missions</a></div>
  if (playing)
    return <Lab level={level} base={XP.stretch} quiet ghosts={ghost ? [ghost.p] : undefined} startWith={mine?.py ?? ''} onNext={() => go('league')} nextLabel="See the board"
      extra={ghost ? <p className="note"><Icon id="ghost" size={16} /> Racing {ghost.name}'s run</p> : undefined}
      onPass={(p, py, s, stars) => {
        recordPass(level.id, p, py, s.t, stars, XP.stretch)
        if (me) api<{ ok: boolean }>('/api/league', { body: { week, program: p } }).then(() => { toast('Run sent to the league', 'Our server ran your program again to check the score.'); load() }, (e: Error) => toast('Not sent yet', e.message))
      }} />
  const order = rows && [...rows].filter((r) => board !== 'clean' || r.bumps === 0).sort((a, b) => (board === 'blocks' ? a.blocks - b.blocks || a.time - b.time : a.time - b.time))
  // Each person can hold up to three runs, one for each kind of best. Show their best for this board.
  const sorted = order && order.filter((r, i) => order.findIndex((x) => x.who === r.who) === i)
  const end = new Date(`${week}T12:00:00Z`)
  end.setUTCDate(end.getUTCDate() + 6)
  return (
    <div className="wrap">
      <div className="row spread" style={{ marginBottom: 14 }}><h1>Robot League</h1><span className="pill">Ends {end.toLocaleDateString('en-IE', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
      <div className={`lg-hero c-${TONE[kindOf(mission.site)]}`}>
        <div className="lg-say">
          <p className="eyebrow">This week: {unitOf(mission.site).name}</p><h2>{mission.title}</h2><p>{mission.brief}</p>
          {mine && <div className="row mono"><span className="pill">{mine.time.toFixed(1)} s</span><span className="pill">{mine.blocks} blocks</span></div>}
          <a className="btn dark" href="#league-play" onClick={() => setGhost(null)}><Icon id="play" size={18} />{mine ? 'Improve my run' : 'Enter this week'}</a>
        </div>
        <div className="lg-show"><SiteMap site={mission.site} className="league-map" /><img src={asset(`art/unit/${kindOf(mission.site)}.webp`)} alt="" /></div>
      </div>
      <div className="two even">
        <div className="card c-amber"><h3>Three ways to win</h3><p>Fastest, shortest program and cleanest run. Few people hold all three, because short code is rarely the fastest.</p></div>
        <div className="card lg-next"><div><h3>Next Monday</h3><p>{unitOf(after.site).name}, in a {SITE_KINDS[after.site.kind].name.toLowerCase()}. The mission opens with the new week.</p></div><img src={asset(`art/unit/${kindOf(after.site)}-s.webp`)} alt="" loading="lazy" /></div>
      </div>
      <section className="sec card">
        <div className="row spread"><h2>Class board</h2><Seg label="Board" value={board} onChange={setBoard} options={[['time', 'Fastest'], ['blocks', 'Shortest'], ['clean', 'No bumps']]} /></div>
        {sum && <div className="lg-sum"><div><b className="mono">{sum.done} of {sum.of}</b><span>in the class have finished it</span></div><div><b className="mono">{sum.best !== null ? `${sum.best.toFixed(1)} s` : sum.half ? 'Soon' : 'Wednesday'}</b><span>{sum.best !== null ? 'the time to beat, from all the classes' : sum.half ? 'the time to beat needs three classes in' : 'the time to beat, from all the classes, is shown halfway'}</span></div></div>}
        {old > 0 && <p className="note">You are offline. This is the board as it was on {new Date(old).toLocaleString('en-IE', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}.</p>}
        {!me ? <p className="mute">Join your class to see the board. Only your own class can see your runs, and only with the name you joined with.</p>
          : !sorted ? <p className="mute">Loading</p> : !sorted.length ? <p className="mute">Nobody has finished this week's mission yet. The board fills up as real runs come in.</p>
          : <div className="scroll"><table><thead><tr><th>#</th><th>Name</th><th className="num">Time</th><th className="num">Blocks</th><th>React</th><th><span className="sr">Race</span></th></tr></thead><tbody>
            {sorted.map((r, i) => <tr key={r.id} style={r.me ? { background: 'var(--card2)' } : undefined}><td>{i < 3 ? <Hex size={32} tone={(['amber', 'teal', 'coral'] as const)[i]}>{i + 1}</Hex> : i + 1}</td><td><b>{r.name}</b>{r.me && ' (you)'}</td><td className="num mono">{r.time.toFixed(1)}</td><td className="num mono">{r.blocks}</td>
              <td><span className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>{REACTS.map(([k, n]) => <button key={k} className="pill" disabled={r.me} aria-pressed={r.mine === k} style={r.mine === k ? { boxShadow: 'inset 0 0 0 2px var(--teal)' } : undefined} onClick={() => void api('/api/league/react', { body: { entry: r.id, kind: k } }).then(load, () => null)}>{n}{r.reacts[k] ? ` ${r.reacts[k]}` : ''}</button>)}</span></td>
              <td>{!r.me && <button className="btn sm" onClick={() => void api<{ py: string }>(`/api/league/run/${r.id}`).then((x) => { setGhost({ id: r.id, name: r.name, p: parsePython(x.py) }); go('league-play') }, (e: Error) => toast('Not available', e.message))}>Race</button>}</td></tr>)}
          </tbody></table></div>}
      </section>
      <p className="note sec">The league is optional. {me ? 'Runs are checked by our server, so nobody can send a made-up score.' : ''}</p>
    </div>
  )
}

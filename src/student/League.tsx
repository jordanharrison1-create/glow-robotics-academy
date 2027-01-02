import { useCallback, useEffect, useMemo, useState } from 'react'
import { BLOCK, MOST, POINTS, addWeeks, type CrewRow, type CrewsView } from '../../content/crews.ts'
import { leagueMission, SMALL, weekOf, type BoardId } from '../../content/daily.ts'
import { courseFor } from '../../content/drive.ts'
import { moduleDone } from '../../content/game.ts'
import { OPENINGS, moduleOf } from '../../content/matches.ts'
import { coreOf } from '../../content/modules.ts'
import type { Level } from '../../content/levels.ts'
import { parsePython } from '../../engine/python.ts'
import { ROBOTS } from '../../content/robots.ts'
import { SITE_KINDS } from '../../content/sites.ts'
import { robotOf } from '../../engine/types.ts'
import type { Program, RobotKind, Site } from '../../engine/types.ts'
import { type LeagueView } from '../api/client.ts'
import { ask, usePlayer } from '../api/play.ts'
import { Lab } from '../lab/Lab.tsx'
import { SiteMap } from '../lab/SiteMap.tsx'
import { ls, recordPass, toast, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, cx, Hex, Seg } from '../ui/ui.tsx'
import { XP } from '../../content/game.ts'
import { go } from '../nav.ts'

const REACTS: [string, string][] = [['clever', 'Clever'], ['fast', 'Quick'], ['clean', 'Tidy code']]
const kindOf = robotOf
const unitOf = (s: Site) => ROBOTS.find((r) => r.kind === kindOf(s))!
const TONE: Record<RobotKind, string> = { rover: 'blue', drone: 'teal', dog: 'amber', arm: 'blue', mower: 'coral', worker: 'amber', humanoid: 'coral', courier: 'teal', cleaner: 'coral' }

export function leagueLevel(week: string): Level {
  const m = leagueMission(week)
  return { ...m, id: `league-${week}`, module: 9, sites: [m.site], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 12 }], hints: ['What does this mission reward: speed, short code or no bumps?', 'Get any version to finish first. Then improve one thing at a time.', 'Look back at the module that used the same site. The same idea works here.'], wrong: ['', '', ''], start: '' }
}

const KEEP = 'glow-league-board'
type Part = 'week' | 'crews' | 'you'
/** One page for everything that compares: this week's League, the crews, and a student's own progress, which only they see. */
export function League({ at }: { at: string }) {
  const { me, sample, in: on, id } = usePlayer(), set = me?.class.settings, leagueOn = set?.league ?? true, playing = at === 'play'
  const [crews, setCrews] = useState<CrewsView | null>(null)
  useEffect(() => { if (on && set?.crews !== false && !playing) ask<CrewsView>(sample, '/api/crews').then(setCrews, () => null) }, [on, sample, id, set?.crews, playing])
  if (playing && leagueOn) return <Entry />
  const parts: [Part, string][] = [...(leagueOn ? [['week', 'This week'] as [Part, string]] : []), ...(crews?.on ? [['crews', 'Crews'] as [Part, string]] : []), ['you', 'Just you']], part = parts.find(([k]) => k === at)?.[0] ?? parts[0][0]
  return (
    <div className="wrap ct">
      <header className="row spread ct-head"><h1>Class table</h1>{parts.length > 1 && <Seg label="Part of the table" value={part} options={parts} onChange={(k) => go(k === 'week' ? 'league' : `league-${k}`)} />}</header>
      {sample && part !== 'you' && <p className="note cm-sample"><b>Sample class.</b> The names are made up. Their runs were played out by the same engine as yours.</p>}
      {part === 'week' ? <Week /> : part === 'crews' ? <Crews v={crews!} /> : <You crews={crews} league={leagueOn} />}
    </div>
  )
}
let racing: { name: string; p: Program } | null = null
function Entry() {
  const week = weekOf(), level = useMemo(() => leagueLevel(week), [week]), { sample, in: on } = usePlayer(), mine = useProgress((p) => p.best[level.id]), [ghost] = useState(() => racing)
  return <Lab level={level} base={XP.stretch} quiet ghosts={ghost ? [ghost.p] : undefined} startWith={mine?.py ?? ''} onNext={() => go('league')} nextLabel="See the table"
    extra={ghost ? <p className="note"><Icon id="ghost" size={16} /> Racing {ghost.name}'s run</p> : undefined}
    onPass={(p, py, s, stars) => {
      recordPass(level.id, p, py, s.t, stars, XP.stretch)
      if (on) ask(sample, '/api/league', { body: { week, program: p } }).then(() => toast('Your run counts', 'Nobody sees it unless you put it on the board'), (e: Error) => toast('Not sent yet', e.message))
    }} />
}

function useLeague() {
  const { sample, in: on, id } = usePlayer(), week = weekOf(), [v, setV] = useState<LeagueView | null>(null), [old, setOld] = useState(0)
  const load = useCallback(() => {
    if (!on) return
    ask<LeagueView>(sample, `/api/league?week=${week}`).then((r) => { setV(r); setOld(0); if (!sample) ls.set(KEEP, JSON.stringify({ who: id, week, t: Date.now(), v: r })) }, () => { try { const k = JSON.parse(ls.get(KEEP) ?? '') as { who: string; week: string; t: number; v?: LeagueView }; if (k.who === id && k.week === week && k.v) { setV(k.v); setOld(k.t) } } catch { /* nothing kept */ } })
  }, [id, on, sample, week])
  useEffect(load, [load])
  return { v, old, load, on, sample }
}
const BOARDS: [BoardId, string][] = [['time', 'Fastest'], ['blocks', 'Shortest'], ['clean', 'No bumps'], ['better', 'Most improved']]
function Week() {
  const week = weekOf(), mission = useMemo(() => leagueMission(week), [week]), after = useMemo(() => leagueMission(addWeeks(week, 1)), [week]), mine = useProgress((p) => p.best[`league-${week}`])
  const { v, old, load, on, sample } = useLeague(), [board, setBoard] = useState<BoardId>('time'), rows = v?.boards[board], you = v?.you
  const end = new Date(`${week}T12:00:00Z`)
  end.setUTCDate(end.getUTCDate() + 6)
  const post = (x: boolean) => void ask(sample, '/api/league/post', { body: { on: x } }).then(load, (e: Error) => toast('That did not work', e.message))
  return (
    <>
      <div className={`lg-hero c-${TONE[kindOf(mission.site)]}`}>
        <div className="lg-say">
          <p className="eyebrow">Robot League, until {end.toLocaleDateString('en-IE', { weekday: 'long', day: 'numeric', month: 'long' })}</p><h2>{mission.title}</h2><p>{mission.brief}</p>
          {mine && <div className="row mono"><span className="pill">{mine.time.toFixed(1)} s</span><span className="pill">{mine.blocks} blocks</span></div>}
          <a className="btn dark" href="#league-play" onClick={() => { racing = null }}><Icon id="play" size={18} />{mine ? 'Improve my run' : 'Enter this week'}</a>
        </div>
        <div className="lg-show"><SiteMap site={mission.site} className="league-map" /><img src={asset(`art/unit/${kindOf(mission.site)}.webp`)} alt="" /></div>
      </div>
      <section className="sec card">
        <h2>Class board</h2>
        {v && <div className="lg-sum"><div><b className="mono">{v.total.done} of {v.total.of}</b><span>in the class have finished it</span></div>{!sample && <div><b className="mono">{v.best !== null ? `${v.best.toFixed(1)} s` : v.half ? 'Soon' : 'Wednesday'}</b><span>{v.best !== null ? 'the time to beat, from all the classes' : v.half ? 'the time to beat needs three classes in' : 'the time to beat, from all the classes, is shown halfway'}</span></div>}</div>}
        {old > 0 && <p className="note">You are offline. This is the board as it was on {new Date(old).toLocaleString('en-IE', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}.</p>}
        {you && !v!.small && <div className={cx('ct-post', you.posted && 'on')}><span><b>{you.posted ? 'Your run is on the board.' : 'Your run is not on the board.'}</b> {you.posted ? 'Your class can see it, and race it.' : 'Only you and your teacher can see it. Put it up if you want to.'}</span><button className={cx('btn sm', !you.posted && 'main')} onClick={() => post(!you.posted)}>{you.posted ? 'Take it off' : 'Put it on the board'}</button></div>}
        {!on ? <p className="mute">Join your class to see the board. Only your own class can see your runs, and only with the name you joined with.</p>
          : !v ? <p className="mute">Loading</p>
          : v.small ? <p className="mute">There is no board in a class of under {SMALL}, because it would only show who came last. Your own times are under <a href="#league-you">Just you</a>.</p>
          : <><Seg label="Board" value={board} onChange={setBoard} options={BOARDS} />
            {!rows!.length ? <p className="mute">{board === 'better' ? 'Nobody has beaten their own first time yet.' : 'Nobody is on this board yet.'}</p>
              : <ol className="ct-rows">{rows!.map((r, i) => <li key={r.id} className={cx(r.me && 'me', i > 0 && r.rank > rows![i - 1].rank + 1 && 'gap')}>{r.rank < 4 ? <Hex size={34} tone={(['amber', 'teal', 'coral'] as const)[r.rank - 1]}>{r.rank}</Hex> : <span className="ct-n mono">{r.rank}</span>}
                <span className="ct-who"><b>{r.me ? 'You' : r.name}</b><small className="mono">{board === 'better' ? `${r.time.toFixed(1)} s now` : `${r.blocks} blocks${r.bumps ? `, ${r.bumps} bump${r.bumps === 1 ? '' : 's'}` : ''}`}</small></span>
                <b className="ct-v mono">{board === 'better' ? `${r.cut}% quicker` : board === 'blocks' ? `${r.blocks}` : `${r.time.toFixed(2)} s`}</b>
                {!r.me && <span className="ct-do">{REACTS.map(([k, n]) => <button key={k} className="pill" aria-pressed={r.mine === k} aria-label={`${n}, for ${r.name}`} onClick={() => void ask(sample, '/api/league/react', { body: { entry: r.id, kind: k } }).then(load, () => null)}>{n}{r.reacts[k] ? ` ${r.reacts[k]}` : ''}</button>)}<button className="btn sm" onClick={() => void ask<{ py: string }>(sample, `/api/league/run/${r.id}`).then((x) => { racing = { name: r.name, p: parsePython(x.py) }; go('league-play') }, (e: Error) => toast('Not available', e.message))}>Race</button></span>}
                {r.me && Object.keys(r.reacts).length > 0 && <span className="ct-do">{REACTS.filter(([k]) => r.reacts[k]).map(([k, n]) => <span key={k} className="pill">{n} {r.reacts[k]}</span>)}</span>}</li>)}</ol>}
            <p className="note">You see the top three, yourself and the people beside you. Nobody is shown who came last. The board starts again on Monday.</p></>}
      </section>
      <div className="two even sec">
        <div className="card c-amber"><h3>Four ways to lead</h3><p>Fastest, shortest, cleanest and most improved. Few people hold more than one, because short code is rarely the fastest.</p></div>
        <div className="card lg-next"><div><h3>Next Monday</h3><p>{unitOf(after.site).name}, in a {SITE_KINDS[after.site.kind].name.toLowerCase()}. The mission opens with the new week.</p></div><img src={asset(`art/unit/${kindOf(after.site)}-s.webp`)} alt="" loading="lazy" /></div>
      </div>
      <p className="note sec">The League is optional.{on && !sample ? ' Our server runs every program again, so nobody can send a made-up time.' : ''}</p>
    </>
  )
}

/** The crews as bars, used here and on the class's big screen. */
export function CrewBars({ rows, week, big }: { rows: CrewRow[]; week: number; big?: boolean }) {
  const top = BLOCK * MOST
  return <ol className={cx('crew-bars', big && 'big')}>{rows.map((c) => <li key={c.id} className={cx(c.mine && 'me')}><b>{c.name}{c.mine && <small>Your crew</small>}</b><span className="crew-bar" role="img" aria-label={`${c.total} of ${top} points. ${c.weeks.map((n, i) => `Week ${i + 1}: ${n}`).join('. ')}`}>{c.weeks.map((n, i) => <i key={i} className={cx(i === week && 'now')} style={{ width: `${(n / top) * 100}%` }} />)}</span><em className="mono">{c.total.toFixed(1)}</em></li>)}</ol>
}
function Crews({ v }: { v: CrewsView }) {
  const last = v.week >= BLOCK - 1, next = new Date(`${addWeeks(v.start, BLOCK)}T12:00:00Z`).toLocaleDateString('en-IE', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <>
      <section className="card"><div className="row spread"><h2>Week {v.week + 1} of {BLOCK}</h2><span className="mute">{last ? 'The last week.' : ''} New crews on {next}</span></div><CrewBars rows={v.rows} week={v.week} /><p className="note">A crew scores the average of its members, so a crew of three and a crew of four have the same chance. The class sees crew totals and nothing about who earned them.</p></section>
      <div className="two even sec">
        <section className="card"><h2>Your three points</h2>{v.away && <p className="note">Your teacher has marked you away this week, so your crew does not count you.</p>}<Points v={v} /></section>
        <section className="card"><h2>With you</h2>{v.mates.length ? <p className="ct-mates">{v.mates.map((m) => <b key={m}>{m}</b>)}</p> : <p>Nobody else yet.</p>}<p className="mute">Three points a week is the most anybody can get, so the way to help is to ask who is stuck on what.</p></section>
      </div>
    </>
  )
}
const Points = ({ v }: { v: CrewsView }) => <ul className="ct-points">{POINTS.map((p) => { const on = !!v.got?.[p.id]; return <li key={p.id} className={cx(on && 'on')}><Icon id={on ? 'check' : 'flag'} size={20} /><span><b>{p.name}</b><small>{p.line}</small></span><em className="mono">{on ? '1' : '0'}</em></li> })}</ul>

/** Nobody else is ever sent this part. */
function You({ crews, league }: { crews: CrewsView | null; league: boolean }) {
  const p = useProgress((x) => x), { v } = useLeague(), y = league ? v?.you : null
  const next = OPENINGS.find((o) => !moduleDone(p, o.m)), m = next && moduleOf(next), steps = m ? coreOf(m) : [], left = steps.filter((s) => !p.done[s.key!]).length
  const times = Object.entries(p.drives).flatMap(([k, t]) => { const c = courseFor(k); return c && !k.includes(':') ? [{ c, t }] : [] })
  const cut = y?.first && y.first > y.time + 0.05 ? y.first - y.time : 0
  return (
    <>
      <p className="lead">Only you can see this part. It compares you with you.</p>
      <div className="two even">
        {league && <section className="card"><h2>This week</h2>{y ? <><p className="ct-big mono">{y.time.toFixed(2)} s</p><p>{cut ? `${cut.toFixed(2)} seconds quicker than your first go.` : 'That is your first time. Can you take a second off it?'} Shortest program: {y.blocks} blocks.</p></> : <p>You have not finished this week's League mission yet.</p>}<a className="btn" href="#league-play">{y ? 'Improve my run' : 'Enter this week'}</a></section>}
        {next && m ? <section className="card ct-next"><img src={asset(next.pic)} alt="" /><div><h2>Opens next</h2><p><b>{next.name}.</b> {next.line}</p><p className="mute">{left} of {steps.length} class steps left in module {m.n + 1}, {m.title}.</p><a className="btn" href={`#${m.id}-1`}>Go to the module</a></div></section> : <section className="card"><h2>Opens next</h2><p>You have opened every kind of class match.</p><a className="btn" href="#matches">Class matches</a></section>}
      </div>
      {crews?.on && <section className="card sec"><h2>Your crew points this week</h2><Points v={crews} /></section>}
      <section className="card sec"><h2>Your best drives</h2>{times.length ? <ul className="ct-times">{times.map(({ c, t }) => <li key={c.key}><a href={`#drive-${c.key}`}><img src={asset(`art/unit/${c.kind}-s.webp`)} alt="" loading="lazy" /><span><b>{c.name}</b><small>{t <= c.times[0] ? 'Gold' : `Gold is ${c.times[0]} s`}</small></span><em className="mono">{t.toFixed(1)} s</em></a></li>)}</ul> : <><p className="mute">Nothing yet. Every course you finish by hand turns up here.</p><a className="btn" href="#drive">Test Drive</a></>}</section>
    </>
  )
}

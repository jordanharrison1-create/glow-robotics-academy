import { useCallback, useEffect, useMemo, useState } from 'react'
import { gameLink } from '../../content/cup.ts'
import { courseFor, COURSES, MODES, modesFor, type Mode } from '../../content/drive.ts'
import { CHEERS, codeChoices, crowdOf, ghostOf, GOES, isArena, MAX_OPEN, missionOf, moduleOf, nameOf, needs, OPENINGS, opens, packSticks, robotName, score, type Card, type Entry, type Hand, type Lobby, type Mate, type OpenId, type Score, type Spec, type Watch } from '../../content/matches.ts'
import { coreOf } from '../../content/modules.ts'
import { ROBOTS } from '../../content/robots.ts'
import type { Level } from '../../content/levels.ts'
import type { Stick } from '../../engine/sim.ts'
import { robotOf, type Program, type RobotKind } from '../../engine/types.ts'
import { toPython } from '../../engine/python.ts'
import { ask, usePlayer } from '../api/play.ts'
import { Lab } from '../lab/Lab.tsx'
import { go } from '../nav.ts'
import { ls, makeStore, toast, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, cx, Seg } from '../ui/ui.tsx'
import { BrainDesk } from './Arena.tsx'
import { DuelRace } from './Drive.tsx'

// Class matches: pick a classmate, play your side, send it. They play theirs when it suits them.

/** A match somebody is in the middle of playing their side of. It stays on the device until it is sent. */
type Draft = { who: string; /** The challenge being answered. Without one, this is a new challenge. */ id?: string; to: string; name: string; games: Spec[]; seed: number; mine: ({ entry: Entry; score: Score } | null)[]; used: number[]; theirs?: Hand[] }
const draft = makeStore<Draft | null>((() => { try { const d = JSON.parse(ls.get('glow-match') ?? 'null') as Draft | null; return d && Array.isArray(d.games) && Array.isArray(d.mine) && Array.isArray(d.used) ? d : null } catch { return null } })(), (d) => (d ? ls.set('glow-match', JSON.stringify(d)) : ls.del('glow-match')))
function begin(who: string, to: string, name: string, games: Spec[], id?: string, seed = 1 + Math.floor(Math.random() * 1e6), theirs?: Hand[]) {
  draft.set({ who, id, to, name, games, seed, mine: games.map(() => null), used: games.map(() => 0), theirs })
  go('match-play')
}
const picOf = (s: Spec) => (isArena(s) ? `art/arena-${s}.webp` : `art/unit/${missionOf(s) ? robotOf(missionOf(s)!.site) : s.split(':')[1]}.webp`)
const sayGames = (g: Spec[]) => (g.length > 1 ? `Best of three: ${isArena(g[0]) ? nameOf(g[0]).toLowerCase() : g.map(nameOf).join(', ')}` : `${nameOf(g[0])}${robotName(g[0]) ? `, ${robotName(g[0]).toLowerCase()}` : missionOf(g[0]) ? ', in code' : ''}`)
const secs = (t?: number) => (t === undefined ? '' : `${t.toFixed(2)} s`)
function when(t: number) { const h = Math.floor((Date.now() - t) / 36e5); return h < 1 ? 'Just now' : h < 24 ? `${h} hour${h === 1 ? '' : 's'} ago` : h < 48 ? 'Yesterday' : `${Math.floor(h / 24)} days ago` }
export const SampleNote = () => <p className="note cm-sample"><b>Sample class.</b> These names are made up, so that you can try it. In a real class a student sees their own classmates.</p>
const fail = (e: Error) => toast('That did not work', e.message)

function useLobby() {
  const { sample, in: on, id } = usePlayer(), [lobby, setLobby] = useState<Lobby | null>(null), [err, setErr] = useState('')
  const load = useCallback(() => { if (on) ask<Lobby>(sample, '/api/matches').then((l) => { setLobby(l); setErr('') }, (e: Error) => setErr(e.message)) }, [sample, on, id])
  useEffect(() => { load(); const f = () => { if (!document.hidden) load() }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [load])
  return { lobby, load, err, sample, on, id }
}
const shut = (l: Lobby) => (l.paused ? 'Your teacher has paused class matches for you. Ask them about it.' : !l.now ? 'In your class, matches are for lesson time. You can look at your results here until then.' : '')

// ---------- the front page ----------
export function Matches() {
  const { lobby, load, err, sample, on, id } = useLobby(), d = draft.use((x) => x)
  if (lobby?.on === 'off') return <Off />
  const l = lobby?.cards ?? [], now = l.filter((c) => c.state === 'open' && !c.mine), sent = l.filter((c) => c.state === 'open' && c.mine), over = l.filter((c) => c.state !== 'open'), stop = lobby ? shut(lobby) : '', going = d && d.who === id && on
  return (
    <div className="wrap cm">
      <header className="page-head"><h1>Class matches</h1><p className="lead">Challenge somebody in your class. Play your side, send it, and they play theirs when they next sign in.</p></header>
      {sample && <SampleNote />}
      {!on && <div className="card"><h2>Matches need a class</h2><p>Join your class and your classmates appear here. Until then, the <a href="#arena">Arena</a> and <a href="#drive">Test Drive</a> are open to everyone.</p><a className="btn main" href="#join">Join your class</a></div>}
      {err && <p className="note warn" role="alert">{err}</p>}
      {stop && <p className="why" role="status">{stop}</p>}
      {lobby && !stop && <div className="row cm-go"><a className="btn main" href="#match-new"><Icon id="flag" size={18} />Challenge a classmate</a>{going && <a className="btn" href="#match-play">Carry on with {d.name}</a>}</div>}
      {now.length > 0 && <section className="sec"><h2>Your turn</h2><ul className="cm-list">{now.map((c) => <Line key={c.id} c={c} />)}</ul></section>}
      {over.length > 0 && <section className="sec"><h2>Results</h2><ul className="cm-list">{over.slice(0, 8).map((c) => <Line key={c.id} c={c} />)}</ul></section>}
      {sent.length > 0 && <section className="sec"><h2>Waiting for an answer</h2><ul className="cm-list">{sent.map((c) => <Line key={c.id} c={c} />)}</ul></section>}
      <Openings all={lobby?.all} />
      <p className="note sec">Nobody can write messages here. A match holds your first name, what you played and the result, and it goes after 14 days. {lobby && <button className="link" onClick={load}>Check for new ones</button>}</p>
    </div>
  )
}
function Line({ c }: { c: Card }) {
  const r = c.state === 'declined' ? 'Not this time' : c.state === 'open' ? (c.mine ? 'Sent' : 'Play') : c.won === 0 ? 'You won' : c.won === 1 ? `${c.name} won` : 'Level'
  return <li><a href={`#match-${c.id}`} className={cx(c.fresh && 'fresh', c.state === 'open' && !c.mine && 'turn')}><img src={asset(picOf(c.games[0]))} alt="" loading="lazy" /><span><b>{c.name}</b><span>{sayGames(c.games)}</span><small>{when(c.t)}</small></span><em className={cx(c.won === 0 && c.state === 'done' && 'cm-won')}>{c.fresh && <i>New</i>}{r}</em></a></li>
}
function Off() { return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>Class matches are off</h1><p>Your teacher has switched them off for your class. Every other game is still open.</p><a className="btn main" href="#play">Back to Play</a></div> }

/** What each module opens, and how far off the next one is. */
export function Openings({ all }: { all?: boolean }) {
  const p = useProgress((x) => x), have = opens(p), next = OPENINGS.find((o) => !have.includes(o.id))
  return (
    <section className="sec"><h2>What your modules open</h2><p className="mute">{all ? 'Your teacher has opened every kind for the class.' : 'Finish the class steps of a module and a new way to play opens. Only one of the two players needs to have it.'}</p>
      <ol className="cm-open">{OPENINGS.map((o) => { const m = moduleOf(o), got = all || have.includes(o.id), left = coreOf(m).filter((s) => !p.done[s.key!]).length; return (
        <li key={o.id} className={cx(got && 'on')}><a href={got ? `#match-new.${o.id}` : `#${m.id}-1`}><img src={asset(o.pic)} alt="" loading="lazy" /><span><small className="mono">{got ? 'Open' : `Module ${m.n + 1}, ${m.title}`}</small><b>{o.name}</b><span>{o.line}</span>{!got && o === next && <em>{left} step{left === 1 ? '' : 's'} to go</em>}</span><Icon id={got ? 'check' : 'lock'} size={20} /></a></li>
      ) })}</ol>
    </section>
  )
}

// ---------- a new challenge ----------
type Kind = 'drive' | 'code' | 'sumo' | 'football'
const KINDS: [Kind, string, string, OpenId][] = [['drive', 'Race by hand', 'The same course, one after the other.', 'rover'], ['code', 'Code race', 'The quicker program wins.', 'code'], ['sumo', 'Sumo brains', 'Your rules against theirs.', 'sumo'], ['football', 'Football brains', 'Your rules against theirs.', 'football']]
export function MatchNew({ at }: { at: string }) {
  const { lobby, err, sample, on, id } = useLobby(), [, who = '', want = ''] = /^-?([\w-]*)(?:\.(\w+))?$/.exec(at) ?? []
  const [to, setTo] = useState(who), [kind, setKind] = useState<Kind>(want === 'sumo' || want === 'football' || want === 'code' ? want : 'drive'), [robot, setRobot] = useState<RobotKind>('rover'), [mode, setMode] = useState<Mode | ''>(want === 'weather' ? 'rain' : ''), [three, setThree] = useState(want === 'series'), [seed] = useState(() => 1 + Math.floor(Math.random() * 1e6))
  const codes = useMemo(() => codeChoices(seed), [seed]), [code, setCode] = useState(0)
  if (!on) return <Matches />
  if (lobby?.on === 'off') return <Off />
  if (!lobby) return <div className="wrap mute" style={{ minHeight: '60dvh' }}>{err || 'Loading'}</div>
  const mate = lobby.mates.find((m) => m.id === to), have = (o: OpenId, m: Mate | undefined = mate) => lobby.all || lobby.opens.includes(o) || !!m?.opens.includes(o), free = (m: Mate) => !m.paused && m.waiting < MAX_OPEN
  const robots = have('robots') ? COURSES.map((c) => c.kind) : (['rover'] as RobotKind[]), bot = robots.includes(robot) ? robot : 'rover', modes = have('weather') ? modesFor(bot) : [], m = mode && modes.includes(mode) ? mode : ''
  const specOf = (k: RobotKind): Spec => `drive:${k}${m && modesFor(k).includes(m) ? `:${m}` : ''}`, at3 = COURSES.findIndex((c) => c.kind === bot), K = KINDS.find((k) => k[0] === kind)!
  const canThree = have('series') && (kind !== 'drive' || have('robots'))
  const games: Spec[] = kind === 'drive' ? (three && canThree ? [0, 1, 2].map((i) => specOf(COURSES[(at3 + i) % COURSES.length].kind)) : [specOf(bot)]) : kind === 'code' ? (three && canThree ? codes : [codes[code]]) : three && canThree ? [kind, kind, kind] : [kind]
  const ready = !!mate && free(mate) && !shut(lobby) && have(K[3]) && needs(games).every((n) => have(n)), opener = (o: OpenId) => { const q = moduleOf(OPENINGS.find((x) => x.id === o)!); return `Opens with module ${q.n + 1}` }
  return (
    <div className="wrap cm">
      <a className="btn ghost sm" href="#matches"><Icon id="back" size={16} />Class matches</a>
      <header className="page-head"><h1>Challenge a classmate</h1></header>
      {sample && <SampleNote />}
      {shut(lobby) && <p className="why">{shut(lobby)}</p>}
      <div className="stack cm-new">
        <section className="card"><h2>Who?</h2>
          {lobby.mates.length ? <div className="picks" role="group" aria-label="Classmate">{lobby.mates.map((x) => <button key={x.id} aria-pressed={to === x.id} disabled={!free(x)} onClick={() => setTo(x.id)}>{x.name}{x.paused ? <small>Not playing</small> : x.waiting >= MAX_OPEN ? <small>{MAX_OPEN} waiting</small> : null}</button>)}</div> : <p className="mute">Nobody else in your class has signed in yet.</p>}</section>
        {mate && <section className="card"><h2>What?</h2>
          <div className="cm-kinds" role="group" aria-label="Kind of match">{KINDS.map(([k, n, line, o]) => <button key={k} aria-pressed={kind === k} disabled={!have(o)} onClick={() => setKind(k)}><b>{n}</b><small>{have(o) ? (lobby.all || lobby.opens.includes(o) ? line : `${line} ${mate.name} opened this one.`) : opener(o)}</small></button>)}</div>
          {kind === 'drive' && have('rover') && <>
            <div className="field">Robot<div className="ar-bots cm-bots" role="radiogroup" aria-label="Robot">{COURSES.map((c) => { const r = ROBOTS.find((x) => x.kind === c.kind)!; return <button key={c.kind} role="radio" aria-checked={bot === c.kind} disabled={!robots.includes(c.kind)} aria-label={r.name} title={r.name} onClick={() => setRobot(c.kind)}><img src={asset(`art/unit/${c.kind}-s.webp`)} alt="" /></button> })}</div>{robots.length < 2 && <small>{opener('robots')}: the other eight.</small>}</div>
            <p className="cm-what"><b>{courseFor(bot)!.name}.</b> {m ? MODES[m].line : courseFor(bot)!.line}</p>
            <div className="field">Conditions<Seg label="Conditions" value={m} onChange={setMode} options={[['', 'As it is'], ...modes.map((x) => [x, MODES[x].name] as [Mode, string])]} />{!have('weather') && <small>{opener('weather')}: rain, night, wind and mirror.</small>}</div>
          </>}
          {kind === 'code' && have('code') && !(three && canThree) && <div className="cm-kinds" role="group" aria-label="Mission">{codes.map((s, i) => <button key={s} aria-pressed={code === i} onClick={() => setCode(i)}><b>{nameOf(s)}</b><small>{missionOf(s)!.brief}</small></button>)}</div>}
          {have(K[3]) && <div className="field">How long?<Seg label="How long" value={three && canThree ? '3' : '1'} onChange={(v) => setThree(v === '3')} options={canThree ? [['1', 'One game'], ['3', 'Best of three']] : [['1', 'One game']]} />{!have('series') && <small>{opener('series')}: best of three.</small>}{three && canThree && !isArena(games[0]) && <small>{games.map(nameOf).join(', ')}.</small>}</div>}
        </section>}
        {mate && <button className="btn main cm-start" disabled={!ready} onClick={() => begin(id, mate.id, mate.name, games, undefined, seed)}>Play your side<Icon id="arrow" size={18} /></button>}
      </div>
    </div>
  )
}

// ---------- playing your side ----------
const codeLevel = (s: Spec): Level => { const m = missionOf(s)!; return { ...m, id: `match-${s.slice(5)}`, module: 9, sites: [m.site], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 12 }], hints: ['Get any version to finish first. Then make it quicker.', 'Is the robot going as fast as it can? Where does it wait, or drive further than it needs to?', 'Look back at the module that used the same site. The same idea works here.'], wrong: ['', '', ''], start: '' } }
export function MatchPlay({ at }: { at: string }) {
  const d = draft.use((x) => x), { sample, in: on, id } = usePlayer(), [busy, setBusy] = useState(false)
  if (!d || !on || d.who !== id) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>No match in hand</h1><p>Pick a classmate and a game first.</p><a className="btn main" href="#matches">Class matches</a></div>
  const i = /^-\d$/.test(at) ? +at.slice(1) : -1, s = d.games[i]
  if (s) return <Game key={s + i} d={d} i={i} />
  const ready = d.mine.every(Boolean), send = () => {
    setBusy(true)
    const entries = d.mine.map((m) => m!.entry)
    void (d.id ? ask<Watch>(sample, `/api/matches/${d.id}/answer`, { body: { entries } }).then(() => d.id!) : ask<{ id: string }>(sample, '/api/matches', { body: { to: d.to, games: d.games, seed: d.seed, entries } }).then((r) => r.id)).then((m) => { draft.set(null); go(`match-${m}`) }, fail).finally(() => setBusy(false))
  }
  return (
    <div className="wrap narrow cm">
      <a className="btn ghost sm" href="#matches"><Icon id="back" size={16} />Class matches</a>
      <header className="page-head"><p className="kick mono">{d.id ? 'Your answer' : 'Your challenge'}</p><h1>You against {d.name}</h1></header>
      <ol className="cm-games">{d.games.map((g, k) => { const m = d.mine[k], left = Math.max(0, GOES - d.used[k]), drive = g.startsWith('drive'), full = drive && !left && !!m, them = d.theirs?.[k]?.sticks ? ghostOf(g, d.seed, k, d.theirs[k].sticks!)?.time : undefined; return (
        <li key={k}><img src={asset(picOf(g))} alt="" /><div><h2>{nameOf(g)}</h2><p>{them !== undefined ? `${d.name} did it in ${secs(them)}.` : drive ? 'Three goes. Your best one counts.' : missionOf(g) ? `${d.id ? `${d.name}'s time stays hidden until yours is in. ` : ''}Try as often as you like.` : `Write the rules, then the robots play it out.${d.id ? ` ${d.name}'s brain stays hidden until yours is in.` : ''}`}</p>
          <p className="cm-mine">{m ? <><b className="mono">{m.score.time !== undefined ? secs(m.score.time) : 'Brain ready'}</b>{drive && (left ? `, ${left} go${left === 1 ? '' : 'es'} left` : ', no goes left')}</> : 'Not played yet'}</p></div>
          {!full && <a className={cx('btn', !m && 'main')} href={`#match-play-${k}`}>{m ? (isArena(g) ? 'Change it' : 'Improve it') : isArena(g) ? 'Write it' : 'Play'}</a>}</li>
      ) })}</ol>
      <button className="btn main wide" disabled={!ready || busy} onClick={send}>{busy ? 'Checking your run' : d.id ? 'Send my answer' : `Send it to ${d.name}`}<Icon id="arrow" size={18} /></button>
      {!ready && <p className="note">{d.games.length > 1 ? 'Play all three games first.' : 'Play your side first.'}</p>}
      <button className="btn ghost wide" onClick={() => { draft.set(null); go('matches') }}>{d.id ? 'Leave it for later' : 'Drop this challenge'}</button>
    </div>
  )
}
/** Keeps the better of two entries. A brain has no time, so the newest one is kept. */
function enter(i: number, entry: Entry): Score | null {
  const d = draft.get(), sc = d && score(d.games[i], d.seed, i, entry)
  if (!d || !sc) return null
  const old = d.mine[i]?.score
  if (!old || sc.time === undefined || sc.time < old.time! || (sc.time === old.time && (sc.blocks ?? 0) < (old.blocks ?? 0))) draft.set({ ...d, mine: d.mine.map((m, k) => (k === i ? { entry, score: sc } : m)) })
  return sc
}
function Game({ d, i }: { d: Draft; i: number }) {
  const s = d.games[i], back = '#match-play', course = s.startsWith('drive:') ? courseFor(s.slice(6)) : undefined, mine = d.mine[i]
  const rival = useMemo(() => (d.theirs?.[i]?.sticks ? ghostOf(s, d.seed, i, d.theirs[i].sticks!) : null), [s, d.seed, i, d.theirs])
  const level = useMemo(() => (missionOf(s) ? codeLevel(s) : null), [s])
  const onStart = useCallback(() => {
    const x = draft.get()
    // Three goes, and then more only until one of them gets to the end
    if (!x || (x.used[i] >= GOES && x.mine[i])) return false
    draft.set({ ...x, used: x.used.map((n, k) => (k === i ? n + 1 : n)) })
    return true
  }, [i])
  const onRun = useCallback((l: Stick[]) => { enter(i, { sticks: packSticks(l) }) }, [i])
  if (course) return <DuelRace c={course} duel={{ rival, name: d.name, crowd: crowdOf(d.seed, i), best: mine?.score.time, left: mine ? Math.max(0, GOES - d.used[i]) : Math.max(1, GOES - d.used[i]), onStart, onRun, back }} />
  if (level) return <Lab level={level} quiet startWith={mine && 'program' in mine.entry ? toPython(mine.entry.program).text : ''} onNext={() => go('match-play')} nextLabel="Back to the match" extra={<p className="note"><Icon id="flag" size={16} /> Against {d.name}.{mine ? ` Your best: ${secs(mine.score.time)}.` : ''}</p>}
    onPass={(p: Program) => { const r = enter(i, { program: p }); if (r) toast(`${secs(r.time)}`, 'Kept if it is your best. Send it from the match page'); else toast('That one cannot be sent', 'A match needs a program that can be made with blocks') }} />
  return (
    <div className="wrap narrow cm"><a className="btn ghost sm" href={back}><Icon id="back" size={16} />The match</a><header className="page-head"><p className="kick mono">Against {d.name}</p><h1>{nameOf(s)}</h1><p className="lead">Your robot plays by these rules. Nobody touches the controls.</p></header>
      {isArena(s) && <BrainDesk game={s} has={mine && 'brain' in mine.entry ? mine.entry.brain : undefined} onUse={(brain) => { const x = draft.get(); if (!x) return; if (x.games.length > 1 && !x.mine.some(Boolean)) x.games.forEach((_, k) => enter(k, { brain })); else enter(i, { brain }); go('match-play') }} />}
    </div>
  )
}

// ---------- one match ----------
export function MatchPage({ id }: { id: string }) {
  const { sample, in: on, id: me } = usePlayer(), [w, setW] = useState<Watch | null>(null), [err, setErr] = useState('')
  const load = useCallback(() => { if (on) ask<Watch>(sample, `/api/matches/${id}`).then(setW, (e: Error) => setErr(e.message)) }, [sample, on, id])
  useEffect(load, [load])
  if (!on) return <Matches />
  if (!w) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}>{err ? <><h1>Not here</h1><p>{err}.</p><a className="btn main" href="#matches">Class matches</a></> : <p className="mute">Loading</p>}</div>
  const c = w.card, act = (path: string, body: unknown, then: () => void, method?: string) => void ask(sample, `/api/matches/${id}${path}`, { body, method }).then(then, fail), out = () => go('matches')
  const top = <a className="btn ghost sm" href="#matches"><Icon id="back" size={16} />Class matches</a>, pics = <img className="cm-pic" src={asset(picOf(c.games[0]))} alt="" />
  if (c.state !== 'done') return (
    <div className="wrap narrow cm">{top}{pics}
      <header className="page-head"><h1>{c.state === 'declined' ? `${c.name} can't play this one` : c.mine ? `Sent to ${c.name}` : `${c.name} has challenged you`}</h1><p className="lead">{sayGames(c.games)}.</p></header>
      {c.state === 'declined' ? <><p>That happens. Try another day, or somebody else.</p><div className="row"><a className="btn main" href="#match-new">Challenge somebody else</a><button className="btn" onClick={() => act('', undefined, out, 'DELETE')}>Clear it</button></div></>
        : c.mine ? <><p>They play their side when they next sign in. You will see the result here.</p><div className="row"><a className="btn main" href="#match-new">Challenge somebody else</a><button className="btn" onClick={() => act('', undefined, out, 'DELETE')}>Take it back</button></div></>
        : <><p>{isArena(c.games[0]) ? 'Pick a robot and write its rules. Then both brains play it out.' : missionOf(c.games[0]) ? 'Write a program for the same mission. The quicker one wins.' : `Their robot drives beside yours. You have ${GOES} goes at ${c.games.length > 1 ? 'each course' : 'it'}.`}</p>
          <div className="row"><button className="btn main" onClick={() => begin(me, c.who, c.name, c.games, c.id, c.seed, w.theirs ?? undefined)}><Icon id="play" size={18} />Play my side</button><button className="btn" onClick={() => act('/decline', {}, out)}>Not this time</button></div></>}
    </div>
  )
  const won = c.won === 0
  return (
    <div className="wrap narrow cm">{top}{pics}
      <header className="page-head"><p className="kick mono">{sayGames(c.games)}</p><h1>{won ? `You beat ${c.name}` : c.won === 1 ? `${c.name} won` : `Level with ${c.name}`}</h1></header>
      {sample && c.mine && <p className="note">The sample class answers at once. A real classmate answers when they next sign in.</p>}
      <div className="scroll"><table className="cm-table"><thead><tr><th>Game</th><th className="num">You</th><th className="num">{c.name}</th></tr></thead><tbody>{c.ends!.map((e, i) => <tr key={i}><td>{isArena(c.games[i]) && c.games.length > 1 ? `Game ${i + 1}` : nameOf(c.games[i])}</td>{([[e.me, 0], [e.them, 1]] as const).map(([x, k]) => <td key={k} className={cx('num mono', e.won === k && 'cm-won')}>{e.goals ? e.goals[k] : secs(x.time)}{e.won === k && <span className="sr">, won</span>}</td>)}</tr>)}</tbody></table></div>
      {c.ends!.length === 1 && c.ends![0].me.time !== undefined && c.won !== -1 && <p>{Math.abs(c.ends![0].me.time! - c.ends![0].them.time!) < 0.005 ? 'The times were the same, so the shorter program wins.' : `${Math.abs(c.ends![0].me.time! - c.ends![0].them.time!).toFixed(2)} seconds between you.`}</p>}
      {c.games.map((g, i) => { const a = w.mine?.[i], b = w.theirs?.[i]; return isArena(g) && a?.brain && b?.brain ? <a key={i} className="btn wide" href={c.mine ? gameLink(g, c.ends![i].seed!, a.brain, b.brain, 'You', c.name, c.id) : gameLink(g, c.ends![i].seed!, b.brain, a.brain, c.name, 'You', c.id)}><Icon id="play" size={18} />Watch {c.games.length > 1 ? `game ${i + 1}` : 'the match'}</a> : a?.py && b?.py ? <details key={i} className="card cm-code"><summary>Compare the programs{c.games.length > 1 ? `: ${nameOf(g)}` : ''}</summary><div className="two even"><div><h3>Yours</h3><pre>{a.py}</pre></div><div><h3>{c.name}'s</h3><pre>{b.py}</pre></div></div></details> : null })}
      <div className="cm-cheer"><div className="picks" role="group" aria-label={`Say something to ${c.name}`}>{CHEERS.map(([k, n]) => <button key={k} aria-pressed={c.cheer?.mine === k} onClick={() => act('/cheer', { kind: k }, load)}>{n}</button>)}</div>{c.cheer?.theirs && <p className="note">{c.name} says: {CHEERS.find(([k]) => k === c.cheer!.theirs)?.[1].toLowerCase()}.</p>}</div>
      <div className="row"><button className="btn main" onClick={() => begin(me, c.who, c.name, c.games)}><Icon id="undo" size={18} />Rematch</button><a className="btn" href={`#match-new-${c.who}`}>Another game with {c.name}</a></div>
    </div>
  )
}

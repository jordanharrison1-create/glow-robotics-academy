import { useEffect, useMemo, useState } from 'react'
import { cupKey, cupLink, decide, draw, entryOf, match, table, type Entry, type Game1 } from '../../content/cup.ts'
import { AI_RULE, EXTRAS, extra, ROUTES, routeOf, type Extra } from '../../content/extra.ts'
import { KNOWN, STRANGE } from '../../content/learn.ts'
import { ROBOTS } from '../../content/robots.ts'
import type { Game } from '../../engine/arena.ts'
import { FruitPic } from '../student/Fruit.tsx'
import { Card } from '../student/Inquiry.tsx'
import { Icon } from '../ui/icons.tsx'
import { asset, cx, Logo, PrintButton, Seg } from '../ui/ui.tsx'
import { useClass } from './data.ts'

// The teacher's side of the classes that are not modules: a plan, what to listen for, and pages to print.

export function Extras() {
  const { pupils } = useClass(), list = pupils ?? []
  return (
    <div className="wrap extras">
      <a className="btn ghost sm" href="#teacher"><Icon id="back" size={16} />Today</a>
      <header className="page-head"><h1>More classes</h1><p className="lead">People, arguments, making and presenting. Swap one in when the class needs a different kind of week. None of these has been tried with a class yet, so read the plan first and trust your own judgement.</p></header>
      {list.length > 0 && <section className="card"><h2>Who is on which route</h2><p className="mute">After lesson 7 each student can choose. <a href="#extras">See what they see</a></p><div className="route-who">{[...ROUTES.map((r) => ({ n: r.name, l: list.filter((s) => routeOf(s.p) === r.id), of: r })), { n: 'Not chosen yet', l: list.filter((s) => !routeOf(s.p)), of: null }].map(({ n, l, of }) => <div key={n}><b>{n}</b><span className="mono">{l.length}</span><p>{l.map((s) => `${s.name}${of ? ` ${of.steps.filter((x) => x.done(s.p)).length}/${of.steps.length}` : ''}`).join(', ') || 'Nobody'}</p></div>)}</div></section>}
      <section className="sec extra-cards">
        <a href="#teacher-inquiry" data-rise><img src={asset('art/unit/courier.webp')} alt="" loading="lazy" /><span><small className="mono">One class, or a double</small><b>The Inquiry</b><span>A robot hit somebody. Five roles, one hearing and a fix.</span></span></a>
        {EXTRAS.map((x) => <a key={x.id} href={`#teacher-extra-${x.id}`} data-rise><img src={asset(x.pic)} alt="" loading="lazy" /><span><small className="mono">{x.time}</small><b>{x.title}</b><span>{x.line}</span></span></a>)}
      </section>
    </div>
  )
}

export function ExtraGuide({ id }: { id: string }) {
  const [, k, what] = /^([a-z]+)(?:-(print))?$/.exec(id) ?? [], x = extra(k ?? ''), { pupils } = useClass()
  if (!x) return <Extras />
  if (what) return <Papers x={x} />
  const did = (pupils ?? []).filter((s) => s.p.done[`x:${x.id}`])
  return (
    <div className="wrap">
      <a className="btn ghost sm" href="#teacher-extras"><Icon id="back" size={16} />More classes</a>
      <header className="page-head"><p className="kick mono">{x.time}{x.after > 0 && `. After lesson ${x.after}`}</p><h1>{x.title}</h1><p className="lead">{x.goal}</p></header>
      <div className="row" style={{ margin: '16px 0 26px' }}><a className="btn main" href={`#extra-${x.id}`}><Icon id="play" size={18} />Open it on the board</a>{x.id === 'arena' && <a className="btn go" href="#teacher-cup"><Icon id="trophy" size={18} />Run the class cup</a>}{x.id === 'night' && <a className="btn go" href="#teacher-night"><Icon id="play" size={18} />Put the building on the board</a>}{(x.sheets || x.roles || x.id === 'ai') && <a className="btn" href={`#teacher-extra-${x.id}-print`}><Icon id="print" size={18} />Print {x.roles ? 'the role cards' : x.id === 'ai' ? 'the fruit cards' : x.sheets!.length > 1 ? 'the pages' : 'the page'}</a>}</div>
      <div className="two">
        <div className="card"><h2>{x.classes > 1 ? 'Class by class' : 'Minute by minute'}</h2><ol className="timing">{x.plan.map(([m, t, d]) => <li key={m + t}><b className="mono">{m}</b><span><b>{t}</b><br />{d}</span></li>)}</ol></div>
        <div className="stack">
          <div className="card"><h3>You need</h3><ul>{x.need.map((n) => <li key={n}>{n}</li>)}</ul></div>
          <div className="card"><h3>What you want to hear</h3><ul>{x.listen.map((l) => <li key={l}>{l}</li>)}</ul></div>
          {x.id === 'ai' && <div className="card"><h3>{AI_RULE.title}</h3><ul>{AI_RULE.lines.map((l) => <li key={l}>{l}</li>)}</ul><p className="note">{AI_RULE.note}</p></div>}
          {x.warn && <div className="card"><h3>Before you start</h3><p>{x.warn}</p></div>}
          {did.length > 0 && <div className="card"><h3>In their folders</h3><p>{did.map((s) => s.name).join(', ')}</p></div>}
        </div>
      </div>
    </div>
  )
}
/** Role cards, sheets with ruled lines, or the fruit, ready for the photocopier. */
function Papers({ x }: { x: Extra }) {
  return (
    <div className="wrap" style={{ maxWidth: 860 }}>
      <div className="row spread no-print" style={{ marginBottom: 16 }}><a className="btn ghost sm" href={`#teacher-extra-${x.id}`}><Icon id="back" size={16} />The plan</a><PrintButton /></div>
      {x.roles && <div className="role-print">{x.roles.map((r) => <Card key={r.id} r={r} />)}</div>}
      {x.id === 'ai' && <article className="paper" tabIndex={0} aria-label="Page to print"><div className="p-logo"><Logo full /></div><h1>Rules or learning?</h1><p>Cut these out. The top eight have labels and are the only ones the learner may look at. Keep the bottom five hidden until both sides have finished.</p><div className="fruit-cards">{[...KNOWN, ...STRANGE].map((f, i) => <div key={f.id} className={cx(i >= KNOWN.length && 'odd')}><FruitPic x={f} size={92} /><b>{i < KNOWN.length ? (f.is === 'banana' ? 'Banana' : 'Apple') : ' '}</b><small>Length for its width {f.long.toFixed(1)}. Yellow {f.yellow} of 10</small></div>)}</div></article>}
      {x.sheets?.map((s) => <article key={s.title} className="paper sheet-page" tabIndex={0} aria-label="Page to print"><div className="p-logo"><Logo full /></div><h1>{s.title}</h1>{s.line && <p>{s.line}</p>}{s.boxes.map(([l, n]) => <section key={l}><h2>{l}</h2>{n > 0 && <div className="lines">{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>}</section>)}{s.foot && <p>{s.foot}</p>}<p className="sheet-name">Name or team</p></article>)}
    </div>
  )
}

/** A robot and a question, for five minutes at the start of a class. */
export const debateFor = (week: number) => ROBOTS[((week % ROBOTS.length) + ROBOTS.length) % ROBOTS.length]

// ---------- the class cup ----------
/** The last cup, so that watching a match doesn't lose the table. */
let kept: { of: string; run: Played; shut: boolean } | null = null
type Played = { games: Game1[]; semis: Game1[]; final: Game1 | null }
export function Cup() {
  const { cls, pupils, demo } = useClass(), [game, setGame] = useState<Game>('football'), [run, setRun] = useState<Played | null>(null), [at, setAt] = useState(0), [codes, setCodes] = useState(''), [shut, setShut] = useState(true)
  const list = useMemo<Entry[]>(() => [
    ...(pupils ?? []).flatMap((s) => entryOf(game, s.id, s.name, s.p.folder[cupKey(game)]?.text) ?? []),
    ...codes.split('\n').flatMap((l, i) => { const m = /^(.*?)[\s,:]+([0-9A-Za-z][0-9A-Za-z-]{2,})\s*$/.exec(l.trim()); return (m && entryOf(game, `t${i}`, m[1].trim() || `Team ${i + 1}`, m[2])) || [] }),
  ], [pupils, game, codes])
  const of = `${game} ${list.map((e) => `${e.name}.${e.code}`).join()}`
  useEffect(() => { const same = kept?.of === of; setRun(same ? kept!.run : null); setShut(same ? kept!.shut : true) }, [of])
  useEffect(() => { if (run) kept = { of, run, shut } }, [run, shut]) // eslint-disable-line react-hooks/exhaustive-deps
  const rounds = useMemo(() => draw(list.length), [list.length]), games = rounds.flat(), busy = at > 0 && at < games.length
  const go = () => {
    setRun(null)
    const out: Game1[] = []
    const some = () => {
      const until = performance.now() + 40
      while (out.length < games.length && performance.now() < until) { const [a, b] = games[out.length]; out.push(match(game, list, a, b, 700 + out.length * 13)) }
      setAt(out.length)
      if (out.length < games.length) return void setTimeout(some, 0)
      const t = table(list.length, out), four = t.slice(0, 4).map((r) => r.i)
      const semis = four.length === 4 ? [decide(game, list, four[0], four[3], 9001), decide(game, list, four[1], four[2], 9101)] : []
      const w = (g: Game1) => (g.won === 1 ? g.b : g.a), f = semis.length ? [w(semis[0]), w(semis[1])] : four
      setRun({ games: out, semis, final: f.length >= 2 ? decide(game, list, f[0], f[1], 9201) : null }); setShut(true); setAt(0)
    }
    setTimeout(some, 0)
  }
  const watch = (g: Game1, name: string) => <div className="cup-tie" key={name}><small className="mono">{name}</small><p><b>{list[g.a].name}</b> against <b>{list[g.b].name}</b></p>{!shut && <p className="mono">{g.score[0]} : {g.score[1]}</p>}<a className="btn go sm" href={cupLink(game, g, list)}><Icon id="play" size={16} />Watch it</a></div>
  return (
    <div className="wrap class-cup">
      <a className="btn ghost sm" href="#teacher-extra-arena"><Icon id="back" size={16} />Arena league day</a>
      <header className="page-head"><p className="kick mono">{cls?.name ?? 'Your class'}</p><h1>The class cup</h1><p className="lead">Everybody's brain plays four matches. The best four go into the semi-finals, and you play those on the board.</p></header>
      <div className="row"><Seg label="Game" value={game} onChange={setGame} options={[['football', 'Football'], ['sumo', 'Sumo']]} /><button className="btn main" disabled={list.length < 2 || busy} onClick={go}><Icon id="play" size={18} />{busy ? `Playing ${at} of ${games.length}` : run ? 'Play it again' : `Play the cup, ${list.length} in it`}</button></div>
      <div className="two">
        <section className="card"><h2>{run ? 'The table' : 'Who is in'}</h2>
          {!run ? list.length ? <ul className="cup-in">{list.map((e) => <li key={e.id}><img src={asset(`art/unit/${e.kind}-s.webp`)} alt="" />{e.name}</li>)}</ul> : <p>Nobody has entered {game} yet. Students write a brain in the Arena, then press <b>Enter the class cup</b>.</p>
            : <div className="scroll"><table><thead><tr><th>Place</th><th>Name</th><th className="num">Won</th><th className="num">Drew</th><th className="num">Lost</th><th className="num">Points</th></tr></thead><tbody>{table(list.length, run.games).map((r, k) => <tr key={r.i} className={cx(k < 4 && run.semis.length > 0 && 'through')}><td className="mono">{k + 1}</td><td><b>{list[r.i].name}</b></td><td className="num mono">{r.won}</td><td className="num mono">{r.drew}</td><td className="num mono">{r.lost}</td><td className="num mono">{r.points}</td></tr>)}</tbody></table></div>}
        </section>
        <div className="stack">
          {run?.final && <section className="card"><div className="row spread"><h2>On the board</h2><button className="btn sm" onClick={() => setShut(!shut)}>{shut ? 'Show the scores' : 'Hide the scores'}</button></div><p className="mute">Ask for a prediction before each one.</p>{run.semis.map((g, i) => watch(g, `Semi-final ${i + 1}`))}{shut && run.semis.length > 0 ? <div className="cup-tie"><small className="mono">Final</small><p>Watch the semi-finals first, then show the scores.</p></div> : watch(run.final, 'Final')}{!shut && <p className="why"><b>{list[run.final.won === 1 ? run.final.b : run.final.a].name}</b> wins the cup.</p>}</section>}
          <section className="card"><h2>Add a team by code</h2><p className="mute">One on each line: a team name, then the brain code from their screen.{demo && ' The sample class has a few in already.'}</p><textarea aria-label="Team names and codes" rows={3} value={codes} onChange={(e) => setCodes(e.target.value.slice(0, 2000))} placeholder="Team Atlas 2K4B-9…" /></section>
        </div>
      </div>
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { lessonById, minutesFor, openNext, SETTLE, SPARE, TIMES } from '../../content/lessons.ts'
import { findLevel } from '../../content/find.ts'
import { programOf } from '../../content/levels.ts'
import { moduleById, MODULES } from '../../content/modules.ts'
import { toPython } from '../../engine/python.ts'
import { Blocks } from '../editor/Blocks.tsx'
import { PyView } from '../editor/Python.tsx'
import { Stage } from '../lab/Stage.tsx'
import { useRun } from '../lab/useRun.ts'
import { toneOf } from '../ui/tone.ts'
import { Icon } from '../ui/icons.tsx'
import { liveCount } from '../api/live.ts'
import { ExitBoard, FixCard, starter } from './Quick.tsx'
import { useClass } from './data.ts'
import { LiveButtons, useLive, VoteBoard } from './LiveControls.tsx'
import { asset, cx, Seg } from '../ui/ui.tsx'

const clock = (s: number) => `${s < 0 ? '-' : ''}${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, '0')}`

/** Full-screen lesson for the projector. The big words are for the class. The notes are for the teacher and can be hidden. */
export function Player({ id }: { id: string }) {
  const m = moduleById(id)!, l = lessonById(id)!
  // Coming back to a live lesson picks up where the class is
  const [i, setI] = useState(() => { const l = liveCount.get().live; return l?.m === id ? TIMES.findIndex((t) => t[0] === l.k) : 0 })
  const { pupils, cls } = useClass(), mins = (n: number) => minutesFor(TIMES[n][0], cls?.settings.double)
  const [left, setLeft] = useState<number>(() => mins(i) * 60)
  const [run, setRun] = useState(true)
  const [notes, setNotes] = useState(true)
  const [seen, setSeen] = useState(false)
  const [answer, setAnswer] = useState<string | null>(null)
  const [k, name] = TIMES[i], min = mins(i)
  const live = useLive(id, k)
  useEffect(() => {
    if (!run) return
    const end = Date.now() + left * 1000
    const t = setInterval(() => setLeft(Math.round((end - Date.now()) / 1000)), 500)
    return () => clearInterval(t)
  }, [run, i]) // eslint-disable-line react-hooks/exhaustive-deps
  const to = (n: number) => { if (n < 0 || n >= TIMES.length) return; setI(n); setLeft(mins(n) * 60); setAnswer(null); setSeen(false) }
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input,textarea,.blocks')) return; if (e.key === 'ArrowRight') to(i + 1); if (e.key === 'ArrowLeft') to(i - 1) }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  })
  const board = k === 'share' ? l.share.ask : k === 'main' ? l.main.steps : null
  const next = MODULES[m.n + 1]
  const list = pupils ?? [], first = k === 'hook' ? starter(list, MODULES[m.n - 1]) : null
  return (
    <div className="player">
      <div className="player-top">
        <nav className="path" aria-label="Lesson parts">{TIMES.map(([kk, n], j) => <button key={kk} aria-current={j === i ? 'step' : undefined} onClick={() => to(j)}>{n} <span className="mono">{mins(j)}</span></button>)}</nav>
        <div className="row"><LiveButtons l={live} /><button className={cx('timer mono', left < 0 && 'over')} onClick={() => setRun(!run)} ><Icon id={run ? 'pause' : 'play'} size={16} /><span className="sr">{run ? 'Pause the timer' : 'Start the timer'}, time left </span>{clock(left)}</button><button className="btn sm" onClick={() => setNotes(!notes)} aria-pressed={!notes}>{notes ? 'Hide my notes' : 'Show my notes'}</button></div>
      </div>
      {answer ? <div className="player-answer"><div className="row spread" style={{ padding: '10px 18px' }}><h2>{findLevel(answer)!.title}</h2><button className="btn sm" onClick={() => setAnswer(null)}><Icon id="back" size={16} />Back to the lesson</button></div><Answer id={answer} bare /></div> : (
        <div className={cx('player-body', !notes && 'wide')}>
          <section className={cx(`board c-${toneOf(i)}`, (k === 'hook' || k === 'reflect') && 'with-bot')} key={i}>
            {(k === 'hook' || k === 'reflect') && !live.on?.vote && <img className="board-bot" src={asset(`art/${m.id}.webp`)} alt="" />}<p className="note">{m.title}. {name}, {min} minutes</p>
            <p className="say">{k === 'hook' ? l.hook.say : k === 'predict' ? l.predict.say : k === 'main' ? l.main.say : k === 'share' ? l.share.say : l.reflect.say}</p>
            {openNext(id, k) && <p className="open-next"><Icon id="eye" size={26} />{openNext(id, k)}</p>}
            {board && !(k === 'share' && live.on?.vote) && <ol className="board-list">{board.map((x) => <li key={x}>{x}</li>)}</ol>}
            {k === 'reflect' && (seen ? <ExitBoard list={list} m={m} names={false} big /> : list.some((s) => s.p.quiz[`exit:${id}`]) && <button className="btn main vote-go" onClick={() => setSeen(true)}><Icon id="chart" size={18} />Show what the class said</button>)}
            {k === 'share' && <VoteBoard l={live} m={id} />}
            {live.err && <p className="note warn" role="alert">{live.err}</p>}
            {live.on && k !== 'share' && live.c.here > 0 && <div className="live-done"><span className="vote-bar"><i style={{ width: `${(live.c.done / live.c.here) * 100}%` }} /></span><b>{live.c.done} of {live.c.here} have finished this step</b></div>}
            {k === 'hook' && <dl className="words big">{l.words.map(([w, d]) => <div key={w}><dt>{w}</dt><dd>{d}</dd></div>)}</dl>}
          </section>
          {notes && (
            <aside className="notes" aria-label="Teacher notes">
              <h2>Your notes</h2>
              {first && <FixCard m={first.m} n="Last week's mix-up" />}
              {k === 'hook' && <div className="brief"><h3>If you only read one thing</h3><p>{l.brief}</p></div>}
              {k === 'hook' && <div><h3>Before this, {SETTLE.min} minutes</h3><p>{SETTLE.say}</p></div>}
              {(k === 'hook' || k === 'main') && <div><h3>Who sits with whom</h3><p>{l.group}</p></div>}
              {!live.on && live.id && <div><h3>New: go live</h3><p>Press Go live and every student's screen follows this lesson. Eyes up pauses all of them while you talk.</p></div>}
              {live.on && live.demo && <div><h3>See what students see</h3><p>Open <a href="#home">the student side</a> in this demo. Your lesson stays live.</p></div>}
              <div><h3>Say</h3><p>Read the large text aloud, or put it in your own words.</p></div>
              {k === 'hook' && <div><h3>Do</h3><p>{l.hook.do}</p></div>}
              {(k === 'predict' || k === 'main') && <div><h3>Students should see</h3><p>{l[k].see}</p></div>}
              {(k === 'main' || k === 'predict') && <div><h3>If something goes wrong</h3>{l.problems.map((p) => <details key={p.what}><summary>{p.what}</summary><p>{p.fix}</p></details>)}</div>}
              {k === 'main' && <div><h3>Short of time?</h3><p>{l.short}</p></div>}
              {k === 'main' && l.answers.length > 0 && <div><h3>Show me the answer</h3><p>Runs our tested answer on the board.</p><div className="row" style={{ marginTop: 8 }}>{l.answers.map((a) => <button key={a} className="btn sm" onClick={() => setAnswer(a)}><Icon id="play" size={14} />{findLevel(a)!.title}</button>)}</div></div>}
              {k === 'main' && !l.answers.length && <div><h3>Answers</h3><p>There is no single answer here. Check that the plan names a user, a need and a test.</p></div>}
              {k === 'share' && <div><h3>What good answers sound like</h3>{l.share.ask.map((q, n) => <details key={q}><summary>{q}</summary><p>{l.share.listen[n]}</p></details>)}</div>}
              {k === 'share' && <div><h3>Tip</h3><p>Wait five seconds after each question. Someone will fill the silence.</p></div>}
              {k === 'reflect' && <div><h3>Quick check first</h3><p>One question, on their own, no talking. Then show the answers and ask someone who changed their mind to say why.</p><h3 style={{ marginTop: 10 }}>If many get it wrong</h3><p>Leave it. A three-minute fix is ready for the start of the next class, with groups.</p></div>}
              {k === 'reflect' && <div><h3>Before the bell</h3><p>{SPARE.min} minutes are left over on purpose. {SPARE.say} {next ? `Next time: ${next.title}.` : 'That was the last lesson. Certificates are in each portfolio.'}</p></div>}
              {(id === 'm0' || id === 'm11') && k === 'hook' && <div><h3>Before and after</h3><p>{id === 'm0' ? 'Leave the ten starting questions until the last five minutes, or the start of next week. Nobody should meet a robot course through a quiz. They are at the top of the Course list.' : 'Students can now answer the ten end questions. The class page puts both sets side by side.'}</p></div>}
              <div><h3>No Wi-Fi?</h3><p>Use <a href={`#teacher-print-offline-${id}`}>{l.offline.title}</a> instead. It needs: {l.offline.need.toLowerCase()}.</p></div>
            </aside>
          )}
        </div>
      )}
      <div className="player-foot"><button className="btn" disabled={i === 0} onClick={() => to(i - 1)}><Icon id="back" size={18} />Back</button><span className="grow" />{i < TIMES.length - 1 ? <button className="btn main" onClick={() => to(i + 1)}>{TIMES[i + 1][1]}<Icon id="next" size={18} /></button> : <a className="btn main" href="#teacher" onClick={() => { if (live.on) live.send(null) }}>End lesson</a>}</div>
    </div>
  )
}

export function Answer({ id, bare }: { id: string; bare?: boolean }) {
  const l = findLevel(id)!
  const prog = useMemo(() => programOf(l.model), [l])
  const py = useMemo(() => toPython(prog), [prog])
  const [lang, setLang] = useState<'blocks' | 'python'>(l.module >= 8 && l.module < 11 ? 'python' : 'blocks')
  const run = useRun(l.sites, { goal: l, onEnd: (_, i) => (i + 1 < l.sites.length ? 'next' : 'stop') })
  return (
    <div className={bare ? 'split in-player' : 'split'}>
      <div className="view"><Stage run={run} title={l.sites.length > 1 ? `Site ${run.index + 1} of ${l.sites.length}` : l.title} /></div>
      <div className="side">
        {!bare && <h1 style={{ fontSize: '1.6rem' }}>{l.title}</h1>}
        <p className="mute">{l.brief}</p>
        <div className="row"><button className="btn main" onClick={() => run.start(prog)} disabled={run.state === 'running'}><Icon id="play" size={18} />Run the answer</button><button className="btn quiet mono" onClick={() => run.setSpeed(run.speed === 1 ? 2 : run.speed === 2 ? 4 : run.speed === 4 ? 8 : 1)} aria-label={`Speed ${run.speed} times`}>{run.speed}×</button><Seg label="Language" value={lang} onChange={setLang} options={[['blocks', 'Blocks'], ['python', 'Python']]} /></div>
        <div className="code-card">{lang === 'python' ? <PyView code={py.text} active={py.lines[run.active]} /> : <Blocks program={prog} blocks={[]} site={run.site} active={run.active} />}</div>
        <p className="note">This is one good answer. Others can be just as right.</p>
      </div>
    </div>
  )
}

import { routeOf } from '../../content/extra.ts'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { BADGES, gradeName, gradeOf, lookOf, moduleDone, XP } from '../../content/game.ts'
import { level, programOf } from '../../content/levels.ts'
import { coreOf, MODULES, nextStep, PARTS, stageKey, STAGE_NAME, WHEN, type Module, type PartId, type Question, type Stage } from '../../content/modules.ts'
import { toPython } from '../../engine/python.ts'
import { Blocks } from '../editor/Blocks.tsx'
import { PyView } from '../editor/Python.tsx'
import { Lab } from '../lab/Lab.tsx'
import { Stage as View } from '../lab/Stage.tsx'
import { useRun } from '../lab/useRun.ts'
import { completeStage, countRun, patchProgress, saveNote, saveReflection, settings, useProgress } from '../store.ts'
import { FolderBand } from './FolderBand.tsx'
import { Icon } from '../ui/icons.tsx'
import { toneOf } from '../ui/tone.ts'
import { asset, cx, Medal, Sheet } from '../ui/ui.tsx'
import { FilmSlot } from '../ui/unit.tsx'
import { go } from '../nav.ts'
import { BenchView } from './BenchView.tsx'
import { caseById, CaseView } from './Case.tsx'
import { IdeaView, RealWorldView, Recall } from './Explore.tsx'
import { PredictRound } from './Predict.tsx'
import { ExitCheck } from './ExitCheck.tsx'
import { Meet } from './Meet.tsx'
import { TraceView } from './Trace.tsx'
import { pageFor } from '../../content/handbook.ts'
import { TRACES } from '../../content/traces.ts'
import { OpenRun, PlanForm, Present } from './Project.tsx'
import { useOpenTo } from './Missions.tsx'
import { AfterView, PlantView, PrintView, RealView, StripView, VoteView } from './ClassSteps.tsx'
import { openingFor } from '../../content/matches.ts'
import { NEXT_JOBS } from '../../content/steps.ts'
import { canRead, readPage } from '../ui/read.ts'
import { student, useBackend } from '../api/client.ts'

const nameOf = (s: Stage) => (s.k === 'level' ? s.role : STAGE_NAME[s.k])

export function ModulePage({ m, at }: { m: Module; at: number }) {
  const p = useProgress((x) => x)
  const openTo = useOpenTo()
  const i = Math.min(m.stages.length, Math.max(0, at))
  // The class steps lead into each other. Anything after them is a choice, so it leads back to the last page.
  const next = () => { speechSynthesis?.cancel(); go(`${m.id}-${m.stages[i]?.when === 'class' && m.stages[i + 1]?.when === 'class' ? i + 2 : m.stages.length + 1}`) }
  const workshop = useBackend((b) => !!student(b)?.class.settings.workshop)
  const nav = useRef<HTMLElement>(null), [film, setFilm] = useState(false)
  useEffect(() => { const a = nav.current?.querySelector<HTMLElement>('[aria-current]'); if (a) nav.current!.scrollLeft = a.offsetLeft - 60 }, [i, m.id])
  if (m.n > openTo) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>Not open yet</h1><p>Your class is working through this together. Your teacher opens each module when it is time.</p><a className="btn main" href="#home">Back to missions</a></div>
  const FINISH = <a href={`#${m.id}-${m.stages.length + 1}`} aria-current={i === m.stages.length ? 'step' : undefined}><span className="nm">Finish</span></a>
  return (
    <div className="with-path">
      <nav ref={nav} className="path steps" aria-label={`Steps in ${m.title}`}>
        <button className="film-chip" onClick={() => setFilm(true)}><Icon id="play" size={15} /><span className="nm">Intro video</span></button>
        {canRead() && <button className="film-chip read" onClick={() => readPage()}><Icon id="speaker" size={15} /><span className="nm">Read aloud</span></button>}
        {m.stages.map((s, k) => { if (s.k === 'passport' && !workshop) return null; const d = !!p.done[stageKey(m, k)], cut = k > 0 && s.when !== m.stages[k - 1].when; return <Fragment key={k}>{cut && s.when === 'time' && FINISH}{cut && <span className="when">{WHEN[s.when!]}</span>}<a href={`#${m.id}-${k + 1}`} aria-current={k === i ? 'step' : undefined} className={cx(d && 'done', s.when !== (m.stages[i]?.when ?? 'class') && 'off')}>{d && <Icon id="check" size={15} />}<span className="nm">{nameOf(s)}</span>{d && <span className="sr"> done</span>}</a></Fragment> })}
      </nav>
      {film && <Sheet title={m.title} onClose={() => setFilm(false)} wide><FilmSlot id={m.id} wide open /></Sheet>}
      {i === m.stages.length ? <Finish m={m} /> : <StageView key={`${m.id}${i}`} m={m} s={m.stages[i]} k={stageKey(m, i)} next={next} />}
    </div>
  )
}

function StageView({ m, s, k, next }: { m: Module; s: Stage; k: string; next: () => void }) {
  const [done, setDone] = useState<{ score: number; cm: number } | null>(null)
  if (s.k === 'level') return <Lab level={level(s.id)!} onNext={next} step={s.when === 'class' ? `Step ${m.stages.indexOf(s) + 1} of ${coreOf(m).length}` : WHEN[s.when!]} />
  if (s.k === 'boss') return <Boss next={next} />
  if (s.k === 'case') return <CaseView c={caseById(s.id)!} onDone={next} doneLabel="Next" />
  if (s.k === 'strip') return <StripView m={m} onDone={() => { completeStage(k, XP.idea); next() }} />
  if (s.k === 'vote') return <VoteView m={m} onDone={() => { completeStage(k, XP.idea); next() }} />
  if (s.k === 'plant') return <PlantView m={m} onDone={() => { completeStage(k, XP.idea * 2); next() }} />
  if (s.k === 'print') return <PrintView m={m} onDone={() => { completeStage(k, XP.idea); next() }} />
  if (s.k === 'real') return <RealView m={m} onDone={() => { completeStage(k, XP.idea); next() }} />
  if (s.k === 'after') return <AfterView m={m} onDone={() => { completeStage(k, XP.plan); next() }} />
  if (s.k === 'watch') return <Watch s={s} onDone={() => { completeStage(k, XP.watch); next() }} />
  if (s.k === 'recall') return <Recall m={m} onDone={() => { completeStage(k, XP.recall); next() }} />
  if (s.k === 'idea') return <IdeaView m={m} onDone={(won) => { if (won) completeStage(k, XP.idea); next() }} />
  if (s.k === 'world') return <RealWorldView m={m} onDone={() => { completeStage(k, XP.world); next() }} />
  if (s.k === 'trace') return <TraceView t={TRACES[m.id]} onDone={() => { completeStage(k, XP.trace); next() }} />
  if (s.k === 'exit') return <ExitCheck m={m} onDone={() => { completeStage(k, XP.exit); next() }} />
  if (s.k === 'build') return <Build onDone={() => { completeStage(k, XP.build); next() }} />
  if (s.k === 'passport') return <Passport onDone={() => { completeStage(k, XP.passport); next() }} />
  if (s.k === 'meet') return <Meet onDone={() => { completeStage(k, XP.meet); next() }} />
  if (s.k === 'plan') return <PlanForm onDone={() => { completeStage(k, XP.plan); next() }} />
  if (s.k === 'openrun') return <OpenRun onDone={() => { completeStage(k, XP.openrun); next() }} />
  if (s.k === 'present') return <Present onDone={() => { completeStage(k, XP.present); next() }} />
  if (s.k === 'reflect') return <Reflect m={m} s={s} k={k} next={next} />
  return (
    <div style={{ position: 'relative' }}>
      <PredictRound site={s.site} code={s.code} ask={s.ask} onDone={(score, cm) => { setDone({ score, cm }); completeStage(k, XP.predict) }} />
      {done && <div className="result ok" style={{ position: 'fixed' }} role="status"><h3>{done.cm < 8 ? 'Spot on' : done.cm < 20 ? 'Close' : 'Worth a second look'}: {Math.round(done.cm)} cm out</h3><p>{s.learn}</p><button className="btn main" autoFocus onClick={next}>Next<Icon id="next" size={18} /></button></div>}
    </div>
  )
}
function Boss({ next }: { next: () => void }) {
  const relaxed = settings.use((s) => s.relaxed)
  const l = useMemo(() => { const b = level('boss')!; return relaxed ? { ...b, maxTime: 900 } : b }, [relaxed])
  return <Lab key={String(relaxed)} level={l} onNext={next} base={XP.boss} extra={<div className="why"><b>Boss mission.</b> One program has to work in three buildings, one after another. {relaxed ? 'Relaxed mode is on, so there is no time limit.' : 'The robot has a time limit in each one. You can turn that off in Settings with relaxed mode.'}</div>} />
}

export function Quiz({ qs, onDone, doneLabel = 'Next' }: { qs: Question[]; onDone: () => void; doneLabel?: string }) {
  const [i, setI] = useState(0)
  const [pick, setPick] = useState<number>()
  const q = qs[i]
  const right = pick === q.answer
  return (
    <div className="quiz">
      {qs.length > 1 && <p className="note">Question {i + 1} of {qs.length}</p>}
      <h2>{q.q}</h2>
      <div className="opts">{q.options.map((o, k) => <button key={o} className={cx('opt', pick === k && (right ? 'right' : 'wrong'))} disabled={right} onClick={() => setPick(k)} aria-pressed={pick === k}>{o}{pick === k && <Icon id={right ? 'check' : 'x'} />}</button>)}</div>
      {pick !== undefined && <p className="why" role="status">{right ? q.why : 'Not that one. Run it again and watch closely, then have another go.'}</p>}
      {right && <button className="btn main" onClick={() => { if (i + 1 < qs.length) { setI(i + 1); setPick(undefined) } else onDone() }}>{i + 1 < qs.length ? 'Next question' : doneLabel}<Icon id="next" size={18} /></button>}
    </div>
  )
}
function Watch({ s, onDone }: { s: Extract<Stage, { k: 'watch' }>; onDone: () => void }) {
  const prog = useMemo(() => programOf(s.code), [s])
  const py = useMemo(() => toPython(prog), [prog])
  const [seen, setSeen] = useState(false)
  const run = useRun(useMemo(() => [s.site], [s]), { goal: useMemo(() => ({ checks: [], maxTime: s.maxTime }), [s]), onEnd: () => { setSeen(true); return 'stop' } })
  const pace = s.speed ?? 1
  useEffect(() => run.setSpeed(pace), [pace]) // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => { run.start(prog); countRun() }
  return (
    <div className="split">
      <div className="view"><View run={run} title={s.site.name} /></div>
      <div className="side">
        <h2>{s.ask}</h2>
        <div className="code-card">{s.python ? <PyView code={py.text} active={py.lines[run.active]} /> : <Blocks program={prog} blocks={[]} site={s.site} active={run.active} />}</div>
        <div className="row"><button className={cx('btn', seen ? 'quiet' : 'main')} onClick={start} disabled={run.state === 'running'}><Icon id="play" size={18} />{seen ? 'Run it again' : 'Run'}</button><button className="btn quiet" onClick={() => run.setSpeed(run.speed === pace ? (pace > 1 ? 1 : 0.5) : pace)} aria-pressed={run.speed !== pace}>{run.speed !== pace ? (pace > 1 ? `${pace} times speed` : 'Normal speed') : pace > 1 ? 'Real speed' : 'Slow motion'}</button></div>
        {seen && <Quiz qs={s.questions} onDone={onDone} />}
      </div>
    </div>
  )
}
function Build({ onDone }: { onDone: () => void }) {
  const [on, setOn] = useState<PartId[]>([])
  const [no, setNo] = useState<string | null>(null)
  const [test, setTest] = useState<PartId | null>(null)
  const [tested, setTested] = useState<PartId[]>([])
  const want = PARTS[on.length]
  // A fixed shuffle, so the answer isn't always the first one left
  const tray = useMemo(() => [3, 5, 0, 6, 2, 4, 1].map((i) => PARTS[i]), [])
  return (
    <div className="split">
      <div className="view"><BenchView parts={on} added={on[on.length - 1]} test={test} /></div>
      <div className="side">
        {want ? (
          <>
            <p className="note">Part {on.length + 1} of {PARTS.length}</p>
            <h2>{want.ask}</h2>
            <div className="picks parts">{tray.filter((p) => !on.includes(p.id)).map((p) => <button key={p.id} className={`c-${toneOf(tray.indexOf(p))}`} onClick={(e) => { if (p.id === want.id) { fit(e.currentTarget); setOn([...on, p.id]); setNo(null) } else setNo(`${p.name}: ${p.job.toLowerCase().replace(/\.$/, '')}. Not what it needs right now.`) }}><img src={asset(`art/part-${p.id}.webp`)} alt="" width={76} height={76} />{p.name}</button>)}</div>
            {no && <p className="why" role="status">{no}</p>}
            {on.length > 0 && !no && <p className="why" role="status"><b>{PARTS[on.length - 1].name} fitted.</b> {PARTS[on.length - 1].job}</p>}
          </>
        ) : (
          <>
            <h2>Built. Now test every part.</h2>
            <div className="opts tests">{PARTS.map((p) => <button key={p.id} className={cx('opt', tested.includes(p.id) && 'right')} onClick={() => { setTest(p.id); if (!tested.includes(p.id)) setTested([...tested, p.id]) }}><img src={asset(`art/part-${p.id}.webp`)} alt="" width={52} height={52} /><span>{p.name}{test === p.id && <small style={{ display: 'block' }}>{p.job}</small>}</span>{tested.includes(p.id) && <Icon id="check" />}</button>)}</div>
            <button className="btn main" disabled={tested.length < PARTS.length} onClick={onDone}>{tested.length < PARTS.length ? `${PARTS.length - tested.length} still to test` : 'Next'}</button>
          </>
        )}
      </div>
    </div>
  )
}
/** The part you chose crosses the screen to the robot. */
function fit(b: HTMLElement) {
  const img = b.querySelector('img'), to = document.querySelector('.split .view')?.getBoundingClientRect()
  if (!img || !to || !settings.get().motion || !img.animate) return
  const a = img.getBoundingClientRect(), c = img.cloneNode() as HTMLElement
  c.style.cssText = `position:fixed;z-index:60;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;pointer-events:none`
  document.body.append(c)
  const x = to.left + to.width / 2 - a.left - a.width / 2, y = Math.max(to.top, 60) + to.height * 0.45 - a.top - a.height / 2
  c.animate([{ transform: 'none' }, { transform: `translate(${x * 0.55}px, ${y * 0.75 - 40}px) scale(1.7) rotate(-14deg)`, offset: 0.55 }, { transform: `translate(${x}px, ${y}px) scale(.7)`, opacity: 0.1 }], { duration: 560, easing: 'cubic-bezier(.4, 0, .3, 1)' }).onfinish = () => c.remove()
}
const PASSPORT = ['Built a robot from a kit', 'Named the hub, motors and sensors', 'Ran a first program on a tablet', 'Used a colour or force sensor', 'Drove a square on the garden mat', 'Steered around the pool']
const PASS_ART = ['m1', 'part-motors', 'part-hub', 'part-colour', 'm3', 'm4']
function Passport({ onDone }: { onDone: () => void }) {
  const got = useProgress((p) => p.passport)
  return (
    <div className="flood c-amber"><div className="wrap narrow stack">
      <h1>Were you at the workshop?</h1>
      <p className="mute">If Glow Group came to your school, tick what you did on the day. If not, skip this. You will cover all of it here.</p>
      <div className="opts pass">{PASSPORT.map((t, i) => { const on = got.includes(t); return <button key={t} className={cx('opt', on && 'right')} aria-pressed={on} onClick={() => patchProgress({ passport: on ? got.filter((x) => x !== t) : [...got, t] })}><img src={asset(`art/${PASS_ART[i]}.webp`)} alt="" width={64} height={64} /><span>{t}</span>{on && <i className="stamp" aria-hidden="true"><Icon id="check" size={22} /></i>}</button> })}</div>
      <button className="btn main" onClick={onDone}>{got.length ? 'Stamp my Workshop Passport' : 'I was not there. Carry on'}</button>
    </div></div>
  )
}
function Reflect({ m, s, k, next }: { m: Module; s: Extract<Stage, { k: 'reflect' }>; k: string; next: () => void }) {
  const old = useProgress((p) => p.reflect[m.id]?.text ?? '')
  const [t, setT] = useState(old)
  const [quote, setQuote] = useState(useProgress((p) => p.folder[`quote:${m.id}`]?.text === 'yes'))
  const words = t.trim().split(/\s+/).filter(Boolean).length
  return (
    <div className={`flood c-${toneOf(m.n)}`}><div className="wrap narrow stack reflect">
      <h1>Look back</h1>
      <p style={{ fontSize: '1.1rem' }}>{s.prompt}</p>
      <div className="picks">{s.starters.map((x) => <button key={x} onClick={() => setT((o) => `${o.trimEnd()}${o.trim() ? ' ' : ''}${x} `)}>{x}...</button>)}</div>
      <label className="field">Your reflection<textarea value={t} onChange={(e) => setT(e.target.value)} maxLength={2000} /></label>
      <label className="row tick-line"><input type="checkbox" checked={quote} onChange={(e) => setQuote(e.target.checked)} /><span>My teacher may quote this in a report or at a parent-teacher meeting</span></label>
      <p className="note">Only you and your teacher can read this{quote ? ', unless your teacher quotes it as you agreed above' : ''}. Leave out anything private, such as surnames, addresses or health details.</p>
      <button className="btn main" disabled={words < 8} onClick={() => { saveReflection(m.id, k, t.trim()); saveNote(`quote:${m.id}`, quote ? 'yes' : ''); next() }}>{words < 8 ? `${8 - words} more word${words === 7 ? '' : 's'} to save` : 'Save to my portfolio'}</button>
      {s.when === 'class' ? null : <button className="btn quiet" onClick={() => { saveNote(`told:${m.id}`, 'yes'); completeStage(k, 5); next() }}>I talked it over with my teacher instead</button>}
    </div></div>
  )
}
function Finish({ m }: { m: Module }) {
  const p = useProgress((x) => x)
  const full = moduleDone(p, m.id)
  const workshop = useBackend((b) => !!student(b)?.class.settings.workshop)
  const opened = useBackend((b) => student(b)?.class.settings.matches) === 'off' ? undefined : openingFor(m.id)
  const left = m.stages.map((_, i) => i).filter((i) => m.stages[i].when === 'class' && !p.done[stageKey(m, i)])
  const more = (['time', 'home'] as const).map((w) => [w, m.stages.map((s, i) => [s, i] as const).filter(([s]) => s.when === w && (s.k !== 'passport' || workshop))] as const).filter(([, l]) => l.length)
  const chip = (i: number) => <a key={i} className="btn sm" href={`#${m.id}-${i + 1}`}>{!!p.done[stageKey(m, i)] && <Icon id="check" size={15} />}{nameOf(m.stages[i])}</a>
  const nextM = MODULES[m.n + 1]
  const bdg = BADGES.find((b) => b.id === m.badge.id)!, grade = gradeOf(bdg, p)
  const stars = m.stages.reduce((a, s) => a + (s.k === 'level' ? (p.done[`l:${s.id}`]?.stars ?? 0) : 0), 0), max = m.stages.filter((s) => s.k === 'level').length * 3
  useEffect(() => { document.querySelector('main')?.scrollTo?.(0, 0) }, [])
  return (
    <div className={cx('flood end', `c-${toneOf(m.n)}`)}>{full && <img src={asset(`art/${m.id}.webp`)} alt="" className="end-art" />}<div className="wrap narrow intro">
      <div className="row won-medal"><Medal id={m.badge.id} size={176} look={lookOf(bdg, grade)} off={!full} /><div><p className="note">{full ? `${gradeName(bdg, grade)} badge` : 'Badge'}</p><h1>{m.badge.name}</h1><p className="mute">{full && bdg.tiers[grade] ? `For ${gradeName(bdg, grade + 1).toLowerCase()}: ${bdg.tiers[grade].line[0].toLowerCase()}${bdg.tiers[grade].line.slice(1)}. You have ${bdg.tiers[grade].got(p)} of ${bdg.tiers[grade].need} stars.` : m.badge.line}</p></div></div>
      {max > 0 && <p className="mono">{stars} of {max} stars in this module</p>}
      {opened && <a className={cx('card cm-opened', !full && 'not')} href={full ? `#match-new.${opened.id}` : '#matches'}><img src={asset(opened.pic)} alt="" /><span><small className="mono">{full ? 'This opened' : 'Finish the class steps to open'}</small><b>{opened.name}</b><span>{opened.line}</span></span>{full ? <span className="btn main sm">Try it on a classmate<Icon id="arrow" size={16} /></span> : <Icon id="lock" size={22} />}</a>}
      {!full && <div className="card"><h3>Still to do</h3><div className="row">{left.map(chip)}</div></div>}
      {full && NEXT_JOBS[m.id] && <div className="card"><h3>Pick a job</h3><p className="mute">Each one starts with an empty program. You only need one.</p><div className="row">{NEXT_JOBS[m.id].map(([id, t]) => <a key={id} className="btn sm" href={`#level-${id}`}>{!!p.done[`l:${id}`] && <Icon id="check" size={15} />}{t}</a>)}</div></div>}
      {more.map(([w, l]) => <div key={w} className="card"><h3>{WHEN[w]}</h3><div className="row">{l.map(([, i]) => chip(i))}</div></div>)}
      {m.stretch && <a className="card" style={{ textDecoration: 'none', color: 'inherit' }} href={`#level-${m.stretch}`}><div className="row spread"><div><h3>Stretch: {level(m.stretch)!.title}</h3><p className="mute">{level(m.stretch)!.brief}</p></div><span className="mono">{p.done[`l:${m.stretch}`] ? 'Done' : `+${XP.stretch} XP`}</span></div></a>}
      <a className="card" style={{ textDecoration: 'none', color: 'inherit' }} href={`#handbook-${m.id}`}><div className="row spread"><div><h3>Handbook: {pageFor(m.id)!.name}</h3><p className="mute">{pageFor(m.id)!.line}</p></div><Icon id="book" size={24} /></div></a>
      {full && m.n >= 6 && !routeOf(p) && <a className="card" style={{ textDecoration: 'none', color: 'inherit' }} href="#extras"><div className="row spread"><div><h3>Choose your route</h3><p className="mute">Coder, Investigator or Designer. Three ways through the second half.</p></div><Icon id="route" size={24} /></div></a>}
      {full && <FolderBand />}
      <div className="row">{left.length > 0 && <a className="btn main" href={`#${m.id}-${nextStep(p.done, m) + 1}`}>Carry on<Icon id="next" size={18} /></a>}{nextM ? <a className={cx('btn', full && 'main')} href={`#${nextM.id}-1`}>Next: {nextM.title}</a> : <a className="btn main" href="#portfolio">Go to my portfolio</a>}<a className="btn" href="#home">Missions</a></div>
    </div></div>
  )
}

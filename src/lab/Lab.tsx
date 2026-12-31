import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Level } from '../../content/levels.ts'
import { programOf } from '../../content/levels.ts'
import { raceOf } from '../../content/race.ts'
import { XP } from '../../content/game.ts'
import { checkLabel, gapOf, judgeRun, runCheck, stopEarly, type Gap, type Verdict } from '../../engine/judge.ts'
import { countBlocks, emptyProgram, fitsBlocks } from '../../engine/program.ts'
import { parsePython, PythonError, toPython } from '../../engine/python.ts'
import { runAll, type Sim } from '../../engine/sim.ts'
import type { Program } from '../../engine/types.ts'
import { Blocks } from '../editor/Blocks.tsx'
import { Arrange } from '../editor/Arrange.tsx'
import { PyEdit, PyView } from '../editor/Python.tsx'
import { countRun, ls, recordFail, recordPass, saveNote, setSettings, settings, takeHint, useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { miss, wakeSound, win } from '../ui/sound.ts'
import { burst } from '../ui/motion.ts'
import { cx, Seg, Sheet, Stars, Switch } from '../ui/ui.tsx'
import { Stage } from './Stage.tsx'
import { PairBar } from './Pair.tsx'
import { Jump, Rewind } from './Rewind.tsx'
import { useRun, type Run } from './useRun.ts'

const Scout = lazy(() => import('./Scout.tsx').then((m) => ({ default: m.Scout })))

// One challenge from brief to stars. The robot stays in view while the code runs, on every size of screen.

export type LabProps = {
  level: Level
  onNext?: () => void
  nextLabel?: string
  /** Called with a passing program. The league uses it to send the run to the server. */
  onPass?: (p: Program, py: string, s: Sim, stars: number) => void
  base?: number
  /** Practice runs (the league, a teacher's preview) don't write to the student's record. */
  quiet?: boolean
  startWith?: string
  ghosts?: Program[]
  extra?: React.ReactNode
  /** Where to drive this mission by hand against the program. Left out, it is worked out for ordinary missions. */
  race?: string
  oneChange?: string
  /** Lines to put in order in place of typing. */
  bank?: string[]
  /** Where this is in the module, for phones, where the row of steps is only bars. */
  step?: string
}

/** The path has no blocks, so the shared wording about blocks is put in Python's own words. */
const inPython = (t: string) => t.replace('a repeat until block', 'a while loop').replace('a repeat block', 'a for loop').replace('an if block', 'an if').replace('your own block', 'a function').replace('Tap a block to add it', 'Add a line').replace(/\bblock(s?)\b/g, 'command$1')

type RunResult = { was?: number; v: Verdict; stars: number; time: number; blocks: number; better?: boolean; site: number; gap?: Gap | null; stars3: { label: string; ok: boolean }[] }

export function Lab({ level, onNext, nextLabel = 'Next', onPass, base = XP.level, quiet, startWith, ghosts, extra, oneChange, bank, step: where, race }: LabProps) {
  const key = `glow-draft:${level.id}`
  const first = useMemo(() => {
    const saved = startWith ?? ls.get(key)
    try { return saved !== null && saved !== undefined ? parsePython(saved) : programOf(level.start ?? '') } catch { return programOf(level.start ?? '') }
  }, [level.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const [program, setProgram] = useState<Program>(first)
  const [text, setText] = useState(() => { const s = startWith ?? ls.get(key); return s ?? level.start ?? toPython(first).text })
  const [lang, setLang] = useState<'blocks' | 'python'>(level.python ? 'python' : 'blocks')
  const [err, setErr] = useState<{ line: number; message: string } | null>(null)
  const [past, setPast] = useState<{ p: Program; t: string }[]>([])
  // Notes taken by driving round the site before writing anything. Only where the site is known: finding the way is the task on the others.
  const canScout = !quiet && !level.id.startsWith('p-') && level.sites.length === 1 && level.module < 11
  const [scout, setScout] = useState(false)
  const [notes, setNotes] = useState<string[]>([])
  const [sheet, setSheet] = useState<'hints' | 'more' | null>(null)
  const [result, setResult] = useState<RunResult | null>(null)
  const [real, setReal] = useState(false)
  const [ghostOn, setGhostOn] = useState(true)
  /** Watching a passing run again, from cameras by the side of the site. */
  const [film, setFilm] = useState(false)
  const pure = level.id.startsWith('p-')
  const word = (t: string) => (pure ? inPython(t) : t)
  const st = settings.use((s) => s)
  const tries = useProgress((p) => p.tries[level.id] ?? 0)
  const best = useProgress((p) => p.best[level.id])
  // Once someone starts coding, a phone needs the space more than the wording
  const [slim, setSlim] = useState(false)
  const [edited, setEdited] = useState(false)
  const passed = useRef<Sim[]>([])
  const progRef = useRef(program)
  progRef.current = program
  const say = useRef<HTMLDivElement>(null)
  const filmRef = useRef(film), bestRef = useRef(best?.time)
  filmRef.current = film
  bestRef.current = best?.time

  const onEnd = useCallback((s: Sim, i: number): 'next' | 'stop' => {
    const v = judgeRun(s, level)
    if (say.current) say.current.textContent = `${s.log.slice(-12).join(' ')} ${v.pass ? 'Passed.' : `${v.headline}. ${v.detail}`}`
    if (v.pass) {
      passed.current.push(s)
      if (i + 1 < level.sites.length) return 'next'
      const all = passed.current
      const extraStars = level.stars.map((c) => ({ label: word(checkLabel(c)) + (c.k === 'maxTime' && all.length > 1 ? ' on each site' : ''), ok: all.every((x) => runCheck(c, x, level).ok) }))
      if (pure) { v.headline = word(v.headline); v.detail = word(v.detail) }
      const stars = 1 + extraStars.filter((x) => x.ok).length
      const time = Math.round(all.reduce((a, x) => a + x.t, 0) * 100) / 100
      const py = toPython(progRef.current).text
      const was = filmRef.current ? undefined : bestRef.current
      const r = quiet ? { better: false } : recordPass(level.id, progRef.current, py, time, stars, base)
      setResult({ was, v, stars, time, blocks: countBlocks(progRef.current), better: r.better, site: i, stars3: extraStars })
      win()
      setTimeout(() => { const b = document.querySelector('.result .stars')?.getBoundingClientRect(); if (b) burst(b.left + b.width / 2, b.top, 14 + stars * 14, 0.7 + stars * 0.13) }, 380)
      onPass?.(progRef.current, py, s, stars)
    } else {
      miss()
      if (!quiet) recordFail(level.id, v.headline, toPython(progRef.current).text)
      setResult({ v, stars: 0, time: s.t, blocks: countBlocks(progRef.current), site: i, gap: gapOf(s, level), stars3: [] })
    }
    return 'stop'
  }, [level, quiet, base, onPass])
  const run = useRun(level.sites, { goal: level, onEnd })

  const change = (p: Program) => {
    setPast((h) => [...h, { p: program, t: text }].slice(-60))
    setProgram(p)
    if (!edited && toPython(p).text !== toPython(program).text) { setEdited(true); setSlim(true) }
    const t = toPython(p).text
    setText(t)
    setErr(null)
    if (!quiet) ls.set(key, t)
    if (run.state !== 'idle') { run.reset(); setResult(null) }
  }
  const typed = (t: string) => {
    if (!edited) { setEdited(true); setSlim(true) }
    setText(t)
    if (!quiet) ls.set(key, t)
    if (run.state !== 'idle') { run.reset(); setResult(null) }
    try {
      setProgram(parsePython(t))
      setErr(null)
    } catch (e) {
      // While lines are still being put in order the program is often unfinished, so wait for Run
      setErr(bank ? null : e instanceof PythonError ? { line: e.line, message: e.message } : { line: 1, message: 'Something is wrong here.' })
    }
  }
  const undo = () => {
    const h = past[past.length - 1]
    if (!h) return
    setPast(past.slice(0, -1))
    setProgram(h.p)
    setText(h.t)
    setErr(null)
    if (!quiet) ls.set(key, h.t)
    run.reset()
    setResult(null)
  }
  const ready = () => {
    if (lang !== 'python') return true
    try {
      const p = parsePython(text)
      progRef.current = p
      setProgram(p)
      return true
    } catch (e) {
      if (e instanceof PythonError) setErr({ line: e.line, message: e.message })
      return false
    }
  }
  const ghostList = useMemo(() => {
    if (ghosts?.length) return ghosts
    try { return ghostOn && best?.py ? [parsePython(best.py)] : [] } catch { return [] }
  }, [ghosts, ghostOn, best?.py])
  const go = (watch = false) => {
    if (!ready()) return
    setFilm(watch)
    wakeSound()
    passed.current = []
    setResult(null)
    run.start(progRef.current, { real, seed: 5, ghosts: watch ? [] : ghostList })
    if (level.checks.length === 0 && !quiet) countRun()
  }
  const step = () => {
    if (!ready()) return
    if (run.state === 'idle' || run.state === 'done') { passed.current = []; setResult(null) }
    run.step(progRef.current, { real, seed: 5 })
  }
  const lines = useMemo(() => toPython(program).lines, [program])
  const srcLine = (id: string) => {
    if (!id) return undefined
    // While typing, line numbers come from what was typed, not from our tidy version
    let n: number | undefined
    const look = (l: Program['main']) => l.forEach((s) => { if (s.id === id) n = s.line; if ('body' in s) look(s.body); if (s.t === 'if' && s.else) look(s.else) })
    look(program.main)
    program.defs.forEach((d) => look(d.body))
    return n ?? lines[id]
  }
  const canBlocks = fitsBlocks(program) && !err
  const showPy = level.python || level.module >= 8
  const busy = run.state === 'running'
  const live = busy || run.state === 'paused'
  /** Looking back over a run that did not pass. */
  const back = run.at !== null
  const nudge = tries >= 3 && !result?.v.pass && !!level.easier
  const changed = oneChange ? diff(oneChange, toPython(program).text) : 0

  // Space or Ctrl+Enter runs the program from the keyboard
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); goRef.current() } }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [])
  const goRef = useRef(go)
  goRef.current = () => go()

  // A run that goes on past ten seconds offers four times the speed, once
  const [long, setLong] = useState(false)
  useEffect(() => { if (!busy || run.speed !== 1) return setLong(false); const t = setTimeout(() => setLong(true), 10_000); return () => clearTimeout(t) }, [busy, run.speed, run.index])

  const coach = quiet || best || live || result ? null : COACH[level.id]?.({ tries, edited }) ?? null

  return (
    <div className={cx('lab', (live || back) && 'live', back && 'rw', edited && !result && 'editing', coach && `coach-${coach[0]}`)}>
      <div className="lab-view">
        {!scout && <Stage camera={film && live ? 'film' : 'auto'} run={run} title={level.sites.length > 1 ? `Site ${run.index + 1} of ${level.sites.length}` : run.site.name} won={result?.v.pass ? result.stars : 0} gap={result && run.state === 'done' ? result.gap : null} />}
        {result && run.state === 'done' && <Result run={run} r={result} level={level} onNext={onNext} nextLabel={nextLabel} onAgain={() => { run.reset(); setResult(null) }} race={race ?? (quiet || level.id.startsWith('p-') ? undefined : `#race-${level.id}`)} program={toPython(program).text} onReplay={() => go(true)} onHint={() => setSheet('hints')} />}
      </div>
      <div className="lab-code">
        <div className={cx('brief', slim && 'slim')}>
          <div>{where && <p className="eyebrow where">{where}</p>}<h2>{level.title}{edited && <button className="brief-tog" aria-expanded={!slim} onClick={() => setSlim(!slim)}>{slim ? 'Show task' : 'Hide task'}</button>}</h2><p className="task">{level.brief}</p></div>
          {notes.length > 0 && <div className="scouted"><Icon id="flag" size={16} /><ol>{notes.map((t, i) => <li key={i}>{t}</li>)}</ol><button className="ib" onClick={() => setNotes([])} aria-label="Clear your notes"><Icon id="x" size={16} /></button></div>}
          {st.pair && <PairBar />}
          {extra}
          {oneChange && <p className="note">Lines changed: <b className="mono">{changed}</b>. {changed > 1 ? 'Engineers change one thing at a time, so they know what fixed it.' : 'Change one thing, then test.'}</p>}
        </div>
        <div className="code-bar">
          {showPy && !pure ? <Seg label="Language" value={lang} options={[['blocks', 'Blocks'], ['python', 'Python']]} onChange={(l) => { if (l === 'blocks' && !canBlocks) return; if (l === 'python') setText(toPython(program).text); setLang(l) }} /> : <b className="code-name">Your program</b>}
          <span className="grow" />
          {canScout && !live && !back && <button className="ib scout-b" onClick={() => { run.reset(); setResult(null); setScout(true) }} aria-label="Scout the site by hand" title="Drive round and measure first"><Icon id="wheel" /><span>Scout</span></button>}
          <button className="ib" onClick={undo} disabled={!past.length || lang === 'python'} aria-label="Undo"><Icon id="undo" /></button>
          <button className={cx('ib', nudge && 'pulse')} onClick={() => setSheet('hints')} aria-label="Hints"><Icon id="hint" /></button>
          <button className="ib" onClick={() => setSheet('more')} aria-label="Options"><Icon id="gear" /></button>
        </div>
        {coach && <p className="coach" role="status" key={coach[1]}>{coach[1]}</p>}
        {lang === 'python' && showPy && !pure && !canBlocks && !err && <p className="note tight">This program uses Python that blocks can't show, so it stays in Python.</p>}
        {lang === 'blocks'
          ? <Blocks key={level.id} program={program} onChange={live || back ? undefined : change} blocks={level.blocks} site={run.site} active={live || back ? run.active : ''} errorId={run.live.current.sim?.status === 'error' ? run.live.current.sim.active : undefined} />
          : live || back ? <PyView code={text} active={srcLine(run.active)} /> : bank ? <Arrange lines={bank} code={text} onChange={typed} error={err} /> : <PyEdit robot={level.sites[0].robot} code={text} onChange={typed} error={err ?? (run.live.current.sim?.status === 'error' ? { line: srcLine(run.live.current.sim.active) ?? 1, message: run.live.current.sim.error } : null)} />}
      </div>
      <div className="runbar">
        {live ? (
          <>
            <button className="btn quiet" onClick={() => { run.reset(); setResult(null) }}><Icon id="stop" size={16} />Reset</button>
            <button className="btn quiet speed mono" onClick={() => run.setSpeed(run.speed === 0.5 ? 1 : run.speed === 1 ? 2 : run.speed === 2 ? 4 : run.speed === 4 ? 8 : 0.5)} aria-label={`Speed ${run.speed} times. Tap to change.`}>{run.speed === 0.5 ? '½' : run.speed}×</button>
            {long && <button className="btn quiet mono" onClick={() => run.setSpeed(4)}><Icon id="next" size={16} />4×</button>}
            {busy ? <button className="btn main" onClick={run.pause}><Icon id="pause" size={18} />Pause</button> : <><button className="btn quiet" onClick={step}><Icon id="step" size={18} />Step</button><button className="btn main" onClick={run.resume}><Icon id="play" size={18} />Go on</button></>}
          </>
        ) : (
          <>
            <button className="btn quiet" onClick={step}><Icon id="step" size={18} />Step</button>
            <button className="btn main" onClick={() => go()}><Icon id="play" size={18} />Run</button>
          </>
        )}
      </div>
      {scout && <Suspense fallback={null}><Scout site={level.sites[0]} title={level.title} task={level.brief} notes={notes} onNotes={setNotes} onClose={() => setScout(false)} /></Suspense>}
      <div className="sr" aria-live="polite" ref={say} />
      {sheet === 'hints' && <Hints level={level} quiet={quiet} nudge={nudge} onEasier={level.easier ? () => { change(programOf(level.easier!)); setText(level.easier!); setSheet(null) } : undefined} onClose={() => setSheet(null)} />}
      {sheet === 'more' && (
        <Sheet title="Options" onClose={() => setSheet(null)}>
          <Switch on={run.speed === 0.5} onChange={(v) => run.setSpeed(v ? 0.5 : 1)} label="Slow motion" line="Runs at half speed so you can watch each block" />
          {level.module >= 7 && <Switch on={real} onChange={setReal} label="Real world" line="The wheels slip a little and the sensors wobble, as they do on a real robot" />}
          {best && !ghosts?.length && <Switch on={ghostOn} onChange={setGhostOn} label="Race your best run" line={`Shows a ghost of your ${best.time.toFixed(1)} second run`} />}
          <Switch on={st.pair} onChange={(pair) => setSettings({ pair })} label="Work as a pair" line="Driver and Navigator, swapping every 5 minutes" />
          <Switch on={st.sound} onChange={(sound) => setSettings({ sound })} label="Sound" />
          <button className="btn ghost wide" onClick={() => { change(level.start ? programOf(level.start) : emptyProgram()); setText(level.start ?? ''); setSheet(null) }}>Start this program again</button>
        </Sheet>
      )}
    </div>
  )
}
/** A nudge for the very first programs. It points at one thing, and goes away once it has been done. */
const COACH: Record<string, (s: { tries: number; edited: boolean }) => ['run' | 'val' | 'add' | 'move', string] | null> = {
  'm0-first': ({ tries, edited }) => (edited ? ['run', 'Now press Run again.'] : tries ? ['val', 'It stopped short. Tap 40 cm and make it bigger.'] : ['run', 'This program has one block. Press Run and see how far it gets.']),
  'm0-bay4': ({ tries, edited }) => (!edited && !tries ? ['add', 'Tap Turn right to add it to the end of your program.'] : null),
  'm2-fix': ({ tries, edited }) => (!edited && tries ? ['move', 'Hold a block and drag it, or tap it and use the arrows.'] : null),
}
/** How many lines of the original have been changed, added or taken away. */
export function diff(a: string, b: string) {
  const x = a.split('\n').map((l) => l.trimEnd()).filter(Boolean), y = b.split('\n').map((l) => l.trimEnd()).filter(Boolean)
  const d = Array.from({ length: x.length + 1 }, (_, i) => Array.from({ length: y.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)))
  for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1))
  return d[x.length][y.length]
}

function Result({ run, r, level, onNext, nextLabel, onAgain, onReplay, onHint, race, program }: { race?: string; program: string; run: Run; r: RunResult; level: Level; onNext?: () => void; nextLabel: string; onAgain: () => void; onReplay: () => void; onHint: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const back = run.at !== null
  const canRace = useMemo(() => !!race && r.v.pass && !!raceOf(level, program, { key: 'x', name: '', back: '' }), [race, r, level, program])
  // Only after a pass, and only when it is not the same program
  const pure = level.id.startsWith('p-'), other = useMemo(() => {
    if (!r.v.pass || !level.model.trim() || /^(s|g|league)-|^boss/.test(level.id)) return null
    try { const p = programOf(level.model); if (toPython(p).text === program) return null; return { blocks: countBlocks(p), time: Math.round(level.sites.reduce((a, s) => a + runAll(s, p, { maxTime: level.maxTime }, stopEarly(level)).t, 0) * 10) / 10 } } catch { return null }
  }, [r, level, program])
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  return (
    <div className={cx('result', r.v.pass ? 'ok' : 'no', back && 'rw')} ref={ref} tabIndex={-1} role="group" aria-label="Result">
      {r.v.pass ? (
        <>
          <div className="res-head"><Stars n={r.stars} size={30} /><div><h3>{r.stars === 3 ? 'Clean run' : level.sites.length > 1 ? 'Every site passed' : 'Mission passed'}</h3><p className="mono">{r.time.toFixed(1)} s · {r.blocks} {level.id.startsWith('p-') ? 'command' : 'block'}{r.blocks === 1 ? '' : 's'}{r.better ? ' · new best' : ''}</p>{r.was !== undefined && Math.abs(r.was - r.time) > 0.04 && <p className="mono">{Math.abs(r.was - r.time).toFixed(1)} s {r.time < r.was ? 'quicker' : 'slower'} than your best</p>}</div></div>
          <ul className="checks">{r.stars3.map((c) => <li key={c.label} className={c.ok ? 'ok' : ''}><Icon id={c.ok ? 'check' : 'star'} size={16} />{c.label}</li>)}</ul>
          <div className="res-btns"><button className="btn quiet" onClick={onAgain}>{r.stars < 3 ? 'Improve it' : 'Close'}</button><button className="btn quiet" onClick={onReplay} aria-label="Watch the film of this run" title="Watch the film"><Icon id="video" size={18} /></button>{onNext && <button className="btn main" onClick={onNext}>{nextLabel}<Icon id="next" size={18} /></button>}</div>
          {other && <details className="other-way"><summary>Another way to do it<span className="mono">{other.blocks} {pure ? 'command' : 'block'}{other.blocks === 1 ? '' : 's'}, {other.time.toFixed(1)} s</span></summary><pre>{level.model}</pre><p>{other.blocks < r.blocks ? 'It is shorter than yours. What did it leave out?' : other.time < r.time - 0.4 ? 'It is quicker than yours. Where does it save time?' : 'Yours is as good or better. What does each one do that the other does not?'}</p></details>}
          {canRace && <a className="race-it" href={race}><Icon id="wheel" size={20} /><span>Now race your program by hand</span><Icon id="arrow" size={18} /></a>}
        </>
      ) : (
        <>
          <h3>{level.sites.length > 1 && r.site > 0 ? `Site ${r.site + 1}: ${r.v.headline.toLowerCase()}` : r.v.headline}</h3>
          {back ? <Rewind run={run} /> : <p>{r.v.detail}</p>}
          <div className="res-btns">{!back && r.time > 0.3 && <button className="btn quiet" onClick={() => run.seek(run.length())}><Icon id="undo" size={18} />Rewind</button>}{back ? <Jump run={run} /> : <button className="btn quiet" onClick={onHint}>Hint</button>}<button className="btn main" onClick={onAgain}>Fix it</button></div>
        </>
      )}
    </div>
  )
}
function Hints({ level, onClose, onEasier, nudge, quiet }: { level: Level; onClose: () => void; onEasier?: () => void; nudge: boolean; quiet?: boolean }) {
  const seen = useProgress((p) => p.hints[level.id] ?? 0)
  const [n, setN] = useState(Math.max(1, seen))
  useEffect(() => { if (!quiet) takeHint(level.id, n) }, [n, level.id, quiet])
  const said = useProgress((p) => p.folder[`say:${level.id}`]?.text ?? '')
  const names = ['A question', 'A clue', 'A worked piece']
  return (
    <Sheet title="Hints" onClose={onClose}>
      <p className="note">Using a hint never costs XP.</p>
      <ol className="hints">{level.hints.slice(0, n).map((h, i) => <li key={i}><b>{names[i]}</b>{h}</li>)}</ol>
      {n < 3 && <button className="btn quiet wide" onClick={() => setN(n + 1)}>Show {names[n].toLowerCase()}</button>}
      {n === 3 && !quiet && <label className="field">In your own words, what will you change, and why?<textarea rows={2} maxLength={200} defaultValue={said} onBlur={(e) => { if (e.target.value.trim() !== said) saveNote(`say:${level.id}`, e.target.value.trim()) }} /></label>}
      <a className="btn ghost wide" href={`#handbook-m${Math.min(11, level.module)}`}><Icon id="book" size={18} />Read about it in the handbook</a>
      {onEasier && (n >= 2 || nudge) && <button className="btn ghost wide" onClick={onEasier}>Start from a partly built program</button>}
    </Sheet>
  )
}

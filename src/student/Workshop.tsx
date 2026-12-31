import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRevive } from '../ui/lost.ts'
import { baseOf, hunt, PARTS, ROUNDS, starsFor } from '../../content/parts.ts'
import { ROBOTS } from '../../content/robots.ts'
import { FAULTS, fixStars, TESTS } from '../../content/faults.ts'
import type { RobotKind } from '../../engine/types.ts'
import { levelNow, ls, recordParts, settings, useProgress } from '../store.ts'
import type { Inspect } from '../three/inspect.ts'
import { Icon } from '../ui/icons.tsx'
import { chime, miss, whoosh, win } from '../ui/sound.ts'
import { asset, cx, Seg, Stars } from '../ui/ui.tsx'

// Any robot, pulled apart. Slide to open it up, tap a part to see what it is for, and play Find the Part. The list of
// names does everything the picture does, so it works without 3D, from the keyboard and with a screen reader.

type Mode = 'real' | 'drawing'
type Game = { list: string[]; i: number; miss: number; t0: number; end: number; wrong: string; right: boolean; hold: number; byList: boolean }
/** A robot on the bench with something wrong: which fault, what has been tested, what was swapped by mistake. */
type Fix = { n: number; tested: string[]; wrong: string[]; done: boolean }
const BEST = (k: string) => `glow-parts:${k}`
const secs = (ms: number) => (ms / 1000).toFixed(1)

export function Workshop({ kind, pick }: { kind: RobotKind; pick?: (k: RobotKind) => void }) {
  const r = ROBOTS.find((x) => x.kind === kind)!, all = PARTS[kind], motion = settings.use((s) => s.motion)
  const box = useRef<HTMLDivElement>(null), eng = useRef<Inspect | null>(null), tag = useRef<HTMLDivElement>(null), main = useRef<HTMLDivElement>(null)
  const [flat, setFlat] = useState(false), [ready, setReady] = useState(false)
  const [apart, setApart] = useState(0), [mode, setMode] = useState<Mode>('real'), [sel, setSel] = useState<string | null>(null)
  const [game, setGame] = useState<Game | null>(null), [clock, setClock] = useState(0), [fix, setFix] = useState<Fix | null>(null)
  const stars = useProgress((p) => p.done[`parts:${kind}`]?.stars ?? 0), got = useProgress((p) => p.done), fixed = FAULTS[kind].map((x) => got[`fix:${x.id}`]?.stars ?? 0)
  const fault = fix ? FAULTS[kind][fix.n] : null
  const now = useRef({ kind, apart, mode, game })
  now.current = { kind, apart, mode, game }
  const names = useMemo(() => Object.entries(all).sort((a, b) => a[1].name.localeCompare(b[1].name)), [all])

  // ---- the picture ----
  const { n: again, watch } = useRevive(() => setFlat(true))
  useEffect(() => {
    if (flat) return
    let dead = false
    const c = document.createElement('canvas')
    c.setAttribute('aria-hidden', 'true')
    Promise.all([import('../three/inspect.ts'), import('../three/world.ts')]).then(([m, w]) => {
      if (dead || !box.current) return
      if (!w.webglWorks()) return setFlat(true)
      box.current!.append(c)
      watch(c)
      try {
        const e = (eng.current = new m.Inspect(c, levelNow(w.guessLevel) === 'low', !motion))
        e.apart = now.current.apart; e.drawing = now.current.mode === 'drawing' ? 1 : 0
        e.onPick = (id) => tapped.current(id ? baseOf(id) : null, id)
        e.onSpot = (at) => { const t = tag.current; if (!t) return; t.classList.toggle('on', !!at); if (at) t.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)` }
        e.show(now.current.kind)
        ;(box.current as HTMLDivElement & { inspect?: Inspect }).inspect = e
        setReady(true)
      } catch { setFlat(true) }
    }, () => !dead && setFlat(true))
    return () => { dead = true; eng.current?.dispose(); eng.current = null; c.remove(); setReady(false) }
  }, [motion, again, watch, flat])
  useEffect(() => { setSel(null); setGame(null); setFix(null); eng.current?.show(kind) }, [kind])
  useEffect(() => { if (eng.current) { eng.current.apart = apart; eng.current.wake() } }, [apart])
  useEffect(() => { if (eng.current) { eng.current.drawing = mode === 'drawing' ? 1 : 0; eng.current.wake() } }, [mode])
  const playing = !!game && !game.end
  // On a phone the question goes above the picture, so both have to be on the screen
  useEffect(() => { if (playing && innerWidth < 860) main.current!.scrollIntoView({ block: 'start', behavior: motion ? 'smooth' : 'auto' }) }, [playing]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (eng.current) { eng.current.calm = playing; eng.current.wake() } }, [playing, ready])
  useEffect(() => { if (!playing) return; const t = setInterval(() => setClock(performance.now()), 100); return () => clearInterval(t) }, [playing])

  const choose = useCallback((b: string | null, id?: string | null) => {
    setSel(b)
    eng.current?.choose(b ? id ?? eng.current.find((x) => baseOf(x) === b) : null)
  }, [])

  // ---- what is broken? ----
  const broken = () => { const next = fixed.findIndex((x) => !x); choose(null); setGame(null); setApart(0.8); whoosh(); setFix({ n: fix && next < 0 ? (fix.n + 1) % FAULTS[kind].length : Math.max(0, next), tested: [], wrong: [], done: false }) }
  const test = () => { if (!fix || !sel || fix.tested.includes(sel)) return; chime(); setFix({ ...fix, tested: [...fix.tested, sel] }) }
  const swap = () => {
    if (!fix || !fault || !sel) return
    if (sel !== fault.part) { miss(); return setFix({ ...fix, wrong: [...fix.wrong, sel] }) }
    recordParts(fault.id, fixStars(fix.tested.length, fix.wrong.length), 'fix'); win(); setApart(0); setFix({ ...fix, done: true })
  }

  // ---- the game ----
  const start = () => { setFix(null); choose(null); setApart(1); whoosh(); setClock(performance.now()); setGame({ list: hunt(kind), i: 0, miss: 0, t0: performance.now(), end: 0, wrong: '', right: false, hold: 0, byList: flat }) }
  const answer = (b: string, id?: string | null) => {
    const g = now.current.game
    if (!g || g.end || g.right) return
    if (b !== g.list[g.i]) { miss(); eng.current?.choose(id ?? eng.current.find((x) => baseOf(x) === b)); setTimeout(() => { const n = now.current.game; if (n && !n.end && !n.right) eng.current?.choose(null) }, 900); return setGame({ ...g, miss: g.miss + 1, wrong: b }) }
    chime()
    choose(b, id)
    setGame({ ...g, right: true, hold: performance.now(), wrong: '' })
    setTimeout(() => {
      const n = now.current.game
      if (!n || !n.right) return
      if (n.i + 1 < ROUNDS) { choose(null); return setGame({ ...n, i: n.i + 1, right: false, t0: n.t0 + 1300 }) }
      const end = performance.now() - 1300, time = end - n.t0, best = +(ls.get(BEST(now.current.kind)) ?? 0)
      if (!best || time < best) ls.set(BEST(now.current.kind), String(Math.round(time)))
      recordParts(now.current.kind, starsFor(n.miss))
      win(); choose(null); setApart(0)
      setGame({ ...n, end })
    }, 1300)
  }
  const tapped = useRef<(b: string | null, id: string | null) => void>(() => null)
  tapped.current = (b, id) => { if (now.current.game && !now.current.game.end) { if (b) answer(b, id) } else choose(b, id) }

  const goal = game && !game.end ? game.list[game.i] : '', byJob = !!game && (game.byList || game.i >= 3)
  // Four names to choose from, always in the same order for the same question
  const four = useMemo(() => { if (!goal) return []; const k = Object.keys(all), at = k.indexOf(goal), n = game!.i; return [goal, ...[1, 2, 3].map((d) => k[(at + d * (n % 2 ? 2 : 1) * (d === 3 ? -1 : 1) + k.length * 3) % k.length])].filter((x, i, l) => l.indexOf(x) === i).sort() }, [goal, all]) // eslint-disable-line react-hooks/exhaustive-deps
  const info = sel ? all[sel] : null, best = +(ls.get(BEST(kind)) ?? 0)
  return (
    <div className={cx('ws', playing && 'ws-play', mode === 'drawing' && 'ws-ink')}>
      {pick && <div className="ws-row" role="group" aria-label="Choose a robot">{ROBOTS.map((x) => <button key={x.kind} aria-pressed={x.kind === kind} onClick={() => pick(x.kind)}><img src={asset(`art/unit/${x.kind}-s.webp`)} alt="" loading="lazy" /><span className="mono">{x.unit}</span><span className="sr">{x.name}</span></button>)}</div>}
      <div className="ws-main" ref={main}>
        <div className="ws-view">
          <i className="corners" aria-hidden="true" />
          <div className="ws-canvas" ref={box}>{flat && <img src={asset(`art/unit/${kind}${mode === 'drawing' ? '-line' : ''}.webp`)} alt="" />}</div>
          <div className="ws-tag" ref={tag} aria-hidden="true"><i /><b>{info && (!playing || game.right) ? info.name : ''}</b></div>
          <div className="ws-top">
            <p className="kick mono"><b>{r.unit}</b><i>/</i>{r.name}</p>
            <Seg label="How it is shown" value={mode} onChange={setMode} options={[['real', 'Real'], ['drawing', 'Drawing']]} />
          </div>
          {!flat && !playing && <label className="ws-slide"><span>Take it apart</span><input type="range" min={0} max={100} value={Math.round(apart * 100)} style={{ '--p': `${apart * 100}%` } as React.CSSProperties} onChange={(e) => setApart(+e.target.value / 100)} /></label>}
        </div>
        <div className="ws-side">
          {playing ? (
            <div className="ws-ask">
              <p className="ws-count mono"><b>{game.i + 1}</b> of {ROUNDS}<span>{secs(Math.max(0, (game.right ? game.hold : clock) - game.t0))} s</span></p>
              <div aria-live="polite">
                <p className="ws-kick">{byJob ? 'Find the part that does this' : 'Find this part'}</p>
                <h3>{byJob ? all[goal].job : all[goal].name}</h3>
                <p className={cx('ws-say', game.right && 'ok')}>{game.right ? `Yes. ${byJob ? `That is the ${low(all[goal].name)}.` : all[goal].job}` : game.wrong ? `That is the ${low(all[game.wrong].name)}. Keep looking.` : game.byList ? 'Choose a name.' : 'Tap it. Drag to turn the robot.'}</p>
              </div>
              {game.byList && <div className="ws-names">{four.map((b) => <button key={b} disabled={game.right} onClick={() => answer(b)}>{all[b].name}</button>)}</div>}
              <div className="row">{!game.byList && <button className="btn ghost" onClick={() => setGame({ ...game, byList: true })}>Use names instead</button>}<button className="btn ghost" onClick={() => { setGame(null); choose(null) }}>Stop</button></div>
            </div>
          ) : (
            <>
              {fix && fault ? (
                <div className="ws-fix">
                  <p className="ws-kick">{fix.done ? 'Fixed' : `On the bench. ${TESTS - fix.tested.length} of ${TESTS} tests left`}</p>
                  {fix.done ? <div role="status"><Stars n={fixStars(fix.tested.length, fix.wrong.length)} /><h3>{all[fault.part].name}</h3><p>{fault.why}</p><p className="mute">{fix.tested.length} {fix.tested.length === 1 ? 'test' : 'tests'}, {fix.wrong.length || 'no'} wrong {fix.wrong.length === 1 ? 'part' : 'parts'} swapped.</p></div> : <>
                    <blockquote>{fault.said}</blockquote>
                    <ul className="ws-log mono">{fault.log.map((l) => <li key={l}>{l}</li>)}</ul>
                    <div className="ws-part" role="status">{!info ? <p>Tap a part you suspect, or choose it below.</p> : <><b>{info.name}</b><p>{fix.wrong.includes(sel!) ? 'You swapped this one. The robot still has the same problem.' : fix.tested.includes(sel!) ? fault.tests[sel!] ?? 'Works. Nothing wrong here.' : info.job}</p>
                      {!fix.wrong.includes(sel!) && <div className="row">{!fix.tested.includes(sel!) && <button className="btn sm" disabled={fix.tested.length >= TESTS} onClick={test}>Test it</button>}<button className="btn sm main" onClick={swap}>Replace it</button></div>}</>}</div></>}
                </div>
              ) : game?.end ? (
                <div className="ws-done" role="status"><Stars n={starsFor(game.miss)} /><h3>All {ROUNDS} found in {secs(game.end - game.t0)} s</h3><p>{game.miss === 0 ? 'Not one wrong tap.' : `${game.miss} wrong ${game.miss === 1 ? 'tap' : 'taps'}. No misses earns three stars.`}{best ? ` Your best on this robot is ${secs(best)} s.` : ''}</p></div>
              ) : info ? (
                <div className="ws-info" key={sel} role="status"><p className="ws-kick">Part {names.findIndex(([b]) => b === sel) + 1} of {names.length}</p><h3>{info.name}</h3><p>{info.job}</p>{info.code && <p className="ws-code"><span>In code</span><code>{info.code}</code></p>}</div>
              ) : (
                <div className="ws-info"><p className="ws-kick">{names.length} parts</p><h3>Tap any part</h3><p>{flat ? 'Choose a name below to see what it does.' : 'Pull the slider to open the robot up. Drag to turn it round.'}</p></div>
              )}
              <div className="row ws-go">{(!fix || fix.done) && <button className="btn main" onClick={start}><Icon id="target" size={20} />{game?.end ? 'Play again' : 'Find the part'}</button>}{stars > 0 && !game?.end && !fix && <Stars n={stars} />}<button className="btn" onClick={fix && !fix.done ? () => { setFix(null); choose(null) } : broken}><Icon id="wrench" size={20} />{fix ? (fix.done ? (FAULTS[kind].length > 1 ? 'The next fault' : 'Again') : 'Leave the bench') : 'What is broken?'}</button>{!fix && fixed.some(Boolean) && <span className="mono mute">{fixed.filter(Boolean).length} of {fixed.length} fixed</span>}</div>
              <div className="ws-list" role="group" aria-label="Parts">{names.map(([b, x]) => <button key={b} aria-pressed={b === sel} onClick={() => { setGame(null); if (!sel && !apart) setApart(0.7); choose(b === sel ? null : b) }}>{x.name}</button>)}</div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
/** "Chassis" in the middle of a sentence, but "GNSS antenna" as it is. */
const low = (s: string) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s)

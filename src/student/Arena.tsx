import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { now } from '../../engine/clock.ts'
import { useRevive } from '../ui/lost.ts'
import { FINISHES, KIT, kitOf, type KitPart, PLATE_RANK, rankOf, totalXp, XP } from '../../content/game.ts'
import { ROBOTS } from '../../content/robots.ts'
import { brainCode, brainPython, cleanBrain, DOES, FEELS, FIELD, FOES, Match, MAX_LINES, Mind, PLAYERS, playOut, readCode, ruleFor, RULES, type RuleId, REST, SHELF, STARTER, TICK, TOOLS, type ArenaAct, type ArenaSense, type Brain, type Game, type Player, type Push, whyLost } from '../../engine/arena.ts'
import { student, useBackend } from '../api/client.ts'
import { ls, levelNow, patchProgress, recordGoals, recordMatch, saveNote, settings, toast, useProgress } from '../store.ts'
import type { Arena as Hall, View } from '../three/arena.ts'
import { Icon } from '../ui/icons.tsx'
import { beat, cheer, footfall, go as goSound, horn, knock, miss, motor, tick as click, wakeSound, win } from '../ui/sound.ts'
import { asset, cx, Sheet } from '../ui/ui.tsx'
import { cupKey, readShow } from '../../content/cup.ts'
import { weekOf } from '../../content/daily.ts'
import { Controls } from './drive/controls.ts'
import { DuoPad, Pad } from './drive/Pad.tsx'

// The Arena: robot football and robot sumo. A student plays by hand, or writes a brain and watches it play.

const GAMES: Record<Game, { name: string; line: string; how: string; foot: string }> = {
  football: { name: 'Robot football', line: 'One against one, 90 seconds, walls on every side.', how: 'Put the ball in the blue goal. Level at the end? The next goal wins.', foot: 'Score more goals than the other robot.' },
  sumo: { name: 'Robot sumo', line: 'Push the other robot out of the ring before it drops away.', how: 'First to two rounds. Get your nose into its side: it has little grip there.', foot: 'Push the other robot over the edge.' },
}
const isGame = (g: string): g is Game => g === 'football' || g === 'sumo'
const goal = (g: Game, foe: string, by: By) => `goal:arena:${g}:${foe}:${by}`
type By = 'hand' | 'brain'
type Kept = { kind: Player; by: By; /** Two people on one device, and the second one's robot. */ two: boolean; /** Two a side: the student drives, and their own brain plays the other robot. */ team: boolean; /** Playing by this week's rule. */ weekly: boolean; kind2: Player; foe: string; code: string; brains: Record<Game, Brain> }
const KEY = 'glow-arena'
const load = (): Kept => {
  let k: Partial<Kept> = {}
  try { k = JSON.parse(ls.get(KEY) ?? '{}') as Partial<Kept> } catch { /* start afresh */ }
  return { kind: PLAYERS.includes(k.kind as Player) ? k.kind! : 'rover', by: k.by === 'brain' ? 'brain' : 'hand', two: k.two === true, team: k.team === true && k.two !== true, weekly: k.weekly === true, kind2: PLAYERS.includes(k.kind2 as Player) ? k.kind2! : 'dog', foe: typeof k.foe === 'string' ? k.foe : 'rookie', code: typeof k.code === 'string' ? k.code : '', brains: { football: cleanBrain(k.brains?.football, 'football'), sumo: cleanBrain(k.brains?.sumo, 'sumo') } }
}
const robot = (k: string) => ROBOTS.find((r) => r.kind === k)!

export function ArenaHome() {
  const done = useProgress((p) => p.done), won = (['football', 'sumo'] as Game[]).flatMap((g) => FOES[g].flatMap((f) => (['hand', 'brain'] as By[]).map((b) => !!done[goal(g, f.id, b)])))
  return (
    <div className="wrap arena-home">
      <header className="page-head"><p className="kick mono"><b>{won.filter(Boolean).length} of {won.length}</b><i>/</i>wins</p><h1>The Arena</h1><p className="lead">Two robots, one floor. Drive one yourself, or write the brain that plays for you and send it to a classmate to beat.</p></header>
      <div className="arena-games">
        {(['football', 'sumo'] as Game[]).map((g) => (
          <a key={g} href={`#arena-${g}`} className="drive-band arena-band" data-rise>
            <img src={asset(`art/arena-${g}.webp`)} alt="" width={1200} height={750} />
            <div><h2>{GAMES[g].name}</h2><p>{GAMES[g].line}</p>
              <ul className="ar-ladder" aria-label="Rivals beaten">{FOES[g].map((f) => <li key={f.id}><b>{f.name}</b>{(['hand', 'brain'] as By[]).map((b) => <span key={b} className={cx(done[goal(g, f.id, b)] && 'on')}><Icon id={b === 'hand' ? 'hand' : 'chip'} size={16} /><span className="sr">{b === 'hand' ? 'By hand' : 'By brain'}: {done[goal(g, f.id, b)] ? 'beaten' : 'not yet'}</span></span>)}</li>)}</ul>
              <span className="btn go">Play<Icon id="arrow" size={18} /></span></div>
          </a>
        ))}
      </div>
      <section className="sec two even">
        <div className="card"><h2>A brain is a short list</h2><p>When the ball is near, shoot. When the edge is near, get away from it. Otherwise, push. The robot reads the list from the top, 25 times a second, and does the first line that is true. The order matters as much as the lines.</p></div>
        <div className="card"><h2>Send it to a friend</h2><p>Every brain has a short code. Read it out across the room, or write it on the board. Whoever types it in plays against your robot.</p></div>
      </section>
    </div>
  )
}

export function ArenaPage({ id }: { id: string }) {
  const show = useMemo(() => (id.startsWith('show.') ? readShow(id) : null), [id])
  if (show) return <Play key={id} game={show.game} sent="" show={show} />
  const [g, ...rest] = id.split('-'), code = rest.join('-')
  return isGame(g) ? <Play key={id} game={g} sent={code} /> : <ArenaHome />
}

type Phase = 'ready' | 'count' | 'drive' | 'paused' | 'over'
type Result = { why: string; won: -1 | 0 | 1; score: [number, number]; fresh: boolean; share: number[]; kicks: number }
const VIEWS: [View, string][] = [['behind', 'Behind your robot'], ['side', 'From the side'], ['above', 'From above']]

/** `show` is a match between two brains from the class cup, played exactly as the cup played it. */
/** Writing a brain for a class match. It is the same brain as in the Arena, so nothing has to be written twice. */
export function BrainDesk({ game, has, onUse }: { game: Game; has?: string; onUse: (code: string) => void }) {
  const [k, setK] = useState(load), [open, setOpen] = useState(false), [foe, setFoe] = useState(1), brain = k.brains[game], code = brainCode(game, k.kind, brain)
  const put = (p: Partial<Kept>) => setK((o) => { const n = { ...o, ...p }; ls.set(KEY, JSON.stringify(n)); return n })
  return (
    <div className="stack">
      <div className="ar-bots" role="radiogroup" aria-label="Your robot">{PLAYERS.map((q) => <button key={q} role="radio" aria-checked={k.kind === q} aria-label={robot(q).name} title={robot(q).name} onClick={() => put({ kind: q })}><img src={asset(`art/unit/${q}-s.webp`)} alt="" /></button>)}</div>
      <div className="as-code"><h3>Your brain</h3><pre>{brainPython(brain)}</pre></div>
      <div className="field">Practise against<div className="rivals" role="group" aria-label="Practise against">{FOES[game].map((f, i) => <button key={f.id} aria-pressed={foe === i} onClick={() => setFoe(i)}><b>{f.name}</b></button>)}</div></div>
      <button className="btn wide" onClick={() => setOpen(true)}><Icon id="chip" size={18} />Edit and test the brain</button>
      <button className="btn main wide" disabled={has === code} onClick={() => onUse(code)}>{has === code ? 'This brain is in' : has ? 'Use this one instead' : 'Use this brain'}</button>
      {open && <BrainSheet rule={null} game={game} kind={k.kind} foe={FOES[game][foe]} brain={brain} onChange={(b) => put({ brains: { ...k.brains, [game]: b } })} onClose={() => setOpen(false)} onPlay={() => { onUse(code); setOpen(false) }} />}
    </div>
  )
}

function Play({ game, sent, show }: { game: Game; sent: string; show?: NonNullable<ReturnType<typeof readShow>> }) {
  const [kept, setKept] = useState<Kept>(() => { const k = load(); if (show) return { ...k, two: false, team: false, weekly: false, kind: show.a.kind, by: 'brain', foe: 'code', code: '', brains: { ...k.brains, [game]: show.a.brain } }; return sent && readCode(sent)?.game === game ? { ...k, two: false, team: false, foe: 'code', code: sent } : k })
  const save = (k: Partial<Kept>) => !show && setKept((o) => { const n = { ...o, ...k }; ls.set(KEY, JSON.stringify(n)); return n })
  const friend = useMemo(() => { if (show) return show.b; const r = kept.code ? readCode(kept.code) : null; return r?.game === game ? r : null }, [kept.code, game, show])
  const two = kept.two, team = kept.team && game === 'football', by: By = two || team ? 'hand' : kept.by, rule: RuleId | null = kept.weekly ? ruleFor(game, weekOf()) : null, R = RULES[ruleFor(game, weekOf())]
  /** The other robot on each side, when there are two. */
  const mates: Player[] = team ? [kept.kind2, 'humanoid'] : []
  const foe = two ? { id: 'two', name: 'Player 2', line: '', kind: kept.kind2, brain: STARTER[game], pace: 1, slow: 2 } : kept.foe === 'code' && friend ? { id: 'code', name: show?.names[1] ?? 'Classmate', line: 'A brain somebody sent you.', kind: friend.kind, brain: friend.brain, pace: 1, slow: 2 } : [...FOES[game], ...SHELF[game]].find((f) => f.id === kept.foe) ?? FOES[game][0]
  const brain = kept.brains[game]
  const [phase, setPhase] = useState<Phase>('ready'), [n, setN] = useState(3), [sheet, setSheet] = useState<'brain' | 'code' | 'controls' | 'kit' | null>(null), [res, setRes] = useState<Result | null>(null)
  const [view, setView] = useState(0), [speed, setSpeed] = useState(1), [used, setUsed] = useState<Controls['used']>(() => (matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'))
  const done = useProgress((p) => p.done), look = useProgress((p) => p.look), finish = FINISHES.find((f) => f.id === look.finish)?.hex ?? '#d8382c'
  const rank = useProgress((p) => rankOf(totalXp(p)).level), kit = kitOf(look.kit, rank), kitKey = `${kit.floor}${kit.win}${kit.plate}`
  const kitRef = useRef(kit.horn); kitRef.current = kit.horn
  const root = useRef<HTMLDivElement>(null), hud = useRef<HTMLDivElement>(null), say = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), arrow = useRef<HTMLDivElement>(null)
  const controls = useMemo(() => new Controls('rover'), []), second = useMemo(() => { const c = new Controls('rover'); c.seat = 1; return c }, [])
  controls.seat = two ? 0 : undefined
  const live = useRef({ m: new Match(game, [kept.kind, foe.kind]), mine: null as Mind | null, theirs: null as Mind | null, mate: null as Mind | null, keeper: null as Mind | null, seed: 1, seen: 0, share: [] as number[], kicks: 0, /** Watching a match again, stopping whenever another line takes over. */ stops: false, freeze: 0, shown: -2, held: 0 })
  const cur = useRef<{ phase: Phase; speed: number; by: By; two: boolean; view: View; brain: Brain }>({ phase: 'ready', speed: 1, by, two, view: 'behind', brain })
  cur.current = { phase, speed, by, two, view: two ? 'above' : VIEWS[view][0], brain }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), over = useRef<() => void>(() => {})

  const moment = useCallback((text: string, tone: string) => {
    const e = say.current
    if (!e) return
    e.textContent = text; e.className = `moment mono ${tone}`; void e.offsetWidth; e.classList.add('on')
  }, [])

  // A new match whenever who plays changes, so the robots on the floor are the ones picked
  const fresh = useCallback((again = false) => {
    const l = live.current
    if (show) l.seed = show.seed
    else if (!again) l.seed = Math.floor(Math.random() * 1e6) + 1
    l.stops = again; l.freeze = 0; l.shown = -2
    l.m = new Match(game, [kept.kind, foe.kind, ...mates], l.seed, rule)
    l.mate = team ? new Mind(brain) : null; l.keeper = team ? new Mind({ lines: [], other: 'guard' }, foe.pace, foe.slow) : null
    l.mine = new Mind(brain); l.theirs = new Mind(foe.brain, foe.pace, foe.slow)
    l.seen = 0; l.share = Array.from({ length: brain.lines.length + 1 }, () => 0); l.kicks = 0
  }, [game, kept.kind, kept.kind2, team, rule, foe.id, foe.kind, brain]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (cur.current.phase === 'ready') fresh() }, [fresh])

  over.current = () => {
    const l = live.current, m = l.m, won = m.over!.won, tot = l.share.reduce((a, b) => a + b, 0) || 1
    const again = l.stops
    if (!again && !show) recordMatch()
    const got = won === 0 && foe.id !== 'code' && !two && !again ? recordGoals(rule ? [`goal:arena:${game}:rule:${weekOf()}`] : team ? [`goal:arena:${game}:${foe.id}:team`] : [goal(game, foe.id, kept.by)], by === 'brain' ? XP.brain : XP.hand) : []
    if (won === 0 || (two && won === 1)) { win(); cheer(1) } else miss()
    timer.current = setTimeout(() => { setRes({ won, score: [...m.score], fresh: got.length > 0, share: l.share.map((x) => x / tot), kicks: l.kicks, why: whyLost(m, 0) }); setPhase('over') }, 1700)
  }

  // ---------- drawing and running ----------
  const [flat, setFlat] = useState(() => settings.get().view === '2d'), [level, setLevel] = useState<'low' | 'mid' | 'high' | null>(null), quality = settings.use((s) => s.quality), motion = settings.use((s) => s.motion)
  const gl = useRevive(() => setFlat(true)), { watch } = gl
  useEffect(() => {
    let gone = false, raf = 0, hall: Hall | null = null, plan: ((m: Match) => void) | null = null, ro: ResizeObserver | null = null
    const el = canvas.current!
    const run = (snap: typeof import('../three/arena.ts')['snap'] | null) => {
      let last = performance.now(), acc = 0, was = snap?.(live.current.m), of = live.current.m, line = -2
      const put = (k: string, v: string) => { const e = hud.current?.querySelector(`[data-k="${k}"]`); if (e && e.textContent !== v) e.textContent = v }
      const loop = (t: number) => {
        raf = requestAnimationFrame(loop)
        const dt = Math.min(0.1, (t - last) / 1000), l = live.current, o = cur.current
        last = t
        if (document.hidden) return
        if (l.m !== of) { of = l.m; was = snap?.(l.m); acc = 0; hall?.cue({ t: 0, k: 'restart', who: -1, hard: 0, x: 0, y: 0 }, l.m) }
        const m = l.m, playing = o.phase === 'drive', slowmo = m.hold > 1.35 && motion ? 0.35 : 1
        if (playing && l.freeze > 0) l.freeze -= dt
        else if (playing) {
          acc += dt * slowmo * (o.by === 'brain' ? o.speed : 1)
          for (let i = 0; acc >= TICK && i < 40 && l.freeze <= 0; i++, acc -= TICK) {
            was = snap?.(m)
            const b = m.bots[0], mine = o.by === 'brain' ? l.mine!.push(m, 0) : byStick(controls, b.h, hall?.up ?? 90, game)
            m.step([m.over ? REST : mine, m.over ? REST : o.two ? byStick(second, m.bots[1].h, hall?.up ?? 90, game) : l.theirs!.push(m, 1), ...(l.mate ? [m.over ? REST : l.mate.push(m, 2), m.over ? REST : l.keeper!.push(m, 3)] : [])])
            if (l.stops && !m.hold && !m.over) {
              // Only a line that stays in charge for a fifth of a second is worth stopping for
              const at = l.mine!.line
              l.held = at === l.shown ? 0 : l.held + 1
              if (l.held > 10) { l.shown = at; l.held = 0; l.freeze = 1.5; acc = 0; const b = cur.current.brain; moment(at < 0 ? `Otherwise: ${DOES[b.other].name}` : `Line ${at + 1}: ${DOES[b.lines[at].then].name}`, 'line') }
            }
            if (o.by === 'brain' && !m.hold && !m.over) l.share[l.mine!.line < 0 ? l.share.length - 1 : l.mine!.line]++
            while (l.seen < m.events.length) {
              const e = m.events[l.seen++]
              hall?.cue(e, m)
              if (e.k === 'goal' || e.k === 'out') { cheer(e.who ? 0.5 : 0.9); if (!e.who && !show) horn(kitRef.current); controls.buzz(e.who ? 60 : [30, 40, 60]); moment(show || o.two ? `${e.k === 'goal' ? 'Goal: ' : 'Out: '}${(show?.names ?? ['Player 1', 'Player 2'])[e.k === 'goal' ? e.who : 1 - e.who]}` : e.k === 'goal' ? (e.who ? 'Goal against' : 'Goal') : e.who ? 'You are out' : 'It is out', e.who ? 'bad' : 'good') }
              else if (e.k === 'kick') { knock(3, 'ball'); if (!e.who) { l.kicks++; controls.buzz(12) } } else if (e.k === 'post') { knock(3, 'can'); cheer(0.25) }
              else if (e.k === 'clash') { knock(0.6 + e.hard * 2.4, 'steel'); if (o.by === 'hand') controls.buzz(Math.round(8 + e.hard * 26)) } else if (e.k === 'wall') knock(e.hard * 1.6, 'ball')
              else if (e.k === 'over') over.current()
            }
          }
          if (acc >= TICK) acc = 0
        }
        const b = m.bots[0], s = Math.ceil(m.left)
        put('time', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); put('me', String(m.score[0])); put('them', String(m.score[1]))
        const e = root.current
        if (e) { if (o.two) e.style.setProperty('--charge2', m.bots[1].charge.toFixed(3)); e.style.setProperty('--charge', b.charge.toFixed(3)); e.classList.toggle('power', b.power); e.classList.toggle('ready-boost', b.charge > 0.12); e.classList.toggle('golden', m.golden) }
        const li = playing && o.by === 'brain' ? l.mine!.line : -2
        if (li !== line) { line = li; hud.current?.querySelectorAll('.h-rules li').forEach((q, i, all) => q.classList.toggle('on', li === i || (li === -1 && i === all.length - 1))) }
        motor(playing && !m.over ? b.v : 0, b.kind)
        beat(playing ? 2 + (m.golden ? 2 : 0) + (b.power ? 1 : 0) : 0)
        if (hall) { hall.view = o.view; hall.draw(m, was!, playing ? Math.min(1, acc / TICK) : 1, o.phase === 'paused' ? 0 : dt * slowmo) } else plan?.(m)
        const q = playing && game === 'football' && o.by === 'hand' && !o.two ? hall?.ballAt() : null, ar = arrow.current
        if (ar) {
          ar.hidden = !q || q.seen
          if (q && !q.seen) { const k = 0.8 / Math.max(Math.abs(q.x), Math.abs(q.y), 0.01), ax = Math.max(-0.86, Math.min(0.86, q.x * k)), ay = Math.max(controls.used === 'touch' ? 0.05 : -0.5, Math.min(0.5, q.y * k)); ar.style.left = `${50 + ax * 50}%`; ar.style.top = `${50 - ay * 50}%`; ar.style.rotate = `${Math.atan2(q.x, q.y)}rad` }
        }
      }
      raf = requestAnimationFrame(loop)
    }
    if (flat) { plan = (m) => drawPlan(el, m); run(null); return () => { cancelAnimationFrame(raf); motor(0); beat(0) } }
    void Promise.all([import('../three/arena.ts'), import('../three/world.ts')]).then(([a, w]) => {
      if (gone) return
      if (!w.webglWorks()) return setFlat(true)
      try {
        watch(el, () => { controls.clear(); second.clear(); if (cur.current.phase === 'drive') setPhase('paused') })
        const h = (hall = new a.Arena(el, game, [kept.kind, foe.kind, ...mates], level ?? levelNow(w.guessLevel), !motion, finish, show ? {} : kit))
        h.onSlow = (l) => { if (settings.get().quality === 'auto') { ls.set('glow-quality', l); setLevel(l) } }
        h.onStep = (who, heavy) => { if (cur.current.phase === 'drive') footfall(heavy, who ? 0.5 : 1) }
        ;(el as unknown as { arena: Hall }).arena = h
        ro = new ResizeObserver(() => h.size(el.parentElement!.clientWidth, el.parentElement!.clientHeight))
        ro.observe(el.parentElement!)
        h.size(el.parentElement!.clientWidth, el.parentElement!.clientHeight)
        root.current?.classList.add('shown')
        run(a.snap)
      } catch { setFlat(true) }
    }).catch(() => setFlat(true))
    return () => { gone = true; cancelAnimationFrame(raf); ro?.disconnect(); hall?.dispose(); motor(0); beat(0) }
  }, [game, kept.kind, foe.kind, mates.join(), flat, level, quality, motion, finish, kitKey, controls, moment, gl.n, watch]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => controls.attach(), [controls])
  useEffect(() => (two ? second.attach() : undefined), [second, two])
  useEffect(() => { const t = setInterval(() => setUsed(controls.used), 400); return () => { clearInterval(t); clearTimeout(timer.current) } }, [controls])
  useEffect(() => { const f = () => { if (document.hidden && cur.current.phase === 'drive') { controls.clear(); second.clear(); setPhase('paused') } }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [controls])

  const begin = (again = false) => {
    wakeSound(); clearTimeout(timer.current); fresh(again === true); controls.clear(); second.clear(); setRes(null); setSheet(null)
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    setPhase('count')
    const down = (k: number) => { setN(k); if (k) { click(); timer.current = setTimeout(() => down(k - 1), 520) } else { goSound(); controls.buzz(40); setPhase('drive'); timer.current = setTimeout(() => setN(-1), 600) } }
    down(3)
  }
  controls.onRestart = () => begin()
  const [copied, setCopied] = useState(false), mine = brainCode(game, kept.kind, brain)
  const copy = () => { void navigator.clipboard?.writeText(mine).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800) }).catch(() => null) }
  const touch = used === 'touch' && by === 'hand', G = GAMES[game], backTo = show?.back ? `#match-${show.back}` : '#teacher-cup', backName = show?.back ? 'Back to the match' : 'Back to the cup'
  const at = FOES[game].findIndex((f) => f.id === foe.id), nextFoe = at >= 0 ? FOES[game][at + 1] : undefined
  const again = (f?: string) => { if (f) { save({ foe: f }); setPhase('ready'); setRes(null) } else begin() }

  return (
    <div className={cx('drive', 'arena', `ph-${phase}`, touch && 'touch', `by-${by}`, two && 'is-two')} ref={root}>
      <div className="arena-stage"><canvas key={flat ? 'plan' : `${kept.kind}${foe.kind}${mates.join('')}${level ?? ''}${quality}${motion}${finish}${kitKey}${gl.n}`} ref={canvas} role="img" aria-label={`${G.name}. ${robot(kept.kind).name} against ${foe.name}.`} />{gl.away && <div className="stage-wait" role="status"><span className="spin" />The 3D view stopped. Starting it again.</div>}</div>
      <div className="drive-hud" ref={hud} aria-hidden={phase !== 'drive'}>
        <div className="h-score mono"><b data-k="me">0</b><span data-k="time">1:30</span><b data-k="them">0</b><small>{show ? show.names[0] : two ? 'Player 1' : by === 'brain' ? 'Your brain' : 'You'}</small><small>{foe.name}</small></div>
        {by === 'hand' && !two && <div className="h-speed"><span className="cells-bar"><i /></span><small>Battery</small></div>}
        {by === 'brain' && <ul className="h-rules">{brain.lines.map((l, i) => <li key={i}><i />{DOES[l.then].name}<small>{FEELS[l.when].name} {l.op === '<' ? 'under' : 'over'} {l.n}{FEELS[l.when].unit}</small></li>)}<li><i />{DOES[brain.other].name}<small>otherwise</small></li></ul>}
      </div>
      <div className="next-arrow ball-arrow" ref={arrow} hidden aria-hidden="true"><Icon id="up" size={30} /></div>
      <div className="moment mono" ref={say} aria-hidden="true" />
      <div className="stage-tools">
        {!two && <button onClick={() => setView((view + 1) % VIEWS.length)} aria-label={`Camera: ${VIEWS[view][1].toLowerCase()}. Tap to change.`} title="Change camera"><Icon id="camera" /></button>}
        {phase === 'drive' && <button onClick={() => { controls.clear(); second.clear(); setPhase('paused') }} aria-label="Pause"><Icon id="pause" /></button>}
        {phase === 'drive' && by === 'brain' && <button className="mono" onClick={() => setSpeed(speed === 1 ? 2 : speed === 2 ? 4 : 1)} aria-label={`Speed: ${speed} times. Tap to change.`}>{speed}×</button>}
      </div>
      {(phase === 'drive' || phase === 'count') && two && touch && <DuoPad pads={[controls, second]} buttons={game === 'football' ? [{ id: 'main', name: 'Kick', icon: 'target' }, { id: 'boost', name: 'Boost', icon: 'bolt' }] : [{ id: 'boost', name: 'Boost', icon: 'bolt' }]} />}
      {(phase === 'drive' || phase === 'count') && by === 'hand' && !two && <Pad c={controls} kind="rover" look={(dx) => (canvas.current as unknown as { arena?: Hall })?.arena?.orbit(-dx * 0.006)} buttons={game === 'football' ? [{ id: 'main', name: 'Kick', icon: 'target' }, { id: 'boost', name: 'Boost', icon: 'bolt' }] : [{ id: 'boost', name: 'Boost', icon: 'bolt' }]} />}
      {(phase === 'count' || (phase === 'drive' && n === 0)) && <div className="count" aria-live="assertive"><b key={n}>{n || 'Go'}</b></div>}

      {phase === 'ready' && show && <div className="drive-card small"><p className="kick mono"><b>{show.back ? 'Class match' : 'Class cup'}</b></p><h2>{show.names[0]} against {show.names[1]}</h2><p>{robot(show.a.kind).name} and {robot(show.b.kind).name.toLowerCase()}. Who wins, and why?</p><button className="btn main wide" onClick={() => begin()} autoFocus><Icon id="play" size={18} />Start the match</button><a className="btn ghost wide" href={backTo}>{backName}</a></div>}
      {phase === 'over' && res && show && <div className="drive-card small" role="group" aria-label="Result"><h2 className="mono">{res.score[0]} : {res.score[1]}</h2><p><b>{res.won < 0 ? 'Nobody wins' : show.names[res.won ? 1 : 0] === 'You' ? 'You win' : `${show.names[res.won ? 1 : 0]} wins`}.</b> Which line decided it?</p><button className="btn quiet wide" onClick={() => begin()}><Icon id="undo" size={18} />Watch again</button><button className="btn quiet wide" onClick={() => begin(true)}><Icon id="step" size={18} />Line by line</button><a className="btn main wide" href={backTo}>{backName}</a></div>}
      {phase === 'ready' && !show && (
        <div className="drive-card setup arena-setup">
          <div className="setup-top"><div><p className="kick mono"><b>Arena</b>{rule && <><i>/</i>{R.name}</>}</p><h1>{G.name}</h1></div></div>
          <p>{two && game === 'football' ? 'Score in the other end. Level at the end? The next goal wins.' : G.how}</p>
          <div className="rivals ar-by" role="group" aria-label="Who drives your robot">{(['hand', 'brain'] as By[]).map((b) => <button key={b} aria-pressed={!two && !team && kept.by === b} onClick={() => save({ by: b, two: false, team: false })}><b><Icon id={b === 'hand' ? 'hand' : 'chip'} size={18} />{b === 'hand' ? 'You drive' : 'Your brain'}</b></button>)}<button aria-pressed={two} onClick={() => save({ two: true, team: false })}><b><Icon id="users" size={18} />Two players</b></button>{game === 'football' && <button aria-pressed={team} onClick={() => save({ team: true, two: false })}><b><Icon id="shield" size={18} />Two a side</b></button>}</div>
          {team && <p className="note">You drive one robot and your own brain plays the other. The rival brings a goalkeeper. A brain that chases the ball will get in your way, so what should it do instead?</p>}
          {two && <p className="note">Two people, one screen. {used === 'keys' ? <>Player 1 has <b>W A S D</b> and left Shift. Player 2 has the <b>arrows</b> and right Shift.{game === 'football' && <> Kick is <b>Space</b> and <b>Enter</b>.</>}</> : 'Hold it flat between you. Player 1 has the left or bottom end, Player 2 the other.'}</p>}
          {two && <h2 className="ar-who p1">Player 1</h2>}
          <div className="ar-bots" role="radiogroup" aria-label={two ? 'Player 1, robot' : 'Your robot'}>{PLAYERS.map((k) => <button key={k} role="radio" aria-checked={kept.kind === k} aria-label={robot(k).name} title={robot(k).name} onClick={() => save({ kind: k })}><img src={asset(`art/unit/${k}-s.webp`)} alt="" /></button>)}</div>
          {(two || team) && <><h2 className={cx('ar-who', two && 'p2')}>{two ? 'Player 2' : 'Your team-mate'}</h2><div className="ar-bots" role="radiogroup" aria-label={two ? 'Player 2, robot' : 'Team-mate, robot'}>{PLAYERS.map((k) => <button key={k} role="radio" aria-checked={kept.kind2 === k} aria-label={robot(k).name} title={robot(k).name} onClick={() => save({ kind2: k })}><img src={asset(`art/unit/${k}-s.webp`)} alt="" /></button>)}</div></>}
          {!two && <><div className="rivals" role="group" aria-label="Who to play">{FOES[game].map((f) => <button key={f.id} aria-pressed={foe.id === f.id} onClick={() => save({ foe: f.id })}><b>{f.name}</b><small className="ar-wins">{(['hand', 'brain'] as By[]).map((b) => <Icon key={b} id={b === 'hand' ? 'hand' : 'chip'} size={14} />).filter((_, i) => done[goal(game, f.id, i ? 'brain' : 'hand')])}{!done[goal(game, f.id, 'hand')] && !done[goal(game, f.id, 'brain')] && 'Not beaten'}</small></button>)}<button aria-pressed={foe.id === 'code'} onClick={() => (friend && foe.id !== 'code' ? save({ foe: 'code' }) : setSheet('code'))}><b>Classmate</b><small>{friend ? robot(friend.kind).name : 'By code'}</small></button></div>
          <details className="ar-shelf" open={SHELF[game].some((f) => f.id === foe.id)}><summary>Beat this brain<span className="mono">{SHELF[game].filter((f) => done[goal(game, f.id, 'hand')] || done[goal(game, f.id, 'brain')]).length} of {SHELF[game].length}</span></summary><div className="rivals" role="group" aria-label="Brains to beat">{SHELF[game].map((f) => <button key={f.id} aria-pressed={foe.id === f.id} onClick={() => save({ foe: f.id })}><b>{f.name}</b><small>{done[goal(game, f.id, 'hand')] || done[goal(game, f.id, 'brain')] ? 'Beaten' : 'One weakness'}</small></button>)}</div></details>
          <p className="note ar-foe">{foe.line}{'weak' in foe && (done[goal(game, foe.id, 'hand')] || done[goal(game, foe.id, 'brain')]) ? ` ${(foe as { weak: string }).weak}` : ''}</p></>}
          <button className="btn main wide" onClick={() => begin()} autoFocus><Icon id="play" size={18} />{by === 'brain' ? 'Watch it play' : 'Start'}</button>
          <button className={cx('ar-rule', kept.weekly && 'on')} role="switch" aria-checked={kept.weekly} onClick={() => save({ weekly: !kept.weekly })}><i /><span><b>This week: {R.name.toLowerCase()}</b><small>{kept.weekly ? R.think : R.line}</small></span></button>
          {!two && <div className="row two-up"><button className="btn quiet grow" onClick={() => setSheet('brain')}><Icon id="chip" size={18} />Edit brain<b className="mono">{brain.lines.length + 1}</b></button><button className="btn quiet grow" onClick={() => setSheet('controls')}><Icon id="wheel" size={18} />Controls</button></div>}
          <button className="btn quiet wide" onClick={() => setSheet('kit')}><Icon id="flag" size={18} />Your arena kit{kit.plate ? <b className="mono">{kit.plate}</b> : null}</button>
        </div>
      )}
      {phase === 'paused' && <div className="drive-card small"><h2>Paused</h2><button className="btn main wide" onClick={() => setPhase('drive')}><Icon id="play" size={18} />Carry on</button><button className="btn quiet wide" onClick={() => begin()}>Start again</button>{!show && <button className="btn quiet wide" onClick={() => { setPhase('ready'); fresh() }}>Change the match</button>}<a className="btn ghost wide" href={show ? backTo : '#arena'}>{show ? backName : 'The Arena'}</a></div>}
      {phase === 'over' && res && two && <div className="drive-card small" role="group" aria-label="Result"><h2 className="mono">{res.score[0]} : {res.score[1]}</h2><p><b>{res.won < 0 ? 'A draw.' : `Player ${res.won + 1} wins.`}</b> {game === 'sumo' ? 'What did the winner do just before the last push?' : 'Which goal decided it, and could it have been stopped?'}</p><button className="btn main wide" onClick={() => begin()}><Icon id="undo" size={18} />Rematch</button><button className="btn quiet wide" onClick={() => { save({ kind: kept.kind2, kind2: kept.kind }); setPhase('ready'); setRes(null) }}>Swap robots</button><button className="btn quiet wide" onClick={() => { setPhase('ready'); fresh() }}>Change match</button><a className="btn ghost wide" href="#arena">The Arena</a></div>}
      {phase === 'over' && res && !show && !two && (
        <div className="drive-card over arena-over" role="group" aria-label="Result">
          <div className="result-top"><h2 className="mono">{res.score[0]} : {res.score[1]}</h2><p><b>{res.won === 0 ? `You beat ${foe.id === 'code' ? 'your classmate' : `the ${foe.name}`}` : res.won === 1 ? `${foe.name} wins` : 'A draw'}</b>{res.fresh ? ` ${by === 'brain' ? 'With a brain you wrote.' : 'By hand.'} New win.` : ''}</p></div>
          {res.won !== 0 && res.why && <p className="note why-lost">{by === 'brain' ? res.why.replace(/^You touched/, 'Your robot touched').replace(/^You were/, 'Your robot was').replace('you drove', 'it drove').replace('Nobody pushed you', 'Nobody pushed it') : res.why}</p>}
          {by === 'brain' ? <Shares brain={brain} share={res.share} /> : res.won === 0 && <p className="note">{handTip(game, res)}</p>}
          <div className="row two-up"><button className="btn main grow" onClick={() => again()}><Icon id="undo" size={18} />Play again</button>{res.won === 0 && nextFoe ? <button className="btn quiet grow" onClick={() => again(nextFoe.id)}>{nextFoe.name}<Icon id="arrow" size={18} /></button> : <button className="btn quiet grow" onClick={() => { setPhase('ready'); fresh() }}>Change match</button>}</div>
          <button className="btn quiet wide" onClick={() => setSheet('brain')}><Icon id="chip" size={18} />{by === 'brain' ? 'Improve the brain' : 'Write a brain that plays for you'}</button>
          {by === 'brain' && <button className="btn quiet wide" onClick={() => begin(true)}><Icon id="step" size={18} />Watch it again, line by line</button>}
          <a className="btn ghost wide" href="#arena">The Arena</a>
        </div>
      )}
      {sheet === 'brain' && <BrainSheet rule={rule} game={game} kind={kept.kind} foe={foe} brain={brain} mine={mine} copied={copied} copy={copy} onChange={(b) => save({ brains: { ...kept.brains, [game]: b } })} onClose={() => setSheet(null)} onPlay={() => { save({ by: 'brain', team: false, two: false }); setSheet(null); setPhase('ready'); setRes(null) }} />}
      {sheet === 'code' && <CodeSheet game={game} had={kept.code} onClose={() => setSheet(null)} onUse={(code) => { save({ code, foe: 'code' }); setSheet(null) }} />}
      {sheet === 'kit' && <KitSheet rank={rank} onClose={() => setSheet(null)} />}
      {sheet === 'controls' && <Sheet title="Controls" onClose={() => setSheet(null)}><p>Push the way you want to go on the screen. The robot turns itself and drives there.{game === 'sumo' && ' Pull back and it reverses, with its nose still towards the other robot.'}</p><dl className="keys">{(used === 'keys' ? [['W A S D', 'Drive that way'], ...(game === 'football' ? [['Space', 'Kick']] : []), ['Shift', 'Boost'], ['R', 'Start again']] : used === 'gamepad' ? [['Left stick', 'Drive that way'], ...(game === 'football' ? [['A button', 'Kick']] : []), ['X button', 'Boost']] : [['Stick', 'Drive that way'], ...(game === 'football' ? [['Kick', 'When the ball is in front of you']] : []), ['Boost', 'Spends the battery'], ['Drag the picture', 'Look round']]).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl><p className="note">Braking and turning back charge the battery. {game === 'football' ? 'A kick goes where the robot is facing. Stand still and kick, and the ball goes up, over the robot in front. A shot off the boards goes round it.' : 'Boost just as you touch, not before. Run the battery flat and you push weakly until a third of it is back.'}</p><button className="btn main wide" onClick={() => setSheet(null)}>Done</button></Sheet>}
    </div>
  )
}

/** Turns "that way on the screen" into wheels. */
function byStick(c: Controls, h: number, up: number, game: Game): Push {
  const s = c.read(), x = s.turn, y = s.go, l = Math.min(1, Math.hypot(x, y)), kick = !!s.slide
  if (l < 0.08) return { ...REST, boost: !!s.boost, kick }
  const want = up + (Math.atan2(x, y) * 180) / Math.PI, a = ((((want - h + 180) % 360) + 360) % 360) - 180
  if (game === 'sumo' && Math.abs(a) > 125) { const q = ((((a + 180 + 180) % 360) + 360) % 360) - 180; return { go: -l, turn: Math.max(-1, Math.min(1, q / 30)), boost: !!s.boost, kick } }
  return { go: Math.abs(a) > 105 ? 0 : Math.max(0.14, Math.cos((a * Math.PI) / 180)) * l, turn: Math.max(-1, Math.min(1, a / 26)), boost: !!s.boost, kick }
}
const handTip = (g: Game, r: Result) => g === 'football' ? (r.won === 0 ? 'Good. Could you write down what you did, so a robot could do it without you?' : r.kicks < 3 ? 'You hardly kicked. Get behind the ball, face the goal, then press Kick.' : 'Get back behind the ball before you go for it again. From the wrong side you can only help the other robot.') : r.won === 0 ? 'Good. What did you look at before you pushed? That is the first line of a brain.' : 'Go round it. From the side it can hardly push back.'

/** Horn, floor, win move and number: for show, never for an advantage. Most of it opens with rank. */
function KitSheet({ rank, onClose }: { rank: number; onClose: () => void }) {
  const look = useProgress((p) => p.look), k = kitOf(look.kit, rank)
  const set = (part: KitPart, v: string) => patchProgress({ look: { ...look, kit: { ...look.kit, [part]: v }, t: now() } })
  return (
    <Sheet title="Your arena kit" onClose={onClose}>
      <p>For show only. It never makes a robot faster or stronger, and ranks open the rest.</p>
      {(['horn', 'floor', 'win'] as const).map((part) => <section key={part}><h3>{KIT[part].name}</h3><div className="picks">{KIT[part].list.map((x) => { const on = part === 'floor' ? k.floor === x.hex : k[part] === x.id, shut = rank < x.rank; return <button key={x.id} className={cx(x.hex && 'swatch')} disabled={shut} aria-pressed={on} onClick={() => { set(part, x.id); if (part === 'horn') { wakeSound(); horn(x.id) } }}>{x.hex && <i style={{ background: x.hex }} />}{x.name}{shut && <small className="mono">Rank {x.rank}</small>}</button> })}</div></section>)}
      <section><h3>Your number</h3>{rank < PLATE_RANK ? <p className="note">Opens at rank {PLATE_RANK}.</p> : <label className="field">From 1 to 99. Leave it empty for none.<input className="mono" inputMode="numeric" maxLength={2} defaultValue={k.plate || ''} onChange={(e) => set('plate', e.target.value.replace(/\D/g, ''))} style={{ maxWidth: 120 }} /></label>}</section>
    </Sheet>
  )
}

/** Puts this brain in for the class cup, which the teacher runs. Anybody can change theirs until then. */
function CupEnter({ game, mine }: { game: Game; mine: string }) {
  const inClass = useBackend((b) => !!student(b)), was = useProgress((p) => p.folder[cupKey(game)]?.text)
  if (!inClass) return null
  return <div className="ar-share"><div><h3>The class cup</h3><p className="note">{was === mine ? 'This brain is in. Your teacher runs the cup.' : was ? 'An older brain of yours is in.' : 'Your teacher plays everybody\'s brain against each other.'}</p></div>{was !== mine && <button className="btn sm" onClick={() => { saveNote(cupKey(game), mine); toast('You are in the class cup', 'Change your brain and enter again any time before it starts') }}>{was ? 'Enter this one instead' : 'Enter the class cup'}</button>}</div>
}

/** How long each line was in charge. A line at nought is never reached, and one near the top that takes everything hides the rest. */
function Shares({ brain, share }: { brain: Brain; share: number[] }) {
  const rows = [...brain.lines.map((l) => [DOES[l.then].name, `${FEELS[l.when].name} ${l.op === '<' ? 'under' : 'over'} ${l.n} ${FEELS[l.when].unit}`] as const), [DOES[brain.other].name, 'otherwise'] as const], none = share.findIndex((x) => x < 0.005)
  return (
    <section className="ar-shares"><h3>Which line was in charge</h3>
      <ol>{rows.map(([a, b], i) => <li key={i} style={{ '--k': share[i] } as React.CSSProperties}><span>{a}<small>{b}</small></span><b className="mono">{Math.round(share[i] * 100)}%</b></li>)}</ol>
      <p className="note">{none >= 0 ? `Line ${none + 1} was hardly ever used. Is something above it always true first?` : Math.max(...share) > 0.85 ? 'One line did nearly everything. Give it a tighter number and let the others in.' : 'Every line did some work. Now change one number and see if it plays better.'}</p>
    </section>
  )
}

function Pick<K extends string>({ label, value, list, names, onChange }: { label: string; value: K; list: K[]; names: Record<K, { name: string }>; onChange: (k: K) => void }) {
  return <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as K)}>{list.map((k) => <option key={k} value={k}>{names[k].name}</option>)}</select>
}

function BrainSheet({ rule, game, kind, foe, brain, mine, copied, copy, onChange, onClose, onPlay }: { rule: RuleId | null; game: Game; kind: Player; foe: (typeof FOES)[Game][number]; brain: Brain; /** Left out in a class match, where it is sent another way. */ mine?: string; copied?: boolean; copy?: () => void; onChange: (b: Brain) => void; onClose: () => void; onPlay: () => void }) {
  const T = TOOLS[game], set = (i: number, l: Partial<Brain['lines'][number]>) => onChange({ ...brain, lines: brain.lines.map((x, k) => (k === i ? { ...x, ...l } : x)) })
  const swap = (i: number) => { const l = [...brain.lines]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; onChange({ ...brain, lines: l }) }
  const [trial, setTrial] = useState<{ n: number; won: number; lost: number } | null>(null), stop = useRef(0)
  useEffect(() => { setTrial(null); stop.current++ }, [brain, foe, rule])
  useEffect(() => () => { stop.current++ }, []) // eslint-disable-line react-hooks/exhaustive-deps
  /** Twenty whole matches, a few at a time so the page never sticks. */
  const test = () => {
    const id = ++stop.current, a = { kind, brain }, b = { kind: foe.kind, brain: foe.brain, pace: foe.pace, slow: foe.slow }
    let n = 0, won = 0, lost = 0
    setTrial({ n, won, lost })
    const some = () => {
      if (id !== stop.current) return
      const until = performance.now() + 30
      do { const w = playOut(game, a, b, 101 + n * 37, rule).over?.won; n++; if (w === 0) won++; if (w === 1) lost++ } while (n < 20 && performance.now() < until)
      setTrial({ n, won, lost })
      if (n < 20) setTimeout(some, 0)
      else if (!rule && won >= 12 && foe.id === 'champ' && recordGoals([`goal:arena:${game}:champ:proven`], XP.brain).length) toast('Proven', `${won} of 20 against the Champion. That is not luck`)
    }
    setTimeout(some, 0)
  }
  const more = (): Brain['lines'][number] => { const used = new Set(brain.lines.map((l) => l.when)), when = T.senses.find((s) => !used.has(s)) ?? T.senses[0], q = FEELS[when]; return { when, op: '<', n: q.min + Math.round((q.max - q.min) / q.step / 4) * q.step, then: T.acts[0] } }
  return (
    <Sheet title="The brain" onClose={onClose}>
      <p>The robot reads this from the top, 25 times a second. The first line that is true decides.</p>
      <ol className="rules ar-brain">
        {brain.lines.map((l, i) => {
          const q = FEELS[l.when]
          return (
            <li key={i}>
              <div className="rule-row"><b>{i ? 'or when' : 'When'}</b><Pick<ArenaSense> label={`Line ${i + 1}: what to measure`} value={l.when} list={T.senses} names={FEELS} onChange={(when) => { const f = FEELS[when]; set(i, { when, n: Math.max(f.min, Math.min(f.max, f.min + Math.round((l.n - f.min) / f.step) * f.step)) }) }} /></div>
              <div className="rule-row"><button className="op" onClick={() => set(i, { op: l.op === '<' ? '>' : '<' })} aria-label={`Is ${l.op === '<' ? 'less' : 'more'} than. Tap to swap.`}>{l.op === '<' ? 'is under' : 'is over'}</button><output className="mono">{l.n} {q.unit}</output></div>
              <div className="rule-row rule-n"><button className="ib" disabled={l.n <= q.min} onClick={() => set(i, { n: Math.max(q.min, l.n - q.step) })} aria-label={`Line ${i + 1}: less`}><Icon id="minus" size={18} /></button><input type="range" min={q.min} max={q.max} step={q.step} value={l.n} onChange={(e) => set(i, { n: +e.target.value })} aria-label={`Line ${i + 1}: ${q.name} in ${q.unit}`} /><button className="ib" disabled={l.n >= q.max} onClick={() => set(i, { n: Math.min(q.max, l.n + q.step) })} aria-label={`Line ${i + 1}: more`}><Icon id="plus" size={18} /></button></div>
              <div className="rule-row"><b>then</b><Pick<ArenaAct> label={`Line ${i + 1}: what to do`} value={l.then} list={T.acts} names={DOES} onChange={(then) => set(i, { then })} />
                {i > 0 && <button className="ib" onClick={() => swap(i)} aria-label={`Move line ${i + 1} up`}><Icon id="up" size={18} /></button>}
                <button className="ib" onClick={() => onChange({ ...brain, lines: brain.lines.filter((_, k) => k !== i) })} aria-label={`Remove line ${i + 1}`}><Icon id="trash" size={18} /></button></div>
            </li>
          )
        })}
        <li className="ar-else"><div className="rule-row"><b>otherwise</b><Pick<ArenaAct> label="When no line is true" value={brain.other} list={T.acts} names={DOES} onChange={(other) => onChange({ ...brain, other })} /></div></li>
      </ol>
      <div className="row">{brain.lines.length < MAX_LINES && <button className="btn" onClick={() => onChange({ ...brain, lines: [...brain.lines, more()] })}><Icon id="plus" size={18} />Add a line</button>}<button className="btn ghost" onClick={() => onChange(structuredClone(STARTER[game]))}>Start again</button></div>
      <section className="ar-trial">
        <div><h3>Is it any good?</h3><p className="note">One match can be luck. Twenty tell you.{rule && ` These use this week's rule: ${RULES[rule].name.toLowerCase()}.`}</p></div>
        <button className="btn" onClick={test} disabled={!!trial && trial.n < 20}><Icon id="chart" size={18} />{trial && trial.n < 20 ? `Match ${trial.n} of 20` : `Play 20 against ${foe.id === 'code' ? 'them' : foe.name}`}</button>
        {trial && <div className="ar-tally" role="status"><span className="ar-bar" aria-hidden="true">{Array.from({ length: 20 }, (_, i) => <i key={i} className={i < trial.won ? 'w' : i < trial.n - trial.lost ? 'd' : i < trial.n ? 'l' : ''} />)}</span><b className="mono">{trial.won} won, {trial.n - trial.won - trial.lost ? `${trial.n - trial.won - trial.lost} drawn, ` : ''}{trial.lost} lost</b></div>}
      </section>
      <div className="as-code"><h3>The same thing as code</h3><pre>{brainPython(brain)}</pre></div>
      {mine && <><div className="ar-share"><div><h3>Challenge someone</h3><p className="note">They pick Classmate and type this in.</p></div><button className="ar-code mono" onClick={copy} aria-label={`Copy the code ${mine}`}>{mine}<Icon id={copied ? 'check' : 'copy'} size={18} /></button></div><CupEnter game={game} mine={mine} /></>}
      <button className="btn main wide" onClick={onPlay}>{mine ? <><Icon id="play" size={18} />Watch it play</> : 'Use this brain'}</button>
    </Sheet>
  )
}

function CodeSheet({ game, had, onUse, onClose }: { game: Game; had: string; onUse: (c: string) => void; onClose: () => void }) {
  const [v, setV] = useState(had), r = readCode(v), wrong = v.replace(/\W/g, '').length > 3 && !r
  return (
    <Sheet title="Play a classmate" onClose={onClose}>
      <p>Type the code from their brain. It does not matter if it is in capitals.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (r?.game === game) onUse(v.trim().toUpperCase()) }}>
        <label className="field">Their code<input className="mono" value={v} onChange={(e) => setV(e.target.value)} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={40} /></label>
        <p className="note" role="status">{r ? (r.game === game ? `${robot(r.kind).name}, ${r.brain.lines.length + 1} lines.` : `That brain plays ${r.game === 'sumo' ? 'sumo' : 'football'}. Open the other game to meet it.`) : wrong ? 'That is not a whole code yet. Check each letter.' : ''}</p>
        <button className="btn main wide" disabled={r?.game !== game}>Play them</button>
      </form>
    </Sheet>
  )
}

/** The match from straight above, for devices without 3D. */
function drawPlan(el: HTMLCanvasElement, m: Match) {
  const p = el.parentElement!, W = p.clientWidth, H = p.clientHeight, g = el.getContext('2d')
  if (!g) return
  if (el.width !== W || el.height !== H) { el.width = W; el.height = H }
  const f = m.game === 'football', tall = W < H, w = f ? FIELD.w + 60 : 180, h = f ? FIELD.h + 20 : 180, k = Math.min(W / (tall ? h : w), H / (tall ? w : h)) * 0.94
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = '#14171b'; g.fillRect(0, 0, W, H)
  g.translate(W / 2, H / 2); if (tall) g.rotate(-Math.PI / 2); g.scale(k, k)
  g.lineWidth = 2; g.strokeStyle = '#e9ebec'
  if (f) {
    const X = FIELD.w / 2, Y = FIELD.h / 2, C = FIELD.cut
    g.fillStyle = '#3a4148'; g.beginPath(); for (const [x, y] of [[-X + C, -Y], [X - C, -Y], [X, -Y + C], [X, Y - C], [X - C, Y], [-X + C, Y], [-X, Y - C], [-X, -Y + C]]) g.lineTo(x, y); g.closePath(); g.fill(); g.stroke()
    g.beginPath(); g.moveTo(0, -Y); g.lineTo(0, Y); g.stroke(); g.beginPath(); g.arc(0, 0, 34, 0, 7); g.stroke()
    g.lineWidth = 6; for (const e of [-1, 1]) { g.strokeStyle = e < 0 ? '#fcbf1a' : '#3fb4ee'; g.beginPath(); g.moveTo(e * X, -FIELD.goal); g.lineTo(e * X, FIELD.goal); g.stroke() }
  } else { g.fillStyle = '#3a4148'; g.beginPath(); g.arc(0, 0, m.ring, 0, 7); g.fill(); g.stroke() }
  m.bots.forEach((b, i) => { g.save(); g.translate(b.x, b.y); g.rotate((b.h * Math.PI) / 180); g.fillStyle = i & 1 ? '#3fb4ee' : '#fcbf1a'; g.beginPath(); g.moveTo(0, -11); g.lineTo(8, -3); g.lineTo(8, 9); g.lineTo(-8, 9); g.lineTo(-8, -3); g.closePath(); g.fill(); g.restore() })
  if (f) { g.fillStyle = '#fff'; g.beginPath(); g.arc(m.ball.x, m.ball.y, 6 + m.ball.z * 0.05, 0, 7); g.fill() }
}

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon, iconPath } from './icons.tsx'
import { BARS, BOX, WORD } from './wordmark.ts'
import { toasts } from '../store.ts'
import { moving } from './motion.ts'
import { BADGES } from '../../content/game.ts'

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ')

/** A panel that slides up on phones and sits in the middle on bigger screens. Escape closes it. */
export function Sheet({ title, onClose, children, wide, peek }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; /** Leaves the robot in view. */ peek?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current()
      if (e.key !== 'Tab' || !ref.current) return
      const f = [...ref.current.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea,a[href]')].filter((x) => x.offsetParent)
      const a = f[0], b = f[f.length - 1]
      if (e.shiftKey && (document.activeElement === a || document.activeElement === ref.current)) { e.preventDefault(); b?.focus() }
      else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a?.focus() }
    }
    addEventListener('keydown', key)
    return () => {
      removeEventListener('keydown', key)
      before?.focus?.()
    }
  }, [])
  return createPortal(
    <div className={cx('sheet-wrap', peek && 'peek')} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={cx('sheet', wide && 'wide')} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={ref}>
        <div className="sheet-head">
          <h2 id={id}>{title}</h2>
          <button className="ib" onClick={onClose} aria-label="Close"><Icon id="x" /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

export function Stars({ n, of = 3, size = 18 }: { n: number; of?: number; size?: number }) {
  return <span className="stars" role="img" aria-label={`${n} of ${of} stars`}>{Array.from({ length: of }, (_, i) => <span key={i} className={i < n ? 'on' : ''}><Icon id="star" size={size} fill={i < n} /></span>)}</span>
}
/** The cut-corner badge from the asset sheet, used for ranks and small marks. */
export function Hex({ children, tone = 'teal', size = 56, off }: { children: ReactNode; tone?: 'teal' | 'coral' | 'amber' | 'navy'; size?: number; off?: boolean }) {
  return (
    <span className={cx('hex', `t-${tone}`, off && 'off')} style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M27 3h46l24 24v46L73 97H27L3 73V27z" /></svg>
      <span style={{ fontSize: size * 0.4 }}>{children}</span>
    </span>
  )
}
const EMBLEM: Record<string, string> = { 'first-run': 'play', pilot: 'wheel', weather: 'rain', copilot: 'gear', duel: 'ghost', arena: 'trophy', steady: 'hand', mechanic: 'cube', proven: 'shield', tester: 'chart', inquiry: 'speaker', engineer: 'wrench', planner: 'route', loop: 'loop', 'on-the-mark': 'target', sensor: 'signal', decider: 'branch', detective: 'bug', python: 'code', autonomy: 'chip', designer: 'users', showcase: 'flag', comeback: 'undo', perfect: 'star', stretch: 'layers', streak5: 'flame', closer: 'check', fluent: 'book', blackout: 'bolt' }
const RARE = ['arena', 'comeback', 'perfect', 'closer', 'fluent', 'blackout', 'showcase']
/** One badge: a machined plate with four screws, an emblem cut into it and the academy's bars. Locked ones are still only a drawing. */
export function Medal({ id, size = 84, off }: { id: string; size?: number; off?: boolean }) {
  const u = useId().replace(/\W/g, ''), rare = RARE.includes(id), ticks = Array.from({ length: 24 }, (_, i) => i * 15)
  return (
    <span className={cx('medal', off && 'off', rare && 'rare')} style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">
        {!off && <defs><linearGradient id={`a${u}`} x2=".7" y2="1"><stop stopColor={rare ? '#3a4048' : '#f7f7f5'} /><stop offset=".5" stopColor={rare ? '#22262d' : '#d9dadb'} /><stop offset="1" stopColor={rare ? '#15181c' : '#b9bcc0'} /></linearGradient></defs>}
        <path className="m-rim" d="M34 4h52l30 30v52l-30 30H34L4 86V34z" fill={off ? 'none' : `url(#a${u})`} />
        <path className="m-in" d="M37.500 12h45L108 37.500v45L82.500 108h-45L12 82.500v-45z" />
        {([[25, 25], [95, 25], [25, 95], [95, 95]] as const).map(([x, y]) => <g key={`${x}${y}`} className="m-bolt"><circle cx={x} cy={y} r="3.6" /><path d={`M${x - 2} ${y + 2}l4-4`} /></g>)}
        <circle className="m-ring" cx="60" cy="56" r="31" />
        {ticks.map((a) => <path key={a} className="m-tick" d="M60 21v3.500" transform={`rotate(${a} 60 56)`} />)}
        <g transform="translate(37.200 33.200) scale(1.900)" className="m-sign"><path d={iconPath(EMBLEM[id] ?? 'star')} /></g>
        <path className="m-bars" d="M47 101l6-8h6l-6 8zM57 101l6-8h6l-6 8zM67 101l6-8h6l-6 8z" />
      </svg>
    </span>
  )
}
/** A medal held up to the light. It leans towards a finger or the pointer. */
export function MedalSheet({ b, have, onClose }: { b: { id: string; name: string; line: string }; have: boolean; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), view = useRef<{ dispose(): void; turn(by: number): void } | null>(null), [real, setReal] = useState(false)
  // A badge you have is a piece of metal you can throw round. One you have not is still a drawing.
  useEffect(() => {
    if (!have || !moving()) return
    let gone = false
    void Promise.all([import('../three/medal.ts'), document.fonts?.load('700 20px Goldman')]).then(([m]) => {
      if (gone || !box.current) return
      view.current = m.medal(box.current, { emblem: iconPath(EMBLEM[b.id] ?? 'star'), rare: RARE.includes(b.id), name: b.name, by: 'GLOW GROUP' })
      setReal(true)
    }).catch(() => null)
    return () => { gone = true; view.current?.dispose(); view.current = null }
  }, [b.id, b.name, have])
  return (
    <Sheet title={b.name} onClose={onClose}>
      <div className={cx('medal-stage', real && 'real')} ref={box}><Medal id={b.id} size={230} off={!have} /></div>
      {real && <button className="btn ghost sm medal-turn" onClick={() => view.current?.turn(1)}><Icon id="loop" size={16} />Turn it over</button>}
      <p style={{ textAlign: 'center' }}><b>{have ? 'Earned' : 'Not earned yet'}.</b> {b.line}.</p>
    </Sheet>
  )
}
export function Bar({ part, label }: { part: number; label: string }) {
  return <div className="bar" role="progressbar" aria-label={label} aria-valuenow={Math.round(part * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.min(100, part * 100)}%` }} /></div>
}
export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([k, n]) => <button key={k} aria-pressed={value === k} onClick={() => onChange(k)}>{n}</button>)}
    </div>
  )
}
export function Switch({ on, onChange, label, line }: { on: boolean; onChange: (v: boolean) => void; label: string; line?: string }) {
  return (
    <button type="button" className="switch-row" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span><b>{label}</b>{line && <small>{line}</small>}</span>
      <i className="switch" />
    </button>
  )
}
const medalOf = (t: { kind?: string; title: string }) => (t.kind === 'badge' ? BADGES.find((b) => t.title === `Badge: ${b.name}`)?.id : undefined)
export function Toasts() {
  const list = toasts.use((t) => t)
  const rank = list.find((t) => t.kind === 'rank')
  return (
    <>
      <div className="toasts" role="status" aria-live="polite">
        {list.filter((t) => t.kind !== 'rank').map((t) => (
          <div key={t.id} className={`toast k-${t.kind}`}>
            {medalOf(t) ? <Medal id={medalOf(t)!} size={66} /> : <Hex size={40} tone={t.kind === 'quest' ? 'amber' : 'teal'}><Icon id={t.kind === 'quest' ? 'check' : 'star'} size={16} /></Hex>}
            <div><b>{t.title}</b>{t.line && <small>{t.line}</small>}</div>
          </div>
        ))}
      </div>
      <div role="status" aria-live="polite">{rank && <RankUp key={rank.id} title={rank.title} line={rank.line} />}</div>
    </>
  )
}
const HOST = ['rover', 'mower', 'courier', 'drone', 'cleaner', 'arm', 'dog', 'humanoid', 'worker', 'exo']
/** A new rank gets a moment of its own: one of the units is drawn, then lit. A tap closes it. */
function RankUp({ title, line }: { title: string; line: string }) {
  const [, n, name] = /^Rank (\d+): (.*)$/.exec(title) ?? [null, '1', title]
  const host = HOST[Math.min(10, Math.max(1, +n)) - 1]
  return (
    <div className="rankup" onClick={() => toasts.set(toasts.get().filter((t) => t.kind !== 'rank'))}>
      <i className="ru-bars" aria-hidden="true"><i /><i /><i /></i>
      <b className="ru-n" aria-hidden="true">{n.padStart(2, '0')}</b>
      <div className="ru-bot" aria-hidden="true">{host !== 'exo' && <img className="ru-line" src={asset(`art/unit/${host}-line.webp`)} alt="" />}<img className="ru-full" src={asset(`art/unit/${host}.webp`)} alt="" /><i className="ru-scan" /></div>
      <div className="ru-txt"><p className="mono">New rank <i>/</i> {n} of 10</p><h2>{name}</h2><span className="cells" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} className={cx(i < +n && 'on')} style={{ animationDelay: `${0.9 + i * 0.06}s` }} />)}</span><small>{line}</small></div>
    </div>
  )
}
/** Shows a short "copied" message. Works inside the click that asked for it. */
export function CopyButton({ text, children = 'Copy' }: { text: string; children?: ReactNode }) {
  const [ok, setOk] = useState(false)
  return <button className="btn ghost sm" onClick={() => navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1800) }, () => null)}><Icon id={ok ? 'check' : 'copy'} size={16} />{ok ? 'Copied' : children}</button>
}
/** The academy's own logo, always on its own. Glow Group is credited by `By`. `full` is the stacked version for footers and print. */
export function Logo({ full }: { full?: boolean }) {
  return (
    <span className={cx('logo', full && 'full')}>
      <img className="l-bot" src={asset(full ? 'art/bust.webp' : 'art/bust-s.webp')} width={full ? 148 : 57} height={full ? 120 : 46} alt="" />
      <svg className="l-word" viewBox={BOX} role="img" aria-label="Robotics & Coding Academy"><path fill="currentColor" fillRule="evenodd" d={WORD} /><path fill="#fcbf1a" d={BARS} /></svg>
    </span>
  )
}
/** Who makes the academy: the Glow Group logo in full colour, at a size where the word "Group" can be read. */
export function By({ children }: { children?: ReactNode }) {
  return <p className="by"><img src={LOGO} width={357} height={243} alt="" /><span><b>A Glow Group programme</b>{children && <small>{children}</small>}</span></p>
}
export const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`
const LOGO = asset('logo.png')
/** Printing is blocked inside the private preview page, so say so there instead of doing nothing. */
export function PrintButton({ children = 'Print', small }: { children?: ReactNode; small?: boolean }) {
  const [no, setNo] = useState(false)
  return <button className={cx('btn no-print', small ? 'sm' : 'main')} onClick={() => (import.meta.env.MODE === 'preview' ? setNo(true) : print())}><Icon id="print" size={18} />{no ? 'Printing works on the live site' : children}</button>
}

/** Progress drawn as ten slanted cells, like the marks on the logo. */
export function Segments({ part }: { part: number }) { return <span className="cells" aria-hidden="true">{Array.from({ length: 20 }, (_, i) => <i key={i} className={cx((i + 0.5) / 20 < part && 'on')} />)}</span> }
export function Ring({ part, size = 34 }: { part: number; size?: number }) {
  const full = part >= 1
  return <svg className={cx('ring', full && 'full')} width={size} height={size} viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" /><circle className="r-on" cx="18" cy="18" r="15" pathLength="100" strokeDasharray={`${Math.min(1, part) * 100} 100`} transform="rotate(-90 18 18)" />{full && <path d="M11.500 18.500 16 23l8.500-9.500" />}</svg>
}

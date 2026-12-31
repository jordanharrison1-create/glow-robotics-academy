import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './icons.tsx'
import { BARS, BOX, WORD } from './wordmark.ts'
import { toasts } from '../store.ts'
import { moving } from './motion.ts'
import { gradeName, gradeOf, lookOf, opens, RANK_XP, RANKS, type Badge } from '../../content/game.ts'
import type { Progress } from '../../engine/progress.ts'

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
const mask = (f: string): CSSProperties => ({ maskImage: `url(${asset(f)})`, WebkitMaskImage: `url(${asset(f)})` })
/** One badge as a finished piece of metal: look is steel (1), gold (2) or black (3). One not won yet is still only a drawing. */
export function Medal({ id, size = 84, look = 1, off }: { id: string; size?: number; look?: 1 | 2 | 3; off?: boolean }) {
  return <span className={cx('medal', off && 'off')} style={{ width: size, height: size, ...(off ? mask(`art/badge/${id}-line.webp`) : {}) }} aria-hidden="true">{!off && <img src={asset(`art/badge/${id}-${look}.webp`)} alt="" width={300} height={300} loading="lazy" />}</span>
}
/** A rank's shield. */
export const Shield = ({ n, size = 64, off }: { n: number; size?: number; off?: boolean }) => <Medal id={off ? `rank-${n}` : 'rank'} look={n as 1} size={size} off={off} />
/** A badge held up to the light, with what each grade asks for. */
export function MedalSheet({ b, p, onClose }: { b: Badge; p: Progress; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), view = useRef<{ dispose(): void; turn(by: number): void } | null>(null), [real, setReal] = useState(false)
  const grade = gradeOf(b, p), look = lookOf(b, grade), have = grade > 0
  // A badge you have is a piece of metal you can throw round. One you have not is still a drawing.
  useEffect(() => {
    if (!have || !moving()) return
    let gone = false
    void Promise.all([import('../three/medal.ts'), document.fonts?.load('700 20px Goldman')]).then(([m]) => {
      if (gone || !box.current) return
      view.current = m.medal(box.current, { id: b.id, look, name: b.name, by: 'GLOW GROUP' })
      setReal(true)
    }).catch(() => null)
    return () => { gone = true; view.current?.dispose(); view.current = null }
  }, [b.id, b.name, have, look])
  return (
    <Sheet title={b.name} onClose={onClose}>
      <div className={cx('medal-stage', real && 'real')} ref={box}><Medal id={b.id} size={230} look={look} off={!have} /></div>
      {real && <button className="btn ghost sm medal-turn" onClick={() => view.current?.turn(1)}><Icon id="loop" size={16} />Turn it over</button>}
      <ol className="tiers">{b.tiers.map((t, i) => { const got = Math.min(t.need, t.got(p)), won = i < grade; return (
        <li key={i}><Medal id={b.id} size={64} look={lookOf(b, i + 1)} off={!won} /><div><b>{gradeName(b, i + 1)}</b><span>{t.line}</span>{i === grade && t.need > 1 && <Bar part={got / t.need} label={`Progress to ${gradeName(b, i + 1)}`} />}</div><span className="mono">{won ? <Icon id="check" size={20} /> : i === grade ? `${got} of ${t.need}` : ''}</span>{won && <span className="sr">Won</span>}</li>
      ) })}</ol>
    </Sheet>
  )
}
const HOST = ['rover', 'mower', 'courier', 'drone', 'cleaner', 'arm', 'dog', 'humanoid', 'worker', 'exo']
/** The ten ranks as cards, each with its own robot. With no level given they are all shown lit, for the front page. */
/** Service stripes, for work after the top rank. */
export const Stripes = ({ n }: { n: number }) => <span className="stripes" role="img" aria-label={`${n} service stripe${n === 1 ? '' : 's'}`}>{Array.from({ length: Math.min(n, 8) }, (_, i) => <i key={i} />)}{n > 8 && <small className="mono">{n}</small>}</span>
export function RankCards({ level, xp = 0 }: { level?: number; xp?: number }) {
  const row = useRef<HTMLOListElement>(null)
  useEffect(() => { const r = row.current, here = r?.querySelector<HTMLElement>('.here'); if (r && here) r.scrollLeft = here.offsetLeft - (r.clientWidth - here.clientWidth) / 2 }, [level])
  return (
    <ol className="ranks" ref={row} tabIndex={0} aria-label="The ten ranks">{RANKS.map((name, i) => {
      const n = i + 1, shut = level !== undefined && n > level, here = n === level, gift = opens(n)
      return (
        <li key={name} className={cx('rank', `band-${n > 9 ? 4 : Math.ceil(n / 3)}`, shut && 'shut', here && 'here')}>
          <b className="rk-n mono" aria-hidden="true">{String(n).padStart(2, '0')}</b>
          <img className="rk-bot" src={asset(`art/unit/${HOST[i]}-${shut ? 'line' : 's'}.webp`)} alt="" loading="lazy" />
          <Shield n={n} size={104} off={shut} />
          <div className="rk-txt"><b>{name}</b><span className="mono">{here ? `${xp} XP, you are here` : n === 1 ? 'Where everyone starts' : `${RANK_XP[i].toLocaleString('en-IE')} XP`}</span><small>{gift.join('. ') || 'Your first robot'}</small></div>
        </li>
      )
    })}</ol>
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
export function Toasts() {
  const list = toasts.use((t) => t)
  const rank = list.find((t) => t.kind === 'rank')
  return (
    <>
      <div className="toasts" role="status" aria-live="polite">
        {list.filter((t) => t.kind !== 'rank').map((t) => (
          <div key={t.id} className={`toast k-${t.kind}`}>
            {t.badge ? <Medal id={t.badge.id} look={t.badge.look} size={84} /> : <Hex size={40} tone={t.kind === 'quest' ? 'amber' : 'teal'}><Icon id={t.kind === 'quest' ? 'check' : 'star'} size={16} /></Hex>}
            <div><b>{t.title}</b>{t.line && <small>{t.line}</small>}</div>
          </div>
        ))}
      </div>
      <div role="status" aria-live="polite">{rank && <RankUp key={rank.id} title={rank.title} line={rank.line} />}</div>
    </>
  )
}
/** A new rank gets a moment of its own: one of the units is drawn, then lit. A tap closes it. */
function RankUp({ title, line }: { title: string; line: string }) {
  const [, n, name] = /^Rank (\d+): (.*)$/.exec(title) ?? [null, '1', title]
  const host = HOST[Math.min(10, Math.max(1, +n)) - 1]
  return (
    <div className="rankup" onClick={() => toasts.set(toasts.get().filter((t) => t.kind !== 'rank'))}>
      <i className="ru-bars" aria-hidden="true"><i /><i /><i /></i>
      <b className="ru-n" aria-hidden="true">{n.padStart(2, '0')}</b>
      <div className="ru-bot" aria-hidden="true">{host !== 'exo' && <img className="ru-line" src={asset(`art/unit/${host}-line.webp`)} alt="" />}<img className="ru-full" src={asset(`art/unit/${host}.webp`)} alt="" /><i className="ru-scan" /></div>
      <div className="ru-txt"><Shield n={Math.min(10, Math.max(1, +n))} size={150} /><p className="mono">New rank <i>/</i> {n} of 10</p><h2>{name}</h2><span className="cells" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} className={cx(i < +n && 'on')} style={{ animationDelay: `${0.9 + i * 0.06}s` }} />)}</span><small>{line}</small></div>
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

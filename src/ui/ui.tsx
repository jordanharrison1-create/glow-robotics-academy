import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './icons.tsx'
import { toasts } from '../store.ts'
import { burst } from './motion.ts'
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
/** The hexagon from the workshop materials, used for ranks and badges. */
export function Hex({ children, tone = 'teal', size = 56, off }: { children: ReactNode; tone?: 'teal' | 'coral' | 'amber' | 'navy'; size?: number; off?: boolean }) {
  return (
    <span className={cx('hex', `t-${tone}`, off && 'off')} style={{ width: size, height: size * 1.1 }}>
      <svg viewBox="0 0 100 110" aria-hidden="true"><path d="M50 4 94 29v52L50 106 6 81V29z" /></svg>
      <span style={{ fontSize: size * 0.34 }}>{children}</span>
    </span>
  )
}
/** One medal per badge, modelled and rendered in scripts/art3d/medals.py. Locked ones show what there is to earn. */
export function Medal({ id, size = 84, off }: { id: string; size?: number; off?: boolean }) {
  return <span className={cx('medal', off && 'off')} style={{ width: size, height: size }}><img src={asset(`art/medal-${id}.webp`)} alt="" width={size} height={size} loading="lazy" /></span>
}
/** A medal held up to the light. It leans towards a finger or the pointer. */
export function MedalSheet({ b, have, onClose }: { b: { id: string; name: string; line: string }; have: boolean; onClose: () => void }) {
  const lean = (e: { currentTarget: HTMLElement; clientX: number; clientY: number }) => { const r = e.currentTarget.getBoundingClientRect(), s = e.currentTarget.style; s.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -34}deg`); s.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 44}deg`) }
  return <Sheet title={b.name} onClose={onClose}><div className="medal-stage" onPointerMove={lean} onPointerDown={lean} onPointerLeave={(e) => { e.currentTarget.style.setProperty('--rx', '0deg'); e.currentTarget.style.setProperty('--ry', '0deg') }}><Medal id={b.id} size={230} off={!have} /></div><p style={{ textAlign: 'center' }}><b>{have ? 'Earned' : 'Not earned yet'}.</b> {b.line}.</p></Sheet>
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
    <button className="switch-row" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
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
/** A new rank gets a moment of its own. A tap closes it. */
function RankUp({ title, line }: { title: string; line: string }) {
  const [, n, name] = /^Rank (\d+): (.*)$/.exec(title) ?? [null, '', title]
  useEffect(() => { const t = setTimeout(() => burst(innerWidth / 2, innerHeight * 0.42, 70, 1.15), 500); return () => clearTimeout(t) }, [])
  return <div className="rankup" onClick={() => toasts.set(toasts.get().filter((t) => t.kind !== 'rank'))}><div><svg viewBox="-100 -100 200 200" className="rays" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <path key={i} d="M0-66V-92" transform={`rotate(${i * 22.5})`} />)}</svg><Hex tone="coral" size={120}>{n}</Hex><p>New rank</p><h2>{name}</h2><small>{line}</small></div><img src={asset('art/robot.webp')} alt="" /></div>
}
/** Shows a short "copied" message. Works inside the click that asked for it. */
export function CopyButton({ text, children = 'Copy' }: { text: string; children?: ReactNode }) {
  const [ok, setOk] = useState(false)
  return <button className="btn ghost sm" onClick={() => navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 1800) }, () => null)}><Icon id={ok ? 'check' : 'copy'} size={16} />{ok ? 'Copied' : children}</button>
}
export function Logo({ size = 28 }: { size?: number }) {
  return <span className="logo"><img src={LOGO} height={size} alt="Glow Group" /><span>Coding and<br />Robotics Academy</span></span>
}
export const asset = (p: string) => `${import.meta.env.BASE_URL}${p}`
const LOGO = asset('logo.png')
/** Printing is blocked inside the private preview page, so say so there instead of doing nothing. */
export function PrintButton({ children = 'Print', small }: { children?: ReactNode; small?: boolean }) {
  const [no, setNo] = useState(false)
  return <button className={cx('btn no-print', small ? 'sm' : 'main')} onClick={() => (import.meta.env.MODE === 'preview' ? setNo(true) : print())}><Icon id="print" size={18} />{no ? 'Printing works on the live site' : children}</button>
}

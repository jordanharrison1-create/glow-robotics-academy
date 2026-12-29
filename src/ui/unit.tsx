import { useState, type CSSProperties, type ReactNode } from 'react'
import { film } from '../../content/videos.ts'
import { ROBOTS } from '../../content/robots.ts'
import type { RobotKind } from '../../engine/types.ts'
import { Icon } from './icons.tsx'
import { asset, cx } from './ui.tsx'

/** Width and height of each cut-out, so the page never jumps while one loads. */
const SIZE: Record<RobotKind | 'exo', [number, number]> = { rover: [1400, 1157], mower: [1400, 871], cleaner: [1400, 851], courier: [1399, 1400], dog: [1400, 1026], drone: [1400, 737], worker: [716, 1400], humanoid: [489, 1400], arm: [1032, 1400], exo: [1400, 996] }

/**
 * One of Jordan's robots. With `draw` it arrives as a working drawing and is then filled in from the ground up,
 * the first time it comes into view.
 */
export function Unit({ k, draw, small, className, alt = '', eager }: { k: RobotKind | 'exo'; draw?: boolean; small?: boolean; className?: string; alt?: string; eager?: boolean }) {
  const [w, h] = SIZE[k], load = eager ? 'eager' : 'lazy'
  return (
    <span className={cx('unit', draw && 'draws', `u-${k}`, className)} style={{ '--w': w, '--h': h } as CSSProperties} {...(draw ? { 'data-rise': 'draw' } : {})}>
      {draw && <img className="u-line" src={asset(`art/unit/${k}-line.webp`)} width={w} height={h} alt="" loading={load} />}
      <img className="u-full" src={asset(`art/unit/${k}${small ? '-s' : ''}.webp`)} width={w} height={h} alt={alt} loading={load} fetchPriority={eager ? 'high' : undefined} />
      {draw && <i className="u-scan" aria-hidden="true" />}
    </span>
  )
}

/** The accent each robot carries on its own bodywork. */
export const ACCENT: Record<RobotKind, string> = { rover: '#d8382c', mower: '#d8382c', cleaner: '#ff6b58', courier: '#8fd0e6', dog: '#f7ab0f', drone: '#f7a30c', worker: '#fcc51d', humanoid: '#d3bd9b', arm: '#fcc51d' }

/** The unit cards from the asset sheet: the robot in a studio, its number, its name and one line. */
export function UnitCards({ href = (k) => `#robots-${k}`, only }: { href?: (k: RobotKind) => string; only?: RobotKind[] }) {
  return (
    <div className="units">
      {ROBOTS.filter((r) => !only || only.includes(r.kind)).map((r) => (
        <a key={r.kind} className="ucard" href={href(r.kind)} style={{ '--a': ACCENT[r.kind] } as CSSProperties}>
          <span className="u-pic"><Unit k={r.kind} draw small /></span>
          <span className="u-txt"><i className="mono">{r.unit}</i><b>{r.name}</b><span>{r.line}</span><Icon id="arrow" size={22} /></span>
        </a>
      ))}
    </div>
  )
}

/** A section heading with its number, the way the drawings are labelled. */
export function Head({ n, kicker, title, children }: { n?: string; kicker?: string; title: string; children?: ReactNode }) {
  return <div className="head" data-rise>{(n || kicker) && <p className="kick mono">{n && <b>{n}</b>}{n && kicker && <i>/</i>}{kicker}</p>}<h2>{title}</h2>{children && <p className="lead">{children}</p>}</div>
}

/** A place kept for Jordan or Chris on camera. Plays the recording once there is one, and says what is coming until then. */
export function FilmSlot({ id, wide, open: start = false }: { id: string; wide?: boolean; open?: boolean }) {
  const f = film(id), [open, setOpen] = useState(start)
  if (f.src) return (
    <figure className={cx('film-slot', wide && 'wide')}>
      <video controls playsInline preload="none" poster={asset(`video/${id}.webp`)} src={asset(`video/${f.src}`)}>{f.captions && <track kind="captions" src={asset(`video/${f.captions}`)} srcLang="en" default />}</video>
      <figcaption><b>{f.title}</b></figcaption>
    </figure>
  )
  return (
    <button className={cx('film-slot soon', wide && 'wide', open && 'open')} aria-expanded={open} onClick={() => setOpen(!open)}>
      <i className="corners" aria-hidden="true" />
      <img src={asset('art/draw/head.webp')} alt="" loading="lazy" />
      <span className="f-play"><Icon id="play" size={26} /></span>
      <span className="f-txt"><i className="mono">Video from Jordan or Chris, {f.mins} min</i><b>{f.title}</b><span>{open ? `Recording to come. ${f.brief}` : 'Recording to come. Tap to see what it will cover.'}</span></span>
    </button>
  )
}

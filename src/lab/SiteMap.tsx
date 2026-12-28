import { forwardRef, useImperativeHandle, useRef, type ReactNode } from 'react'
import type { Sim } from '../../engine/sim.ts'
import type { Colour, Obstacle, Site, Zone } from '../../engine/types.ts'

// The flat view of a site, in SVG. Used for the 2D option, Where Will It Stop?, replays and printing.

const FILL: Record<Colour, string> = { red: '#c8493e', green: '#4b8a43', blue: '#2f7fd6', yellow: '#eab23d', white: '#dfe3e9', black: '#262a33', grey: '#3c4658' }
const OB: Record<Obstacle['kind'], string> = { rack: '#34549c', crate: '#b98c5c', wall: '#7d7670', rubble: '#6f625c', plant: '#2f6a3a', lounger: '#2f8f92', hedge: '#2f5a36', dock: '#f3b541', crop: '#5b8f3e', bale: '#d9b45c', trough: '#7f8b98', bed: '#8fb7d9', cabinet: '#7d8fa8', container: '#b5523f', barrier: '#f0806f' }
const LIGHT: Record<string, string> = { red: '#ff5a4d', green: '#6fe08a', blue: '#5b8cff', yellow: '#ffd35c', teal: '#54e0e2', white: '#fff' }

export type MapHandle = { update(s: Sim | null, ghosts?: Sim[]): void }
type Pt = { x: number; y: number }

export function Bot({ finish = '#f0806f', ghost = false }: { finish?: string; ghost?: boolean }) {
  return (
    <g opacity={ghost ? 0.45 : 1}>
      <rect x={-7.4} y={-3.6} width={2.6} height={7.2} rx={1} fill="#0b0e14" />
      <rect x={4.8} y={-3.6} width={2.6} height={7.2} rx={1} fill="#0b0e14" />
      <rect x={-4.8} y={-7} width={9.6} height={14} rx={2} fill="#1b222e" />
      <rect x={-4.2} y={-5.4} width={8.4} height={11.4} rx={1.6} fill={ghost ? '#9fe9ea' : '#e9edf2'} />
      <rect x={-4.2} y={3.6} width={8.4} height={1.1} fill={finish} />
      <path d="M0-3.6 2.4 1.6 0 .4-2.4 1.6Z" fill="#12757a" />
      <rect x={-4.6} y={-8} width={9.2} height={1} rx={0.5} fill={finish} />
    </g>
  )
}

export const SiteMap = forwardRef<MapHandle, { site: Site; finish?: string; robot?: boolean; print?: boolean; children?: ReactNode; label?: string; className?: string; trail?: Pt[]; end?: Pt & { h: number } }>(
  function SiteMap({ site, finish, robot = true, print = false, children, label, className, trail, end }, ref) {
    const bot = useRef<SVGGElement>(null), line = useRef<SVGPolylineElement>(null), beam = useRef<SVGPathElement>(null), lamp = useRef<SVGCircleElement>(null), gh = useRef<SVGGElement>(null), cut = useRef<SVGPolylineElement>(null)
    useImperativeHandle(ref, () => ({
      update(s, ghosts = []) {
        const p = s ?? { x: site.start.x, y: site.start.y, h: site.start.h, distance: 0, light: '', trace: [] as Sim['trace'] }
        bot.current?.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${p.h})`)
        const pts = p.trace.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')
        line.current?.setAttribute('points', pts)
        cut.current?.setAttribute('points', pts)
        const d = s ? Math.min(70, s.distance) : 0
        beam.current?.setAttribute('d', d ? `M0-8 L${-d * 0.17} ${-8 - d} L${d * 0.17} ${-8 - d}Z` : '')
        lamp.current?.setAttribute('fill', LIGHT[p.light] ?? 'transparent')
        const g = gh.current
        if (g) [...g.children].forEach((c, i) => c.setAttribute('transform', ghosts[i] ? `translate(${ghosts[i].x} ${ghosts[i].y}) rotate(${ghosts[i].h})` : 'translate(-99 -99)'))
      },
    }), [site])
    const s = site.start
    const at = end ?? s
    return (
      <svg className={`map ${className ?? ''}`} viewBox={`-3 -3 ${site.w + 6} ${site.h + 6}`} {...(label === '' ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label ?? describeSite(site) })}>
        <defs>
          <pattern id="mg" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke={print ? '#c9d2df' : site.floor === 'green' ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.14)'} strokeWidth=".4" /></pattern>
          <pattern id="ml" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="10" height="20" fill="rgba(255,255,255,.06)" /></pattern>
        </defs>
        <rect width={site.w} height={site.h} fill={print ? '#fff' : site.kind === 'garden' && site.floor === 'white' ? '#c9c2b4' : FILL[site.floor]} stroke={site.walled ? (print ? '#223e7b' : '#8b97ad') : '#54c3c5'} strokeWidth={site.walled ? 2.4 : 1} />
        {site.floor === 'green' && !print && <rect width={site.w} height={site.h} fill="url(#ml)" />}
        <rect width={site.w} height={site.h} fill="url(#mg)" />
        {site.zones.map((z, i) => <ZoneShape key={i} z={z} print={print} />)}
        {site.kind === 'garden' && !print && <polyline ref={cut} points={trail?.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#c8f08c" strokeOpacity=".35" strokeWidth="14" strokeLinejoin="round" strokeLinecap="round" />}
        {site.obstacles.map((o, i) => (
          <g key={i}>
            <rect x={o.x} y={o.y} width={o.w} height={o.h} rx={o.kind === 'plant' ? o.w / 2 : 1} fill={print ? '#e3e8f1' : OB[o.kind]} stroke={print ? '#223e7b' : 'rgba(0,0,0,.35)'} strokeWidth=".8" />
            {o.kind === 'crate' && <path d={`M${o.x} ${o.y}l${o.w} ${o.h}M${o.x + o.w} ${o.y}l${-o.w} ${o.h}`} stroke={print ? '#223e7b' : 'rgba(0,0,0,.3)'} strokeWidth=".7" />}
            {o.kind === 'rack' && !print && <rect x={o.x + 1.5} y={o.y + 2} width={o.w - 3} height={o.h - 4} fill="#c39a6b" />}
          </g>
        ))}
        <polyline ref={line} points={trail?.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={finish ?? '#f59688'} strokeWidth="1.6" strokeLinejoin="round" />
        <g ref={gh}>{[0, 1, 2].map((i) => <g key={i} transform="translate(-99 -99)"><Bot ghost /></g>)}</g>
        {robot && (
          <g ref={bot} transform={`translate(${at.x} ${at.y}) rotate(${at.h})`}>
            <path ref={beam} fill="#54e0e2" fillOpacity=".25" />
            <Bot finish={finish} />
            <circle ref={lamp} r="2.2" cy="4.2" fill="transparent" />
          </g>
        )}
        {children}
      </svg>
    )
  },
)
function ZoneShape({ z, print }: { z: Zone; print: boolean }) {
  const bay = z.role === 'goal' || z.role === 'mark'
  const fill = z.role === 'water' ? '#1f9ab5' : z.role === 'paving' ? '#efe9dc' : z.colour && !(bay && z.colour === 'white') ? FILL[z.colour] : bay && z.label ? 'rgba(84,195,197,.16)' : 'none'
  const size = Math.min(z.h * 0.42, (z.w * 1.4) / Math.max(2, z.label?.length ?? 1))
  return (
    <g>
      <rect x={z.x} y={z.y} width={z.w} height={z.h} fill={fill} fillOpacity={print && z.colour ? 0.35 : 1} stroke={bay && z.label ? (print ? '#223e7b' : '#fff') : 'none'} strokeWidth=".9" strokeDasharray={z.role === 'mark' ? '3 2' : undefined} />
      {bay && z.label && Math.min(z.w, z.h) > 8 && <text x={z.x + z.w / 2} y={z.y + z.h / 2} fontSize={size} fontWeight="700" textAnchor="middle" dominantBaseline="central" fill={print || z.colour === 'yellow' ? '#17233a' : '#fff'}>{z.label}</text>}
      {z.role === 'water' && <text x={z.x + z.w / 2} y={z.y + z.h / 2} fontSize="5" textAnchor="middle" dominantBaseline="central" fill="#fff">Pool</text>}
    </g>
  )
}

/** The site in words, for screen readers. */
export function describeSite(s: Site) {
  const dir = ['up', 'right', 'down', 'left'][Math.round((((s.start.h % 360) + 360) % 360) / 90) % 4]
  const from = (x: number, y: number) => {
    const dx = Math.round(x - s.start.x), dy = Math.round(s.start.y - y)
    return [dy ? `${Math.abs(dy)} cm ${dy > 0 ? 'up' : 'down'}` : '', dx ? `${Math.abs(dx)} cm ${dx > 0 ? 'right' : 'left'}` : ''].filter(Boolean).join(' and ') || 'here'
  }
  const places = s.zones.filter((z) => (z.role === 'goal' || z.role === 'mark' || z.role === 'water') && !z.name.includes('line')).map((z) => `${z.name} is ${from(z.x + z.w / 2, z.y + z.h / 2)}`)
  const crates = s.obstacles.filter((o) => o.kind === 'crate' || o.kind === 'rubble').map((o) => `${o.name} ${from(o.x + o.w / 2, o.y + o.h / 2)}`)
  return `${s.name}, ${s.w} by ${s.h} centimetres. The robot faces ${dir}. Measured from the robot: ${[...places, ...crates].join('; ') || 'open floor'}.`
}

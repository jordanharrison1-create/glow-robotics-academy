import { forwardRef, useImperativeHandle, useRef, type ReactNode } from 'react'
import type { Sim } from '../../engine/sim.ts'
import type { Colour, Obstacle, RobotKind, Site, Zone } from '../../engine/types.ts'

// The flat view of a site, in SVG. Used for the 2D option, Where Will It Stop?, replays and printing.

const FILL: Record<Colour, string> = { red: '#e8503f', green: '#5aa642', blue: '#2f7fd6', yellow: '#ffc234', white: '#dfe3e9', black: '#262a33', grey: '#2c4190' }
const OB: Record<Obstacle['kind'], string> = { rack: '#5d78d8', crate: '#c8935a', wall: '#7d7670', rubble: '#6f625c', plant: '#2f7f46', lounger: '#27b9c0', hedge: '#2f7f46', dock: '#f3b541', crop: '#5b8f3e', bale: '#d9b45c', trough: '#7f8b98', bed: '#8fb7d9', cabinet: '#7d8fa8', container: '#b5523f', barrier: '#f0806f', turbine: '#e8eef8', house: '#e08a6c', step: '#8d9bb8', pipe: '#e9a13b', tank: '#7f93b8', table: '#c8935a', belt: '#4b5a86', sofa: '#3aa6a8', kitchen: '#9fb4cf', person: '#ff6f5b', car: '#4d7fe0', bench: '#a97f4e', tree: '#3f9553' }
const LIGHT: Record<string, string> = { red: '#ff5a4d', green: '#6fe08a', blue: '#5b8cff', yellow: '#ffd35c', teal: '#54e0e2', white: '#fff' }

export type MapHandle = { update(s: Sim | null, ghosts?: Sim[]): void }
type Pt = { x: number; y: number }

export function Bot({ finish = '#f0806f', ghost = false, kind = 'rover' }: { finish?: string; ghost?: boolean; kind?: RobotKind }) {
  const k = { opacity: ghost ? 0.45 : 1 }, nose = <path d="M0-4.6 2.2 0 0-1.2-2.2 0Z" fill="#12757a" />
  if (kind === 'drone') return <g {...k}><path d="M-6-6 6 6M6-6-6 6" stroke="#1b222e" strokeWidth="1.8" />{[-6, 6].map((x) => [-6, 6].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="4.2" fill="#dff4ff" fillOpacity=".75" stroke={finish} strokeWidth=".9" />))}<rect x="-3" y="-4" width="6" height="8" rx="2" fill="#f3f5f8" />{nose}</g>
  if (kind === 'dog') return <g {...k}>{[-5.2, 5.2].map((x) => [-6, 5].map((y) => <rect key={`${x}${y}`} x={x - 1.3} y={y - 1.8} width="2.6" height="3.6" rx="1.2" fill="#0b0e14" />))}<rect x="-4" y="-8" width="8" height="16" rx="3" fill="#f3f5f8" /><rect x="-4" y="3" width="8" height="1.3" fill={finish} />{nose}</g>
  if (kind === 'humanoid') return <g {...k}><rect x="-7" y="-2.4" width="14" height="5" rx="2.5" fill="#f3f5f8" />{[-6.4, 6.4].map((x) => <rect key={x} x={x - 1.1} y="-9" width="2.2" height="8" rx="1.1" fill={finish} />)}<circle r="3.4" fill="#1b222e" /><path d="M-2.4-2A3.2 3.2 0 0 1 2.4-2" fill="none" stroke="#54e0e2" strokeWidth="1" /></g>
  if (kind === 'cleaner') return <g {...k}><circle r="8" fill="#f3f5f8" stroke="#1b222e" strokeWidth=".8" /><circle r="5.4" fill="none" stroke={finish} strokeWidth="1" />{nose}</g>
  if (kind === 'courier') return <g {...k}>{[-6.6, 6.6].map((x) => [-5.5, 0, 5.5].map((y) => <rect key={`${x}${y}`} x={x - 1.1} y={y - 2} width="2.2" height="4" rx=".9" fill="#0b0e14" />))}<rect x="-5.4" y="-8" width="10.8" height="16" rx="2.6" fill="#f3f5f8" /><rect x="-5.4" y="4" width="10.8" height="1.4" fill={finish} />{nose}</g>
  if (kind === 'arm') return <g {...k}><circle r="4.4" fill="none" stroke={finish} strokeWidth="1.4" /><path d="M-3.4 0h6.8M0-3.4v6.8" stroke="#fff" strokeWidth=".9" /></g>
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
    const arm = site.robot === 'arm'
    const bot = useRef<SVGGElement>(null), line = useRef<SVGPolylineElement>(null), beam = useRef<SVGPathElement>(null), lamp = useRef<SVGCircleElement>(null), gh = useRef<SVGGElement>(null), things = useRef<SVGGElement>(null), solid = useRef<SVGGElement>(null), boom = useRef<SVGLineElement>(null), cut = useRef<SVGPolylineElement>(null)
    useImperativeHandle(ref, () => ({
      update(s, ghosts = []) {
        const p = s ?? { ...(site.robot === 'arm' ? { x: site.start.x + Math.sin((site.start.h * Math.PI) / 180) * 45, y: site.start.y - Math.cos((site.start.h * Math.PI) / 180) * 45 } : { x: site.start.x, y: site.start.y }), h: site.start.h, distance: 0, light: '', trace: [] as Sim['trace'] }
        bot.current?.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${p.h})`)
        const pts = p.trace.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ')
        line.current?.setAttribute('points', pts)
        cut.current?.setAttribute('points', pts)
        boom.current?.setAttribute('x2', String(p.x))
        boom.current?.setAttribute('y2', String(p.y))
        const spots = s?.items ?? site.items ?? []
        if (things.current) [...things.current.children].forEach((c, i) => spots[i] && c.setAttribute('transform', `translate(${spots[i].x} ${spots[i].y})`))
        if (solid.current) [...solid.current.children].forEach((c, i) => { const o = site.obstacles[i], n = s?.solids?.[i] ?? o; if (o.move) c.setAttribute('transform', `translate(${n.x - o.x} ${n.y - o.y})`) })
        const d = s && !arm ? Math.min(70, s.distance) : 0
        beam.current?.setAttribute('d', d ? `M0-8 L${-d * 0.17} ${-8 - d} L${d * 0.17} ${-8 - d}Z` : '')
        lamp.current?.setAttribute('fill', LIGHT[p.light] ?? 'transparent')
        const g = gh.current
        if (g) [...g.children].forEach((c, i) => c.setAttribute('transform', ghosts[i] ? `translate(${ghosts[i].x} ${ghosts[i].y}) rotate(${ghosts[i].h})` : 'translate(-99 -99)'))
      },
    }), [site, arm])
    const s = site.start
    const home = arm && !end ? { x: s.x + Math.sin((s.h * Math.PI) / 180) * 45, y: s.y - Math.cos((s.h * Math.PI) / 180) * 45, h: s.h } : s
    const at = end ?? home
    return (
      <svg className={`map ${className ?? ''}`} viewBox={`-3 -3 ${site.w + 6} ${site.h + 6}`} {...(label === '' ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label ?? describeSite(site) })}>
        <defs>
          <pattern id="mg" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke={print ? '#c9d2df' : site.floor === 'green' ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.14)'} strokeWidth=".4" /></pattern>
          <pattern id="ml" width="20" height="20" patternUnits="userSpaceOnUse"><rect width="10" height="20" fill="rgba(255,255,255,.06)" /></pattern>
        </defs>
        <rect width={site.w} height={site.h} fill={print ? '#fff' : site.kind === 'garden' && site.floor === 'white' ? '#dfd8ca' : FILL[site.floor]} stroke={site.walled ? (print ? '#223e7b' : '#8b97ad') : '#54c3c5'} strokeWidth={site.walled ? 2.4 : 1} />
        {site.floor === 'green' && !print && <rect width={site.w} height={site.h} fill="url(#ml)" />}
        <rect width={site.w} height={site.h} fill="url(#mg)" />
        {site.zones.map((z, i) => <ZoneShape key={i} z={z} print={print} />)}
        {(site.kind === 'garden' || site.clean) && !print && <polyline ref={cut} points={trail?.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#c8f08c" strokeOpacity=".35" strokeWidth="14" strokeLinejoin="round" strokeLinecap="round" />}
        <g ref={solid}>{site.obstacles.map((o, i) => (
          <g key={i}>
            {o.move && <path d={`M${o.x + o.w / 2} ${o.y + o.h / 2}l${o.move.dx} ${o.move.dy}`} stroke="#ff8d7b" strokeWidth="1.6" strokeDasharray="3 3" strokeLinecap="round" />}
            <rect x={o.x} y={o.y} width={o.w} height={o.h} rx={o.kind === 'plant' ? o.w / 2 : 1} fill={print ? '#e3e8f1' : OB[o.kind]} stroke={print ? '#223e7b' : 'rgba(0,0,0,.35)'} strokeWidth=".8" />
            {o.kind === 'crate' && <path d={`M${o.x} ${o.y}l${o.w} ${o.h}M${o.x + o.w} ${o.y}l${-o.w} ${o.h}`} stroke={print ? '#223e7b' : 'rgba(0,0,0,.3)'} strokeWidth=".7" />}
            {o.kind === 'rack' && !print && <rect x={o.x + 1.5} y={o.y + 2} width={o.w - 3} height={o.h - 4} fill="#c39a6b" />}
            {(o.kind === 'person' || o.kind === 'tree') && !print && <circle cx={o.x + o.w / 2} cy={o.y + o.h / 2} r={Math.min(o.w, o.h) * 0.3} fill="rgba(255,255,255,.55)" />}
          </g>
        ))}</g>
        {site.zones.map((z, i) => <ZoneLabel key={i} z={z} dark={print || (z.colour ? z.colour === 'yellow' || z.colour === 'white' : site.floor === 'white' || site.floor === 'yellow')} under={site.items?.find((t) => Math.abs(t.x - z.x - z.w / 2) < t.size && Math.abs(t.y - z.y - z.h / 2) < t.size)?.size} />)}
        <g ref={things}>{(site.items ?? []).map((t) => <g key={t.name} transform={`translate(${t.x} ${t.y})`}><rect x={-t.size / 2} y={-t.size / 2} width={t.size} height={t.size} rx="1.2" fill={FILL[t.colour]} stroke={print ? '#223e7b' : '#fff'} strokeWidth=".9" /></g>)}</g>
        {arm && <><line ref={boom} x1={s.x} y1={s.y} x2={at.x} y2={at.y} stroke={finish ?? '#f0806f'} strokeWidth="5" strokeLinecap="round" /><circle cx={s.x} cy={s.y} r="10" fill="#1b222e" /></>}
        <polyline ref={line} points={trail?.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={finish ?? '#f59688'} strokeWidth="1.6" strokeLinejoin="round" />
        <g ref={gh}>{[0, 1, 2].map((i) => <g key={i} transform="translate(-99 -99)"><Bot ghost kind={site.robot} /></g>)}</g>
        {robot && (
          <g ref={bot} transform={`translate(${at.x} ${at.y}) rotate(${at.h})`}>
            <path ref={beam} fill="#54e0e2" fillOpacity=".25" />
            <Bot finish={finish} kind={site.robot} />
            <circle ref={lamp} r="2.2" cy="4.2" fill="transparent" />
          </g>
        )}
        {children}
      </svg>
    )
  },
)
/** `under` is the size of a box that starts in the middle of the zone, so the label moves above it. */
function ZoneLabel({ z, dark, under }: { z: Zone; dark: boolean; under?: number }) {
  if (!((z.role === 'goal' || z.role === 'mark') && z.label && Math.min(z.w, z.h) > 8)) return null
  const room = under ? (z.h - under) / 2 : z.h
  return <text x={z.x + z.w / 2} y={z.y + room / 2} fontSize={Math.min(room * (under ? 0.85 : 0.42), (z.w * 1.4) / Math.max(2, z.label.length))} fontWeight="700" textAnchor="middle" dominantBaseline="central" fill={dark ? '#17233a' : '#fff'}>{z.label}</text>
}
function ZoneShape({ z, print }: { z: Zone; print: boolean }) {
  const bay = z.role === 'goal' || z.role === 'mark'
  const fill = z.role === 'water' ? '#1f9ab5' : z.role === 'paving' ? '#efe9dc' : z.colour && !(bay && z.colour === 'white') ? FILL[z.colour] : bay && z.label ? 'rgba(84,195,197,.16)' : 'none'
  return (
    <g>
      <rect x={z.x} y={z.y} width={z.w} height={z.h} fill={fill} fillOpacity={print && z.colour ? 0.35 : 1} stroke={bay && z.label ? (print ? '#223e7b' : '#fff') : 'none'} strokeWidth=".9" strokeDasharray={z.role === 'mark' ? '3 2' : undefined} />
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
  const things = (s.items ?? []).map((i) => `${i.name}, ${i.colour}, is ${from(i.x, i.y)}`)
  const who = { rover: 'robot', drone: 'drone', dog: 'robot dog', arm: 'arm', humanoid: 'humanoid', courier: 'delivery robot', cleaner: 'cleaning robot' }[s.robot ?? 'rover']
  return `${s.name}, ${s.w} by ${s.h} centimetres. The ${who} faces ${dir}. Measured from the robot: ${[...places, ...crates, ...things].join('; ') || 'open floor'}.`
}

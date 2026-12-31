import { forwardRef, useImperativeHandle, useRef, type ReactNode } from 'react'
import type { Sim } from '../../engine/sim.ts'
import { robotOf } from '../../engine/types.ts'
import type { Colour, Obstacle, RobotKind, Site, Zone } from '../../engine/types.ts'

// The flat view of a site, in SVG. Used for the 2D option, Where Will It Stop?, replays and printing.

const FILL: Record<Colour, string> = { red: '#c4402f', green: '#64864b', blue: '#3a74a6', yellow: '#efb11f', white: '#d9dad8', black: '#26292e', grey: '#4a4f56' }
const OB: Record<Obstacle['kind'], string> = { rack: '#6b7178', crate: '#a48c70', wall: '#7d7670', rubble: '#6f625c', plant: '#4d6042', lounger: '#8b9096', hedge: '#4d6042', dock: '#fcbf1a', crop: '#64803f', bale: '#b9a578', trough: '#7f8b98', bed: '#a9b6bc', cabinet: '#8d959b', container: '#8a4a3e', barrier: '#c4402f', turbine: '#e6e6e3', house: '#c9c0b0', step: '#8b9096', pipe: '#b9bdc0', tank: '#c9ccce', table: '#9b8168', belt: '#5b6066', sofa: '#7a7f84', kitchen: '#b6babd', person: '#ff7a5c', car: '#4d6f82', bench: '#94785a', tree: '#506246' }
const LIGHT: Record<string, string> = { red: '#ff5a4d', green: '#6fe08a', blue: '#5b8cff', yellow: '#ffd35c', teal: '#54e0e2', white: '#fff' }

export type MapHandle = { update(s: Sim | null, ghosts?: Sim[]): void }
type Pt = { x: number; y: number }

/** Each unit's own colour, used when no other finish is chosen. */
const HUE: Record<RobotKind, string> = { rover: '#d8382c', mower: '#d8382c', cleaner: '#ff6b58', courier: '#fcbf1a', dog: '#f7ab0f', drone: '#f7a30c', humanoid: '#d9c3a0', worker: '#fcc51d', arm: '#fcc51d' }
const INK = '#2a2f35', PALE = '#eceae5', EDGE = '#111417'
/** The robot from above, for the flat map. */
export function Bot({ finish, ghost = false, kind = 'rover' }: { finish?: string; ghost?: boolean; kind?: RobotKind }) {
  const hue = !finish || finish === '#d8382c' ? HUE[kind] : finish, k = { opacity: ghost ? 0.45 : 1, stroke: PALE, strokeWidth: 0.35 }, nose = <path d="M0-4.4 2 0 0-1.1-2 0Z" fill={PALE} stroke="none" />
  const pairs = (x: number, ys: number[], w: number, h: number, c = EDGE) => [-x, x].flatMap((a) => ys.map((y) => <rect key={`${a}${y}`} x={a - w / 2} y={y - h / 2} width={w} height={h} fill={c} />))
  if (kind === 'drone') return <g {...k}><path d="M-6-6 6 6M6-6-6 6" stroke={INK} strokeWidth="1.9" />{[-6, 6].map((x) => [-6, 6].map((y) => <g key={`${x}${y}`}><circle cx={x} cy={y} r="4.2" fill={PALE} fillOpacity=".55" stroke={INK} strokeWidth=".5" /><circle cx={x} cy={y} r="1.3" fill={hue} stroke="none" /></g>))}<path d="M-1.6-6h3.2L3-3v5L1.8 5h-3.6L-3 2v-5Z" fill={INK} />{nose}</g>
  if (kind === 'dog') return <g {...k}>{pairs(4.9, [-5.6, 5], 2.3, 4)}<path d="M-2.2-10h4.4l1 2.6L4-4v10L2.6 8h-5.2L-4 6V-4l.8-3.4Z" fill={INK} /><path d="M-4 3.4h8v1.5h-8ZM-2-9.4l-.7 2.2M2-9.4l.7 2.2" fill={hue} stroke={hue} strokeWidth=".6" />{nose}</g>
  if (kind === 'humanoid' || kind === 'worker') return <g {...k}>{pairs(6.6, [-4.6], 2.1, 8, INK)}<path d="M-8.4-2.4-6.6-3.6h13.2l1.8 1.2v3.6L6 2.8H-6l-2.4-1.6Z" fill={kind === 'worker' ? INK : PALE} stroke={INK} /><path d="M-8.4-1.4h2.6v2.6h-2.6ZM5.8-1.4h2.6v2.6H5.8Z" fill={hue} stroke="none" /><path d="M-2-3.4 0-4.2l2 .8L2.8 0 2 2.8h-4L-2.8 0Z" fill={kind === 'worker' ? INK : EDGE} /><path d="M-1.8-2.6h3.6" stroke={kind === 'worker' ? hue : '#fff'} strokeWidth=".8" /></g>
  if (kind === 'cleaner') return <g {...k}><circle r="8" fill={PALE} stroke={INK} strokeWidth=".7" /><path d="M-7-3.6A7.9 7.9 0 0 1 7-3.6L5.8-3A6.6 6.6 0 0 0-5.8-3Z" fill={EDGE} stroke="none" /><circle cy="2.4" r="2.6" fill={EDGE} stroke={hue} strokeWidth=".7" />{nose}</g>
  if (kind === 'courier') return <g {...k}>{pairs(6.4, [-5.6, 0, 5.6], 2.5, 4.2)}<path d="M-3.6-8.2h7.2L5.4-6v13L4 8.2h-8L-5.4 7V-6Z" fill={PALE} stroke={INK} /><path d="M-3.4-7h6.8" stroke={EDGE} strokeWidth="1.1" /><path d="M-3 4.6h6v1.4h-6Z" fill={hue} stroke="none" /><path d="M0-4.4 2 0 0-1.1-2 0Z" fill={INK} stroke="none" /></g>
  if (kind === 'arm') return <g {...k}><path d="M-4.6-2 -2-4.6H2L4.6-2V2L2 4.6H-2L-4.6 2Z" fill={INK} stroke={hue} strokeWidth="1.2" /><path d="M-3 0h6M0-3v6" stroke="#fff" strokeWidth=".8" /></g>
  if (kind === 'mower') return <g {...k}>{pairs(6.6, [4.4], 2.8, 6.4)}<path d="M-3.6-8.4h7.2L6.2-6v7.4L4.8 7.6h-9.6L-6.2 1.4V-6Z" fill={INK} /><path d="M-3-7h6l2 2v7l-1.4 4.4h-7.2L-5 2v-7Z" fill="#8b9197" stroke="none" /><path d="M-5.4-2.6-3.6-.8v3.4l-1.8 1ZM5.4-2.6 3.6-.8v3.4l1.8 1Z" fill={hue} stroke="none" /><circle cy="2.4" r="2" fill={EDGE} />{nose}</g>
  return <g {...k}>{pairs(6.2, [-5, 5], 2.8, 5.4)}<path d="M-3.4-8h6.8l1.8 2V6L3.6 8h-7.2L-5.2 6V-6Z" fill={INK} /><path d="M-3.2-5.4h6.4v9.6h-6.4Z" fill="#8b9197" stroke="none" /><path d="M-5.2-3.4h1.4v6.8h-1.4ZM3.8-3.4h1.4v6.8H3.8ZM-3-7.6h6v1h-6Z" fill={hue} stroke="none" />{nose}</g>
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
        <rect width={site.w} height={site.h} fill={print ? '#fff' : site.kind === 'garden' && site.floor === 'white' ? '#cfcabf' : FILL[site.floor]} stroke={site.walled ? (print ? '#22262d' : '#8b9096') : '#fcbf1a'} strokeWidth={site.walled ? 2.4 : 1} />
        {site.floor === 'green' && !print && <rect width={site.w} height={site.h} fill="url(#ml)" />}
        <rect width={site.w} height={site.h} fill="url(#mg)" />
        {site.zones.map((z, i) => <ZoneShape key={i} z={z} print={print} />)}
        {site.puddles?.map((p, i) => <ellipse key={i} cx={p.x} cy={p.y} rx={p.r} ry={p.r * 0.8} fill="#7fb3c9" fillOpacity=".5" />)}
        {(site.kind === 'garden' || site.clean) && !print && <polyline ref={cut} points={trail?.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#dbe8c4" strokeOpacity=".35" strokeWidth="14" strokeLinejoin="round" strokeLinecap="round" />}
        <g ref={solid}>{site.obstacles.map((o, i) => (
          <g key={i}>
            {o.move && <path d={`M${o.x + o.w / 2} ${o.y + o.h / 2}l${o.move.dx} ${o.move.dy}`} stroke="#ff7a5c" strokeWidth="1.6" strokeDasharray="3 3" strokeLinecap="round" />}
            <rect x={o.x} y={o.y} width={o.w} height={o.h} rx={o.kind === 'plant' ? o.w / 2 : 1} fill={print ? '#e6e6e3' : OB[o.kind]} stroke={print ? '#22262d' : 'rgba(0,0,0,.35)'} strokeWidth=".8" />
            {o.kind === 'crate' && <path d={`M${o.x} ${o.y}l${o.w} ${o.h}M${o.x + o.w} ${o.y}l${-o.w} ${o.h}`} stroke={print ? '#22262d' : 'rgba(0,0,0,.3)'} strokeWidth=".7" />}
            {o.kind === 'rack' && !print && <rect x={o.x + 1.5} y={o.y + 2} width={o.w - 3} height={o.h - 4} fill="#a48c70" />}
            {(o.kind === 'person' || o.kind === 'tree') && !print && <circle cx={o.x + o.w / 2} cy={o.y + o.h / 2} r={Math.min(o.w, o.h) * 0.3} fill="rgba(255,255,255,.55)" />}
          </g>
        ))}</g>
        {site.zones.map((z, i) => <ZoneLabel key={i} z={z} dark={print || (z.colour ? z.colour === 'yellow' || z.colour === 'white' : site.floor === 'white' || site.floor === 'yellow')} under={site.items?.find((t) => Math.abs(t.x - z.x - z.w / 2) < t.size && Math.abs(t.y - z.y - z.h / 2) < t.size)?.size} />)}
        <g ref={things}>{(site.items ?? []).map((t) => <g key={t.name} transform={`translate(${t.x} ${t.y})`}><rect x={-t.size / 2} y={-t.size / 2} width={t.size} height={t.size} rx="1.2" fill={FILL[t.colour]} stroke={print ? '#22262d' : '#fff'} strokeWidth=".9" /></g>)}</g>
        {arm && <><line ref={boom} x1={s.x} y1={s.y} x2={at.x} y2={at.y} stroke={finish ?? '#fcc51d'} strokeWidth="5" strokeLinecap="round" /><circle cx={s.x} cy={s.y} r="10" fill="#22262d" /></>}
        <polyline ref={line} points={trail?.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={finish && finish !== '#d8382c' ? finish : '#fcbf1a'} strokeWidth="1.6" strokeLinejoin="round" />
        <g ref={gh}>{[0, 1, 2].map((i) => <g key={i} transform="translate(-99 -99)"><Bot ghost kind={robotOf(site)} /></g>)}</g>
        {robot && (
          <g ref={bot} transform={`translate(${at.x} ${at.y}) rotate(${at.h})`}>
            <path ref={beam} fill="#bfe6f5" fillOpacity=".25" />
            <Bot finish={finish} kind={robotOf(site)} />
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
  return <text x={z.x + z.w / 2} y={z.y + room / 2} fontSize={Math.min(room * (under ? 0.85 : 0.42), (z.w * 1.4) / Math.max(2, z.label.length))} fontWeight="700" textAnchor="middle" dominantBaseline="central" fill={dark ? '#17191d' : '#fff'}>{z.label}</text>
}
function ZoneShape({ z, print }: { z: Zone; print: boolean }) {
  const bay = z.role === 'goal' || z.role === 'mark'
  const fill = z.role === 'water' ? '#3f6473' : z.role === 'paving' ? '#c8c3b7' : z.colour && !(bay && z.colour === 'white') ? FILL[z.colour] : bay && z.label ? 'rgba(255,255,255,.12)' : 'none'
  return (
    <g>
      <rect x={z.x} y={z.y} width={z.w} height={z.h} fill={fill} fillOpacity={print && z.colour ? 0.35 : 1} stroke={bay && z.label ? (print ? '#22262d' : '#fff') : 'none'} strokeWidth=".9" strokeDasharray={z.role === 'mark' ? '3 2' : undefined} />
      {z.role === 'water' && <text x={z.x + z.w / 2} y={z.y + z.h / 2} fontSize="5" textAnchor="middle" dominantBaseline="central" fill="#fff">{z.label ?? 'Pool'}</text>}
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
  const who = { rover: 'robot', drone: 'drone', dog: 'robot dog', arm: 'arm', mower: 'mower', worker: 'factory humanoid', humanoid: 'home humanoid', courier: 'delivery robot', cleaner: 'cleaning robot' }[robotOf(s)]
  return `${s.name}, ${s.w} by ${s.h} centimetres. The ${who} faces ${dir}. Measured from the robot: ${[...places, ...crates, ...things].join('; ') || 'open floor'}.`
}

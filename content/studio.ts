import { hashText } from '../engine/maths.ts'
import { judgeRun, stopEarly } from '../engine/judge.ts'
import { parsePython } from '../engine/python.ts'
import { countBlocks } from '../engine/program.ts'
import { runAll } from '../engine/sim.ts'
import type { Check, Colour, Item as Thing, ObstacleKind, Obstacle, RobotKind, Site, SiteKind, Zone } from '../engine/types.ts'
import { DATA, FLY, GO, HANDS, WALK } from './fleet.ts'
import type { BlockId, Level } from './levels.ts'

// Mission Studio: challenges that students and teachers make themselves. A mission is a small plain
// object, so it fits in a link. It can only be shared once its maker has solved it, and the server
// runs that answer again before it accepts it. Shared by the browser, the server and the tests.

export type ItemKind = 'block' | 'wide' | 'tallwall' | 'pool' | 'red' | 'green' | 'blue' | 'yellow' | 'stop' | 'walker' | 'box' | 'gate' | 'switch' | 'door'
/** x and y are the top left corner in 5 cm steps. r = turned on its side. */
export type Item = { k: ItemKind; x: number; y: number; r?: 1 }
export type Rule = 'none' | 'repeat' | 'sensor:distance' | 'sensor:colour' | 'if'
export type Mission = {
  v: 1
  title: string
  brief: string
  place: SiteKind
  size: 's' | 'm' | 'l'
  start: { x: number; y: number; h: 0 | 90 | 180 | 270 }
  items: Item[]
  beep: boolean
  must: Rule
  /** The maker's own answer, as Python. Empty until they have solved it. */
  proof: string
}
export const CELL = 5
export const SIZES = { s: [100, 100], m: [140, 100], l: [160, 140] } as const
export const PLACES: SiteKind[] = ['warehouse', 'farm', 'hospital', 'port', 'garden', 'rescue', 'track', 'wind', 'plant', 'street', 'home']
/** Places that belong to one robot, and the blocks it needs. Everywhere else is for the rover. */
const CREW: Partial<Record<SiteKind, { robot: RobotKind; blocks: BlockId[] }>> = { wind: { robot: 'drone', blocks: [...FLY, 'grab', 'drop'] }, plant: { robot: 'dog', blocks: WALK }, street: { robot: 'courier', blocks: [] }, home: { robot: 'humanoid', blocks: HANDS } }
export const robotAt = (p: SiteKind): RobotKind => CREW[p]?.robot ?? 'rover'
/** Some pieces only make sense in some places. */
export const fits = (k: ItemKind, p: SiteKind) => (k === 'pool' ? p === 'garden' : k === 'walker' ? p === 'street' || p === 'home' : k === 'box' ? p === 'wind' || p === 'home' : true)
const OBS: Record<SiteKind, [ObstacleKind, string, number, ObstacleKind, string, number, ObstacleKind, string, number]> = {
  warehouse: ['crate', 'crate', 16, 'rack', 'shelving', 60, 'wall', 'wall', 26], farm: ['bale', 'bale', 18, 'crop', 'crop', 26, 'barrier', 'fence', 14], hospital: ['cabinet', 'cabinet', 26, 'bed', 'bed', 20, 'wall', 'wall', 30],
  port: ['crate', 'crate', 16, 'container', 'container', 30, 'barrier', 'barrier', 12], garden: ['plant', 'bush', 16, 'lounger', 'sun lounger', 12, 'hedge', 'hedge', 20], rescue: ['rubble', 'rubble', 14, 'wall', 'broken wall', 26, 'wall', 'wall', 26], track: ['crate', 'crate', 16, 'wall', 'wall', 20, 'wall', 'wall', 20],
  wind: ['tree', 'tree', 50, 'house', 'house', 40, 'hedge', 'hedge', 22], plant: ['tank', 'tank', 34, 'pipe', 'low pipe', 30, 'step', 'step', 14], factory: ['crate', 'crate', 16, 'belt', 'conveyor', 12, 'barrier', 'barrier', 14],
  home: ['table', 'table', 20, 'sofa', 'sofa', 20, 'wall', 'wall', 26], street: ['bench', 'bench', 13, 'car', 'car', 20, 'barrier', 'railing', 14],
}
const FLOOR: Record<SiteKind, Colour> = { warehouse: 'grey', farm: 'grey', hospital: 'white', port: 'grey', garden: 'green', rescue: 'grey', track: 'grey', wind: 'green', plant: 'grey', factory: 'grey', home: 'white', street: 'grey' }
export const PIECES: Record<ItemKind, { w: number; h: number }> = { block: { w: 15, h: 15 }, wide: { w: 30, h: 15 }, tallwall: { w: 40, h: 5 }, pool: { w: 30, h: 25 }, red: { w: 15, h: 15 }, green: { w: 15, h: 15 }, blue: { w: 15, h: 15 }, yellow: { w: 15, h: 15 }, stop: { w: 20, h: 20 }, walker: { w: 12, h: 12 }, box: { w: 10, h: 10 }, gate: { w: 40, h: 6 }, switch: { w: 15, h: 15 }, door: { w: 40, h: 6 } }
export const pieceName = (k: ItemKind, p: SiteKind) => (k === 'block' ? OBS[p][1] : k === 'wide' ? OBS[p][4] : k === 'tallwall' ? OBS[p][7] : k === 'pool' ? 'pool' : k === 'stop' ? 'stop' : k === 'walker' ? 'person' : k === 'box' ? 'box to carry' : k === 'gate' ? 'sliding gate' : k === 'switch' ? 'switch' : k === 'door' ? 'locked door' : `${k} tile`)
export const rectOf = (i: Item) => { const { w, h } = PIECES[i.k]; return { x: i.x * CELL, y: i.y * CELL, w: i.r ? h : w, h: i.r ? w : h } }
export const MAX_ITEMS = 24, MAX_STOPS = 5

export const blankMission = (place: SiteKind = 'warehouse'): Mission => ({ v: 1, title: '', brief: '', place, size: 's', start: { x: 20, y: 80, h: 0 }, items: [{ k: 'stop', x: 14, y: 2 }], beep: false, must: 'none', proof: '' })
/** Where a new maker begins: one stop, two things already there, and one of them in the way. */
export const starterMission = (place: SiteKind): Mission => ({ ...blankMission(place), items: [{ k: 'stop', x: 14, y: 1 }, { k: 'block', x: 3, y: 9 }, { k: 'wide', x: 10, y: 9 }] })
export const stopsOf = (m: Mission) => m.items.filter((i) => i.k === 'stop').map((_, n) => `stop ${n + 1}`)

export function missionSite(m: Mission): Site {
  const [w, h] = SIZES[m.size], o = OBS[m.place]
  const zones: Zone[] = [], obstacles: Obstacle[] = [], things: Thing[] = []
  let n = 0
  for (const i of m.items) {
    const r = rectOf(i)
    if (i.k === 'stop') { n++; zones.push({ ...r, name: `stop ${n}`, role: 'goal', label: String(n) }) } else if (i.k === 'pool') zones.push({ ...r, name: 'pool', role: 'water', colour: 'blue' })
    else if (i.k === 'switch') zones.push({ ...r, name: 'switch', role: 'mark', colour: 'yellow', label: 'Switch' })
    // Both slide along their own length. A gate never stops; a door waits for the switch.
    else if (i.k === 'gate' || i.k === 'door') { const d = i.k === 'door' ? 38 : 34; obstacles.push({ ...r, kind: 'barrier', name: i.k === 'gate' ? 'sliding gate' : 'locked door', tall: 24, move: { dx: i.r ? 0 : d, dy: i.r ? d : 0, every: i.k === 'door' ? 1 : 1.2, wait: 2.2, ...(i.k === 'door' ? { by: 'switch' } : {}) } }) }
    else if (i.k === 'box') things.push({ name: things.length ? `box ${things.length + 1}` : 'box', x: r.x + r.w / 2, y: r.y + r.h / 2, size: 8, colour: 'red' })
    // Walks 40 cm and back, down the page if turned
    else if (i.k === 'walker') obstacles.push({ ...r, kind: 'person', name: 'person', tall: 36, move: { dx: i.r ? 0 : 40, dy: i.r ? 40 : 0, every: 2, wait: 3 } })
    else if (i.k === 'block' || i.k === 'wide' || i.k === 'tallwall') { const at = i.k === 'block' ? 0 : i.k === 'wide' ? 3 : 6; obstacles.push({ ...r, kind: o[at] as ObstacleKind, name: o[at + 1] as string, tall: o[at + 2] as number, ...(o[at] === 'pipe' ? { under: 17 } : {}) }) } else zones.push({ ...r, name: `${i.k} tile`, role: 'mark', colour: i.k })
  }
  // Stops go on top, so a colour tile never hides one
  zones.sort((a, b) => (a.role === 'goal' ? 1 : 0) - (b.role === 'goal' ? 1 : 0))
  return { id: `studio-${hashText(JSON.stringify([m.place, m.size, m.start, m.items]))}`, name: m.title || 'New site', kind: m.place, w, h, floor: FLOOR[m.place], start: { ...m.start }, zones, obstacles, walled: m.place !== 'garden' && m.place !== 'farm' && m.place !== 'track' && m.place !== 'wind' && m.place !== 'street', dark: m.place === 'rescue', ...(CREW[m.place] ? { robot: CREW[m.place]!.robot } : {}), ...(things.length ? { items: things } : {}) }
}
const ALL: BlockId[] = ['drive', 'back', 'right', 'left', 'go', 'stop', 'waitUntil', 'speed', 'wait', 'light', 'beep', 'show', 'repeat', 'forever', 'until', 'if', 'ifelse', 'set', 'change', 'def']
export function missionLevel(m: Mission, id = missionId(m)): Level {
  const stops = stopsOf(m), last = stops[stops.length - 1] ?? 'stop 1'
  const boxes = m.items.filter((i) => i.k === 'box').length, crew = CREW[m.place]
  const checks: Check[] = [...(stops.length > 1 ? [{ k: 'visit', zones: stops } as Check] : []), ...(boxes ? [{ k: 'placed', zone: last, n: boxes } as Check] : [{ k: 'end', zone: last } as Check]), ...(crew?.robot === 'drone' ? [{ k: 'did', what: 'land' } as Check] : []), ...(m.beep ? [{ k: 'did', what: 'beep', zone: last } as Check] : []), ...(m.must !== 'none' ? [{ k: 'uses', what: m.must } as Check] : [])]
  const best = proofOf(m)
  const first = m.items.find((i) => i.k === 'stop')
  const r = first ? rectOf(first) : null
  const dx = r ? Math.round(r.x + r.w / 2 - m.start.x) : 0, dy = r ? Math.round(m.start.y - r.y - r.h / 2) : 0
  return {
    id, module: 8, title: m.title || 'Untitled mission', brief: m.brief || (boxes ? 'Carry everything to the last stop.' : 'Reach every stop in order and finish on the last one.'), sites: [missionSite(m)], blocks: crew ? [...new Set([...crew.blocks, ...ALL.slice(0, 4), ...GO, ...DATA])] : ALL, checks, maxTime: 120,
    stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: best?.blocks ?? 12 }],
    hints: ['Trace the route with your finger first. Where does the robot turn?', r ? `The first stop is ${Math.abs(dy)} cm ${dy >= 0 ? 'up' : 'down'} and ${Math.abs(dx)} cm ${dx >= 0 ? 'right' : 'left'} on the map, measured from the robot.` : 'Look at the map from above.', 'Get to the first stop and run that. Only then add the next part.'],
    model: m.proof, wrong: ['', '', ''],
  }
}
export function proofOf(m: Mission): { blocks: number; time: number } | null {
  if (!m.proof) return null
  try {
    const p = parsePython(m.proof)
    return { blocks: countBlocks(p), time: 0 }
  } catch { return null }
}
/** Runs the maker's answer. A mission nobody has solved can't be shared. */
export function solved(m: Mission): boolean {
  if (!m.proof || !stopsOf(m).length) return false
  try {
    const l = missionLevel(m)
    const s = runAll(l.sites[0], parsePython(m.proof), { maxTime: l.maxTime }, stopEarly(l))
    return judgeRun(s, l).pass
  } catch { return false }
}
/** What is wrong with the layout, in plain words, or an empty string. */
export function problem(m: Mission): string {
  const [w, h] = SIZES[m.size]
  if (!stopsOf(m).length) return 'Add at least one stop for the robot to reach.'
  for (const i of m.items) { const r = rectOf(i); if (r.x < 0 || r.y < 0 || r.x + r.w > w || r.y + r.h > h) return `The ${pieceName(i.k, m.place)} is outside the site.` }
  const s = m.start
  if (s.x < 10 || s.y < 10 || s.x > w - 10 || s.y > h - 10) return 'Move the robot away from the edge.'
  const solid = m.items.filter((i) => ['block', 'wide', 'tallwall', 'pool'].includes(i.k)) as Item[]
  if (solid.some((i) => { const r = rectOf(i); return s.x + 9 > r.x && s.x - 9 < r.x + r.w && s.y + 9 > r.y && s.y - 9 < r.y + r.h })) return 'Something is on top of the robot.'
  const over = m.items.filter((i) => i.k === 'stop').findIndex((g) => { const a = rectOf(g); const x = a.x + a.w / 2, y = a.y + a.h / 2; return solid.some((i) => { const r = rectOf(i); return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h }) })
  if (m.items.some((i) => i.k === 'door') && !m.items.some((i) => i.k === 'switch')) return 'A locked door needs a switch to open it.'
  if (over >= 0 && robotAt(m.place) !== 'drone') return `Stop ${over + 1} is blocked. Move it into the open.`
  return ''
}
// New kinds go at the end: links store a kind by its place in this list
const KINDS = Object.keys(PIECES) as ItemKind[]
const RULES: Rule[] = ['none', 'repeat', 'sensor:distance', 'sensor:colour', 'if']
const int = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo)
const words = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/https?:\/\/\S+|www\.\S+|\S+@\S+/gi, '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trimStart().slice(0, max) : '')
/** Everything from a link, the network or old storage goes through here. */
export function cleanMission(raw: unknown): Mission | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  if (r.v !== 1 || !Array.isArray(r.items)) return null
  const s = (r.start ?? {}) as Record<string, unknown>
  const stops = { n: 0 }
  const place = PLACES.includes(r.place as SiteKind) ? (r.place as SiteKind) : 'track'
  const items = r.items.slice(0, MAX_ITEMS).flatMap((x): Item[] => { const i = (x ?? {}) as Record<string, unknown>; if (!KINDS.includes(i.k as ItemKind) || !fits(i.k as ItemKind, place) || (i.k === 'stop' && ++stops.n > MAX_STOPS)) return []; return [{ k: i.k as ItemKind, x: int(i.x, 0, 32), y: int(i.y, 0, 28), ...(i.r ? { r: 1 as const } : {}) }] })
  return {
    v: 1, title: words(r.title, 40), brief: words(r.brief, 200), place, size: r.size === 'm' || r.size === 'l' ? r.size : 's',
    start: { x: int(s.x, 10, 150), y: int(s.y, 10, 130), h: ([0, 90, 180, 270] as const).find((h) => h === s.h) ?? 0 }, items, beep: r.beep === true, must: RULES.includes(r.must as Rule) ? (r.must as Rule) : 'none', proof: typeof r.proof === 'string' ? r.proof.slice(0, 3000) : '',
  }
}
export const missionId = (m: Mission) => `s-${(hashText(JSON.stringify([m.title, m.place, m.size, m.start, m.items, m.beep, m.must])) >>> 0).toString(36)}`

// ---------- links ----------
const P = PLACES, K = KINDS
/** Short enough for a message: a list instead of named fields, then web-safe base64. */
export function encodeMission(m: Mission): string {
  const a = [1, m.title, m.brief, P.indexOf(m.place), m.size, [m.start.x, m.start.y, m.start.h / 90], m.items.flatMap((i) => [K.indexOf(i.k), i.x, i.y, i.r ?? 0]), m.beep ? 1 : 0, RULES.indexOf(m.must), m.proof]
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(a)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export function decodeMission(s: string): Mission | null {
  try {
    const a = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.trim().replace(/^.*#play-/, '').replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))) as unknown[]
    if (a[0] !== 1) return null
    const f = a[6] as number[], st = a[5] as number[]
    const items = Array.from({ length: Math.floor(f.length / 4) }, (_, i) => ({ k: K[f[i * 4]], x: f[i * 4 + 1], y: f[i * 4 + 2], r: f[i * 4 + 3] }))
    return cleanMission({ v: 1, title: a[1], brief: a[2], place: P[a[3] as number], size: a[4], start: { x: st[0], y: st[1], h: st[2] * 90 }, items, beep: a[7] === 1, must: RULES[a[8] as number], proof: a[9] })
  } catch { return null }
}

/** Starting points, so nobody faces an empty floor. Made by us and labelled that way. */
export const SAMPLES: Mission[] = [
  { v: 1, title: 'Around the corner', brief: 'The shelf is in the way. Get to stop 1, then stop 2.', place: 'warehouse', size: 's', start: { x: 20, y: 80, h: 0 }, items: [{ k: 'stop', x: 2, y: 1 }, { k: 'stop', x: 15, y: 1 }, { k: 'wide', x: 8, y: 7 }, { k: 'block', x: 9, y: 13 }], beep: false, must: 'none', proof: 'robot.drive(65)\nrobot.turn(90)\nrobot.drive(65)' },
  { v: 1, title: 'Red means go', brief: 'Drive until you see red, then turn. You have to use the colour sensor.', place: 'port', size: 'm', start: { x: 20, y: 80, h: 0 }, items: [{ k: 'red', x: 2, y: 3 }, { k: 'wide', x: 8, y: 11 }, { k: 'wide', x: 16, y: 11 }, { k: 'stop', x: 23, y: 4 }], beep: true, must: 'sensor:colour', proof: 'robot.forward()\nwhile robot.colour() != "red":\n    pass\nrobot.stop()\nrobot.turn(90)\nrobot.drive(100)\nrobot.beep()' },
  { v: 1, title: 'Pool party', brief: 'Go all the way round the pool. A loop will save you a lot of blocks.', place: 'garden', size: 's', start: { x: 15, y: 85, h: 0 }, items: [{ k: 'pool', x: 7, y: 7 }, { k: 'stop', x: 1, y: 1 }, { k: 'stop', x: 15, y: 1 }, { k: 'stop', x: 15, y: 15 }], beep: false, must: 'repeat', proof: 'for i in range(3):\n    robot.drive(70)\n    robot.turn(90)' },
  { v: 1, title: 'Over the rooftops', brief: 'Pick up the box, fly it over the house and set it down on stop 1. Then land.', place: 'wind', size: 's', start: { x: 50, y: 85, h: 0 }, items: [{ k: 'box', x: 9, y: 13 }, { k: 'wide', x: 7, y: 7 }, { k: 'block', x: 1, y: 6 }, { k: 'stop', x: 8, y: 1 }], beep: false, must: 'none', proof: 'robot.up(20)\nrobot.drive(15)\nrobot.down(10)\nrobot.grab()\nrobot.up(50)\nrobot.drive(50)\nrobot.down(40)\nrobot.release()\nrobot.turn(90)\nrobot.drive(22)\nrobot.down(20)' },
  { v: 1, title: 'Under and over', brief: 'A step, then a low pipe. Change its legs twice and reach the far side.', place: 'plant', size: 'l', start: { x: 80, y: 120, h: 0 }, items: [{ k: 'tallwall', x: 12, y: 17 }, { k: 'wide', x: 13, y: 9 }, { k: 'block', x: 9, y: 9 }, { k: 'block', x: 20, y: 9 }, { k: 'block', x: 8, y: 16 }, { k: 'block', x: 21, y: 16 }, { k: 'stop', x: 14, y: 2 }], beep: false, must: 'none', proof: 'robot.stance("climb")\nrobot.drive(50)\nrobot.stance("crouch")\nrobot.drive(50)' },
  { v: 1, title: 'Tidy up', brief: 'Two boxes in the way. Carry both to stop 1 before anyone trips.', place: 'home', size: 's', start: { x: 20, y: 80, h: 0 }, items: [{ k: 'box', x: 3, y: 12 }, { k: 'box', x: 9, y: 5 }, { k: 'wide', x: 1, y: 1 }, { k: 'stop', x: 15, y: 14 }], beep: false, must: 'none', proof: 'robot.grab()\nrobot.turn(90)\nrobot.drive(50)\nrobot.release()\nrobot.drive(-20)\nrobot.turn(-90)\nrobot.drive(36)\nrobot.grab()\nrobot.drive(-36)\nrobot.turn(90)\nrobot.drive(20)\nrobot.release()' },
  { v: 1, title: 'Locked out', brief: 'The door only opens once the robot has been over the switch. Which way first?', place: 'warehouse', size: 's', start: { x: 20, y: 85, h: 0 }, items: [{ k: 'wide', x: 0, y: 7 }, { k: 'door', x: 6, y: 8 }, { k: 'wide', x: 14, y: 7 }, { k: 'switch', x: 2, y: 11 }, { k: 'stop', x: 8, y: 1 }], beep: true, must: 'none', proof: 'robot.drive(22)\nrobot.turn(90)\nrobot.drive(30)\nrobot.turn(-90)\nrobot.drive(48)\nrobot.beep()' },
  { v: 1, title: 'After you', brief: 'Someone keeps walking across. Wait for a gap, then go.', place: 'street', size: 's', start: { x: 50, y: 85, h: 0 }, items: [{ k: 'walker', x: 9, y: 8 }, { k: 'wide', x: 1, y: 13 }, { k: 'stop', x: 8, y: 1 }], beep: true, must: 'sensor:distance', proof: 'while robot.distance() < 50:\n    pass\nrobot.drive(65)\nrobot.beep()' },
]

import { rng } from '../engine/maths.ts'
import type { Obstacle, ObstacleKind, Site, SiteKind, Zone } from '../engine/types.ts'

// Every site is data, in centimetres from the top left. Add a site here and the simulator,
// the 3D view, the flat view and the marking all pick it up.

const TALL: Record<ObstacleKind, number> = { rack: 46, crate: 20, wall: 15, rubble: 18, plant: 14, lounger: 7, hedge: 15, dock: 16, crop: 12, bale: 22, trough: 10, bed: 17, cabinet: 26, container: 34, barrier: 13, turbine: 150, house: 40, step: 14, pipe: 24, tank: 44, table: 20, belt: 12, sofa: 20, kitchen: 26, person: 50, car: 20, bench: 13, tree: 60 }
export const ob = (kind: ObstacleKind, x: number, y: number, w: number, h: number, name: string = kind): Obstacle => ({ kind, name, x, y, w, h, tall: TALL[kind] })
export const zone = (name: string, x: number, y: number, w: number, h: number, o: Partial<Zone> = {}): Zone => ({ name, x, y, w, h, ...o })

// ---------- Test track ----------
export const trackMark: Site = {
  id: 'track-mark', name: 'Test track', kind: 'track', w: 100, h: 100, floor: 'grey', start: { x: 50, y: 88, h: 0 }, walled: false,
  zones: [zone('mark', 42, 12, 16, 16, { colour: 'yellow', role: 'goal', label: 'Mark' })], obstacles: [],
}
export const trackOpen: Site = { ...trackMark, id: 'track-open', zones: [], start: { x: 20, y: 80, h: 0 } }
export const trackCorner: Site = {
  ...trackMark, id: 'track-corner', start: { x: 20, y: 86, h: 0 },
  zones: [zone('mark', 72, 18, 16, 16, { colour: 'yellow', role: 'goal', label: 'Mark' })],
}
export const trackSwap: Site = {
  ...trackMark, id: 'track-swap', start: { x: 20, y: 86, h: 0 },
  zones: [zone('mark', 72, 18, 16, 16, { colour: 'yellow', role: 'goal', label: 'Mark' })], obstacles: [ob('crate', 42, 64, 20, 20)],
}
export const trackGate: Site = {
  ...trackMark, id: 'track-gate', start: { x: 16, y: 86, h: 0 },
  zones: [zone('gate', 40, 14, 20, 16, { colour: 'blue', role: 'mark', label: 'Gate' }), zone('mark', 76, 70, 16, 16, { colour: 'yellow', role: 'goal', label: 'Mark' })],
  obstacles: [ob('crate', 40, 48, 20, 20)],
}
export const trackCheck: Site = {
  ...trackMark, id: 'track-check', start: { x: 50, y: 86, h: 0 },
  zones: [zone('blue square', 38, 22, 24, 24, { colour: 'blue', role: 'goal', label: 'Blue' })],
  obstacles: [ob('crate', 38, 2, 24, 12)],
}

// ---------- Warehouse, 200 by 160 cm: three rows of racking either side of a main aisle ----------
const racks = (skip: string[] = []) =>
  [['a', 24, 24], ['b', 24, 62], ['c', 24, 114], ['d', 134, 24], ['e', 134, 62], ['f', 134, 114]]
    .filter(([k]) => !skip.includes(k as string))
    // The rows get lower towards the front so the camera can always see over them.
    .map(([, x, y]) => ({ ...ob('rack', x as number, y as number, 42, 14), tall: y === 24 ? 46 : y === 62 ? 31 : 16 }))
const aisle = [zone('aisle line', 76, 0, 1.6, 160, { colour: 'yellow', role: 'line' }), zone('aisle line', 122.4, 0, 1.6, 160, { colour: 'yellow', role: 'line' })]
const wh = (id: string, o: Partial<Site>): Site => ({ id, name: 'Warehouse', kind: 'warehouse', w: 200, h: 160, floor: 'grey', start: { x: 100, y: 144, h: 0 }, walled: true, zones: aisle, obstacles: racks(), ...o })
const bay = (n: string, x: number, y: number, label = n[0].toUpperCase() + n.slice(1)) => zone(n, x, y, 24, 24, { colour: 'white', role: 'goal', label })

export const whFirst = wh('wh-first', { zones: [...aisle, bay('loading bay', 88, 42, 'Loading bay')] })
export const whBlocked = wh('wh-blocked', { zones: [...aisle, bay('bay 4', 172, 84)], obstacles: [...racks(), ob('crate', 86, 46, 28, 20), ob('crate', 92, 28, 16, 14)] })
export const whTwoBays = wh('wh-two', {
  zones: [...aisle, { ...bay('bay 2', 4, 84), role: 'goal' }, bay('bay 4', 172, 84)],
  obstacles: [...racks(), ob('crate', 86, 46, 28, 20)],
})
export const whSense = (off: number) => wh(`wh-sense-${off}`, {
  zones: [...aisle, zone('blue line', 150 - off, 78, 5, 36, { colour: 'blue', role: 'mark', label: 'Scan line' }), zone('dock', 170, 78, 30, 36, { colour: 'white', role: 'goal', label: 'Dock' })],
  obstacles: [...racks(), ob('crate', 82, 40 + off, 36, 26), ob('dock', 194, 78, 6, 36)],
})
export const whStop = (y: number) => wh(`wh-stop-${y}`, { obstacles: [...racks(), ob('crate', 84, y, 32, 18)] })
export const whLine = (y: number) => wh(`wh-line-${y}`, { zones: [...aisle, zone('blue line', 78, y, 44, 5, { colour: 'blue', role: 'mark', label: 'Scan line' }), zone('scan area', 78, y - 6, 44, 24, { role: 'goal' })] })
export const whScan = wh('wh-scan', { zones: [...aisle, zone('scan spot', 78, 44, 44, 18, { colour: 'white', role: 'goal', label: 'Scanner' }), zone('blue line', 78, 66, 44, 5, { colour: 'blue', role: 'mark', label: 'Blue line' })] })
export const whDeliver = wh('wh-deliver', {
  zones: [...aisle, zone('pickup', 150, 84, 24, 24, { colour: 'blue', role: 'mark', label: 'Pick up' }), bay('bay 2', 6, 84)],
  obstacles: [...racks(), ob('crate', 86, 44, 28, 20)],
})
export const whPatrol = wh('wh-patrol', {
  zones: [...aisle, zone('checkpoint 1', 88, 84, 24, 24, { colour: 'white', role: 'mark', label: '1' }), zone('checkpoint 2', 88, 40, 24, 24, { colour: 'white', role: 'mark', label: '2' }), zone('checkpoint 3', 88, 6, 24, 18, { colour: 'white', role: 'goal', label: '3' })],
})

// ---------- Search and rescue ----------
/** A T-junction in a damaged building. One side is blocked, and the robot has to find out which. */
export function junction(blocked: 'left' | 'right', id = `rescue-${blocked}`): Site {
  const right = blocked === 'left'
  return {
    id, name: 'Search and rescue', kind: 'rescue', w: 160, h: 150, floor: 'black', start: { x: 80, y: 134, h: 0 }, walled: true, dark: true,
    zones: [zone('survivor', right ? 126 : 10, 16, 24, 32, { colour: 'red', role: 'goal', label: 'Survivor' })],
    obstacles: [
      ob('wall', 0, 0, 160, 16), ob('wall', 0, 48, 62, 102), ob('wall', 98, 48, 62, 102), ob('wall', 0, 16, 6, 32), ob('wall', 154, 16, 6, 32),
      ob('rubble', right ? 24 : 112, 16, 24, 32),
    ],
  }
}
/** A winding building made from a path of squares. The robot can only find the way with its sensors. */
export function maze(id: string, kind: SiteKind, path: [number, number][], face: number, name: string, dark = true): Site {
  const C = 36
  const cols = Math.max(...path.map((p) => p[0])) + 1, rows = Math.max(...path.map((p) => p[1])) + 1
  const open = new Set(path.map((p) => p.join()))
  const fill: ObstacleKind = kind === 'garden' ? 'hedge' : kind === 'warehouse' ? 'rack' : 'wall'
  const obstacles: Obstacle[] = []
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (open.has(`${c},${r}`)) continue
      let n = 1
      while (c + n < cols && !open.has(`${c + n},${r}`)) n++
      obstacles.push({ ...ob(fill, c * C, r * C, n * C, C, fill === 'rack' ? 'racking' : fill), tall: 15 })
      c += n - 1
    }
  const [sx, sy] = path[0], [ex, ey] = path[path.length - 1]
  return {
    id, name, kind, w: cols * C, h: rows * C, floor: kind === 'garden' ? 'green' : kind === 'rescue' ? 'black' : 'grey', walled: true, dark,
    start: { x: (sx + 0.5) * C, y: (sy + 0.5) * C, h: face },
    zones: [zone('exit', ex * C + 4, ey * C + 4, C - 8, C - 8, { colour: 'white', role: 'goal', label: 'Exit' })],
    obstacles,
  }
}
/** Draws a random winding path with no branches, the same every time for the same seed. */
export function mazePath(seed: number, cols: number, rows: number, len: number): [number, number][] {
  const R = rng(seed)
  for (;;) {
    const path: [number, number][] = [[Math.floor(R() * cols), rows - 1]]
    const used = new Set([path[0].join()])
    const near = (x: number, y: number) => [[0, 1], [0, -1], [1, 0], [-1, 0]].filter(([a, b]) => used.has(`${x + a},${y + b}`)).length
    while (path.length < len) {
      const [x, y] = path[path.length - 1]
      const next = ([[0, -1], [1, 0], [-1, 0], [0, 1]] as const).map(([a, b]) => [x + a, y + b] as [number, number])
        .filter(([a, b], i) => a >= 0 && b >= 0 && a < cols && b < rows && !used.has(`${a},${b}`) && near(a, b) === 1 && (path.length > 1 || i === 0))
      if (!next.length) break
      const n = next[Math.floor(R() * next.length)]
      path.push(n)
      used.add(n.join())
    }
    const turns = path.filter((p, i) => i > 1 && (p[0] - path[i - 1][0] !== path[i - 1][0] - path[i - 2][0])).length
    if (path.length === len && turns >= 3) return path
  }
}
/** The boss building. Yellow tape marks a floor that has flooded, straight ahead of the second turn. A wall sensor never sees it. */
export const flooded = (): Site => {
  const s = maze('dark-building', 'rescue', [[1, 4], [1, 3], [0, 3], [0, 2], [0, 1], [1, 1], [2, 1], [2, 2], [3, 2]], 0, 'Damaged building')
  const top = s.obstacles.findIndex((o) => o.x === 0 && o.y === 0), o = s.obstacles[top]
  return {
    ...s, obstacles: [...s.obstacles.filter((_, i) => i !== top), { ...o, x: 36, w: o.w - 36 }],
    zones: [...s.zones, zone('flooded floor', 0, 0, 36, 31, { colour: 'blue', role: 'water', label: 'Flood' }), zone('yellow tape line', 2, 37, 32, 4, { colour: 'yellow', role: 'line' })],
  }
}
export const rescueMaze = maze('rescue-maze', 'rescue', [[0, 3], [0, 2], [0, 1], [1, 1], [2, 1], [2, 2], [3, 2], [4, 2]], 0, 'Search and rescue')
export const rescueMaze2 = maze('rescue-maze-2', 'rescue', [[3, 3], [3, 2], [2, 2], [1, 2], [1, 1], [1, 0], [2, 0], [3, 0]], 0, 'Search and rescue')

// ---------- Robot mower: the workshop mat, 100 by 100 cm ----------
const corner = (n: string, x: number, y: number, role: Zone['role'] = 'mark') => zone(n, x - 9, y - 9, 18, 18, { role, label: n.replace(/\D+/, '') })
const lawn = (id: string, o: Partial<Site>): Site => ({ id, name: 'Robot mower', kind: 'garden', w: 100, h: 100, floor: 'green', start: { x: 14, y: 14, h: 90 }, walled: false, zones: [], obstacles: [], ...o })
export const mower1 = lawn('mower-1', { zones: [corner('corner 1', 84, 14), corner('corner 2', 84, 84), corner('corner 3', 14, 84)] })
export const mowerOpen = lawn('mower-open', {})
export const mowerCentre = lawn('mower-centre', { start: { x: 46, y: 56, h: 0 } })
const patio: Zone[] = [
  zone('lawn', 65, 6, 29, 88, { colour: 'green', role: 'lawn' }), zone('lawn', 6, 50, 59, 44, { colour: 'green', role: 'lawn' }),
  zone('pool edge', 13, 22, 49, 21, { colour: 'white', role: 'paving' }), zone('pool', 17, 26, 41, 13, { colour: 'blue', role: 'water' }),
]
const furniture = [ob('plant', 7, 7, 9, 9, 'plants'), ob('lounger', 20, 7, 9, 12, 'sun lounger'), ob('lounger', 32, 7, 9, 12, 'sun lounger'), ob('plant', 45, 7, 9, 9, 'plants')]
const poolside = (id: string, extra: Zone[]) => lawn(id, { floor: 'white', start: { x: 80, y: 16, h: 180 }, zones: [...patio, ...extra], obstacles: furniture })
export const mower2 = poolside('mower-2', [corner('checkpoint 1', 80, 84), corner('checkpoint 2', 16, 84), corner('checkpoint 3', 16, 60), corner('checkpoint 4', 54, 60, 'goal')])
export const mower2b = poolside('mower-2b', [corner('checkpoint 1', 80, 82), corner('checkpoint 2', 80, 60), corner('checkpoint 3', 16, 60, 'goal')])
export const mower3 = poolside('mower-3', [])

const dot = (n: string, x: number, y: number, role: Zone['role'] = 'mark', r = 7) => zone(n, x - r, y - r, r * 2, r * 2, { role, colour: 'blue', label: n.replace(/\D+/, '') })
export const trackHex: Site = { ...trackMark, id: 'track-hex', start: { x: 20, y: 76, h: 0 }, zones: [dot('point 1', 46, 31), dot('point 2', 72, 76)] }
export const trackStairs: Site = { ...trackMark, id: 'track-stairs', start: { x: 20, y: 84, h: 0 }, zones: [dot('step 1', 40, 64), dot('step 2', 60, 44), { ...dot('step 3', 80, 24, 'goal') }] }
export const trackLegs: Site = { ...trackMark, id: 'track-legs', start: { x: 20, y: 86, h: 0 }, zones: [dot('corner 1', 20, 16), dot('corner 2', 80, 16), { ...dot('mark', 80, 56, 'goal') }] }
export const trackStar: Site = { ...trackMark, id: 'track-star', start: { x: 15, y: 42, h: 90 }, zones: [dot('point 1', 85, 42), dot('point 2', 50, 17), dot('point 3', 72, 83)] }

export const trackOrders: Site = { ...trackMark, id: 'track-orders', start: { x: 20, y: 84, h: 0 }, zones: [zone('square', 56, 55, 18, 18, { colour: 'yellow', role: 'goal', label: 'Stop' })] }

// ---------- Farm: a vegetable plot, 180 by 150 cm, beds with lanes between them ----------
const bed3 = [ob('crop', 30, 26, 24, 84, 'lettuce bed'), ob('crop', 78, 26, 24, 84, 'bean bed'), ob('crop', 126, 26, 24, 84, 'beet bed')]
const farm = (id: string, o: Partial<Site>): Site => ({ id, name: 'Farm', kind: 'farm', w: 180, h: 150, floor: 'grey', start: { x: 15, y: 134, h: 0 }, walled: false, zones: [], obstacles: bed3, ...o })
const spot = (n: string, x: number, y: number, o: Partial<Zone> = {}) => zone(n, x - 10, y - 10, 20, 20, { role: 'mark', colour: 'white', label: n.replace(/[^\d]+/, '') || n, ...o })
export const farmLane = farm('farm-lane', { zones: [spot('sample 1', 15, 40), spot('yard', 66, 132, { role: 'goal', label: 'Yard' })] })
export const farmScout = farm('farm-scout', { zones: [spot('sample 1', 15, 14), spot('sample 2', 66, 132), spot('sample 3', 114, 14), spot('yard', 165, 132, { role: 'goal', label: 'Yard' })] })
export const farmDry = (y: number) => farm(`farm-dry-${y}`, { zones: [zone('dry patch', 4, y, 22, 14, { colour: 'red', role: 'mark', label: 'Dry' }), spot('yard', 66, 14, { role: 'goal', label: 'Tap' })] })
export const farmBales = farm('farm-bales', {
  start: { x: 20, y: 130, h: 0 }, obstacles: [ob('bale', 10, 10, 22, 22), ob('bale', 66, 60, 22, 22), ob('bale', 120, 96, 22, 22), ob('trough', 104, 22, 46, 14, 'water trough')],
  zones: [spot('feed store', 20, 60, { role: 'mark', label: 'Feed' }), spot('trough', 127, 56, { role: 'goal', label: 'Cattle' })],
})
export const farmFence = (x: number) => farm(`farm-fence-${x}`, { start: { x: 20, y: 75, h: 90 }, obstacles: [ob('barrier', x, 30, 8, 90, 'gate'), ...bed3.slice(0, 0)], zones: [] })

// ---------- Hospital: a ward and its corridor, 200 by 140 cm ----------
const wardBeds = [24, 66, 108, 150].map((x, i) => ob('bed', x, 6, 20, 34, `bed ${i + 1}`))
const stores = [ob('cabinet', 30, 118, 44, 16, 'store'), ob('cabinet', 96, 118, 44, 16, 'store')]
const ward = (id: string, o: Partial<Site>): Site => ({ id, name: 'Hospital', kind: 'hospital', w: 200, h: 140, floor: 'white', start: { x: 16, y: 80, h: 90 }, walled: true, zones: [], obstacles: [...wardBeds, ...stores], ...o })
const door = (n: number, role: Zone['role'] = 'goal') => zone(`bed ${n}`, 24 + (n - 1) * 42 - 1, 44, 22, 22, { role, colour: 'blue', label: `Bed ${n}` })
export const wardOne = ward('ward-one', { zones: [door(3)] })
export const wardRound = ward('ward-round', { zones: [door(1, 'mark'), door(2, 'mark'), door(3, 'mark'), door(4)] })
export const wardPerson = (x: number) => ward(`ward-person-${x}`, { obstacles: [...wardBeds, ...stores, ob('cabinet', x, 62, 14, 34, 'trolley')], zones: [] })
export const wardLines = (n: number) => ward(`ward-lines-${n}`, { zones: [zone(n === 1 ? 'red line' : 'green line', 92, 60, 6, 40, { colour: n === 1 ? 'red' : 'green', role: 'line' }), zone(n === 1 ? 'room' : 'right stop', 170, 66, 26, 28, { role: n === 1 ? 'mark' : 'goal', colour: 'yellow', label: 'Room' }), zone(n === 1 ? 'right stop' : 'home bay', 4, 66, 26, 28, { role: n === 1 ? 'goal' : 'mark', label: 'Home' })] })

// ---------- Port: container stacks on the quay, 220 by 160 cm ----------
const stack = (skip: number[] = []) => [[30, 20, 56, 20], [30, 62, 56, 20], [30, 104, 56, 20], [130, 20, 56, 20], [130, 62, 56, 20], [130, 104, 56, 20]].filter((_, i) => !skip.includes(i)).map(([x, y, w, h], i) => ({ ...ob('container', x, y, w, h), tall: y < 40 ? 38 : y < 80 ? 26 : 15, name: `container ${i + 1}` }))
const quay = [zone('lane line', 94, 0, 1.6, 160, { colour: 'yellow', role: 'line' }), zone('lane line', 120.4, 0, 1.6, 160, { colour: 'yellow', role: 'line' })]
const port = (id: string, o: Partial<Site>): Site => ({ id, name: 'Port', kind: 'port', w: 220, h: 160, floor: 'grey', start: { x: 108, y: 144, h: 0 }, walled: false, zones: quay, obstacles: stack(), ...o })
export const portBerth = port('port-berth', { zones: [...quay, spot('berth 2', 206, 50, { role: 'goal', label: 'B2' })] })
export const portScan = port('port-scan', { zones: [...quay, spot('scan 1', 108, 92), spot('scan 2', 16, 92), spot('scan 3', 16, 50), spot('gate', 108, 50, { role: 'goal', label: 'Gate' })] })
export const portGate = (y: number) => port(`port-gate-${y}`, { obstacles: [...stack(), ob('barrier', 92, y, 32, 8)], zones: [...quay] })
export const portLap = port('port-lap', { start: { x: 16, y: 144, h: 0 }, zones: [spot('north', 16, 10, { label: 'N' }), spot('east', 204, 10, { label: 'E' }), spot('south', 204, 144, { label: 'S' })] })

export const SITE_KINDS: Record<SiteKind, { name: string; line: string }> = {
  track: { name: 'Test track', line: 'A plain floor for first runs and fair tests.' },
  warehouse: { name: 'Warehouse', line: 'Reach the bay. The route is blocked.' },
  rescue: { name: 'Search and rescue', line: 'Find a way through with sensors only.' },
  garden: { name: 'Robot mower', line: 'The workshop challenge, now autonomous.' },
  farm: { name: 'Farm', line: 'Check the crops without crushing one.' },
  hospital: { name: 'Hospital', line: 'Medicine to the right bed, quietly.' },
  port: { name: 'Port', line: 'Containers, a ship and a tight schedule.' },
  wind: { name: 'Wind farm', line: 'Fly where nobody wants to climb.' },
  plant: { name: 'Power plant', line: 'Stairs, low pipes and places too hot for people.' },
  factory: { name: 'Factory', line: 'Pick, place and stack, the same way every time.' },
  home: { name: 'Home', line: 'Useful help in rooms built for people.' },
  street: { name: 'Street', line: 'Deliver the goods and mind the people.' },
}

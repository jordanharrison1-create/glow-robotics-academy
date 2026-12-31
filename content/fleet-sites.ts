import type { Colour, Item, Obstacle, Site, Zone } from '../engine/types.ts'
import { ob, zone } from './sites.ts'

// Places for the rest of the robot family: a wind farm for the drone, a power plant for the robot
// dog, a factory for the arm, a home for the humanoid and the cleaner, a street for the courier.

const tall = (o: Obstacle, t: number, under?: number): Obstacle => ({ ...o, tall: t, ...(under === undefined ? {} : { under }) })
const goal = (name: string, x: number, y: number, w: number, h: number, label: string, colour?: Colour): Zone => zone(name, x, y, w, h, { role: 'goal', label, ...(colour ? { colour } : {}) })
const mark = (name: string, x: number, y: number, w: number, h: number, label: string, colour?: Colour): Zone => zone(name, x, y, w, h, { role: 'mark', label, ...(colour ? { colour } : {}) })
const line = (name: string, x: number, y: number, w: number, h: number, colour: Colour): Zone => zone(name, x, y, w, h, { role: 'line', colour })

// ---------- Drone: wind farm, 160 by 140 ----------
const wind = (id: string, o: Partial<Site>): Site => ({ id, name: 'Wind farm', kind: 'wind', robot: 'drone', w: 160, h: 140, floor: 'green', start: { x: 40, y: 116, h: 0 }, walled: false, zones: [], obstacles: [], ...o })
export const windFirst = wind('wind-first', { zones: [goal('landing pad', 98, 28, 28, 28, 'H', 'yellow')], obstacles: [tall(ob('hedge', 0, 70, 160, 9), 22)] })
export const windTower = wind('wind-tower', { start: { x: 50, y: 100, h: 0 }, zones: [goal('landing pad', 37, 87, 26, 26, 'H', 'yellow')], obstacles: [ob('turbine', 71, 61, 18, 18, 'tower')] })
/** pick: how far ahead the parcel is. roof: the left edge of the clinic. */
export const windDrop = (pick: number, roof: number) => wind(`wind-roof-${pick}-${roof}`, {
  start: { x: 30, y: 118, h: 0 }, zones: [mark('pharmacy', 17, 105 - pick, 26, 26, 'Pick up', 'blue'), goal('roof', roof, 20, 44, 36, 'Roof')],
  obstacles: [ob('house', roof, 20, 44, 36, 'house'), ob('tree', 62, 74, 14, 14, 'tree')], items: [{ name: 'medicine', x: 30, y: 118 - pick, size: 8, colour: 'red', look: 'medicine' }],
})
export const windRoof = { ...windDrop(40, 100), id: 'wind-roof' }
export const windWall = (h: number) => wind(`wind-wall-${h}`, { start: { x: 80, y: 116, h: 0 }, zones: [goal('landing pad', 66, 10, 28, 28, 'H', 'yellow')], obstacles: [tall(ob('wall', 20, 58, 120, 8, 'wall'), h)] })
export const windPads = (order: Colour[]) => wind(`wind-pads-${order.join('-')}`, {
  start: { x: 24, y: 108, h: 90 }, zones: order.map((c, i) => goal(c === 'red' ? 'red pad' : `pad ${i + 1}`, 47 + i * 34, 95, 26, 26, String(i + 1), c)), obstacles: [ob('house', 20, 24, 44, 36, 'farmhouse'), ob('tree', 100, 40, 14, 14, 'tree'), ob('tree', 128, 30, 14, 14, 'tree')],
})

// ---------- Robot dog: power plant ----------
const plant = (id: string, o: Partial<Site>): Site => ({ id, name: 'Power plant', kind: 'plant', robot: 'dog', w: 140, h: 140, floor: 'grey', start: { x: 70, y: 124, h: 0 }, walled: true, zones: [], obstacles: [], ...o })
const step = (y: number, h: number, t: number) => tall(ob('step', 48, y, 44, h, 'step'), t)
const pipe = (y: number) => tall(ob('pipe', 48, y, 44, 8, 'pipe'), 30, 17)
/** Tanks either side of the lane, so the only way is forward. */
const flank = (y: number, h: number) => [tall(ob('tank', 12, y, 34, h, 'tank'), 34), tall(ob('tank', 94, y, 34, h, 'tank'), 34)]
export const plantStairs = plant('plant-stairs', { zones: [goal('gauge', 57, 8, 26, 26, 'Gauge')], obstacles: [...flank(48, 56), step(86, 14, 10), step(62, 24, 20), step(48, 14, 10)] })
export const plantPipe = plant('plant-pipe', { zones: [goal('valve', 104, 14, 26, 26, 'Valve')], obstacles: [...flank(60, 44).map((o, i) => (i ? { ...o, h: 30, y: 74 } : o)), pipe(84), tall(ob('crate', 20, 14, 24, 20), 20)] })
export const plantLane = (kinds: ('step' | 'pipe')[]) => {
  const h = 50 + kinds.length * 40
  return plant(`plant-lane-${kinds.join('-')}`, {
    h, start: { x: 70, y: h - 14, h: 0 }, zones: [goal('control room', 57, 4, 26, 26, 'Control')],
    obstacles: [...flank(44, h - 88), ...kinds.map((k, i) => { const y = h - 48 - i * 40; return k === 'step' ? step(y, 8, 14) : pipe(y) })],
  })
}
export const plantPatrol = (order: Colour[]) => plant(`plant-patrol-${order.join('-')}`, {
  w: 180, h: 110, start: { x: 16, y: 80, h: 90 }, zones: order.map((c, i) => mark(`gauge ${i + 1}`, 42 + i * 40, 67, 26, 26, String(i + 1), c)),
  obstacles: [0, 1, 2].map((i) => tall(ob('tank', 38 + i * 40, 22, 32, 26, 'tank'), 40)),
})

// ---------- Factory arm: bolted down in the middle ----------
const factory = (id: string, o: Partial<Site>): Site => ({ id, name: 'Factory', kind: 'factory', robot: 'arm', w: 200, h: 140, floor: 'grey', start: { x: 100, y: 82, h: 0 }, walled: true, zones: [], obstacles: [], ...o })
const part = (i: number, x: number, y: number, z: number, colour: Colour, name = 'part'): Item => ({ name: `${name} ${i}`, x, y, z, size: 8, colour, look: 'part' })
const tray = (name: string, x: number, y: number, label: string, colour?: Colour) => goal(name, x - 13, y - 13, 26, 26, label, colour)
export const armFirst = factory('arm-first', {
  zones: [mark('feeder', 42, 69, 26, 26, 'Feeder'), tray('tray', 145, 82, 'Tray')], items: [{ ...part(1, 55, 82, 0, 'blue'), name: 'part' }],
})
export const armGuard = factory('arm-guard', {
  zones: [mark('feeder', 42, 69, 26, 26, 'Feeder'), tray('tray', 100, 12, 'Tray')], items: [{ ...part(1, 55, 82, 0, 'blue'), name: 'part' }], obstacles: [tall(ob('barrier', 60, 40, 14, 14, 'guard'), 26)],
})
export const armStack = (n = 3) => factory(`arm-stack-${n}`, {
  zones: [mark('feeder', 42, 69, 26, 26, 'Feeder'), tray('pallet', 145, 82, 'Pallet')], items: Array.from({ length: n }, (_, i) => part(i + 1, 55, 82, i * 8, (['blue', 'yellow', 'red', 'green'] as const)[i % 4], 'box')),
})
export const armSort = (order: Colour[]) => factory(`arm-sort-${order.join('-')}`, {
  zones: [mark('feeder', 87, 24, 26, 26, 'Feeder'), tray('red tray', 55, 82, 'Red', 'red'), tray('blue tray', 145, 82, 'Blue', 'blue')], items: order.map((c, i) => part(i + 1, 100, 37, i * 8, c)),
})

// ---------- Home: the humanoid and the cleaner ----------
const home = (id: string, o: Partial<Site>): Site => ({ id, name: 'Home', kind: 'home', robot: 'humanoid', w: 170, h: 140, floor: 'white', start: { x: 40, y: 126, h: 0 }, walled: true, zones: [], obstacles: [], ...o })
export const homeFetch = home('home-fetch', {
  zones: [goal('side table', 118, 60, 24, 14, '')], obstacles: [ob('table', 28, 60, 24, 14, 'table'), ob('table', 118, 60, 24, 14, 'side table'), ob('sofa', 100, 14, 60, 24, 'sofa')],
  items: [{ name: 'cup', x: 40, y: 69, z: 20, size: 6, colour: 'blue', look: 'cup' }],
})
export const relayHome = home('relay-home', {
  start: { x: 32, y: 122, h: 0 }, zones: [goal('side table', 124, 62, 24, 14, '')], obstacles: [ob('table', 20, 76, 24, 14, 'table'), ob('table', 124, 62, 24, 14, 'side table'), ob('sofa', 58, 50, 50, 20, 'sofa')],
  items: [{ name: 'medicine', x: 32, y: 85, z: 20, size: 7, colour: 'red', look: 'medicine' }],
})
export const homeTidy = home('home-tidy', {
  start: { x: 30, y: 100, h: 0 }, zones: [goal('toy box', 12, 106, 120, 20, 'Toy box', 'yellow')], obstacles: [ob('sofa', 40, 6, 80, 22, 'sofa')],
  items: [['ball', 30, 'red'], ['car', 70, 'blue'], ['block', 110, 'green']].map(([n, x, c]) => ({ name: n as string, x: x as number, y: 46, size: 7, colour: c as Colour, look: 'toy' as const })),
})
export const homeMeds = (order: Colour[]) => home(`home-meds-${order.join('-')}`, {
  start: { x: 30, y: 50, h: 0 }, zones: [goal('armchair', 12, 98, 146, 30, 'Armchair side')], obstacles: [ob('kitchen', 12, 22, 146, 18, 'counter')],
  items: order.map((c, i) => ({ name: `${c} box`, x: 30 + i * 36, y: 35, z: 26, size: 7, colour: c, look: 'medicine' as const })),
})
export const homeClean = home('home-clean', { robot: 'cleaner', clean: 'white', w: 100, h: 100, start: { x: 9, y: 90, h: 0 }, obstacles: [] })
export const homeRoom = home('home-room', { robot: 'cleaner', clean: 'white', w: 120, h: 110, start: { x: 14, y: 96, h: 0 }, obstacles: [ob('sofa', 30, 4, 56, 20, 'sofa'), ob('table', 62, 56, 24, 18, 'table')] })

// ---------- Street: the delivery robot ----------
const street = (id: string, o: Partial<Site>): Site => ({ id, name: 'Street', kind: 'street', robot: 'courier', w: 180, h: 140, floor: 'grey', start: { x: 60, y: 126, h: 0 }, walled: false, zones: [], obstacles: [], ...o })
const person = (x: number, y: number, dx: number, every: number, wait: number, name = 'person'): Obstacle => ({ ...ob('person', x, y, 12, 12, name), move: { dx, dy: 0, every, wait } })
export const streetCross = (y: number, wait: number) => street(`street-cross-${y}-${wait}`, {
  zones: [zone('road', 0, y - 46, 180, 42, { colour: 'black' }), line('stop line', 40, y, 40, 5, 'yellow'), goal('front door', 47, y - 84, 26, 26, 'Door')],
  obstacles: [person(54, y - 32, 46, 2, wait), ob('car', 112, y - 26, 44, 20, 'parked car'), ob('tree', 100, 112, 14, 14, 'tree'), ob('bench', 130, 116, 30, 10, 'bench')],
})
export const streetDoors = street('street-doors', {
  start: { x: 20, y: 116, h: 0 }, zones: [goal('door 1', 47, 52, 26, 26, '1'), goal('door 2', 87, 52, 26, 26, '2'), goal('door 3', 127, 52, 26, 26, '3')],
  obstacles: [0, 1, 2].map((i) => ob('house', 44 + i * 40, 10, 32, 28, 'house')),
})
export const streetBusy = (a: number, b: number) => street(`street-busy-${a}-${b}`, {
  h: 170, start: { x: 60, y: 156, h: 0 }, zones: [goal('front door', 47, 6, 26, 26, 'Door')],
  obstacles: [person(54, 104, 46, 2, a), { ...person(54, 54, -46, 2, b), name: 'cyclist' }, ob('tree', 106, 120, 14, 14, 'tree'), ob('car', 130, 60, 40, 20, 'parked car')],
})

// ---------- For the design project: somewhere real for each robot, with a couple of places to finish ----------
export const projectHome = home('project-flat', {
  start: { x: 34, y: 54, h: 0 }, zones: [goal('armchair', 116, 96, 26, 26, 'Armchair'), goal('front door', 22, 104, 26, 26, 'Door')],
  obstacles: [ob('kitchen', 12, 22, 90, 18, 'counter'), ob('sofa', 118, 8, 46, 20, 'sofa'), ob('table', 74, 72, 24, 16, 'table')],
  items: [{ name: 'cup', x: 34, y: 37, z: 26, size: 6, colour: 'yellow', look: 'cup' }, { name: 'medicine', x: 70, y: 37, z: 26, size: 7, colour: 'red', look: 'medicine' }],
})
export const projectWind = wind('project-wind', {
  start: { x: 26, y: 118, h: 0 }, zones: [goal('far field', 110, 12, 28, 28, 'Field', 'yellow'), goal('back door', 116, 98, 26, 26, 'Door', 'blue')],
  obstacles: [tall(ob('hedge', 0, 66, 160, 9), 22), ob('house', 60, 90, 40, 32, 'house'), ob('tree', 60, 26, 14, 14, 'tree')], items: [{ name: 'parcel', x: 26, y: 104, size: 7, colour: 'red' }],
})
export const projectPlant = { ...plantLane(['step', 'pipe']), id: 'project-plant' }
export const projectStreet = { ...streetCross(94, 3), id: 'project-street' }
export const projectFactory = { ...armGuard, id: 'project-factory' }

// ---------- Warehouse: the factory humanoid ----------
const bay = (id: string, o: Partial<Site>): Site => ({ id, name: 'Loading bay', kind: 'warehouse', robot: 'worker', w: 170, h: 130, floor: 'grey', start: { x: 30, y: 106, h: 0 }, walled: true, zones: [], obstacles: [], ...o })
export const bayLine = bay('bay-line', {
  zones: [goal('conveyor', 92, 34, 66, 14, '')], obstacles: [ob('belt', 92, 34, 66, 14, 'conveyor'), ob('table', 14, 34, 32, 14, 'bench')],
  items: [{ name: 'casing', x: 30, y: 42, z: 20, size: 9, colour: 'yellow', look: 'part' }],
})
export const bayStack = bay('bay-stack', {
  start: { x: 26, y: 62, h: 0 }, zones: [goal('pallet', 14, 38, 24, 20, 'Pallet', 'yellow')], obstacles: [ob('rack', 50, 4, 106, 18, 'shelving')],
  items: [62, 98, 134].map((x, i) => ({ name: `crate ${i + 1}`, x, y: 48, size: 9, colour: (['red', 'blue', 'green'] as const)[i] })),
})

// ---------- Second and third jobs for the same clients ----------
/** Three houses along a street, not evenly spaced. The one that ordered has put its red mat out. */
export const streetMats = (xs: number[], red: number) => street(`street-mats-${xs.join('-')}-${red}`, {
  w: 210, h: 120, start: { x: 16, y: 94, h: 90 },
  zones: xs.flatMap((x, i) => [mark(`mat ${i + 1}`, x - 13, 84, 26, 20, '', i === red ? 'red' : 'blue'), ...(i === red ? [goal('doorstep', x - 15, 44, 30, 26, 'Order')] : [])]),
  obstacles: xs.map((x) => ob('house', x - 17, 8, 34, 30, 'house')),
})
/** Over the road, then along a row of doors. */
export const streetRound = (y: number, wait: number) => street(`street-round-${y}-${wait}`, {
  w: 210, h: 170, start: { x: 40, y: 156, h: 0 },
  zones: [zone('road', 0, y - 46, 210, 42, { colour: 'black' }), line('stop line', 20, y, 40, 5, 'yellow'), ...[0, 1, 2].map((i) => goal(`door ${i + 1}`, 67 + i * 40, y - 81, 26, 26, String(i + 1)))],
  obstacles: [person(34, y - 32, 46, 2, wait), ob('car', 130, y - 26, 44, 20, 'parked car'), ...[0, 1, 2].map((i) => ob('house', 64 + i * 40, 4, 32, 24, 'house')), ob('tree', 110, 144, 14, 14, 'tree')],
})
/** Three crates on the line. The damaged one has a red label. */
export const bayCheck = (order: Colour[]) => bay(`bay-check-${order.join('-')}`, {
  start: { x: 34, y: 80, h: 0 }, zones: [mark('line', 12, 34, 146, 26, 'Line', 'grey'), goal('repair bay', 12, 98, 146, 24, 'Repairs', 'yellow')], obstacles: [ob('rack', 20, 4, 130, 16, 'shelving')],
  items: order.map((c, i) => ({ name: `crate ${i + 1}`, x: 34 + i * 40, y: 48, size: 9, colour: c })),
})
export const homeTable = home('home-table', {
  start: { x: 30, y: 50, h: 0 }, zones: [goal('table', 12, 98, 146, 18, 'Table')], obstacles: [ob('kitchen', 12, 22, 146, 18, 'counter'), ob('table', 12, 98, 146, 18, 'table')],
  items: [30, 66, 124].map((x, i) => ({ name: `cup ${i + 1}`, x, y: 35, z: 26, size: 6, colour: (['blue', 'yellow', 'green'] as const)[i], look: 'cup' as const })),
})
export const homeSpill = (x: number) => home(`home-spill-${x}`, { robot: 'cleaner', clean: 'white', w: 150, h: 60, start: { x: 12, y: 30, h: 90 }, zones: [goal('spill', x, 18, 26, 24, 'Spill', 'red')], obstacles: [] })
export const homeDock = home('home-dock', { robot: 'cleaner', clean: 'white', w: 100, h: 100, start: { x: 9, y: 90, h: 0 }, zones: [goal('dock', 1, 82, 20, 17, 'Dock')], obstacles: [] })

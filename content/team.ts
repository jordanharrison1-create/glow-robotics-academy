import { judgeRun, stopEarly } from '../engine/judge.ts'
import { validProgram } from '../engine/program.ts'
import { parsePython } from '../engine/python.ts'
import { runAll } from '../engine/sim.ts'
import type { Site } from '../engine/types.ts'
import { DATA, FLY, GO, HANDS } from './fleet.ts'
import * as F from './fleet-sites.ts'
import { JOBS } from './jobs.ts'
import type { Level } from './levels.ts'

// Two things for a whole room to do together. Rescue night: a hospital with no power, twelve rooms, and each
// room lights up when anybody solves it. The relay: one parcel, three robots, a different programmer for each.

export type Room = { id: string; name: string; floor: 0 | 1 | 2; job: string; pic: string; title: string; brief: string }
const room = (id: string, name: string, floor: 0 | 1 | 2, job: string, pic: string, title: string, brief: string): Room => ({ id, name, floor, job, pic, title, brief })
/** From the roof down to the basement, four to a floor. */
export const ROOMS: Room[] = [
  room('roof', 'Roof', 2, 'f-drone-roof', 'wind', 'Land the blood supply', 'The road is flooded, so the blood comes by drone. Pick up the box at the pharmacy square and set it down on the roof. The roof is 40 cm up, and the box hangs below the drone.'),
  room('mast', 'Radio mast', 2, 'f-drone-tower', 'wind', 'Check the mast', 'The radios went dead at ten. Fly up to between 90 and 110 cm, take a photo (beep) at each corner of a square round the mast, then land where you started.'),
  room('ward', 'Ward 3', 2, 'j-ward-round', 'hospital', 'The night round', 'The lifts are out and the nurses are carrying torches. Take the medicine round: stop at all four beds in order and beep once at each. They are 42 cm apart.'),
  room('family', 'Family room', 2, 'f-home-fetch', 'home', 'Something warm', 'Somebody has been sitting here for six hours. Carry the blue cup from one table to the other, and set it down where they can reach it.'),
  room('corridor', 'East corridor', 1, 'j-ward-trolley', 'hospital', 'Out of the way', 'Trolleys have been left in the dark. Stop 10 to 20 cm short of the one in your way, wherever it is, and turn the light red so people see it.'),
  room('stores', 'Stores', 1, 'f-worker-check', 'warehouse', 'Good boxes only', 'Water came through the roof and one of the three crates is ruined. It has a red label. Carry that one back to repairs and leave the good ones where they are.'),
  room('kitchen', 'Kitchen', 1, 'f-clean-spill', 'home', 'Water on the floor', 'A pan went over when the lights did, and people are slipping. Find the red patch, wherever it is, go over it three times, then turn the light green while you are still on it.'),
  room('lab', 'Laboratory', 1, 'f-arm-guard', 'factory', 'Move the samples', 'The samples are warming up. Move them to the cold tray on the far side. There is a safety guard in between, 26 cm tall, so go over it, not through it.'),
  room('door', 'Front door', 0, 'f-street-mats', 'street', 'Which entrance?', 'A delivery is waiting and nobody can read the signs. The right entrance has a red mat, and the doors are not evenly spaced. Find the red mat, go up to that doorstep and beep.'),
  room('plant', 'Generator room', 0, 'f-dog-patrol', 'plant', 'Read the gauges', "The generator won't start. Walk the robot dog past the three gauges. One of them is red. Beep at that one and stay quiet at the others."),
  room('pipes', 'Pipe tunnel', 0, 'f-dog-pipe', 'plant', 'Under the pipe', 'The shut-off valve is round the corner, past a hot pipe 17 cm above the floor. Get under it, reach the valve and beep.'),
  room('rubble', 'Old wing', 0, 'j-res-signal', 'rescue', 'Is anybody there?', 'Part of the old wing came down and somebody is in there, on the left. Get to them, turn the light green, then come back out the way you went in.'),
]
export const nightLevel = (r: Room): Level => { const { job: _, ...l } = JOBS.find((j) => j.id === r.job)!; return { ...l, id: `night-${r.id}`, title: r.title, brief: r.brief } }
/** Which rooms are lit: somebody in this class solved it after the night began. */
export function litRooms(done: Record<string, { t: number } | undefined>[], since: number) {
  return ROOMS.map((r) => { const l = done.flatMap((d) => { const x = d[`l:night-${r.id}`]; return x && x.t >= since ? [x.t] : [] }); return { id: r.id, n: l.length, first: l.length ? Math.min(...l) : 0 } })
}

// ---------- The relay ----------
export type Leg = { id: 'air' | 'road' | 'door'; robot: string; who: string; from: string; level: Level }
const air: Site = { ...F.windDrop(60, 92), id: 'relay-air' }
const nobump = { k: 'nobump' } as const
export const LEGS: Leg[] = [
  {
    id: 'air', robot: 'drone', who: 'Pilot', from: 'Island pharmacy to the depot roof',
    level: {
      id: 'relay-air', module: 8, title: 'Leg one: over the water', sites: [air], blocks: [...FLY, 'grab', 'drop', 'speed'], maxTime: 90,
      brief: 'Collect the medicine at the pharmacy square and set it down on the depot roof, 40 cm up. The clock starts when you take off and the parcel hangs below you.',
      checks: [{ k: 'placed', zone: 'roof', high: 40 }], stars: [nobump, { k: 'maxTime', s: 12 }],
      hints: ['How many of your moves only change height? Each one costs time.', 'The parcel is 60 cm ahead. Pick it up from about 15 cm, then climb to 55 or more before the roof.', 'Up 15, fly 60, pick up, up 42, fly 20, right, fly 84, let go. Now make it faster.'],
      model: 'robot.up(15)\nrobot.drive(60)\nrobot.grab()\nrobot.up(42)\nrobot.drive(20)\nrobot.turn(90)\nrobot.drive(84)\nrobot.release()',
      wrong: ['robot.up(15)\nrobot.drive(60)\nrobot.grab()\nrobot.up(10)\nrobot.drive(20)\nrobot.turn(90)\nrobot.drive(84)\nrobot.release()', 'robot.up(40)\nrobot.drive(60)\nrobot.grab()\nrobot.up(20)\nrobot.drive(20)\nrobot.turn(90)\nrobot.drive(84)\nrobot.release()', 'robot.up(15)\nrobot.drive(60)\nrobot.grab()\nrobot.up(42)\nrobot.drive(20)\nrobot.turn(90)\nrobot.drive(84)'],
    } as Level,
  },
  {
    id: 'road', robot: 'courier', who: 'Driver', from: 'The depot to number 9',
    level: {
      id: 'relay-road', module: 8, title: 'Leg two: across town', sites: [{ ...F.streetBusy(3, 5), id: 'relay-road-a' }, { ...F.streetBusy(5, 4), id: 'relay-road-b' }], blocks: ['drive', 'back', 'right', 'left', ...GO, ...DATA], maxTime: 90,
      brief: 'A person and a cyclist cross the path, and you never know when. Get to the door without anybody having to step aside. Waiting too long loses the relay. Not waiting loses it faster.',
      checks: [{ k: 'end', zone: 'front door' }, nobump, { k: 'uses', what: 'sensor:distance' }], stars: [{ k: 'real' }, { k: 'maxTime', s: 11 }],
      hints: ['Where can you wait so that the crossing itself is short?', 'Drive up to the first crossing, wait until distance is more than 40, then go. The second is the same.', 'Drive 22. Repeat 2: wait until distance is more than 40, drive 52. Then see whether a higher speed is still safe.'],
      model: 'robot.drive(22)\nfor i in range(2):\n    while robot.distance() <= 40:\n        pass\n    robot.drive(52)', wrong: ['robot.drive(126)', 'robot.drive(22)\nrobot.drive(104)', 'robot.drive(22)\nfor i in range(2):\n    while robot.distance() > 40:\n        pass\n    robot.drive(52)'],
    } as Level,
  },
  {
    id: 'door', robot: 'humanoid', who: 'Carer', from: 'The hall to the armchair',
    level: {
      id: 'relay-door', module: 8, title: 'Leg three: the last ten steps', sites: [F.relayHome], blocks: [...HANDS, 'speed'], maxTime: 90,
      brief: 'The box is on the hall table. Carry it round the sofa and set it on the small table beside the armchair, where the person can reach it.',
      checks: [{ k: 'placed', zone: 'side table', high: 18 }], stars: [nobump, { k: 'maxTime', s: 10 }],
      hints: ['The humanoid reaches about 14 cm ahead of itself.', 'It has to face the small table before it lets go, and a carried box makes it slower to turn.', 'Walk 22, pick up, turn right, walk 103, turn left, walk 14, let go.'],
      model: 'robot.drive(22)\nrobot.grab()\nrobot.turn(90)\nrobot.drive(103)\nrobot.turn(-90)\nrobot.drive(14)\nrobot.release()', wrong: ['robot.drive(5)\nrobot.grab()\nrobot.turn(90)\nrobot.drive(103)\nrobot.turn(-90)\nrobot.drive(14)\nrobot.release()', 'robot.drive(22)\nrobot.grab()\nrobot.turn(90)\nrobot.drive(103)\nrobot.turn(-90)\nrobot.release()', 'robot.drive(22)\nrobot.grab()\nrobot.turn(90)\nrobot.drive(103)\nrobot.turn(-90)\nrobot.drive(14)'],
    } as Level,
  },
]
export const legOf = (id: string) => LEGS.find((l) => l.id === id)
/** A leg somebody else wrote, as a code to paste. */
export const packLeg = (id: Leg['id'], py: string) => `${id}.${btoa(String.fromCharCode(...new TextEncoder().encode(py))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`
/** Opens a code and runs it: the time it really takes, or null when it does not deliver. The code is never trusted for its time. */
export function openLeg(code: string): { leg: Leg; py: string; time: number } | null {
  const m = /^(air|road|door)\.([\w-]{4,6000})$/.exec(code.trim()), leg = m && legOf(m[1])
  if (!m || !leg) return null
  try {
    const py = new TextDecoder().decode(Uint8Array.from(atob(m[2].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))), time = legTime(leg, py)
    return time === null ? null : { leg, py, time }
  } catch { return null }
}
/** Seconds for a leg, the slower of its days, or null. */
export function legTime(leg: Leg, py: string): number | null {
  try {
    const p = parsePython(py)
    if (!validProgram(p)) return null
    let t = 0
    for (const s of leg.level.sites) { const r = runAll(s, p, { maxTime: leg.level.maxTime, seed: 5 }, stopEarly(leg.level)); if (!judgeRun(r, leg.level).pass) return null; t = Math.max(t, r.t) }
    return Math.round(t * 10) / 10
  } catch { return null }
}
export const TEAM_LEVELS: Level[] = [...ROOMS.map(nightLevel), ...LEGS.map((l) => l.level)]

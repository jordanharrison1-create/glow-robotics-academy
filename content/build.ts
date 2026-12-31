// Build to a brief: choose parts for a job with a limit on weight and cost, then send it out. The sums are the real
// ones (friction, slope, stopping distance, energy), kept simple enough to work out on paper.

export type Part = { id: string; name: string; line: string; kg: number; eur: number }
export type Battery = Part & { wh: number }
export type Wheels = Part & { dry: number; wet: number; roll: number }
export type Motor = Part & { push: number }
export type Sensor = Part & { sees: number }
export const FRAME = { kg: 3, eur: 120 }
export const KIT = {
  battery: [{ id: 'small', name: 'Small battery', line: '8 watt hours', kg: 0.6, eur: 30, wh: 8 }, { id: 'medium', name: 'Medium battery', line: '20 watt hours', kg: 1.4, eur: 55, wh: 20 }, { id: 'large', name: 'Large battery', line: '45 watt hours', kg: 3, eur: 95, wh: 45 }] as Battery[],
  wheels: [{ id: 'smooth', name: 'Smooth wheels', line: 'Roll easily. Poor grip in the wet', kg: 0.4, eur: 20, dry: 0.7, wet: 0.18, roll: 0.02 }, { id: 'tread', name: 'Treaded wheels', line: 'Good grip, wet or dry', kg: 0.9, eur: 40, dry: 0.8, wet: 0.5, roll: 0.035 }, { id: 'tracks', name: 'Tracks', line: 'Grip anything. Use the most energy', kg: 2, eur: 90, dry: 0.9, wet: 0.75, roll: 0.08 }] as Wheels[],
  motor: [{ id: 'light', name: 'Light motors', line: 'Push with 15 newtons', kg: 0.5, eur: 35, push: 15 }, { id: 'strong', name: 'Strong motors', line: 'Push with 45 newtons', kg: 1.3, eur: 80, push: 45 }] as Motor[],
  sensor: [{ id: 'bump', name: 'Bumper only', line: 'Knows when it has already hit something', kg: 0.1, eur: 5, sees: 0 }, { id: 'sonar', name: 'Sound sensor', line: 'Sees 80 cm ahead', kg: 0.1, eur: 15, sees: 0.8 }, { id: 'lidar', name: 'Lidar', line: 'Sees 4 metres ahead', kg: 0.5, eur: 140, sees: 4 }] as Sensor[],
}
export type Slot = keyof typeof KIT
export type Build = Record<Slot, string>
export type Brief = { id: string; title: string; client: string; line: string; load: number; km: number; slope: number; wet: boolean; speed: number; people: boolean; kg: number; eur: number; hint: string }
export const BRIEFS: Brief[] = [
  { id: 'library', title: 'Books to the shelves', client: 'City library', line: 'A quiet, flat building full of people. It has to be light enough for one person to lift.', load: 4, km: 5, slope: 0, wet: false, speed: 1, people: true, kg: 6, eur: 250, hint: 'The floor is flat and dry. Which part are you paying for and not using?' },
  { id: 'hill', title: 'Lunch up the hill', client: 'A school on a slope', line: 'The kitchen is at the bottom and the classrooms are at the top. The path gets wet.', load: 6, km: 4, slope: 17, wet: true, speed: 1.2, people: true, kg: 9, eur: 355, hint: 'On a slope the motors lift part of the weight as well as rolling it along.' },
  { id: 'farm', title: 'Night feed', client: 'Dairy farm', line: 'Long lanes, deep mud, nobody about. It must not go flat half way down the lane.', load: 10, km: 7, slope: 6, wet: true, speed: 0.8, people: false, kg: 10, eur: 380, hint: 'Mud costs energy on every metre. Do you need the grip, or would less do?' },
  { id: 'port', title: 'Papers across the quay', client: 'Port office', line: 'Wide open and windy. It crosses the lorry lane quickly, in all weather, with people about.', load: 1, km: 9, slope: 2, wet: true, speed: 2.4, people: true, kg: 7, eur: 420, hint: 'Twice the speed takes four times the distance to stop. How far ahead must it see?' },
]
const G = 9.8, r1 = (n: number) => Math.round(n * 10) / 10
export const chosen = (b: Build) => ({ battery: KIT.battery.find((x) => x.id === b.battery)!, wheels: KIT.wheels.find((x) => x.id === b.wheels)!, motor: KIT.motor.find((x) => x.id === b.motor)!, sensor: KIT.sensor.find((x) => x.id === b.sensor)! })
export function weigh(b: Build) { const c = Object.values(chosen(b)); return { kg: r1(FRAME.kg + c.reduce((a, x) => a + x.kg, 0)), eur: FRAME.eur + c.reduce((a, x) => a + x.eur, 0) } }
export type Trip = { ok: boolean; end: 'heavy' | 'cost' | 'stuck' | 'slid' | 'hit' | 'flat' | 'done'; far: number; say: string; push: number; need: number; stop: number; range: number }
/** Sends it out. The first thing that goes wrong is the one that ends the trip. */
export function sendOut(b: Build, j: Brief): Trip {
  const c = chosen(b), w = weigh(b), m = w.kg + j.load, weight = m * G, slope = j.slope / 100, grip = j.wet ? c.wheels.wet : c.wheels.dry
  const need = r1(weight * (c.wheels.roll + slope)), push = r1(Math.min(c.motor.push, grip * weight)), stop = Math.round((j.speed ** 2 / (2 * grip * G) + j.speed * 0.2) * 100) / 100
  // Up one way and down the other: the slope costs half the trip. Half the battery's energy reaches the ground.
  const range = r1(c.battery.wh / ((weight * (c.wheels.roll + slope / 2) * 1000) / 3600 / 0.5 + 0.4)), base = { need, push, stop, range }
  if (w.kg > j.kg) return { ok: false, end: 'heavy', far: 0, say: `It weighs ${w.kg} kg and the limit is ${j.kg} kg. It never left the bench.`, ...base }
  if (w.eur > j.eur) return { ok: false, end: 'cost', far: 0, say: `It costs €${w.eur} and the client has €${j.eur}.`, ...base }
  if (push < need) return { ok: false, end: 'stuck', far: 0.3, say: c.motor.push < need ? `The slope needs ${need} newtons and the motors give ${c.motor.push}. It stopped on the hill.` : `The wheels slip. They can only grip ${push} newtons and it needs ${need}.`, ...base }
  if (j.people && c.sensor.sees < stop + 0.2) return { ok: false, end: c.sensor.sees ? 'slid' : 'hit', far: 0.55, say: c.sensor.sees ? `It needs ${stop} metres to stop and only sees ${c.sensor.sees} ahead. Somebody had to jump.` : 'A bumper only knows after it has touched somebody. The client sent it back.', ...base }
  if (range < j.km) return { ok: false, end: 'flat', far: Math.max(0.6, range / j.km), say: `It went flat after ${range} km of ${j.km}.`, ...base }
  return { ok: true, end: 'done', far: 1, say: `All ${j.km} km, with ${r1(range - j.km)} km to spare. ${j.kg - w.kg >= 0.05 ? `${r1(j.kg - w.kg)} kg under the limit and ` : ''}€${j.eur - w.eur} left over.`, ...base }
}
export const allBuilds = (): Build[] => KIT.battery.flatMap((a) => KIT.wheels.flatMap((w) => KIT.motor.flatMap((m) => KIT.sensor.map((s) => ({ battery: a.id, wheels: w.id, motor: m.id, sensor: s.id })))))
/** Three stars for the cheapest build that does the job, two for any other on the first or second try. */
export const buildStars = (b: Build, j: Brief, tries: number) => { const best = Math.min(...allBuilds().filter((x) => sendOut(x, j).ok).map((x) => weigh(x).eur)); return weigh(b).eur === best ? 3 : tries <= 2 ? 2 : 1 }

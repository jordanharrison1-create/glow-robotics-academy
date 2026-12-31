import { test } from 'node:test'
import assert from 'node:assert/strict'
import { courseFor, inCode, COURSES, DRIVE_LEVELS, modesFor, starsFor, todaysRun } from '../content/drive.ts'
import { JOBS } from '../content/jobs.ts'
import { LEVELS } from '../content/levels.ts'
import { raceOf } from '../content/race.ts'
import { missionLevel, SAMPLES } from '../content/studio.ts'
import { ROBOTS } from '../content/robots.ts'
import { cleanRules, COPILOT, assist, type Rule } from '../engine/copilot.ts'
import { Drive, EMPTY, PENALTY, PERSON, markAt, near, tape, toCode } from '../engine/drive.ts'
import { parsePython } from '../engine/python.ts'
import { cleanProgress, emptyProgress, mergeProgress } from '../engine/progress.ts'
import { FEEL, HANDS_OFF, POWER, runAll, Sim, BODY, type Stick } from '../engine/sim.ts'
import { hands, pilot, rival } from '../engine/pilot.ts'

test('there is one course for every robot', () => assert.deepEqual(COURSES.map((c) => c.kind).sort(), ROBOTS.map((r) => r.kind).sort()))
for (const c of COURSES) {
  test(`${c.name}: a careful driver finishes, and gold is hard but possible`, () => {
    const d = pilot(c)
    assert.equal(d.over, 'done', `gate ${d.next} at ${d.sim.x.toFixed(0)},${d.sim.y.toFixed(0)}`)
    if (process.env.V) console.log(c.name, d.time.toFixed(1), d.bumps, c.times)
    assert.ok(d.time <= c.times[0] * 1.02, `${d.time} against gold ${c.times[0]}`)
    assert.ok(d.time > c.times[0] * 0.55, `gold is too easy: ${d.time} against ${c.times[0]}`)
    assert.ok(c.times[0] < c.times[1] && c.times[1] < c.times[2] && c.times[2] < c.max)
    assert.equal(starsFor(c, c.times[2] + 5), 1)
  })
  if (c.level) test(`${c.name}: the drive becomes a program`, () => {
    const d = pilot(c), k = toCode(inCode(c), d.sim.trace, d.sim.events)!
    assert.ok(k.lines > 3 && k.lines < 60, `${k.lines} lines`)
    // People step out at a different moment each time, so a copy of the moves is only a draft there
    if (c.kind !== 'courier') assert.ok(k.clean, k.py)
    else assert.ok(k.part > 0.4)
  })
}
test('driving gives the same result every time, and lets go cleanly', () => {
  const run = () => { const d = new Drive(COURSES[0]); for (let i = 0; i < 100; i++) d.step({ ...HANDS_OFF, go: 1, turn: i > 60 ? 0.4 : 0 }); return d }
  const a = run(), b = run()
  assert.deepEqual([a.sim.x, a.sim.y, a.sim.h], [b.sim.x, b.sim.y, b.sim.h])
  assert.ok(Math.abs(a.sim.v) > 40)
  for (let i = 0; i < 200; i++) a.step(HANDS_OFF)
  assert.ok(Math.abs(a.sim.v) < 0.5)
})
test('no robot goes faster than it should, or through a wall', () => {
  for (const c of COURSES.filter((x) => x.kind !== 'arm')) {
    const s = new Sim(c.site, EMPTY, { maxTime: 60 })
    s.stick = { ...HANDS_OFF, go: 1 }
    for (let i = 0; i < 500 && s.status === 'running'; i++) { s.step(); assert.ok(Math.abs(s.v) <= FEEL[c.kind].top + 1, c.kind) }
    assert.ok(s.x > 0 && s.y > 0 && s.x < c.site.w && s.y < c.site.h, `${c.kind} ${s.x},${s.y}`)
  }
})
test('a half-finished drive still turns into something', () => {
  const c = COURSES[0], d = new Drive(c)
  for (let i = 0; i < 60; i++) d.step({ ...HANDS_OFF, go: 1 })
  assert.equal(toCode(c, d.sim.trace, d.sim.events)!.clean, false)
})
test('best times are kept when two copies meet', () => {
  const a = { ...emptyProgress(), drives: { rover: 30, dog: 20 } }, b = { ...emptyProgress(), drives: { rover: 25 } }
  assert.deepEqual(mergeProgress(a, b).drives, { rover: 25, dog: 20 })
  assert.deepEqual(cleanProgress({ drives: { rover: 'x', dog: 12.5 } }).drives.dog, 12.5)
})
test('course programs link back to their courses', () => { for (const l of DRIVE_LEVELS) assert.ok(COURSES.some((c) => c.level === l.id)) })

for (const c of COURSES.flatMap((x) => modesFor(x.kind).map((m) => courseFor(`${x.kind}:${m}`)!))) test(`${c.key}: can be finished inside silver`, () => {
  const d = pilot(c)
  if (process.env.V) console.log(c.key, d.over, d.time.toFixed(1), d.bumps, c.times)
  assert.equal(d.over, 'done', `gate ${d.next} at ${d.sim.x.toFixed(0)},${d.sim.y.toFixed(0)}`)
  assert.ok(d.time <= c.times[1], `${d.time} against ${c.times}`)
})
test('every cell can be reached, and none is on the quickest line', () => {
  for (const c of COURSES) {
    const d = pilot(c), s = c.site, G = 2, r = BODY[c.kind].r + 1, free = (x: number, y: number) => x > r && y > r && x < s.w - r && y < s.h - r && !s.obstacles.some((o) => !o.move && !(c.kind === 'dog' && (o.kind === 'step' || o.kind === 'pipe')) && !(c.kind === 'drone' && o.tall < 60) && x > o.x - r && x < o.x + o.w + r && y > o.y - r && y < o.y + o.h + r)
    const seen = new Set<string>(), q = [[Math.floor(s.start.x / G), Math.floor(s.start.y / G)]]
    while (q.length) { const [i, j] = q.pop()!, k = `${i},${j}`; if (seen.has(k) || !free(i * G, j * G)) continue; seen.add(k); q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]) }
    assert.ok(c.cells!.length >= 3)
    c.cells!.forEach((p, i) => {
      if (c.kind === 'arm') assert.ok(Math.hypot(p.x - s.start.x, p.y - s.start.y) < 90, `${c.kind} ${i}`)
      else assert.ok([...seen].some((k) => { const [a, b] = k.split(',').map(Number); return Math.hypot(a * G - p.x, b * G - p.y) < 10 }), `${c.kind} cell ${i}`)
    })
    if (c.gates.length) assert.ok(d.got.size < c.cells!.length, `${c.kind} picks up ${d.got.size} without trying`)
  }
})
test('the battery: braking charges it, the ability empties it, and it is quicker', () => {
  const run = (s: Partial<Stick>, n: number, d = new Drive(courseFor('rover')!)) => { for (let i = 0; i < n; i++) d.step({ ...HANDS_OFF, ...s }); return d }
  const slow = run({ go: 1 }, 40), quick = run({ go: 1, boost: true }, 40)
  assert.ok(quick.sim.v > slow.sim.v + 8)
  assert.ok(quick.sim.charge < slow.sim.charge)
  const before = slow.sim.charge
  run({ go: 0 }, 40, slow)
  assert.ok(slow.sim.charge > before + 0.1)
  const flat = run({ go: 1, boost: true }, 200)
  assert.ok(Math.abs(flat.sim.v) <= FEEL.rover.top * POWER.rover.top + 1)
})
test('the handbrake lets go of the road, and rain does too', () => {
  const side = (key: string, s: Partial<Stick>) => { const d = new Drive({ ...courseFor(key)!, site: { ...courseFor(key)!.site, obstacles: [] } }); let k = 0; for (let i = 0; i < 90; i++) { d.step({ ...HANDS_OFF, go: 1, turn: i > 50 ? 1 : 0, ...(i > 50 ? s : {}) }); k = Math.max(k, d.sim.sideways) } return k }
  assert.ok(side('rover', { slide: true }) > side('rover', {}) * 1.8)
  assert.ok(side('rover:rain', {}) > side('rover', {}) * 1.3)
})
test('the bell makes people near by wait', () => {
  const at = (bell: boolean) => { const d = new Drive(courseFor('courier')!); d.sim.x = 80; d.sim.y = 70; for (let i = 0; i < 170; i++) d.step({ ...HANDS_OFF, bell: bell && i === 90 }); return d.sim.solids.filter((o) => o.move).map((o) => o.y) }
  const a = at(false), b = at(true)
  assert.ok(Math.abs(a[0] - b[0]) > 5, `${a} ${b}`)
})
test('co-pilot rules take over what they say they do', () => {
  const drone = courseFor('drone')!, d = new Drive(drone), h = hands(drone, d)
  // The driver never touches the height
  while (!d.over) { const k = h(); if (!k) break; d.step(assist(COPILOT.drone!.try, d, { ...k, lift: 0 }).stick) }
  assert.equal(d.over, 'done')
  const dog = courseFor('dog')!, g = new Drive(dog), hg = hands(dog, g)
  while (!g.over) { const k = hg(); if (!k) break; g.step(assist(COPILOT.dog!.try, g, { ...k, stance: 'walk' }).stick) }
  assert.equal(g.over, 'done')
  const r = new Drive(courseFor('rover')!), back = assist([{ when: 'distance', op: '<', n: 120, then: 'stop' }], r, { ...HANDS_OFF, go: -1 })
  assert.equal(back.stick.go, -1)
  assert.deepEqual(cleanRules([{ when: 'ring', op: '>', n: 1, then: 'up' }, { when: 'distance', op: '<', n: 9999, then: 'stop' }, 4], 'rover'), [{ when: 'distance', op: '<', n: 120, then: 'stop' }])
})
test('a rival finishes exactly when it says', () => {
  for (const c of COURSES) { const r = rival(c, c.times[0])!; assert.ok(Math.abs(r.trace[r.trace.length - 1][0] - c.times[0]) < 0.3); if (c.gates.length) assert.equal(r.splits.length, c.gates.length) }
})
test('there is a run for every day, and the next day is different', () => { assert.notEqual(todaysRun('2027-01-11').key, todaysRun('2027-01-12').key); assert.ok(near({ x: 1, y: 1 }, { x: 2, y: 2, z: 0 })) })

test('missions with one site can be raced by hand against their program', () => {
  const all = [...LEVELS, ...JOBS, ...SAMPLES.map((m) => missionLevel(m))], got = all.flatMap((l) => { const r = raceOf(l, l.model, { key: `race:${l.id}`, name: 'Program', back: '' }); return r ? [r] : [] })
  assert.ok(got.length >= 45, `${got.length} races`)
  for (const r of got) {
    assert.ok(r.against.run.time > 1 && r.times[0] < r.times[1] && r.times[1] < r.times[2], r.name)
    assert.equal(r.against.run.splits.length, r.gates.length, r.name)
    assert.equal(new Drive(r).over, null, r.name)
  }
  // Open ground, so the careful driver can show that gold is within reach
  for (const id of ['m0-first', 'm3-long', 'm4-block', 'm8-stack', 'f-dog-stairs', 'f-home-tidy']) { const r = got.find((x) => x.key === `race:${id}`)!, d = pilot(r); assert.equal(d.over, 'done', id); assert.ok(d.time <= r.times[1], `${id}: ${d.time} against ${r.times[1]}`) }
})

test('scouting never ends by itself, and its tape measures the way a program is written', () => {
  const site = LEVELS.find((l) => l.id === 'm0-bay4')!.sites[0], d = new Drive({ site, gates: [], max: 3600, free: true })
  for (let i = 0; i < 100; i++) d.step(HANDS_OFF)
  assert.equal(d.over, null)
  const at = { x: 50, y: 90, z: 0, h: 0, reach: 0 }
  assert.deepEqual(tape('rover', at, { ...at, y: 40, h: 0 }), { turn: 0, cm: 50, up: 0 })
  assert.deepEqual(tape('rover', at, { ...at, h: 90 }), { turn: 90, cm: 0, up: 0 })
  const mark = markAt('rover', at, { ...at, x: 90, h: 92 })
  assert.deepEqual([mark.x, mark.h], [90, 90])
  assert.deepEqual(tape('arm', at, { ...at, h: 45, reach: 20, z: 12 }), { turn: 45, cm: 20, up: 12 })
})

const ride = (key: string, rules: Rule[], crowd = 0, rash = true) => { const c = courseFor(key)!, d = new Drive(c, crowd), h = hands(c, d, 1, rash); while (!d.over) { const k = h(); if (!k) break; d.step(assist(rules, d, k).stick) } return d }
test('a program can beat the hands it came from', () => {
  for (const l of DRIVE_LEVELS) {
    const c = COURSES.find((x) => x.level === l.id)!, s = runAll(l.sites[0], parsePython(l.model), { maxTime: l.maxTime })
    assert.ok(s.t < c.times[1], `${l.id}: ${s.t} against silver ${c.times[1]}`)
  }
})
test('the suggested rules help somebody who never brakes', () => {
  for (const key of ['rover', 'rover:rain']) { const a = ride(key, []), b = ride(key, COPILOT.rover!.try); assert.ok(b.over === 'done' && b.bumps < a.bumps && b.time < a.time, `${key} ${a.time} ${b.time}`) }
  const all = (r: Rule[]) => Array.from({ length: 40 }, (_, i) => ride('courier', r, i + 1)), a = all([]), b = all(COPILOT.courier!.try), hit = (x: Drive[]) => x.reduce((n, d) => n + d.people, 0)
  assert.ok(b.every((d) => d.over === 'done'), 'a rule must never trap the robot')
  assert.ok(hit(b) < hit(a) * 0.7, `${hit(a)} people hit without, ${hit(b)} with`)
})
test('the street is different every time, and the same number gives the same street', () => {
  const at = (n: number) => new Drive(courseFor('courier')!, n).sim.solids.map((o) => o.y).join()
  assert.equal(at(7), at(7))
  assert.notEqual(at(7), at(8))
  const d = Array.from({ length: 40 }, (_, i) => ride('courier', [], i + 1)).find((x) => x.people)!
  assert.equal(d.fine, d.bumps * PENALTY + d.people * (PERSON - PENALTY))
})
test('puddles take the grip away, and only in the rain', () => {
  assert.ok(courseFor('rover:rain')!.site.puddles!.length > 3 && !courseFor('rover')!.site.puddles)
  assert.equal(courseFor('practice')!.gates.length, 5)
})

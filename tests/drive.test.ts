import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COURSES, DRIVE_LEVELS, starsFor } from '../content/drive.ts'
import { ROBOTS } from '../content/robots.ts'
import { Drive, EMPTY, toCode } from '../engine/drive.ts'
import { cleanProgress, emptyProgress, mergeProgress } from '../engine/progress.ts'
import { FEEL, HANDS_OFF, Sim } from '../engine/sim.ts'
import { pilot } from './pilot.ts'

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
    const d = pilot(c), k = toCode(c, d.sim.trace, d.sim.events)!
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

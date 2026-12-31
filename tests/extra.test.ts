import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COURSES, courseFor, itemsFor, nextOn, spareFor } from '../content/course.ts'
import { cupLink, decide, draw, entryOf, match, readShow, table } from '../content/cup.ts'
import { askKey, EXTRAS, ROUTES } from '../content/extra.ts'
import { evidence } from '../content/folder.ts'
import { ROOMS, ruleLevel, SPEEDS, tryRule } from '../content/hearing.ts'
import { byExample, byRules, KNOWN, right, STRANGE } from '../content/learn.ts'
import { brainCode, FOES, playOut, SHELF } from '../engine/arena.ts'
import { emptyProgress } from '../engine/progress.ts'
import { starsFor } from '../server/check.ts'

test('every extra class can be planned, done and recorded', () => {
  assert.equal(new Set(EXTRAS.map((x) => x.id)).size, EXTRAS.length)
  for (const x of EXTRAS) {
    assert.ok(x.plan.length >= 2 && x.listen.length && x.steps.length >= 3 && x.asks.length && x.dims.length, x.id)
    if (x.id === 'hearing') { const n = x.plan.reduce((a, [m]) => a + +m, 0); assert.equal(n, 80, 'a double class') }
    else if (x.plan.every(([m]) => /^\d+$/.test(m)) && x.time === 'One class') assert.equal(x.plan.reduce((a, [m]) => a + +m, 0), 40, x.id)
  }
  const p = emptyProgress(), x = EXTRAS.find((e) => e.id === 'client')!
  p.done['x:client'] = { t: 5 }; p.folder[askKey(x, x.asks[3])] = { text: 'We changed the gate because the farmer needs it shut.', t: 5 }
  assert.match(evidence(p).find((e) => e.key === 'x.client')!.line, /needs it shut/)
})
test('a route starts empty and fills', () => {
  const p = emptyProgress()
  for (const r of ROUTES) for (const s of r.steps) assert.equal(s.done(p), false)
  p.done['inq:corridor'] = { t: 1 }
  assert.ok(ROUTES[1].steps[0].done(p))
})
test('each course length has a date for every class', () => {
  assert.deepEqual(COURSES.map((c) => itemsFor(c.id).length), [6, 12, 25])
  for (const c of COURSES) { const l = courseFor({ start: '2026-09-07', days: [1], course: c.id }); assert.ok(l.every((x) => x.slot)); assert.equal(new Set(l.map((x) => x.key)).size, l.length) }
  assert.deepEqual(spareFor('twelve').map((m) => m.id), ['m1', 'm9'])
  assert.equal(nextOn(courseFor({ start: '2026-09-07', days: [1] }), '2026-09-15')!.n, 2)
})
test('the rule from the hearing can always be programmed, and wrong answers fail', () => {
  for (const speed of SPEEDS) for (const room of ROOMS) { const l = ruleLevel({ speed, room }); assert.equal(starsFor(l, l.model), 3, `${speed} ${room}`); for (const w of l.wrong) assert.equal(starsFor(l, w), 0, w) }
  assert.ok(tryRule({ speed: 45, room: 10 }, true).hit && !tryRule({ speed: 45, room: 10 }, false).hit, 'rain is what makes it dangerous')
})
test('the learner copies, and both sorters are fooled by something', () => {
  assert.equal(byExample(KNOWN[0], []), null)
  assert.ok(STRANGE.some((x) => !right(x, byExample(x, KNOWN)!.say)))
  assert.ok(STRANGE.filter((x) => !right(x, byRules(x, [{ on: 'yellow', op: '>', n: 5, then: 'banana' }], 'apple').say)).length >= 3)
})
test('the class cup: fair draw, a winner, and a match that replays the same', () => {
  for (let n = 2; n < 31; n++) { const g = draw(n).flat(), seen = new Set(g.map(([a, b]) => [a, b].sort((x, y) => x - y).join())); assert.equal(seen.size, g.length, `${n}: nobody meets twice`); for (let i = 0; i < n; i++) { const k = g.filter((x) => x.includes(i)).length; assert.ok(k >= Math.min(3, n - 1) && k <= 4, `${n} ${i} ${k}`) } }
  const l = [...FOES.sumo, ...SHELF.sumo].map((f, i) => entryOf('sumo', `${i}`, `T.${i}`, brainCode('sumo', f.kind, f.brain))!)
  const g = match('sumo', l, 0, 3, 77), r = readShow(cupLink('sumo', g, l).slice('#arena-'.length))!, m = playOut('sumo', r.a, r.b, r.seed)
  assert.deepEqual([...m.score], g.score)
  assert.ok(decide('sumo', l, 1, 1, 5).won >= 0)
  assert.equal(table(l.length, [g]).reduce((a, x) => a + x.played, 0), 2)
  assert.equal(entryOf('football', 'x', 'x', l[0].code), null)
})

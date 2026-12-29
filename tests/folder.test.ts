import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DIMS, evidence, fullWeeks, goals, moments, parts, partsDone, practice, QUESTIONS, suggested } from '../content/folder.ts'
import { openSnap, packSnap, snapOf, TALK, talkFor } from '../content/family.ts'
import { MODULES, stageKey } from '../content/modules.ts'
import { TY_DIMENSIONS } from '../content/curriculum.ts'
import { cleanProgress, emptyProgress, mergeProgress } from '../engine/progress.ts'

const full = () => {
  const p = emptyProgress()
  for (const m of MODULES) m.stages.forEach((s, i) => { p.done[stageKey(m, i)] = { t: 1000 + m.n * 100 + i, stars: 2 }; if (s.k === 'level') p.tries[s.id] = 5 })
  p.plan = { team: 'T', user: 'A neighbour', need: 'x', job: '', steps: '', sensors: [], test: '', site: '', zone: '', t: 1 }
  p.drives.rover = 31.4; p.done['drive:rover'] = { t: 5000, stars: 2 }
  p.proof.lane = 88; p.done['ground:lane'] = { t: 5001, stars: 2 }
  return p
}
test('the four areas use the official names', () => assert.deepEqual(DIMS.map((d) => d.name).sort(), [...TY_DIMENSIONS].sort()))
test('nothing is claimed for a student who has done nothing', () => {
  const p = emptyProgress()
  assert.deepEqual(evidence(p), [])
  assert.equal(partsDone(p), 0)
  assert.deepEqual(suggested(p), [])
})
test('a finished course gives evidence in every area, once each, in date order', () => {
  const e = evidence(full())
  for (const d of DIMS) assert.ok(e.some((x) => x.dims.includes(d.id)), d.name)
  assert.equal(new Set(e.map((x) => x.key)).size, e.length)
  assert.deepEqual(e.map((x) => x.t), e.map((x) => x.t).sort((a, b) => a - b))
  assert.match(e.find((x) => x.key === 'drive.rover')!.line, /31\.4 seconds, silver/)
  for (const x of e) { assert.ok(!/undefined|NaN/.test(x.title + x.line), x.title); assert.ok(`pick:${x.key}`.length <= 80) }
  for (const q of QUESTIONS) if (q.id !== 'goal') assert.ok(e.some(q.from), q.id)
})
test('folder entries survive a save, and a deleted one stays deleted on every device', () => {
  const a = full(), b = full()
  a.folder['goal:10'] = { text: 'Try five times', a: 'growth', t: 10 }
  a.folder['pick:drive.rover'] = { text: 'It took me nine goes', a: '1', t: 11 }
  assert.deepEqual(cleanProgress(JSON.parse(JSON.stringify(a))).folder, a.folder)
  b.folder['goal:10'] = { text: '', t: 20 }
  for (const m of [mergeProgress(a, b), mergeProgress(b, a)]) { assert.equal(goals(m).length, 0); assert.equal(moments(m).length, 1) }
})
test('every part of the folder can be finished', () => {
  const p = full(), long = 'word '.repeat(40), t = 1
  p.folder = { 'goal:1': { text: 'A goal', a: 'civic', t }, 'review:1': { text: long, a: 'part', t }, overall: { text: long, t } }
  for (const d of DIMS) p.folder[`dim:${d.id}`] = { text: long, t }
  for (const e of evidence(p).slice(0, 3)) p.folder[`pick:${e.key}`] = { text: long, a: '1', t }
  for (const q of QUESTIONS.slice(0, 5)) p.folder[`ans:${q.id}`] = { text: long, t }
  assert.equal(partsDone(p), parts(p).length)
})
test('practice weeks count only with an hour or more, Monday to Sunday', () => {
  const p = emptyProgress()
  p.folder = { 'log:2027-01-11.1': { text: 'a', a: '30', t: 1 }, 'log:2027-01-17.2': { text: 'b', a: '30', t: 1 }, 'log:2027-01-18.3': { text: 'c', a: '45', t: 1 } }
  assert.equal(practice(p).length, 3)
  assert.equal(fullWeeks(practice(p)), 1)
})
test('a page for home opens as it was made, and shows only what was chosen', () => {
  const p = full()
  p.folder['goal:10'] = { text: 'Ná stad 🚀', a: 'growth', t: 10 }
  const all = snapOf(p, 'Aoife', { moments: true, goals: true, drives: true }, '2027-01-11')
  assert.deepEqual(openSnap(packSnap(all)), all)
  assert.ok(packSnap(all).length < 2000)
  const none = snapOf(p, 'Aoife', { moments: false, goals: false, drives: false }, '2027-01-11')
  assert.deepEqual([none.moments, none.goals, none.drives], [[], [], []])
})
test('a broken or invented link is refused or cut down to size', () => {
  for (const x of ['', 'x', 'not-a-real-code', '%%%%%%%%%%%%', 'A'.repeat(9000), Buffer.from('[1,"a",[0],"r","bad"]').toString('base64url')]) assert.equal(openSnap(x), null)
  const s = openSnap(Buffer.from(JSON.stringify([1, 'n'.repeat(500), [0, 99, 'x'], {}, '2027-01-11', [['t'.repeat(900), 5]], [['g', 'hacked']], [['rover', -1], ['tank', 5], ['rover', 20]]])).toString('base64url'))!
  assert.equal(s.name.length, 30); assert.deepEqual(s.done, ['m0']); assert.equal(s.moments[0].title.length, 90); assert.equal(s.goals[0].how, ''); assert.deepEqual(s.drives, [{ kind: 'rover', time: 20 }])
})
test('there is a question for home for every module', () => { for (const m of MODULES) assert.ok(TALK[m.id]?.ask && TALK[m.id].listen); assert.equal(talkFor([]).length, 3); assert.equal(talkFor(['m0', 'm5'])[0].id, 'm5') })

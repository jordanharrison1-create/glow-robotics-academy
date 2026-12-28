import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cleanMission, decodeMission, encodeMission, missionId, PLACES, problem, SAMPLES, solved, blankMission } from '../content/studio.ts'

test('sample missions are sound, solved and survive the trip through a link', () => {
  for (const m of SAMPLES) {
    assert.equal(problem(m), '', m.title)
    assert.ok(solved(m), m.title)
    const code = encodeMission(m)
    assert.match(code, /^[\w-]+$/)
    assert.ok(code.length < 1200)
    const back = decodeMission(`https://example.ie/#play-${code}`)!
    assert.equal(missionId(back), missionId(m))
    assert.ok(solved(back))
  }
})
test('an unsolved or changed mission does not count as solved', () => {
  const m = SAMPLES[0]
  assert.ok(!solved({ ...m, proof: '' }))
  assert.ok(!solved({ ...m, proof: 'robot.drive(10)' }))
  assert.ok(!solved({ ...m, proof: 'this is not python' }))
  assert.ok(!solved({ ...m, items: [{ k: 'stop', x: 10, y: 14 }] }))
  for (const p of PLACES) assert.equal(problem(blankMission(p)), '')
})
test('rubbish in a link is refused or cleaned', () => {
  for (const s of ['', 'abc', '%%%', btoa('[]'), btoa('[2,3]')]) assert.equal(decodeMission(s), null)
  const c = cleanMission({ v: 1, title: 'x'.repeat(99), brief: 'see http://bad.example/a and me@x.ie <b>', items: [{ k: 'nope' }, { k: 'stop', x: 1e9, y: -4 }, ...Array.from({ length: 99 }, () => ({ k: 'stop', x: 1, y: 1 }))], start: null })!
  assert.equal(c.title.length, 40)
  assert.ok(!/http|@|</.test(c.brief))
  assert.ok(c.items.length <= 5)
})

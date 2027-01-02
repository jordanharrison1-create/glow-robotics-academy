import test from 'node:test'
import assert from 'node:assert/strict'
import { addWeeks, crewCount, finished, mix } from '../content/crews.ts'
import { around, leagueMission, places, type Run } from '../content/daily.ts'
import { COURSES } from '../content/drive.ts'
import { codeChoices, drove, ghostOf, missionOf, needs, OPENINGS, packSticks, piloted, readSticks, score, settle, tidy, validGames, validSpec } from '../content/matches.ts'
import { coreOf, MODULES } from '../content/modules.ts'
import { brainCode, FOES, STARTER } from '../engine/arena.ts'
import { atan2Deg, cos, exp, hypot, sin } from '../engine/maths.ts'
import { parsePython } from '../engine/python.ts'
import { emptyProgress } from '../engine/progress.ts'
import { allStmts } from '../engine/program.ts'

test('our own sums agree with the ones in the browser', () => {
  for (let i = 0; i < 4000; i++) {
    const x = Math.sin(i) * 300, y = Math.cos(i * 1.7) * 300
    assert.ok(Math.abs(atan2Deg(y, x) - (Math.atan2(y, x) * 180) / Math.PI) < 1e-9); assert.ok(Math.abs(hypot(x, y) - Math.hypot(x, y)) < 1e-9)
    assert.ok(Math.abs(sin(x) - Math.sin(x)) < 1e-8 && Math.abs(cos(x) - Math.cos(x)) < 1e-8); assert.ok(Math.abs(exp(x / 100) / Math.exp(x / 100) - 1) < 1e-12)
  }
  assert.equal(atan2Deg(0, 0), 0); assert.equal(atan2Deg(0, -1), 180); assert.equal(atan2Deg(1, 0), 90)
})
test('a recorded drive comes back to the hundredth of a second, on every course', () => {
  for (const c of COURSES) {
    const spec = `drive:${c.kind}`, s = piloted(spec, 77, 0)
    assert.ok(s, c.kind)
    const a = score(spec, 77, 0, { sticks: s }), b = score(spec, 77, 0, { sticks: packSticks(readSticks(s!, 99999)!) })
    assert.ok(a?.time && a.time > 3, c.kind); assert.deepEqual(a, b); assert.ok(s!.length < 200_000, `${c.kind} ${s!.length}`)
    assert.equal(ghostOf(spec, 77, 0, s!)!.splits.length, c.gates.length)
  }
})
test('a drive that stops early, or is nonsense, is not a run', () => {
  const s = piloted('drive:rover', 5, 0)!
  assert.equal(score('drive:rover', 5, 0, { sticks: s.slice(0, s.lastIndexOf(';', s.length / 2)) }), null)
  for (const sticks of ['', 'x', '900,0,0,0', '100,0,0,0x99999', '1,2,3', 7, null]) assert.equal(score('drive:rover', 5, 0, { sticks }), null)
  assert.equal(drove('drive:tank', 5, 0, s), null)
  assert.equal(tidy({ go: 7, turn: NaN, lift: -0.337, act: false, stance: 'walk' }).go, 1)
})
test('what can be played, and what it needs', () => {
  for (const s of ['drive:rover', 'drive:rover:rain', 'drive:drone:wind', 'sumo', 'football']) assert.ok(validSpec(s), s)
  for (const s of ['drive:practice', 'drive:drone:rain', 'code:2027-01-04', 'code:2024-01-02', 'chess', '', 4]) assert.ok(!validSpec(s), String(s))
  assert.deepEqual(needs(['drive:rover']), ['rover']); assert.deepEqual(needs(['drive:mower:rain']), ['robots', 'weather']); assert.deepEqual(needs(['sumo', 'sumo', 'sumo']), ['sumo', 'series'])
  assert.ok(validGames(['drive:rover', 'drive:dog', 'drive:arm'])); assert.ok(!validGames(['drive:rover', 'drive:rover', 'drive:dog'])); assert.ok(!validGames(['drive:rover', 'sumo', 'football'])); assert.ok(!validGames(['sumo', 'sumo']))
  OPENINGS.forEach((o, i) => assert.equal(o.m, MODULES[i].id))
})
test('code races: every choice can be done, and two of the three need only driving and turning', () => {
  for (const seed of [1, 50, 999, 123456]) {
    const l = codeChoices(seed)
    assert.ok(validGames(l))
    l.forEach((s, i) => {
      const m = missionOf(s)!, program = parsePython(m.model), r = score(s, seed, 0, { program })
      assert.ok(r?.time, m.title); assert.equal(score(s, seed, 0, { program: parsePython('robot.drive(1)') }), null)
      if (i < 2) assert.ok(allStmts(program).every((x) => ['drive', 'turn', 'repeat'].includes(x.t)), `${m.title} ${allStmts(program).map((x) => x.t)}`)
    })
    assert.ok(l.every((s) => s.slice(5) < '2026') && leagueMission(l[0].slice(5)))
  }
})
test('a match has the same result whenever it is settled, and a level one is level', () => {
  const a = { brain: brainCode('sumo', 'dog', FOES.sumo[3].brain) }, b = { brain: brainCode('sumo', 'rover', STARTER.sumo) }
  assert.deepEqual(settle('sumo', 9, 1, a, b, {}, {}), settle('sumo', 9, 1, a, b, {}, {})); assert.equal(score('football', 9, 0, a), null)
  const t = (x: number, y: number, p = 4, q = 4) => settle('code:2024-01-01', 1, 0, { brain: '' }, { brain: '' }, { time: x, blocks: p }, { time: y, blocks: q }).won
  assert.deepEqual([t(5, 6), t(6, 5), t(5, 5), t(5, 5, 4, 3)], [0, 1, -1, 1])
})
test('crews are threes and fours, and a new mix parts people', () => {
  for (let n = 6; n <= 32; n++) { const c = mix(Array.from({ length: n }, (_, i) => `s${i}`), [], n); assert.equal(c.flat().length, n); assert.equal(new Set(c.flat()).size, n); assert.ok(c.every((x) => x.length >= (n < 9 ? 2 : 3) && x.length <= 4), `${n}: ${c.map((x) => x.length)}`) }
  const ids = Array.from({ length: 16 }, (_, i) => `s${i}`), a = mix(ids, [], 3), b = mix(ids, a, 4), same = b.reduce((s, c) => s + c.reduce((q, x, i) => q + c.slice(i + 1).filter((y) => a.some((d) => d.includes(x) && d.includes(y))).length, 0), 0)
  assert.ok(same <= 4, String(same)); assert.equal(crewCount(2), 1); assert.equal(addWeeks('2026-12-28', 1), '2027-01-04')
})
test('a module counts in the week its last class step was done', () => {
  const p = emptyProgress(), t = Date.parse('2026-12-02T10:00:00Z')
  coreOf(MODULES[1]).forEach((s, i) => { p.done[s.key!] = { t: i ? t : t - 9 * 864e5 } })
  assert.ok(finished(p, (x) => x > t - 864e5)); assert.ok(!finished(p, (x) => x < t - 864e5)); assert.ok(!finished(emptyProgress(), () => true))
})
test('the board shows a student the top three and the people beside them, and never who is last', () => {
  const runs: Run[] = Array.from({ length: 12 }, (_, i) => ({ id: `r${i}`, who: `s${i}`, name: `N${i}`, time: 10 + i, blocks: 20 - i, bumps: i % 2 }))
  const l = places(runs, 'time')
  assert.deepEqual(around(l, 's7').map((r) => r.rank), [1, 2, 3, 7, 8, 9]); assert.deepEqual(around(l, 's0').map((r) => r.rank), [1, 2, 3]); assert.deepEqual(around(l, 'nobody').map((r) => r.rank), [1, 2, 3])
  assert.equal(places(runs, 'blocks')[0].who, 's11'); assert.ok(places(runs, 'clean').every((r) => !r.bumps))
  const b = places(runs, 'better', runs.map((r, i) => ({ who: r.who, time: r.time + (i === 9 ? 19 : i === 2 ? 1 : 0) })))
  assert.deepEqual(b.map((r) => [r.who, r.cut]), [['s9', 50], ['s2', 8]])
})

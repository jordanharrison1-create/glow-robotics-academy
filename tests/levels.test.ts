import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LEVELS, programOf, type Level } from '../content/levels.ts'
import { DRIVE_LEVELS } from '../content/drive.ts'
import { mixedLines, PY_LEVELS } from '../content/pypath.ts'
import { JOBS } from '../content/jobs.ts'
import { checkLabel, judgeRun, runCheck, stopEarly } from '../engine/judge.ts'
import { runAll } from '../engine/sim.ts'

export function mark(l: Level, src: string) {
  const runs = l.sites.map((site) => runAll(site, programOf(src), { maxTime: l.maxTime }, stopEarly(l)))
  const bad = runs.map((s) => judgeRun(s, l)).find((v) => !v.pass)
  return { runs, verdict: bad ?? judgeRun(runs[0], l), pass: !bad }
}

for (const l of [...LEVELS, ...JOBS, ...PY_LEVELS, ...DRIVE_LEVELS]) {
  test(`${l.id}: the model answer passes`, () => {
    const { runs, verdict, pass } = mark(l, l.model)
    const info = runs.map((s) => `${s.status} t=${s.t.toFixed(1)} (${s.x.toFixed(0)},${s.y.toFixed(0)}) cover=${s.coverage.toFixed(0)}`).join(' | ')
    assert.ok(pass, `${verdict.headline}: ${verdict.detail} [${info}]`)
    const stars = l.stars.map((c) => runs.every((s) => runCheck(c, s, l).ok))
    if (process.env.V) console.log(l.id, info, stars, l.stars.map(checkLabel))
    assert.ok(stars[0] || stars[1], 'the model answer should earn at least one extra star')
  })
  test(`${l.id}: three common wrong answers fail with useful feedback`, () => {
    for (const w of l.wrong) {
      const { verdict, pass } = mark(l, w)
      if (process.env.V) console.log('   ', w.split('\n')[0], '=>', verdict.headline, '|', verdict.detail)
      assert.ok(!pass, `should fail:\n${w}`)
      assert.ok(verdict.detail.length > 15, 'feedback says what happened')
    }
  })
  test(`${l.id}: starter programs load and don't already pass`, () => {
    for (const s of [l.start, l.easier]) if (s) assert.ok(!mark(l, s).pass, s)
  })
}

test('Python path: lines to arrange are mixed up, include the extras and are all readable', () => {
  for (const l of PY_LEVELS.filter((x) => x.arrange)) {
    const model = l.model.split('\n'), mixed = mixedLines(l)
    assert.deepEqual([...mixed].sort(), [...model, ...l.arrange!].sort())
    assert.notDeepEqual(mixed.filter((x) => model.includes(x)).slice(0, 3), model.slice(0, 3), l.id)
    for (const x of l.arrange!) assert.ok(!model.includes(x), `${l.id}: ${x} is also in the answer`)
  }
})

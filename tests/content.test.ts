import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CASES } from '../content/cases.ts'
import { closeness, dailyRounds, leagueMission, weekOf } from '../content/daily.ts'
import { LEVELS, programOf } from '../content/levels.ts'
import { MODULES, stageKey } from '../content/modules.ts'
import { JOBS } from '../content/jobs.ts'
import { ROBOTS } from '../content/robots.ts'
import { readFileSync } from 'node:fs'
import { judgeRun, stopEarly, type Goal } from '../engine/judge.ts'
import { runAll } from '../engine/sim.ts'
import { toPython, parsePython } from '../engine/python.ts'
import { allStmts, countBlocks, fitsBlocks, validProgram } from '../engine/program.ts'
import type { Site } from '../engine/types.ts'
import { robotOf } from '../engine/types.ts'

const go = (site: Site, g: Goal, src: string) => {
  const s = runAll(site, programOf(src), { maxTime: g.maxTime }, stopEarly(g))
  return { s, v: judgeRun(s, g) }
}

for (const c of CASES)
  test(`case ${c.no}: broken as given, fixed by the answer, faulty line exists`, () => {
    const a = go(c.site, c, c.code), b = go(c.site, c, c.fix)
    if (process.env.V) console.log(c.no, a.s.status, '|', a.v.detail, '=>', b.s.status, b.v.detail)
    assert.ok(!a.v.pass)
    assert.ok(b.v.pass, b.v.detail)
    assert.ok(allStmts(programOf(c.code)).some((s) => s.line === c.line), 'the faulty line is a real block')
    const x = c.code.split('\n'), y = c.fix.split('\n')
    assert.ok(x.filter((l) => !y.includes(l)).length <= 1, 'one change is enough')
    assert.ok(c.causes[c.cause])
    if (c.days) {
      assert.equal(c.days.filter((d) => !go(d.site, c, c.code).v.pass).length, 1, 'one bad day')
      for (const d of c.days) assert.ok(go(d.site, c, c.fix).v.pass, d.name)
    }
  })

test('the league has a mission every week for two years, and ours can be solved', () => {
  const d = new Date('2026-09-07T12:00:00Z')
  for (let i = 0; i < 104; i++, d.setUTCDate(d.getUTCDate() + 7)) {
    const m = leagueMission(weekOf(d))
    const { v, s } = go(m.site, m, m.model)
    assert.ok(v.pass, `${m.week} ${m.title}: ${v.detail} ${s.status} ${s.x},${s.y}`)
    assert.deepEqual(leagueMission(m.week), m)
  }
})

test('Where Will It Stop? has five fair rounds every day', () => {
  for (let i = 0; i < 60; i++) {
    const r = dailyRounds(`2026-01-${i}`)
    assert.equal(r.length, 5)
    assert.deepEqual(dailyRounds(`2026-01-${i}`), r)
  }
  assert.equal(closeness(1), 100)
  assert.equal(closeness(60), 0)
})

test('the same program gives exactly the same run 100 times', () => {
  for (const id of ['m9-auto', 'm3-repeat']) {
    const l = LEVELS.find((x) => x.id === id)!
    const one = JSON.stringify(go(l.sites[0], l, l.model).s.trace)
    for (let i = 0; i < (id === 'm9-auto' ? 10 : 100); i++) assert.equal(JSON.stringify(go(l.sites[0], l, l.model).s.trace), one)
  }
})

test('blocks and Python are the same program', () => {
  for (const l of LEVELS) for (const src of [l.model, l.start, l.easier]) if (src) {
    const a = programOf(src), t = toPython(a).text, b = parsePython(t)
    assert.equal(toPython(b).text, t, l.id)
    assert.ok(validProgram(a), l.id)
    assert.ok(fitsBlocks(a), `${l.id} can be shown as blocks`)
    const x = runAll(l.sites[0], a, { maxTime: 40 }), y = runAll(l.sites[0], b, { maxTime: 40 })
    assert.deepEqual([x.x, x.y, x.h, x.t], [y.x, y.y, y.h, y.t])
  }
})

test('endless loops stop safely, and bad programs are refused', () => {
  const l = LEVELS[0]
  for (const src of ['while True:\n    pass', 'while True:\n    x = 1', 'def a():\n    a()\na()']) {
    const s = runAll(l.sites[0], parsePython(src), { maxTime: 10 })
    assert.ok(['timeout', 'error'].includes(s.status), src)
  }
  assert.ok(!validProgram({ main: [{ t: 'drive', id: 'x' }], defs: [] }))
  assert.ok(!validProgram({ main: 'x', defs: [] }))
  assert.ok(!validProgram({ main: Array.from({ length: 500 }, (_, i) => ({ t: 'beep', id: `${i}` })), defs: [] }))
  assert.equal(countBlocks(programOf(l.model)), 1)
})

test('every level belongs to a module and every stage has its own key', () => {
  const used = new Set(MODULES.flatMap((m) => [m.stretch, ...m.stages.map((s) => (s.k === 'level' ? s.id : s.k === 'boss' ? 'boss' : undefined))]))
  for (const l of LEVELS) assert.ok(used.has(l.id), l.id)
  const keys = MODULES.flatMap((m) => m.stages.map((_, i) => stageKey(m, i)))
  assert.equal(new Set(keys).size, keys.length)
})

test('the robots page and the job count match the missions that exist', () => {
  const all = [...LEVELS, ...JOBS]
  for (const r of ROBOTS) assert.ok(all.some((l) => robotOf(l.sites[0]) === r.kind), `${r.kind} has no mission`)
  const page = readFileSync(new URL('../src/student/Missions.tsx', import.meta.url), 'utf8')
  assert.equal(Number(page.match(/JOB_COUNT = (\d+)/)![1]), JOBS.length)
  assert.equal(Number(page.match(/CASE_COUNT = (\d+)/)![1]), CASES.length)
})

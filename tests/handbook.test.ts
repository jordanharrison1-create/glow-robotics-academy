import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EXITS } from '../content/exit.ts'
import { codeOf, HANDBOOK, pageFor } from '../content/handbook.ts'
import { programOf } from '../content/levels.ts'
import { MODULES } from '../content/modules.ts'
import { runAll } from '../engine/sim.ts'
import { fitsBlocks } from '../engine/program.ts'
import { traceOf } from '../engine/trace.ts'

const GOAL: Record<string, string> = { m0: 'mark', m2: 'square', m6: 'survivor', m11: 'exit' }
test('a page for every lesson, in order', () => assert.deepEqual(HANDBOOK.map((p) => p.id), MODULES.map((m) => m.id)))
for (const p of HANDBOOK)
  test(`handbook ${p.id}: the example works, and the mix-up really goes differently`, () => {
    for (const s of p.see) assert.ok(pageFor(s))
    if (!p.site) return
    const run = (code: string, site = p.site!) => { const prog = programOf(code); assert.ok(fitsBlocks(prog), code); const s = runAll(site, prog, { maxTime: p.maxTime ?? 60 }); if (process.env.V) console.log(p.id, s.status, Math.round(s.x), Math.round(s.y), 'cov', Math.round(s.coverage), s.events.filter((e) => e.type === 'bump').length, 'bumps', site.zones.filter((z) => s.inZone(z.name)).map((z) => z.name).join()); assert.notEqual(s.status, 'error', s.error); return s }
    const a = run(codeOf(p))
    if (GOAL[p.id]) assert.ok(a.inZone(GOAL[p.id]), `${p.id} ends in ${GOAL[p.id]}`)
    if (p.trap.bad) { const site = p.trap.badSite ?? p.site, b = run(p.trap.bad, site), g = run(p.trap.good!, site); assert.ok(Math.hypot(b.x - g.x, b.y - g.y) > 8 || Math.abs(b.coverage - g.coverage) > 10, 'they end differently'); if (GOAL[p.id]) { assert.ok(g.inZone(GOAL[p.id]), 'good'); assert.ok(!b.inZone(GOAL[p.id]), 'bad') } }
    if (p.trace) for (const r of p.trace.rounds) assert.ok(traceOf(r.site, programOf(r.code)).asks.length >= 2)
  })
test('quick checks: every wrong answer is explained, and there is a second go and a fix', () => {
  assert.deepEqual(Object.keys(EXITS), MODULES.map((m) => m.id))
  for (const [id, e] of Object.entries(EXITS)) {
    assert.equal(e.wrong.length, e.options.length, id)
    e.wrong.forEach((w, i) => (i === e.answer ? assert.equal(w, null) : assert.ok(w!.think && w!.reply.length > 40, `${id} ${i}`)))
    assert.ok(e.again.answer < e.again.options.length && e.fix.say && e.fix.do && e.fix.ask)
    for (const c of [e.code, e.again.code]) if (c) assert.ok(fitsBlocks(programOf(c)), id)
  }
})

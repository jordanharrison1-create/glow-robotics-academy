import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EXPERIMENTS, mean, pack, steady, trialOf, unpack } from '../content/experiments.ts'

for (const e of EXPERIMENTS)
  test(`experiment ${e.id}: real results, inside the graph, with something to find`, () => {
    const at = (x: number, s = 0, n = 5) => mean(Array.from({ length: steady(e, s) ? 1 : n }, (_, i) => trialOf(e, x, s, i).y))
    for (const s of e.also ? [0, 1] : [0]) { const l = e.x.values.map((x) => at(x, s, 3)); if (process.env.V) console.log(e.id, s, l.map((v) => v.toFixed(1)).join(' ')); assert.ok(l.every((v) => v >= 0 && v <= e.y.max), `${l}`) }
    assert.equal(e.claims.length, e.reply.length)
    assert.deepEqual(trialOf(e, e.x.values[1], 0, 2).y, trialOf(e, e.x.values[1], 0, 2).y)
    if (e.id === 'brake') { const r = at(40) / at(20); assert.ok(r > 3.2 && r < 4.8, `four times: ${r}`); assert.ok(at(30, 1) > at(30) * 2) }
    if (e.id === 'cover') { const l = e.x.values.map((x) => at(x)); assert.ok(l.some((v, i) => i && Math.abs(v - l[i - 1]) > 15), 'neighbours differ'); assert.ok(l[l.length - 1] < 40) }
    if (e.id === 'drift') assert.ok(at(8, 0, 12) > at(1, 0, 12) * 1.6, `${at(1, 0, 12)} to ${at(8, 0, 12)}`)
    if (e.id === 'cut') { for (const x of [6, 10, 18]) assert.ok(at(x) < x && at(x, 1) < at(x)) }
  })
test('results survive being saved', () => { const l = [{ x: 10, y: 1.5, s: 0 }, { x: 20, y: 6, s: 1 }]; assert.deepEqual(unpack(pack(l)), l); assert.deepEqual(unpack('x;;1,2'), []) })

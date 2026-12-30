import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CAUSES, CAUSE, codeFor, NIGHT, OLD, DRY, passes, ROLES, RULES, runOf, tryAll, WET } from '../content/inquiry.ts'

test('the evidence is what the simulator does', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const safe = [runOf(OLD, DRY, 34, seed), runOf(OLD, WET, 34, seed), runOf(NIGHT, DRY, 34, seed)], bad = runOf(NIGHT, WET, 34, seed)
    if (process.env.V) console.log(...safe.map((r) => `${r.gap}/${r.time}`), bad.gap, bad.hit, bad.time)
    for (const r of safe) assert.ok(!r.hit && r.gap >= 3, `safe alone: ${r.gap}`)
    assert.ok(bad.hit, 'not safe together')
  }
})
test('the fix takes thought and has more than one answer', () => {
  assert.ok(!passes(tryAll(OLD)) && !passes(tryAll(NIGHT)))
  const good: string[] = []
  for (const slow of [false, true]) for (let speed = 20; speed <= 50; speed += 5) for (let cut = 10; cut <= 50; cut += 2) if (passes(tryAll({ speed, cut, slow }))) good.push(`${speed}/${cut}/${slow}`)
  if (process.env.V) console.log(RULES, good.join(' '))
  assert.ok(good.length >= 5 && good.length < 130, `${good.length}`)
  assert.ok(good.some((g) => g.endsWith('true')) && good.some((g) => g.endsWith('false')))
  assert.ok(codeFor(OLD).includes('> 16'))
})
test('roles and causes are complete', () => { assert.equal(ROLES.length, 5); assert.ok(CAUSES[CAUSE].text.includes('together')) })

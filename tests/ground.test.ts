import { test } from 'node:test'
import assert from 'node:assert/strict'
import { attempt, groundLevel, siteFor, TRIALS } from '../content/ground.ts'
import { programOf } from '../content/levels.ts'
import { mark } from './levels.test.ts'

for (const t of TRIALS) {
  test(`Proving Ground, ${t.title}: our answer is reliable and a lucky one is not`, () => {
    const count = (py: string) => { const p = programOf(py); let n = 0; for (let i = 0; i < 40; i++) if (attempt(t, siteFor(t, 500 + i), p, i * 7).ok) n++; return n / 40 }
    const good = count(t.model), lucky = count(t.naive)
    if (process.env.V) console.log(t.id, good, lucky)
    assert.ok(good >= 0.6, `${good}`)
    assert.ok(lucky <= 0.6, `${lucky}`)
  })
  test(`Proving Ground, ${t.title}: sites are the same for the same seed and pass today`, () => {
    assert.deepEqual(siteFor(t, 42), siteFor(t, 42))
    const l = groundLevel(t.id, '2027-01-11')!
    assert.equal(l.sites.length, 3)
    assert.ok(mark(l, l.model).pass)
  })
}

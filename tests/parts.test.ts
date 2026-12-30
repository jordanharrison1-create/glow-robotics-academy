/// <reference lib="dom" />
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { baseOf, hunt, PARTS, ROUNDS, starsFor } from '../content/parts.ts'
import type { RobotKind } from '../engine/types.ts'
import { makeWorker } from '../src/three/worker.ts'
import { makeDog } from '../src/three/dog.ts'
import { makeDrone } from '../src/three/field.ts'
import { makeHome } from '../src/three/home.ts'
import { insides } from '../src/three/insides.ts'
import { makeArm } from '../src/three/robotarm.ts'
import { makeDisc, makeMow, makeRover, makeVan } from '../src/three/rolling.ts'

const MAKE = { rover: makeRover, courier: makeVan, mower: makeMow, cleaner: makeDisc, drone: makeDrone, dog: makeDog, arm: makeArm, humanoid: makeHome, worker: makeWorker }
const kinds = Object.keys(PARTS) as RobotKind[]

test('every part of every robot has a name and a job, and every entry is a real part', () => {
  for (const k of kinds) {
    const made = new Set([...MAKE[k](true).parts, ...insides(k, true)].map((p) => p.id).filter((id) => !/^x\d$/.test(id)).map(baseOf))
    assert.deepEqual([...made].sort(), Object.keys(PARTS[k]).sort(), k)
    const names = Object.values(PARTS[k]).map((p) => p.name)
    assert.equal(new Set(names).size, names.length, `${k} has two parts with the same name`)
  }
})
test('a hunt never repeats a part, and stars go down with misses', () => {
  for (const k of kinds) for (let i = 0; i < 20; i++) { const h = hunt(k); assert.equal(h.length, ROUNDS); assert.equal(new Set(h).size, ROUNDS); h.forEach((b) => assert.ok(PARTS[k][b])) }
  assert.deepEqual([0, 1, 2, 3, 9].map(starsFor), [3, 2, 2, 1, 1])
})
test('the code beside a part is code the academy can read', async () => {
  const { parsePython } = await import('../engine/python.ts')
  for (const k of kinds) for (const p of Object.values(PARTS[k])) if (p.code) {
    const src = p.code.endsWith(':') ? `${p.code.replace('box', 'b')}\n    robot.beep()` : /distance|colour|touching/.test(p.code) && !p.code.startsWith('print') ? `x = ${p.code}` : p.code
    assert.doesNotThrow(() => { const r = parsePython(src) as { error?: unknown }; if (r?.error) throw new Error(`${k}: ${p.code}: ${JSON.stringify(r.error)}`) })
  }
})

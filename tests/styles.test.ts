import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

test('every animation name is used once: a second one with the same name silently replaces the first', () => {
  const names = [...readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8').matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1])
  assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [])
})

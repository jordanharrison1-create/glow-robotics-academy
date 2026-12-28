import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { BADGES } from '../content/game.ts'
import { parsePython } from '../engine/python.ts'
import { toPython } from '../engine/python.ts'
import { moveTo } from '../src/editor/ops.ts'

const P = () => parsePython('robot.drive(10)\nfor i in range(2):\n    robot.turn(90)\nrobot.beep()')
const text = (p: ReturnType<typeof P>) => toPython(p).text.trim()
test('a dragged block lands where it was dropped', () => {
  const p = P(), [drive, loop, beep] = p.main
  assert.equal(text(moveTo(p, beep.id, { at: 'start' })).split('\n')[0], 'robot.beep()')
  assert.match(text(moveTo(p, drive.id, { at: 'in', id: loop.id })), /range\(2\):\n    robot\.drive\(10\)\n    robot\.turn\(90\)/)
  assert.match(text(moveTo(p, drive.id, { at: 'after', id: beep.id })), /robot\.beep\(\)\nrobot\.drive\(10\)$/)
})
test('a loop cannot be dropped inside itself, and nothing is ever lost', () => {
  const p = P(), loop = p.main[1] as Extract<ReturnType<typeof P>['main'][number], { body: unknown[] }> & { body: { id: string }[] }
  assert.equal(moveTo(p, loop.id, { at: 'in', id: loop.id }), p)
  assert.equal(moveTo(p, loop.id, { at: 'after', id: loop.body[0].id }), p)
  assert.equal(moveTo(p, p.main[0].id, { at: 'after', id: p.main[0].id }), p)
})
test('every badge has a medal of its own', () => { for (const b of BADGES) assert.ok(existsSync(`public/art/medal-${b.id}.webp`), b.id) })

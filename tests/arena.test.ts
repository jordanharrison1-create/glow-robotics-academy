import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, FOES, STARTER, PLAYERS, TOOLS, FEELS, FIELD, REST, playOut, brainCode, readCode, cleanBrain, brainPython, MAX_LINES, type Brain, type Game } from '../engine/arena.ts'

const GAMES: Game[] = ['football', 'sumo']
const wins = (g: Game, a: { kind: (typeof PLAYERS)[number]; brain: Brain }, b: typeof a, n = 10) => { let w = 0; for (let i = 1; i <= n; i++) w += playOut(g, a, b, i * 37).over!.won === 0 ? 1 : 0; return w / n }

test('the same match always plays out the same way', () => {
  for (const g of GAMES) { const [a, , c] = FOES[g], x = playOut(g, a, c, 5), y = playOut(g, a, c, 5); assert.deepEqual(x.score, y.score); assert.deepEqual(x.events, y.events) }
})
test('each rival is harder than the one before', () => {
  for (const g of GAMES) { const [a, b, c] = FOES[g]; assert.ok(wins(g, b, a) >= 0.6, g + ' 2 beats 1'); assert.ok(wins(g, c, a) >= 0.8, g + ' 3 beats 1'); assert.ok(wins(g, c, b) > wins(g, b, c), g + ' 3 beats 2') }
})
test('the first brain can beat the first rival, and not the last one every time', () => {
  for (const g of GAMES) { const n = 24, me = { kind: 'rover' as const, brain: STARTER[g] }; assert.ok(wins(g, me, FOES[g][0]) >= 0.7, g); assert.ok(wins(g, me, FOES[g][2], n) <= 0.6, g) }
})
test('every match ends, whichever robots play, and nothing leaves the pitch', () => {
  for (const g of GAMES) for (const kind of PLAYERS) {
    const m = playOut(g, { kind, brain: FOES[g][2].brain }, FOES[g][1], 9)
    assert.ok(m.over, `${g} ${kind}`)
    if (g === 'football') for (const b of m.bots) assert.ok(Math.abs(b.x) < FIELD.w / 2 && Math.abs(b.y) < FIELD.h / 2, kind)
    assert.ok(Number.isFinite(m.ball.x + m.ball.y + m.ball.z))
  }
})
test('two robots that stand still draw at football, and sumo still has a winner', () => {
  const f = new Match('football', ['rover', 'dog']); for (let i = 0; i < 50 * 130; i++) f.step([REST, REST])
  assert.equal(f.over?.won, -1)
  const s = new Match('sumo', ['rover', 'dog']); for (let i = 0; i < 50 * 200; i++) s.step([REST, REST])
  assert.ok(s.over && s.over.won >= 0)
})
test('a brain goes into a code and comes back the same', () => {
  for (const g of GAMES) for (const f of FOES[g]) for (const kind of PLAYERS) assert.deepEqual(readCode(brainCode(g, kind, f.brain).toLowerCase()), { game: g, kind, brain: f.brain })
  for (const g of GAMES) for (const when of TOOLS[g].senses) for (const n of [FEELS[when].min, FEELS[when].max]) for (const then of TOOLS[g].acts) { const brain: Brain = { lines: [{ when, op: '>', n, then }], other: then }; assert.deepEqual(readCode(brainCode(g, 'dog', brain))?.brain, brain) }
})
test('a code with a slip in it is refused, not guessed at', () => {
  const c = brainCode('sumo', 'dog', FOES.sumo[2].brain), bad = [...c].map((x, i) => (x === '-' ? null : readCode(c.slice(0, i) + (x === 'B' ? 'C' : 'B') + c.slice(i + 1)))).filter(Boolean)
  assert.equal(bad.length, 0)
  for (const x of ['', 'hello', '2222', c.slice(0, -2)]) assert.equal(readCode(x), null)
})
test('a broken saved brain is mended', () => {
  assert.deepEqual(cleanBrain(null, 'sumo'), STARTER.sumo)
  const b = cleanBrain({ lines: Array.from({ length: 9 }, () => ({ when: 'edge', op: '<', n: 9999, then: 'ram' })).concat([{ when: 'ball', op: '<', n: 3, then: 'shoot' }]), other: 'turn' }, 'sumo')
  assert.equal(b.lines.length, MAX_LINES); assert.equal(b.lines[0].n, FEELS.edge.max)
})
test('the Python shown is laid out as Python', () => {
  const p = brainPython(FOES.football[2].brain)
  assert.match(p, /^while playing:\n {4}if .*:\n {8}/); assert.equal((p.match(/elif/g) ?? []).length, 2); assert.match(p, /else:\n {8}.+\)$/)
})

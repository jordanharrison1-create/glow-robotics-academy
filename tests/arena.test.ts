import test from 'node:test'
import assert from 'node:assert/strict'
import { Match, FOES, STARTER, PLAYERS, TOOLS, FEELS, FIELD, REST, playOut, SHELF, whyLost, brainCode, readCode, cleanBrain, brainPython, MAX_LINES, type Brain, type Game } from '../engine/arena.ts'

const GAMES: Game[] = ['football', 'sumo']
const wins = (g: Game, a: { kind: (typeof PLAYERS)[number]; brain: Brain }, b: typeof a, n = 10) => { let w = 0; for (let i = 1; i <= n; i++) w += playOut(g, a, b, i * 37).over!.won === 0 ? 1 : 0; return w / n }

test('the same match always plays out the same way', () => {
  for (const g of GAMES) { const [a, , c] = FOES[g], x = playOut(g, a, c, 5), y = playOut(g, a, c, 5); assert.deepEqual(x.score, y.score); assert.deepEqual(x.events, y.events) }
})
// Two students: one with the brain everybody starts from, one who has worked at it
const PANEL: Record<Game, Brain[]> = {
  football: [STARTER.football, { lines: [{ when: 'danger', op: '<', n: 60, then: 'guard' }, { when: 'line', op: '>', n: 40, then: 'behind' }], other: 'shoot' }],
  sumo: [STARTER.sumo, { lines: [{ when: 'edge', op: '<', n: 10, then: 'centre' }, { when: 'facing', op: '>', n: 30, then: 'turn' }, { when: 'charge', op: '>', n: 40, then: 'rush' }], other: 'ram' }],
}
test('each rival is harder than the one before, for a beginner and for someone good', () => {
  for (const g of GAMES) { const rate = FOES[g].map((f) => PANEL[g].reduce((a, brain) => a + wins(g, { kind: 'rover', brain }, f, 16), 0) / 2); rate.forEach((r, i) => assert.ok(!i || r < rate[i - 1] + 0.04, `${g} ${rate.join()}`)); assert.ok(rate[0] > 0.7 && rate[3] < 0.45, `${g} ${rate.join()}`) }
})
test('the first brain can beat the first rival, sometimes beats the second, and not the last one every time', () => {
  for (const g of GAMES) { const n = 24, me = { kind: 'rover' as const, brain: STARTER[g] }, two = wins(g, me, FOES[g][1], n); assert.ok(wins(g, me, FOES[g][0]) >= 0.7, g); assert.ok(two > 0.2 && two < 0.85, `${g} ${two}`); assert.ok(wins(g, me, FOES[g][3], n) <= 0.6, g) }
})
test('in the ring, no choice of robot wins on its own', () => {
  const brains = [STARTER.sumo, FOES.sumo[2].brain, FOES.sumo[3].brain], won = Object.fromEntries(PLAYERS.map((k) => [k, 0]))
  let n = 0
  for (const a of PLAYERS) for (const b of PLAYERS) if (a !== b) for (const brain of brains) for (let i = 1; i <= 5; i++) { n++; const w = playOut('sumo', { kind: a, brain }, { kind: b, brain }, i * 41).over!.won; won[w === 0 ? a : b]++ }
  for (const k of PLAYERS) { const r = won[k] / ((n * 2) / PLAYERS.length); assert.ok(r > 0.36 && r < 0.64, `${k} wins ${Math.round(r * 100)}%`) }
})
test('one line is never enough to beat a Champion most of the time', () => {
  for (const g of GAMES) for (const other of TOOLS[g].acts) { const r = wins(g, { kind: 'rover', brain: { lines: [], other } }, FOES[g][3], 12); assert.ok(r <= 0.45, `${g} ${other} ${r}`) }
})
test('every brain on the shelf can be beaten, and a loss is explained', () => {
  for (const g of GAMES) for (const f of SHELF[g]) assert.ok(Math.max(...[...PANEL[g], FOES[g][3].brain].map((brain) => wins(g, { kind: 'rover', brain }, f, 8))) >= 0.4, f.name)
  const m = playOut('sumo', { kind: 'rover', brain: { lines: [], other: 'rush' } }, FOES.sumo[3], 3), i = m.over!.won === 0 ? 1 : 0
  assert.ok(m.losses.length >= 2 && whyLost(m, i).length > 30); assert.equal(whyLost(new Match('football', ['rover', 'dog']), 0), '')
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
  const p = brainPython(FOES.sumo[3].brain)
  assert.match(p, /^while playing:\n {4}if .*:\n {8}/); assert.equal((p.match(/elif/g) ?? []).length, 2); assert.match(p, /else:\n {8}.+\)$/)
})

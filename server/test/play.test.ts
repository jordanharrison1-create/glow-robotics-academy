import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { addWeeks } from '../../content/crews.ts'
import { leagueMission, weekOf } from '../../content/daily.ts'
import { LEVELS } from '../../content/levels.ts'
import { codeChoices, missionOf, piloted } from '../../content/matches.ts'
import { coreOf, MODULES } from '../../content/modules.ts'
import { brainCode, STARTER } from '../../engine/arena.ts'
import { emptyProgress, type Progress } from '../../engine/progress.ts'
import { parsePython } from '../../engine/python.ts'
import { buildApp } from '../app.ts'
import type { Config } from '../config.ts'
import { openDb, purgeExpired } from '../db.ts'

// Class matches and crews, through the real server.
const cfg: Config = { port: 0, publicUrl: 'http://localhost:1', databasePath: ':memory:', staticDir: './nowhere', google: null, microsoft: null, adminEmails: ['boss@glow.example'], proxies: 0, ipHeader: '', devLogin: true, sessionDays: 1, mail: null, backupDir: '', offsite: null }
const db = openDb(':memory:')
let server: Server, base = '', boss = ''
before(async () => { server = buildApp(cfg, db).listen(0); await new Promise((r) => server.once('listening', r)); base = `http://localhost:${(server.address() as AddressInfo).port}`; boss = (await call('/api/dev/teacher', '', { email: 'boss@glow.example', name: 'B' })).cookie })
after(() => server.close())
async function call(path: string, as = '', body?: unknown, method?: string) {
  const r = await fetch(base + path, { method: method ?? (body ? 'POST' : 'GET'), headers: { cookie: as, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })
  return { status: r.status, body: (await r.json().catch(() => null)) as any, cookie: (r.headers.getSetCookie().find((c) => c.startsWith('glow_sid')) ?? '').split(';')[0] } // eslint-disable-line @typescript-eslint/no-explicit-any
}
async function klass(names: string[], settings = {}) {
  const c = (await call('/api/classes', boss, { name: 'TY', settings })).body.class as { id: string; code: string }, who: Record<string, { as: string; id: string }> = {}
  for (const name of names) { const as = (await call('/api/join', '', { code: c.code, name })).cookie; who[name] = { as, id: (await call('/api/me', as)).body.user.id } }
  return { c, who, set: (s: object) => call(`/api/classes/${c.id}`, boss, { settings: s }, 'PATCH') }
}
/** The class steps of one module, done for real: each mission has a program that works. */
function moduleWork(n: number, t = Date.now() - 1000): Progress {
  const p = emptyProgress()
  for (const s of coreOf(MODULES[n])) { p.done[s.key!] = { t, stars: 1 }; const l = LEVELS.find((x) => `l:${x.id}` === s.key); if (l) p.best[l.id] = { py: l.model, time: 50, blocks: 30, stars: 1, t } }
  return p
}
const save = (as: string, state: Progress) => call('/api/progress', as, { state }, 'PUT')

test('a drive: sent, raced, answered, and both see the same result', async () => {
  const { who: { Ann, Bob, Cat }, c } = await klass(['Ann', 'Bob', 'Cat'], { matchAll: true }), seed = 31, fast = piloted('drive:rover', seed, 0)!, slow = piloted('drive:rover', seed, 0, 0.6)!
  const sent = await call('/api/matches', Ann.as, { to: Bob.id, games: ['drive:rover'], seed, entries: [{ sticks: slow }] })
  assert.equal(sent.status, 200, sent.body.error)
  assert.equal((await call('/api/matches/waiting', Bob.as)).body.in, 1)
  const look = (await call(`/api/matches/${sent.body.id}`, Bob.as)).body
  assert.equal(look.theirs[0].sticks, slow); assert.equal(look.mine, null)
  assert.equal((await call(`/api/matches/${sent.body.id}`, Cat.as)).status, 404, 'nobody else can open it')
  assert.equal((await call(`/api/matches/${sent.body.id}/answer`, Cat.as, { entries: [{ sticks: fast }] })).status, 404)
  assert.equal((await call(`/api/matches/${sent.body.id}/answer`, Bob.as, { entries: [{ sticks: '100,0,0,0x40' }] })).status, 400)
  const end = (await call(`/api/matches/${sent.body.id}/answer`, Bob.as, { entries: [{ sticks: fast }] })).body
  assert.equal(end.card.won, 0); assert.ok(end.card.ends[0].me.time < end.card.ends[0].them.time)
  assert.equal((await call(`/api/matches/${sent.body.id}/answer`, Bob.as, { entries: [{ sticks: fast }] })).status, 409)
  assert.equal((await call('/api/matches/waiting', Ann.as)).body.out, 1)
  const hers = (await call(`/api/matches/${sent.body.id}`, Ann.as)).body
  assert.equal(hers.card.won, 1); assert.deepEqual(hers.card.ends[0].me, end.card.ends[0].them)
  assert.equal((await call('/api/matches/waiting', Ann.as)).body.out, 0)
  assert.equal((await call(`/api/matches/${sent.body.id}/cheer`, Ann.as, { kind: 'you are rubbish' })).status, 400)
  await call(`/api/matches/${sent.body.id}/cheer`, Ann.as, { kind: 'close' })
  assert.equal((await call(`/api/matches/${sent.body.id}`, Bob.as)).body.card.cheer.theirs, 'close')
  assert.equal((await call(`/api/classes/${c.id}/crews`, boss)).body.matches[0].what, 'Quay sprint')
  assert.equal((await call('/api/mine', Ann.as)).body.classMatches.length, 1)
  // Two weeks after it was played it is gone
  db.prepare('UPDATE matches SET done_at = ? WHERE id = ?').run(Date.now() - 15 * 864e5, sent.body.id); purgeExpired(db)
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM matches WHERE id = ?').get(sent.body.id) as { n: number }).n, 0)
})
test('programs and brains stay hidden until the answer is in', async () => {
  const { who: { Ann, Bob } } = await klass(['Ann', 'Bob'], { matchAll: true }), seed = 8, g = codeChoices(seed).slice(0, 1), program = parsePython(missionOf(g[0])!.model)
  const id = (await call('/api/matches', Ann.as, { to: Bob.id, games: g, seed, entries: [{ program }] })).body.id
  assert.deepEqual((await call(`/api/matches/${id}`, Bob.as)).body.theirs, [{}])
  const r = (await call(`/api/matches/${id}/answer`, Bob.as, { entries: [{ program }] })).body
  assert.equal(r.card.won, -1); assert.match(r.theirs[0].py, /robot/)
  const brain = brainCode('sumo', 'rover', STARTER.sumo), three = ['sumo', 'sumo', 'sumo']
  const s = (await call('/api/matches', Ann.as, { to: Bob.id, games: three, seed, entries: three.map(() => ({ brain })) })).body.id
  assert.deepEqual((await call(`/api/matches/${s}`, Bob.as)).body.theirs, [{}, {}, {}])
  const e = (await call(`/api/matches/${s}/answer`, Bob.as, { entries: three.map(() => ({ brain })) })).body.card
  assert.equal(e.ends.length, 3); assert.ok(e.ends.every((x: { goals: number[]; seed: number }) => x.goals.length === 2 && x.seed > 0))
})
test('finishing a module opens a kind of match, and one key between two is enough', async () => {
  const { who: { Ann, Bob, Cat }, set } = await klass(['Ann', 'Bob', 'Cat']), seed = 4, send = (as: string, to: string, g = 'drive:rover') => call('/api/matches', as, { to, games: [g], seed, entries: [{ sticks: piloted(g, seed, 0) }] })
  assert.equal((await send(Ann.as, Bob.id)).status, 403)
  await save(Bob.as, moduleWork(0))
  assert.deepEqual((await call('/api/matches', Ann.as)).body.mates.find((m: { name: string }) => m.name === 'Bob').opens, ['rover'])
  assert.equal((await send(Ann.as, Bob.id)).status, 200); assert.equal((await send(Bob.as, Cat.id)).status, 200)
  assert.equal((await send(Ann.as, Cat.id)).status, 403); assert.equal((await send(Ann.as, Bob.id, 'drive:dog')).status, 403)
  await set({ matchAll: true })
  assert.equal((await send(Ann.as, Cat.id)).status, 200)
})
test('three open challenges, a polite no, and the teacher\'s three switches', async () => {
  const { who: { Ann, Bob }, set, c } = await klass(['Ann', 'Bob'], { matchAll: true }), other = (await klass(['Zed'], { matchAll: true })).who.Zed, seed = 4, sticks = piloted('drive:rover', seed, 0)
  const send = (as = Ann.as, to = Bob.id) => call('/api/matches', as, { to, games: ['drive:rover'], seed, entries: [{ sticks }] })
  const ids = [(await send()).body.id, (await send()).body.id, (await send()).body.id]
  assert.equal((await send()).status, 409); assert.equal((await send(Ann.as, other.id)).status, 404, 'only classmates'); assert.equal((await send(Ann.as, Ann.id)).status, 404)
  assert.equal((await call(`/api/matches/${ids[0]}/decline`, Bob.as, {})).status, 200)
  const hers = (await call('/api/matches', Ann.as)).body.cards.find((x: { id: string }) => x.id === ids[0])
  assert.equal(hers.state, 'declined'); assert.equal((db.prepare('SELECT a FROM matches WHERE id = ?').get(ids[0]) as { a: string | null }).a, null)
  assert.equal((await call(`/api/matches/${ids[1]}`, Bob.as, undefined, 'DELETE')).status, 409); assert.equal((await call(`/api/matches/${ids[1]}`, Ann.as, undefined, 'DELETE')).status, 200)
  await call(`/api/classes/${c.id}/crews`, boss, { student: Bob.id, paused: true }, 'PUT')
  assert.equal((await send()).status, 403); assert.equal((await send(Bob.as, Ann.id)).status, 403)
  await call(`/api/classes/${c.id}/crews`, boss, { student: Bob.id, paused: false }, 'PUT')
  await set({ matches: 'lesson' }); assert.equal((await send()).status, 403); assert.equal((await call('/api/matches', Ann.as)).body.now, false)
  db.prepare('INSERT INTO live_lessons (class_id, live, until) VALUES (?, ?, ?)').run(c.id, '{}', Date.now() + 60_000); assert.equal((await send()).status, 200)
  await set({ matches: 'off' }); const off = (await call('/api/matches', Ann.as)).body; assert.equal(off.cards.length + off.mates.length, 0); assert.equal((await send()).status, 403)
  assert.ok([401, 403].includes((await call('/api/matches')).status)); assert.ok([401, 403].includes((await call('/api/matches', boss)).status))
})
test('crews: points come from checked work, only totals are shared, and being away never costs a crew', async () => {
  const names = ['Ann', 'Bob', 'Cat', 'Dan', 'Eve', 'Fay', 'Gus', 'Hal'], { c, who, set } = await klass(names), desk = async (x?: object) => (await call(`/api/classes/${c.id}/crews`, boss, x, x ? 'PUT' : 'GET')).body, view = async (n: string) => (await call('/api/crews', who[n].as)).body
  assert.equal((await view('Ann')).on, false)
  await set({ crews: true })
  let v = await view('Ann')
  assert.equal(v.rows.length, 2); assert.equal(v.mates.length, 3); assert.deepEqual(v.got, { module: false, league: false, better: false }); assert.ok(!JSON.stringify(v.rows).includes('Ann'))
  const week = weekOf(), program = parsePython(leagueMission(week).model)
  await call('/api/league', who.Ann.as, { week, program })
  await save(who.Ann.as, moduleWork(0))
  // Beating yourself: the same mission, done quicker
  const l = LEVELS.find((x) => x.id === 'm0-first') ?? LEVELS[0], p = moduleWork(0); p.best[l.id] = { ...p.best[l.id], py: `${l.model}\n`, time: 20, t: Date.now() }
  await save(who.Ann.as, p); await new Promise((r) => setTimeout(r, 400))
  v = await view('Ann')
  assert.deepEqual(v.got, { module: true, league: true, better: true }); assert.equal(v.rows[0].mine, true); assert.equal(v.rows[0].total, 0.8)
  assert.equal((await view('Bob')).got.league, false)
  let d = await desk(); const mine = d.people.find((x: { name: string }) => x.name === 'Ann'), mates = d.people.filter((x: { crew: string; name: string }) => x.crew === mine.crew && x.name !== 'Ann')
  assert.equal(mine.n, 3)
  for (const m of mates) d = await desk({ student: m.id, away: true })
  assert.equal((await view('Ann')).rows[0].total, 3)
  const other = d.rows.find((x: { id: string }) => x.id !== mine.crew).id
  d = await desk({ student: mates[0].id, crew: other }); assert.equal(d.people.filter((x: { crew: string }) => x.crew === other).length, 5)
  assert.equal((await call(`/api/classes/${c.id}/crews`, boss, { student: mates[0].id, crew: 'nope' }, 'PUT')).status, 404)
  // Somebody new joins the smaller crew, and after four weeks everyone is mixed again
  await call('/api/join', '', { code: c.code, name: 'Ivy' }); d = await desk(); assert.equal(d.people.find((x: { name: string }) => x.name === 'Ivy').crew, mine.crew)
  db.prepare('UPDATE crews SET start = ? WHERE class_id = ?').run(addWeeks(week, -4), c.id)
  d = await desk(); assert.equal(d.start, week); assert.equal(d.rows.length, 3); assert.equal(d.people.filter((x: { crew: string | null }) => x.crew).length, 9)
  assert.ok([401, 403].includes((await call(`/api/classes/${c.id}/crews`, who.Ann.as)).status))
  assert.equal((await call('/api/mine', who.Ann.as)).body.crews.length, 1)
})

import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { gzipSync } from 'node:zlib'
import { leagueMission, weekOf } from '../../content/daily.ts'
import { SAMPLES } from '../../content/studio.ts'
import { parsePython } from '../../engine/python.ts'
import { level } from '../../content/levels.ts'
import { emptyProgress, type Progress } from '../../engine/progress.ts'
import { buildApp } from '../app.ts'
import { lock, signedPut, takeBackup, testBackup, tidy, unlock } from '../backup.ts'
import { starsFor } from '../check.ts'
import type { Config } from '../config.ts'
import { openDb } from '../db.ts'

// What the engineering review found on 30 December 2026: places taken by someone else, sign-ins left open,
// made-up results, clocks that are wrong, and nobody being told.

const sent: { to: { email: string }[]; subject: string; textContent: string }[] = []
const post = (async (_: string, o: { body: string }) => { sent.push(JSON.parse(o.body)); return new Response('{}') }) as unknown as typeof fetch
const cfg: Config = { port: 0, publicUrl: 'http://localhost:1', databasePath: ':memory:', staticDir: './nowhere', google: null, microsoft: null, adminEmails: ['boss@glow.example'], proxies: 0, ipHeader: '', devLogin: true, sessionDays: 30, mail: { key: 'k', from: 'a@glow.example', to: ['boss@glow.example'] }, backupDir: '', offsite: null }
const db = openDb(':memory:')
let server: Server, base = ''
before(async () => { server = buildApp(cfg, db, post).listen(0); await new Promise((r) => server.once('listening', r)); base = `http://localhost:${(server.address() as AddressInfo).port}` })
after(() => server.close())
type R = { status: number; body: any; cookie: string; set: string } // eslint-disable-line @typescript-eslint/no-explicit-any
async function call(path: string, o: { as?: string; body?: unknown; method?: string } = {}): Promise<R> {
  const r = await fetch(base + path, { method: o.method ?? (o.body ? 'POST' : 'GET'), headers: { ...(o.as ? { cookie: o.as } : {}), ...(o.body ? { 'content-type': 'application/json' } : {}) }, body: o.body ? JSON.stringify(o.body) : undefined })
  const set = r.headers.getSetCookie().find((c) => c.startsWith('glow_sid')) ?? ''
  return { status: r.status, body: await r.json().catch(() => null), cookie: set.split(';')[0], set }
}
const teacher = async (email: string) => (await call('/api/dev/teacher', { body: { email, name: 'T' } })).cookie
let boss = '', school = ''
async function approved(email: string) {
  boss ||= await teacher('boss@glow.example')
  if (!school) { await call('/api/admin/schools', { as: boss, body: { name: 'S', seats: 200, start: '2020-01-01', end: '2090-01-01' } }); school = (await call('/api/admin', { as: boss })).body.schools[0].id }
  const t = await teacher(email), id = (await call('/api/admin', { as: boss })).body.teachers.find((x: { email: string }) => x.email === email).id
  await call(`/api/admin/teachers/${id}`, { as: boss, body: { status: 'approved', schoolId: school } })
  return t
}
const klass = async (t: string, settings = {}) => (await call('/api/classes', { as: t, body: { name: 'TY', settings } })).body.class as { id: string; code: string }
const roster = async (t: string, c: string, since = 0) => (await call(`/api/classes/${c}/students?since=${since}`, { as: t })).body
const wait = async (f: () => Promise<boolean>) => { for (let i = 0; i < 100; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 20)) } assert.fail('waited too long') }

test('a listed name cannot be taken when the class uses login cards', async () => {
  const t = await approved('cards@s.example'), c = await klass(t, { join: 'cards' })
  await call(`/api/classes/${c.id}/students`, { as: t, body: { names: ['Aoife'] } })
  assert.equal((await call('/api/class', { body: { code: c.code } })).body.join, 'cards')
  assert.equal((await call('/api/join', { body: { code: c.code, name: 'Aoife' } })).status, 403)
  assert.equal((await call('/api/join', { body: { code: c.code, name: 'Stranger' } })).status, 403)
  const card = (await roster(t, c.id)).students[0].comeback
  assert.equal((await call('/api/join', { body: { code: c.code, name: '', comeback: card } })).status, 200)
})
test('joining can be closed, and a new class code shuts the old one without spoiling printed cards', async () => {
  const t = await approved('close@s.example'), c = await klass(t)
  const s = await call('/api/join', { body: { code: c.code, name: 'Ben' } }), back = (await call('/api/me', { as: s.cookie })).body.comeback
  await call(`/api/classes/${c.id}`, { as: t, method: 'PATCH', body: { settings: { join: 'closed' } } })
  assert.equal((await call('/api/join', { body: { code: c.code, name: 'Cara' } })).status, 403)
  assert.equal((await call('/api/join', { body: { code: c.code, name: '', comeback: back } })).status, 200)
  await call(`/api/classes/${c.id}`, { as: t, method: 'PATCH', body: { settings: { join: 'open' } } })
  const fresh = (await call(`/api/classes/${c.id}/code`, { as: t, body: {} })).body.class.code
  assert.notEqual(fresh, c.code)
  assert.equal((await call('/api/join', { body: { code: c.code, name: 'Cara' } })).status, 404)
  assert.equal((await call('/api/join', { body: { code: c.code, name: '', comeback: back } })).status, 200, 'the card Ben was given still works')
  assert.equal((await call('/api/join', { body: { code: fresh, name: 'Cara' } })).status, 200)
})
test('a student whose place was taken gets a new card, and whoever was in is out', async () => {
  const t = await approved('reset@s.example'), c = await klass(t)
  const thief = await call('/api/join', { body: { code: c.code, name: 'Dara' } }), id = (await call('/api/me', { as: thief.cookie })).body.user.id
  const back = (await call(`/api/classes/${c.id}/students/${id}/reset`, { as: t, body: {} })).body.comeback
  assert.equal((await call('/api/me', { as: thief.cookie })).body.user, null)
  assert.equal((await call('/api/me', { as: (await call('/api/join', { body: { code: c.code, name: '', comeback: back } })).cookie })).body.user.id, id)
})
test('a sign-in on a shared tablet is short, and goes with the browser', async () => {
  const t = await approved('shared@s.example'), c = await klass(t)
  const shared = await call('/api/join', { body: { code: c.code, name: 'Eva' } }), own = await call('/api/join', { body: { code: c.code, name: 'Finn', own: true } })
  assert.ok(!/Max-Age/.test(shared.set)); assert.match(own.set, /Max-Age=2592000/)
  assert.equal((await call('/api/me', { as: shared.cookie })).body.user.shared, true)
  assert.equal((await call('/api/me', { as: own.cookie })).body.user.shared, false)
  const left = (db.prepare('SELECT MIN(expires_at) AS e FROM sessions WHERE kind = ? AND ttl < 7200000').get('student') as { e: number }).e - Date.now()
  assert.ok(left > 60 * 60_000 && left < 2 * 3_600_000)
  const day = await call('/api/dev/teacher', { body: { email: 'shared@s.example', name: 'T', remember: false } })
  assert.ok(!/Max-Age/.test(day.set))
  assert.equal((await call('/api/logout', { as: day.cookie, body: { everywhere: true } })).status, 200)
  assert.equal((await call('/api/me', { as: t })).body.user, null, 'signed out on every device')
})

const l = level('m0-bay4')!
const claim = (py: string, stars = 3): Progress => ({ ...emptyProgress(), done: { 'l:m0-bay4': { t: 5, stars }, 'l:boss': { t: 5, stars: 3 } }, xp: { 'l:m0-bay4': 50, 'l:boss': 170 }, best: { 'm0-bay4': { py, time: 1, blocks: 1, stars, t: 5 } } })
test('made-up results do not count: the server runs each program again', async () => {
  assert.ok(starsFor(l, l.model) >= 2)
  assert.equal(starsFor(l, l.wrong[0]), 0)
  assert.equal(starsFor(l, 'while True:\n    robot.beep()'), 0, 'a program that never ends is stopped')
  const t = await approved('real@s.example'), c = await klass(t)
  const good = (await call('/api/join', { body: { code: c.code, name: 'Good' } })).cookie, fake = (await call('/api/join', { body: { code: c.code, name: 'Fake' } })).cookie
  await call('/api/progress', { as: good, method: 'PUT', body: { state: claim(l.model) } })
  await call('/api/progress', { as: fake, method: 'PUT', body: { state: claim(l.wrong[0]) } })
  await wait(async () => (await roster(t, c.id)).students.every((s: { checked: object }) => 'm0-bay4' in s.checked))
  const [f, g] = (await roster(t, c.id)).students
  assert.equal(f.name, 'Fake'); assert.equal(f.state.done['l:m0-bay4'], undefined); assert.equal(f.state.xp['l:m0-bay4'], undefined)
  assert.equal(g.state.done['l:m0-bay4'].stars, starsFor(l, l.model)); assert.equal(g.checked['m0-bay4'], starsFor(l, l.model))
  assert.equal(g.state.done['l:boss'], undefined, 'no program, no pass')
})
test('a clock set a year ahead cannot beat newer work', async () => {
  const t = await approved('clock@s.example'), c = await klass(t), s = (await call('/api/join', { body: { code: c.code, name: 'Gail' } })).cookie
  const put = (text: string, at: number) => call('/api/progress', { as: s, method: 'PUT', body: { state: { ...emptyProgress(), reflect: { m0: { text, t: at } } } } })
  await put('from the wrong clock', Date.now() + 365 * 864e5)
  await new Promise((r) => setTimeout(r, 5))
  await put('newer', Date.now() + 61_000)
  assert.equal((await call('/api/progress', { as: s })).body.state.reflect.m0.text, 'newer')
})
test('a save that changes nothing sends nothing back, a packed save is read, and a big one is refused', async () => {
  const t = await approved('small@s.example'), c = await klass(t), s = (await call('/api/join', { body: { code: c.code, name: 'Hugh' } })).cookie
  const state = { ...emptyProgress(), done: { 'm0:0': { t: 5 } } }
  assert.deepEqual((await call('/api/progress', { as: s, method: 'PUT', body: { state } })).body, { same: true })
  const zip = (x: unknown) => fetch(`${base}/api/progress`, { method: 'PUT', headers: { cookie: s, 'content-type': 'application/json', 'content-encoding': 'gzip' }, body: gzipSync(JSON.stringify(x)) })
  assert.equal((await zip({ state })).status, 200)
  assert.equal((await zip({ state, pad: 'x'.repeat(5_000_000) })).status, 413)
})
test('the class page fetches only what changed', async () => {
  const t = await approved('since@s.example'), c = await klass(t), a = (await call('/api/join', { body: { code: c.code, name: 'Ita' } })).cookie
  await call('/api/join', { body: { code: c.code, name: 'Jack' } })
  const all = await roster(t, c.id)
  assert.equal(all.students.length, 2)
  assert.equal((await roster(t, c.id, all.rev)).students.length, 0)
  await call('/api/progress', { as: a, method: 'PUT', body: { state: { ...emptyProgress(), done: { 'm0:0': { t: 5 } } } } })
  const next = await roster(t, c.id, all.rev)
  assert.deepEqual(next.students.map((x: { name: string }) => x.name), ['Ita'])
  assert.equal(Object.keys(next.seen).length, 2)
})
test('a class can be shared with a substitute and passed on', async () => {
  const t = await approved('one@s.example'), u = await approved('two@s.example'), c = await klass(t)
  await call('/api/join', { body: { code: c.code, name: 'Kate' } })
  assert.equal((await call(`/api/classes/${c.id}`, { as: u })).status, 404)
  assert.equal((await call(`/api/classes/${c.id}/teachers`, { as: t, body: { email: 'nobody@s.example' } })).status, 404)
  assert.equal((await call(`/api/classes/${c.id}/teachers`, { as: t, body: { email: 'two@s.example' } })).body.teachers.length, 1)
  assert.equal((await roster(u, c.id)).students.length, 1)
  assert.equal((await call('/api/classes', { as: u })).body.classes[0].own, false)
  assert.equal((await call(`/api/classes/${c.id}`, { as: u, method: 'DELETE' })).status, 403)
  await call(`/api/classes/${c.id}/teachers`, { as: t, body: { email: 'two@s.example', give: true } })
  assert.equal((await call('/api/classes', { as: u })).body.classes[0].own, true)
  assert.equal((await call(`/api/classes/${c.id}`, { as: t, method: 'DELETE' })).status, 403)
  const id = (await call('/api/me', { as: u })).body.user.id, to = (await call('/api/me', { as: t })).body.user.id
  assert.equal((await call(`/api/admin/teachers/${id}?to=${to}`, { as: boss, method: 'DELETE' })).status, 200)
  assert.equal((await roster(t, c.id)).students.length, 1, 'the class went to a colleague, not with the account')
})
test('students carry on for 30 days after a licence ends, then not', async () => {
  const t = await approved('end@s.example'), c = await klass(t), s = (await call('/api/join', { body: { code: c.code, name: 'Liam' } })).cookie
  const ends = (days: number) => db.prepare('UPDATE schools SET ends = ?').run(new Date(Date.now() - days * 864e5).toISOString().slice(0, 10))
  ends(20); assert.equal((await call('/api/me', { as: s })).body.user.name, 'Liam')
  assert.equal((await call('/api/join', { body: { code: c.code, name: 'New' } })).status, 403)
  ends(40); const me = (await call('/api/me', { as: s })).body
  assert.equal(me.user, null); assert.match(me.closed, /ended/)
  assert.equal((await roster(t, c.id)).students.length, 1, 'the teacher can still get copies of the work')
  ends(-900)
  assert.equal((await call('/api/me', { as: s })).body.user.name, 'Liam')
})
test('Glow Group hears about requests, and the email never holds a student', async () => {
  sent.length = 0
  const t = await teacher('new@s.example')
  await call('/api/access', { as: t, body: { school: 'Coláiste X', role: 'TY' } })
  await call('/api/quote', { body: { school: 'Coláiste Y', contact: 'M', email: 'm@y.example', students: 60 } })
  await wait(async () => sent.length === 2)
  assert.deepEqual(sent.map((x) => x.to[0].email), ['boss@glow.example', 'boss@glow.example'])
  assert.match(sent[0].textContent, /Coláiste X/); assert.match(sent[1].subject, /Coláiste Y/)
})
test('crash reports are counted without anything a student wrote', async () => {
  for (let i = 0; i < 2; i++) await call('/api/oops', { body: { place: '#join-GLOW-ABCDE-XYZXYZ', message: "Cannot read 'my private note' of undefined", version: '1' } })
  const c = (await call('/api/admin', { as: boss })).body.crashes[0]
  assert.equal(c.n, 2); assert.ok(!JSON.stringify(c).includes('private note')); assert.ok(!c.place.includes('ABCDE'))
  assert.equal((await call('/api/health')).body.ok, true)
})
test('a student can take a copy of their own work', async () => {
  const t = await approved('mine@s.example'), c = await klass(t), s = (await call('/api/join', { body: { code: c.code, name: 'Maeve' } })).cookie
  assert.equal((await call('/api/mine', { as: s })).body.name, 'Maeve')
  assert.equal((await call('/api/mine')).status, 401)
})
test('backups: taken, opened, thinned out, locked and restored', () => {
  const dir = mkdtempSync(join(tmpdir(), 'glow-')), live = join(dir, 'live.db'), d = openDb(live)
  d.exec("INSERT INTO teachers (id, provider, sub, name, created_at) VALUES ('t', 'dev', 'x', 'T', 1)")
  const file = takeBackup(d, join(dir, 'b'))
  assert.deepEqual(testBackup(file), { ok: true, students: 0, classes: 0, teachers: 1 })
  d.exec('DELETE FROM teachers'); d.close()
  const secret = lock(readFileSync(file), 'pass')
  assert.ok(!secret.includes('SQLite format'))
  assert.throws(() => unlock(secret, 'wrong'))
  writeFileSync(join(dir, 'x.lock'), secret)
  execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', 'scripts/restore.ts', join(dir, 'x.lock'), live], { env: { ...process.env, BACKUP_KEY: 'pass' } })
  assert.equal(testBackup(live).teachers, 1)
  for (const f of ['2026-12-01T03', '2026-12-28T03', '2026-12-28T09', '2026-12-31T01']) writeFileSync(join(dir, 'b', `glow-${f}.db`), '')
  const kept = () => readdirSync(join(dir, 'b')).filter((f) => f.startsWith('glow-2026-12-') && ['01T03', '28T03', '28T09', '31T01'].some((x) => f.includes(x)))
  tidy(join(dir, 'b'), new Date('2026-12-31T12:00:00Z'))
  assert.deepEqual(kept().sort(), ['glow-2026-12-28T09.db', 'glow-2026-12-31T01.db'], 'the last day, then one a day for a week')
})
test('files sent to outside storage are signed the way Amazon publishes', () => {
  const r = signedPut({ endpoint: 'https://s3.eu-west-1.amazonaws.com', bucket: 'b', region: 'eu-west-1', id: 'ID', secret: 'S', lock: 'x' }, 'k/a.lock', Buffer.from('x'), new Date('2026-12-31T00:00:00Z'))
  assert.equal(r.url, 'https://s3.eu-west-1.amazonaws.com/b/k/a.lock')
  assert.match(r.headers.authorization, /^AWS4-HMAC-SHA256 Credential=ID\/20261231\/eu-west-1\/s3\/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/)
})

test('the class sees its total, its Proving Ground score and the mission of the week, and no other class\'s', async () => {
  const t = await approved('extra@school.example'), c = await klass(t), c2 = await klass(t)
  const join = async (code: string, name: string) => (await call('/api/join', { body: { code, name } })).cookie
  const a = await join(c.code, 'Ann'), b = await join(c.code, 'Bob'), out = await join(c2.code, 'Cat')
  const save = async (as: string, proof: Record<string, number>) => assert.equal((await call('/api/progress', { as, method: 'PUT', body: { state: { ...emptyProgress(), proof } } })).status, 200)
  await save(a, { lane: 60, box: 90 }); await save(b, { lane: 80, 'lane+': 999 })
  assert.equal((await call('/api/class/mission', { as: a })).body.ground, 170)
  assert.equal((await call('/api/class/mission', { as: out })).body.ground, 0)
  const week = weekOf()
  assert.equal((await call('/api/league', { as: a, body: { week, program: parsePython(leagueMission(week).model) } })).status, 200)
  const mine = (await call(`/api/league?week=${week}`, { as: b })).body, theirs = (await call(`/api/league?week=${week}`, { as: out })).body
  assert.equal(mine.rows.length, 1); assert.equal(theirs.rows.length, 0)
  assert.notDeepEqual(mine.total, theirs.total)
  await call(`/api/classes/${c.id}/studio`, { as: t, body: { mission: SAMPLES[0] } })
  const id = (await call(`/api/classes/${c.id}/studio`, { as: t })).body.missions[0].id
  assert.equal((await call(`/api/classes/${c.id}`, { as: t, method: 'PATCH', body: { settings: { mission: id } } })).status, 200)
  assert.equal((await call('/api/studio', { as: a })).body.week, id)
  assert.equal((await call('/api/studio', { as: out })).body.week, '')
})
test('public pages have their own title, other addresses ask not to be listed, and nothing is sent twice', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'glow-site-'))
  mkdirSync(join(dir, 'assets'))
  writeFileSync(join(dir, 'index.html'), '<html><head><title>x</title><meta name="description" content="y" /></head><body></body></html>')
  writeFileSync(join(dir, 'assets', 'a.js'), 'let a = 1')
  const s = buildApp({ ...cfg, staticDir: dir, publicUrl: 'https://portal.example', devLogin: false }, openDb(':memory:'), post).listen(0)
  await new Promise((r) => s.once('listening', r))
  const at = `http://localhost:${(s.address() as AddressInfo).port}`, get = async (p: string, h = {}) => { const r = await fetch(at + p, { headers: h }); return { status: r.status, tag: r.headers.get('etag') ?? '', text: await r.text() } }
  try {
    const school = await get('/schools')
    assert.match(school.text, /<title>For schools \| /); assert.match(school.text, /rel="canonical" href="https:\/\/portal\.example\/schools"/); assert.doesNotMatch(school.text, /noindex/)
    assert.match((await get('/anything')).text, /noindex/)
    assert.equal((await get('/schools', { 'if-none-match': school.tag })).status, 304)
    const js = await get('/assets/a.js')
    assert.equal(js.status, 200); assert.equal((await get('/assets/a.js', { 'if-none-match': js.tag })).status, 304)
    assert.match((await get('/sitemap.xml')).text, /https:\/\/portal\.example\/schools/)
    assert.match((await get('/robots.txt')).text, /Disallow: \/api\//)
    assert.equal((await get('/assets/none.js')).status, 404)
    const climb = await get('/..%2f..%2f..%2f..%2f..%2fetc%2fpasswd')
    assert.ok(climb.status === 403 && !climb.text.includes('root:'))
  } finally { s.close() }
})

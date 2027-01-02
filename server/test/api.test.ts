import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { createHash } from 'node:crypto'
import type { IncomingMessage, Server } from 'node:http'
import { leagueMission, weekOf } from '../../content/daily.ts'
import { emptyProgress, type Progress } from '../../engine/progress.ts'
import { parsePython } from '../../engine/python.ts'
import { buildApp, newWork } from '../app.ts'
import type { Config } from '../config.ts'
import { openDb, purgeExpired, retainUntil } from '../db.ts'
import { SAMPLES } from '../../content/studio.ts'
import { clientIp } from '../http.ts'
import { cleanName, nameAllowed, textAllowed } from '../names.ts'

const cfg: Config = { port: 0, publicUrl: 'http://localhost:1', databasePath: ':memory:', staticDir: './nowhere', google: { clientId: 'gid', clientSecret: 's' }, microsoft: null, adminEmails: ['boss@glow.example'], proxies: 0, ipHeader: '', devLogin: true, sessionDays: 1, mail: null, backupDir: '', offsite: null }
const db = openDb(':memory:')
let server: Server, base = ''
let claims: Record<string, unknown> = {}
const fakeGoogle = (async () => new Response(JSON.stringify({ id_token: `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.x` }))) as unknown as typeof fetch
before(async () => { server = buildApp(cfg, db, fakeGoogle).listen(0); await new Promise((r) => server.once('listening', r)); base = `http://localhost:${(server.address() as AddressInfo).port}` })
after(() => server.close())

type R = { status: number; body: any; cookie: string } // eslint-disable-line @typescript-eslint/no-explicit-any
async function call(path: string, o: { as?: string; body?: unknown; method?: string } = {}): Promise<R> {
  const r = await fetch(base + path, { method: o.method ?? (o.body ? 'POST' : 'GET'), redirect: 'manual', headers: { ...(o.as ? { cookie: o.as } : {}), ...(o.body ? { 'content-type': 'application/json' } : {}) }, body: o.body ? JSON.stringify(o.body) : undefined })
  return { status: r.status, body: await r.json().catch(() => null), cookie: (r.headers.getSetCookie().find((c) => c.startsWith('glow_sid')) ?? '').split(';')[0] }
}
const teacher = async (email: string) => (await call('/api/dev/teacher', { body: { email, name: 'T' } })).cookie
let boss = '', schoolId = ''
async function approved(email: string, seats = 100, dates = { start: '2020-01-01', end: '2090-01-01' }) {
  boss ||= await teacher('boss@glow.example')
  await call('/api/admin/schools', { as: boss, body: { name: `School ${email}`, seats, ...dates } })
  const t = await teacher(email)
  const d = (await call('/api/admin', { as: boss })).body
  schoolId = d.schools.find((s: { name: string }) => s.name === `School ${email}`).id
  const tid = d.teachers.find((x: { email: string }) => x.email === email).id
  assert.equal((await call(`/api/admin/teachers/${tid}`, { as: boss, body: { status: 'approved', schoolId } })).status, 200)
  return t
}
async function klass(t: string, name = 'TY') { return (await call('/api/classes', { as: t, body: { name } })).body.class as { id: string; code: string } }
async function pupil(code: string, name: string) { const r = await call('/api/join', { body: { code, name } }); assert.equal(r.status, 200, r.body?.error); return r.cookie }

test('a new teacher can do nothing until Glow Group approves them', async () => {
  const t = await teacher('new@school.example')
  assert.equal((await call('/api/me', { as: t })).body.user.status, 'pending')
  assert.equal((await call('/api/classes', { as: t })).status, 403)
  assert.equal((await call('/api/classes', { as: t, body: { name: 'x' } })).status, 403)
  assert.equal((await call('/api/admin', { as: t })).status, 403)
  assert.equal((await call('/api/access', { as: t, body: { school: 'A school', role: 'TY' } })).status, 200)
  assert.equal((await call('/api/me', { as: t })).body.user.school, 'A school')
})

test('students cannot open teacher pages, and teachers cannot see each other\'s classes', async () => {
  const a = await approved('a@school.example'), b = await approved('b@school.example')
  const c = await klass(a)
  const s = await pupil(c.code, 'Aoife')
  const id = (await call('/api/me', { as: s })).body.user.id
  for (const p of ['/api/classes', `/api/classes/${c.id}`, `/api/classes/${c.id}/students`, `/api/classes/${c.id}/students/${id}/export`, '/api/admin']) {
    assert.ok([401, 403].includes((await call(p, { as: s })).status), `student ${p}`)
    assert.ok([401, 403].includes((await call(p)).status), `nobody ${p}`)
    if (p !== '/api/classes' && p !== '/api/admin') assert.equal((await call(p, { as: b })).status, 404, `other teacher ${p}`)
  }
  assert.equal((await call(`/api/classes/${c.id}`, { as: b, method: 'DELETE' })).status, 404)
  assert.equal((await call(`/api/classes/${c.id}/students/${id}`, { as: b, method: 'DELETE' })).status, 404)
  assert.equal((await call(`/api/classes/${c.id}/students/${id}/nudge`, { as: b, body: { text: 'hi' } })).status, 404)
  assert.equal((await call(`/api/classes/${c.id}/students`, { as: a })).body.students.length, 1)
})

test('class codes, comeback codes and names', async () => {
  const c = await klass(await approved('codes@school.example'))
  assert.match(c.code, /^GLOW-[A-HJ-NP-Z2-9]{5}$/)
  assert.equal((await call('/api/join', { body: { code: 'GLOW-XXXXX', name: 'Ben' } })).status, 404)
  assert.equal((await call('/api/join', { body: { code: c.code, name: '123' } })).status, 400)
  const one = await pupil(c.code.toLowerCase().replace('-', ' '), 'ben murphy')
  const me = (await call('/api/me', { as: one })).body
  assert.equal(me.user.name, 'Ben')
  const p: Progress = { ...emptyProgress(), done: { 'l:m0-first': { t: 5, stars: 2 } } }
  await call('/api/progress', { as: one, method: 'PUT', body: { state: p } })
  const again = await call('/api/join', { body: { code: c.code, name: '', comeback: me.comeback } })
  assert.equal((await call('/api/progress', { as: again.cookie })).body.state.done['l:m0-first'].stars, 2)
  assert.equal((await call('/api/join', { body: { code: c.code, name: 'Ben', comeback: 'WRONG1' } })).status, 404)
  const other = await klass(await approved('codes2@school.example'))
  assert.equal((await call('/api/join', { body: { code: other.code, name: 'Ben', comeback: me.comeback } })).status, 404)
})

test('names are kept short, first name only, and filtered', () => {
  assert.equal(cleanName('  seán o brien 12 a@b.ie'), 'Seán')
  assert.equal(cleanName('mary-kate'), 'Mary-kate')
  assert.equal(cleanName('aoife m.'), 'Aoife M')
  assert.ok(!nameAllowed('Dick B'))
  for (const n of ['Cassidy', 'Saoirse', 'Dickon', 'Pat', 'Assumpta', 'Titus', 'Hancock']) assert.ok(nameAllowed(n), n)
  for (const n of ['Shithead', 'fuuuuck', 'Dick', 'F-u-c-k', 'Nazi', 'Admin']) assert.ok(!nameAllowed(n), n)
})

test('two devices never overwrite each other', async () => {
  const s = await pupil((await klass(await approved('sync@school.example'))).code, 'Ella')
  const put = (p: Partial<Progress>) => call('/api/progress', { as: s, method: 'PUT', body: { state: { ...emptyProgress(), ...p } } })
  await put({ done: { a: { t: 1, stars: 3 } }, xp: { a: 50 } })
  const r = await put({ done: { a: { t: 9, stars: 1 }, b: { t: 2 } }, xp: { a: 30, b: 10 } })
  assert.deepEqual(r.body.state.done, { a: { t: 1, stars: 3 }, b: { t: 2 } })
  assert.deepEqual(r.body.state.xp, { a: 50, b: 10 })
  assert.equal((await call('/api/progress', { as: s, method: 'PUT', body: { state: { reflect: { m0: { text: 'x'.repeat(9999), t: 1 } }, evil: 1 } } })).body.state.reflect.m0.text.length, 2000)
  assert.equal((await fetch(base + '/api/progress', { method: 'PUT', headers: { cookie: s }, body: '{}' })).status, 415)
})

test('pair mode saves new results to both, and keeps reflections and old work private', async () => {
  const c = await klass(await approved('pair@school.example'))
  const a = await pupil(c.code, 'Ann'), b = await pupil(c.code, 'Bob')
  const code = (await call('/api/me', { as: b })).body.comeback
  await call('/api/progress', { as: a, method: 'PUT', body: { state: { ...emptyProgress(), done: { 'l:old': { t: 1, stars: 1 } }, xp: { 'l:old': 30 } } } })
  assert.equal((await call('/api/pair', { as: a, body: { comeback: code } })).body.name, 'Bob')
  assert.equal((await call('/api/pair', { as: b, body: { comeback: code } })).status, 400)
  await call('/api/progress', { as: a, method: 'PUT', body: { partner: code, state: { ...emptyProgress(), done: { 'l:new': { t: 2, stars: 2 }, 'm0:4': { t: 3 } }, xp: { 'l:new': 40, 'm0:4': 15 }, reflect: { m0: { text: 'private', t: 3 } } } } })
  const st = (await call('/api/progress', { as: b })).body.state
  assert.deepEqual(Object.keys(st.done), ['l:new'])
  assert.deepEqual(st.reflect, {})
  assert.deepEqual(newWork(emptyProgress(), emptyProgress()).days, [])
})

test('the league runs the program itself and rejects made-up scores', async () => {
  const t = await approved('league@school.example')
  const c = await klass(t)
  const a = await pupil(c.code, 'Ann'), b = await pupil(c.code, 'Bob'), out = await pupil((await klass(t, 'Other')).code, 'Out')
  const week = weekOf(), good = parsePython(leagueMission(week).model)
  const send = (as: string, program: unknown, extra = {}) => call('/api/league', { as, body: { week, program, ...extra } })
  assert.equal((await send(a, parsePython('robot.drive(1)'), { time: 0.1, blocks: 1 })).status, 400)
  assert.equal((await send(a, { main: [{ t: 'win' }], defs: [] })).status, 400)
  assert.equal((await send(a, undefined, { time: 0.1 })).status, 400)
  assert.equal((await call('/api/league', { as: a, body: { week: '2020-01-06', program: good } })).status, 400)
  const r = await send(a, good, { time: 0.01 })
  assert.equal(r.status, 200)
  assert.ok(r.body.time > 1)
  await send(a, good)
  const board = async (as: string) => (await call(`/api/league?week=${week}`, { as })).body
  assert.equal((await board(b)).small, true, 'two students are too few for a board')
  assert.equal((await board(b)).boards.time.length, 0)
  for (const n of ['Cat', 'Dan', 'Eve', 'Fay', 'Gus', 'Hal']) await pupil(c.code, n)
  // Nothing is shown until the student who did it says so
  assert.equal((await board(b)).boards.time.length, 0)
  assert.equal((await board(b)).total.done, 1)
  assert.equal((await board(a)).you.posted, false)
  assert.equal((await call('/api/league/post', { as: b, body: { on: true } })).status, 404)
  assert.equal((await call('/api/league/post', { as: a, body: { on: true } })).status, 200)
  const rows = (await board(b)).boards.time
  assert.equal(rows.length, 1)
  assert.equal(rows[0].name, 'Ann')
  assert.equal((await board(out)).boards.time.length, 0)
  assert.equal((await call(`/api/league/run/${rows[0].id}`, { as: out })).status, 404)
  assert.ok((await call(`/api/league/run/${rows[0].id}`, { as: b })).body.py.includes('robot'))
  assert.equal((await call('/api/league/react', { as: a, body: { entry: rows[0].id, kind: 'fast' } })).status, 400)
  assert.equal((await call('/api/league/react', { as: b, body: { entry: rows[0].id, kind: 'hello there' } })).status, 400)
  await call('/api/league/react', { as: b, body: { entry: rows[0].id, kind: 'fast' } })
  assert.deepEqual((await call(`/api/league?week=${week}`, { as: b })).body.boards.time[0].reacts, { fast: 1 })
  await call('/api/league/post', { as: a, body: { on: false } })
  assert.equal((await board(b)).boards.time.length, 0)
  assert.equal((await call(`/api/league/run/${rows[0].id}`, { as: b })).status, 404)
  assert.equal((await call(`/api/classes/${c.id}/league`, { as: t })).body.rows[0].posted, false)
  await call(`/api/classes/${c.id}`, { as: t, method: 'PATCH', body: { settings: { league: false } } })
  assert.equal((await call(`/api/league?week=${week}`, { as: b })).status, 403)
})

test('teachers can message, rename, export and delete a student', async () => {
  const t = await approved('manage@school.example'), c = await klass(t)
  const s = await pupil(c.code, 'Zed')
  const id = (await call('/api/me', { as: s })).body.user.id, at = `/api/classes/${c.id}/students/${id}`
  await call(`${at}/nudge`, { as: t, body: { text: 'Well done' } })
  assert.equal((await call('/api/me', { as: s })).body.nudge.text, 'Well done')
  await call(at, { as: t, method: 'PATCH', body: { name: 'Zoe' } })
  await call('/api/progress', { as: s, method: 'PUT', body: { state: { ...emptyProgress(), reflect: { m0: { text: 'mine', t: 1 } } } } })
  const x = (await call(`${at}/export`, { as: t })).body
  assert.equal(x.name, 'Zoe')
  assert.equal(x.progress.reflect.m0.text, 'mine')
  await call(at, { as: t, method: 'DELETE' })
  assert.equal((await call('/api/me', { as: s })).body.user, null)
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM students WHERE id = ?').get(id) as { n: number }).n, 0)
})

test('licences limit places and dates', async () => {
  const c = await klass(await approved('seats@school.example', 1))
  await pupil(c.code, 'One')
  assert.equal((await call('/api/join', { body: { code: c.code, name: 'Two' } })).status, 403)
  const t = await approved('ended@school.example', 10, { start: '2020-01-01', end: '2020-12-31' })
  assert.equal((await call('/api/classes', { as: t, body: { name: 'x' } })).status, 403)
})

test('invoice requests use our prices, not the sender\'s', async () => {
  for (const [n, w, total] of [[10, false, 300], [60, false, 720], [60, true, 540], [400, false, 1250]] as const) {
    await call('/api/quote', { body: { school: `Q${n}${w}`, contact: 'P', email: 'p@s.example', students: n, workshop: w, total: 1 } })
    assert.equal((await call('/api/admin', { as: boss })).body.quotes.find((q: { school: string }) => q.school === `Q${n}${w}`).total, total)
  }
})

test('class data is deleted on 30 September', async () => {
  assert.equal(retainUntil(new Date('2026-09-10')), '2027-09-30')
  assert.equal(retainUntil(new Date('2027-02-10')), '2027-09-30')
  assert.equal(retainUntil(new Date('2027-08-20')), '2028-09-30')
  const c = await klass(await approved('purge@school.example'))
  const s = await pupil(c.code, 'Old')
  db.prepare("UPDATE classes SET retain_until = '2021-09-30' WHERE id = ?").run(c.id)
  assert.equal(purgeExpired(db, new Date('2021-09-29T12:00:00Z')), 0)
  assert.equal(purgeExpired(db, new Date('2021-09-30T00:10:00Z')), 1)
  assert.equal((await call('/api/me', { as: s })).body.user, null)
})

test('Google sign-in checks the state, the audience and the verified email', async () => {
  const start = async () => {
    const r = await fetch(`${base}/auth/google/start`, { redirect: 'manual' })
    return { state: new URL(r.headers.get('location')!).searchParams.get('state')!, cookie: r.headers.getSetCookie()[0].split(';')[0] }
  }
  const finish = async (state: string, cookie: string) => (await fetch(`${base}/auth/google/callback?code=c&state=${state}`, { redirect: 'manual', headers: { cookie } })).headers
  claims = { sub: 'g1', aud: 'gid', exp: Date.now() / 1000 + 600, email: 'real@school.example', email_verified: true, name: 'Real Teacher' }
  let s = await start()
  assert.match((await finish(s.state, 'glow_oauth=someone-else')).get('location')!, /signin_error/)
  s = await start()
  const h = await finish(s.state, s.cookie)
  assert.equal(h.get('location'), '/#teacher')
  const sid = h.getSetCookie()[0].split(';')[0]
  assert.equal((await call('/api/me', { as: sid })).body.user.status, 'pending')
  for (const bad of [{ aud: 'other' }, { email_verified: false }, { exp: 1 }]) {
    claims = { sub: 'g2', aud: 'gid', exp: Date.now() / 1000 + 600, email: 'x@y.example', email_verified: true, ...bad }
    s = await start()
    assert.match((await finish(s.state, s.cookie)).get('location')!, /signin_error/)
  }
})

test('test sign-in refuses to run on a public address', () => {
  assert.throws(() => buildApp({ ...cfg, publicUrl: 'https://robots.example.ie' }, openDb(':memory:')), /DEV_LOGIN/)
})

test('Studio missions: solved ones only, kept to one class, and either side can take them down', async () => {
  const t = await approved('studio@school.example'), other = await approved('studio2@school.example')
  const c = await klass(t), c2 = await klass(other)
  const s = await pupil(c.code, 'Aoife'), mate = await pupil(c.code, 'Ben'), stranger = await pupil(c2.code, 'Cian')
  const mission = SAMPLES[0], post = (as: string, m: unknown, path = '/api/studio') => call(path, { as, body: { mission: m } })
  assert.equal((await post(s, { ...mission, proof: 'robot.drive(5)' })).status, 400)
  assert.equal((await post(s, { ...mission, title: '' })).status, 400)
  assert.equal((await post(s, { ...mission, brief: 'you shit robot' })).status, 400)
  assert.equal((await post('', mission)).status, 401)
  assert.equal((await post(s, mission)).status, 200)
  assert.equal((await post(t, mission, `/api/classes/${c.id}/studio`)).status, 200)
  assert.equal((await post(other, mission, `/api/classes/${c.id}/studio`)).status, 404)
  const list = (await call('/api/studio', { as: mate })).body.missions
  assert.deepEqual(list.map((x: { by: string; staff: boolean; mine: boolean }) => [x.by, x.staff, x.mine]), [['Teacher', true, false], ['Aoife', false, false]])
  assert.equal((await call('/api/studio', { as: stranger })).body.missions.length, 0)
  await call(`/api/studio/${list[1].id}`, { as: mate, method: 'DELETE' })
  assert.equal((await call('/api/studio', { as: mate })).body.missions.length, 2, 'only the maker or the teacher can remove it')
  await call(`/api/classes/${c.id}/studio/${list[1].id}`, { as: t, method: 'DELETE' })
  assert.equal((await call('/api/studio', { as: mate })).body.missions.length, 1)
  for (const x of ['f u c k this', 'total shit']) assert.ok(!textAllowed(x), x)
  for (const x of ['Ask your teacher. It was hit by a crate, was it?', 'Get to A, then B']) assert.ok(textAllowed(x), x)
})

test('visitors are told apart by the header our host sets, never by one they send', () => {
  const req = (headers: Record<string, string>) => ({ headers, socket: { remoteAddress: '10.0.0.1' } }) as unknown as IncomingMessage
  assert.equal(clientIp(req({ 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '9.9.9.9' }), 1, 'cf-connecting-ip'), '1.1.1.1')
  assert.equal(clientIp(req({ 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '9.9.9.9, 2.2.2.2' }), 1), '2.2.2.2')
  assert.equal(clientIp(req({ 'x-forwarded-for': '9.9.9.9' }), 0), '10.0.0.1')
})
test('a student who keeps coming back stays signed in, and one who does not is signed out', async () => {
  const t = await approved('stay@school.example'), s = (await call('/api/join', { body: { code: (await klass(t)).code, name: 'Aoife', own: true } })).cookie
  const id = createHash('sha256').update(s.split('=')[1]).digest('hex'), left = () => (db.prepare('SELECT expires_at AS e FROM sessions WHERE id = ?').get(id) as { e: number }).e - Date.now()
  assert.equal((await call('/api/me', { as: s })).cookie, '', 'a new sign-in is left alone')
  db.prepare('UPDATE sessions SET expires_at = ? WHERE id = ?').run(Date.now() + 3_600_000, id)
  assert.equal((await call('/api/me', { as: s })).cookie, s, 'the same cookie, with more time')
  assert.ok(left() > 23 * 3_600_000)
  db.prepare('UPDATE sessions SET expires_at = ? WHERE id = ?').run(Date.now() - 1, id)
  assert.equal((await call('/api/me', { as: s })).body.user, null)
})
test('a class closes when its teacher loses access, and goes when the account is deleted', async () => {
  const t = await approved('gone@school.example'), c = await klass(t), s = await pupil(c.code, 'Aoife')
  const id = (await call('/api/me', { as: t })).body.user.id
  assert.equal((await call(`/api/admin/teachers/${id}`, { as: t, method: 'DELETE' })).status, 403)
  await call(`/api/admin/teachers/${id}`, { as: boss, body: { status: 'denied' } })
  assert.equal((await call('/api/join', { body: { code: c.code, name: 'Ben' } })).status, 403)
  assert.equal((await call(`/api/admin/teachers/${id}`, { as: boss, method: 'DELETE' })).status, 200)
  assert.equal((await call('/api/me', { as: s })).body.user, null)
  assert.equal((await call('/api/me', { as: t })).body.user, null)
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?').get(id) as { n: number }).n, 0)
})
test('live lesson: screens follow the teacher, votes are counted without names, and other classes hear nothing', async () => {
  const t = await approved('live@school.example'), other = await approved('live2@school.example')
  const c = await klass(t), c2 = await klass(other)
  const s = await pupil(c.code, 'Aoife'), stranger = await pupil(c2.code, 'Cian')
  const stop = new AbortController()
  const listen = async (path: string, as: string) => {
    const r = await fetch(base + path, { headers: { cookie: as }, signal: stop.signal })
    assert.equal(r.status, 200)
    const got: any[] = [] // eslint-disable-line @typescript-eslint/no-explicit-any
    void (async () => { let buf = ''; const d = new TextDecoder(); try { for await (const x of r.body!) { buf += d.decode(x as Uint8Array, { stream: true }); const parts = buf.split('\n\n'); buf = parts.pop()!; for (const p of parts) if (p.startsWith('data: ')) got.push(JSON.parse(p.slice(6))) } } catch { /* closed by the test */ } })()
    return got
  }
  const until = async (f: () => unknown) => { for (let i = 0; i < 60 && !f(); i++) await new Promise((r) => setTimeout(r, 50)); assert.ok(f(), String(f)) }
  try {
    const mine = await listen('/api/live', s), theirs = await listen('/api/live', stranger), board = await listen(`/api/classes/${c.id}/live`, t)
    const put = (as: string, live: unknown) => call(`/api/classes/${c.id}/live`, { as, method: 'PUT', body: { live } })
    assert.equal((await put(other, { m: 'm5', k: 'main' })).status, 404)
    assert.equal((await put(s, { m: 'm5', k: 'main' })).status, 401)
    assert.equal((await call('/api/live/vote', { as: s, body: { n: 1 } })).status, 409, 'no vote is open yet')
    assert.equal((await put(t, { m: 'm5', k: 'share', eyes: false, vote: true, note: 'anything typed' })).status, 200)
    await until(() => mine.at(-1)?.live?.vote)
    assert.deepEqual(mine.at(-1), { live: { m: 'm5', k: 'share', eyes: false, vote: true }, mine: null }, 'free text is never passed on')
    assert.equal((await call('/api/live/vote', { as: s, body: { n: 9 } })).status, 409)
    assert.equal((await call('/api/live/vote', { as: s, body: { n: 0 } })).status, 200)
    assert.equal((await call('/api/live/vote', { as: s, body: { n: 1 } })).status, 200)
    await until(() => board.at(-1)?.votes[1] === 1)
    assert.equal(board.at(-1).votes[0], 0, 'a changed vote is not counted twice')
    assert.equal(board.at(-1).here, 1)
    assert.ok(!JSON.stringify(board).includes('Aoife'))
    await put(t, { m: 'm5', k: 'main', eyes: true })
    await until(() => mine.at(-1)?.live?.eyes)
    await put(t, null)
    await until(() => mine.at(-1)?.live === null)
    assert.ok(theirs.every((x) => x.live === null))
  } finally { stop.abort() }
})

test('a teacher can add the class list, and each student claims their own place', async () => {
  const t = await approved('list@school.example'), c = await klass(t)
  const r = (await call(`/api/classes/${c.id}/students`, { as: t, body: { names: ['aoife', 'Aoife m', 'Ben Murphy', 'ben', '123', ''] } })).body
  assert.deepEqual(r.added, ['Aoife', 'Aoife M', 'Ben'])
  assert.equal(r.skipped.length, 2)
  const s = await pupil(c.code, 'AOIFE M')
  const list = async () => (await call(`/api/classes/${c.id}/students`, { as: t })).body.students as { id: string; name: string; comeback: string; family: string }[]
  assert.equal((await list()).length, 3, 'signing in does not make a second record')
  assert.equal((await call('/api/me', { as: s })).body.user.name, 'Aoife M')
  assert.equal((await call('/api/join', { body: { code: c.code, name: 'Aoife M' } })).status, 409, 'a name in use cannot be taken again')
  const ben = (await list()).find((x) => x.name === 'Ben')!
  assert.equal((await call('/api/join', { body: { code: c.code, comeback: ben.comeback } })).status, 200, 'a printed card works the first time')
  assert.equal((await call('/api/join', { body: { code: c.code, name: 'Ben' } })).status, 409)
  assert.equal((await call(`/api/classes/${c.id}/students/${ben.id}`, { as: t, method: 'PATCH', body: { name: 'aoife' } })).status, 409)
  const o = await approved('list2@school.example', 2), k = await klass(o)
  const full = (await call(`/api/classes/${k.id}/students`, { as: o, body: { names: ['Ann', 'Bob', 'Cat'] } })).body
  assert.deepEqual([full.added.length, full.skipped[0].name], [2, 'Cat'], 'the licence still counts')
  assert.equal((await call(`/api/classes/${c.id}/students`, { as: o, body: { names: ['X'] } })).status, 404)
  assert.equal((await call(`/api/classes/${c.id}/students`, { as: s, body: { names: ['Zed'] } })).status, 401)
  assert.equal((await call('/api/class', { body: { code: c.code } })).body.name, 'TY')
  assert.equal((await call('/api/class', { body: { code: 'GLOW-ZZZZZ' } })).status, 404)
})

test('parents see progress only, only when it is switched on, and lose access at once', async () => {
  const t = await approved('fam@school.example'), c = await klass(t), set = (families: boolean) => call(`/api/classes/${c.id}`, { as: t, method: 'PATCH', body: { settings: { families } } })
  const a = await pupil(c.code, 'Niamh'), b = await pupil(c.code, 'Oran')
  await call('/api/progress', { as: a, method: 'PUT', body: { state: { ...emptyProgress(), reflect: { m0: { text: 'private words', t: 1 } }, tries: { 'm0-first': 9 }, drives: { rover: 40 } } } })
  const list = (await call(`/api/classes/${c.id}/students`, { as: t })).body.students as { id: string; name: string; family: string }[]
  const code = list.find((x) => x.name === 'Niamh')!.family, other = list.find((x) => x.name === 'Oran')!.family
  assert.match(code, /^HOME-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/)
  assert.equal((await call('/api/family', { body: { code } })).status, 404, 'off until the teacher switches it on')
  assert.equal((await call('/api/me', { as: a })).body.family, null)
  await set(true)
  assert.equal((await call('/api/me', { as: a })).body.family, code)
  const f = await call('/api/family', { body: { code: code.toLowerCase().replaceAll('-', ' ') } })
  const seen = await call('/api/family', { as: f.cookie })
  assert.deepEqual(seen.body.kids.map((k: { name: string }) => k.name), ['Niamh'])
  assert.ok(!/private words|tries|comeback|Oran/.test(JSON.stringify(seen.body)), 'nothing written, no tries, nobody else')
  assert.equal((await call('/api/me', { as: f.cookie })).body.user.kind, 'family')
  for (const p of ['/api/progress', '/api/classes', '/api/admin', `/api/classes/${c.id}/students`, '/api/studio', '/api/class/projects', '/api/live']) assert.ok([401, 403].includes((await call(p, { as: f.cookie })).status), p)
  const two = await call('/api/family', { as: f.cookie, body: { code: other } })
  assert.equal((await call('/api/family', { as: two.cookie })).body.kids.length, 2, 'a second child on the same sign-in')
  const id = list.find((x) => x.name === 'Niamh')!.id
  const fresh = (await call(`/api/classes/${c.id}/students/${id}/family`, { as: t, body: {} })).body.family
  assert.notEqual(fresh, code)
  assert.deepEqual((await call('/api/family', { as: two.cookie })).body.kids.map((k: { name: string }) => k.name), ['Oran'], 'the old code stops at once')
  assert.equal((await call(`/api/classes/${c.id}/students/${id}/family`, { as: a, body: {} })).status, 401)
  await set(false)
  assert.equal((await call('/api/family', { as: two.cookie })).body.kids.length, 0)
  assert.equal((await call('/api/family', { body: { code: 'HOME-AAAA-AAAA' } })).status, 404)
})

test('a student can use a school account, a personal one is refused, and no email is kept', async () => {
  const t = await approved('sso@school.example'), c = await klass(t)
  await call(`/api/classes/${c.id}/students`, { as: t, body: { names: ['Fionn'] } })
  const enter = async (x: Record<string, unknown>) => {
    const r = await fetch(`${base}/auth/google/start?as=student&code=${c.code}`, { redirect: 'manual' })
    const st = new URL(r.headers.get('location')!).searchParams.get('state')!
    claims = { aud: 'gid', exp: Date.now() / 1000 + 60, email_verified: true, ...x }
    const back = await fetch(`${base}/auth/google/callback?code=x&state=${st}`, { redirect: 'manual', headers: { cookie: `glow_oauth=${st}` } })
    return { to: back.headers.get('location')!, cookie: (back.headers.getSetCookie().find((k) => k.startsWith('glow_sid')) ?? '').split(';')[0] }
  }
  const one = await enter({ sub: 'f1', email: 'fionn.kelly@school.example', given_name: 'Fionn', family_name: 'Kelly', hd: 'school.example' })
  assert.equal(one.to, '/#home')
  const me = (await call('/api/me', { as: one.cookie })).body
  assert.equal(me.user.name, 'Fionn')
  assert.equal((await call(`/api/classes/${c.id}/students`, { as: t })).body.students.length, 1, 'takes the place on the list')
  const again = await enter({ sub: 'f1', given_name: 'Fionn', hd: 'school.example' })
  assert.equal((await call('/api/me', { as: again.cookie })).body.user.id, me.user.id)
  const two = await enter({ sub: 'f2', given_name: 'Fionn', family_name: 'Walsh', hd: 'school.example' })
  assert.equal((await call('/api/me', { as: two.cookie })).body.user.name, 'Fionn W')
  const own = await enter({ sub: 'f3', given_name: 'Fionn' })
  assert.match(decodeURIComponent(own.to), /school account.*#join/)
  assert.equal(own.cookie, '')
  assert.ok(!/fionn\.kelly|Kelly|Walsh/.test(JSON.stringify(db.prepare('SELECT * FROM students').all())))
  const wrong = await fetch(`${base}/auth/google/start?as=student&code=GLOW-ZZZZZ`, { redirect: 'manual' })
  assert.match(wrong.headers.get('location')!, /signin_error.*#join/)
})

test('a teacher Glow Group is expecting goes straight in', async () => {
  boss ||= await teacher('boss@glow.example')
  await call('/api/admin/schools', { as: boss, body: { name: 'Expected', seats: 30, start: '2020-01-01', end: '2090-01-01' } })
  const id = (await call('/api/admin', { as: boss })).body.schools.find((s: { name: string }) => s.name === 'Expected').id
  const put = (emails: string, as = boss) => call(`/api/admin/invites/${id}`, { as, method: 'PUT', body: { emails } })
  assert.equal((await put('nope')).status, 400)
  const early = await teacher('early@expected.example')
  assert.equal((await put('Late@Expected.example, early@expected.example')).status, 200)
  assert.equal((await call('/api/me', { as: early })).body.user.status, 'approved', 'someone already waiting is let in')
  assert.equal((await put('x@y.example', early)).status, 403)
  const late = await teacher('late@expected.example')
  assert.equal((await call('/api/me', { as: late })).body.user.school, 'Expected')
  assert.equal((await call('/api/classes', { as: late, body: { name: 'TY', settings: { start: '2027-01-11', days: [4, 1, 9], families: true, open: 99 } } })).body.class.settings.days.join(), '1,4')
  assert.deepEqual((await call('/api/admin', { as: boss })).body.schools.find((s: { name: string }) => s.name === 'Expected').invited, [])
})

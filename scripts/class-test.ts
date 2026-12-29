// A whole class at once, against a real copy of the server: 30 students join, work, vote, lose the
// connection and come back, while the teacher runs a live lesson.   node scripts/class-test.ts [students]
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { LEVELS } from '../content/levels.ts'
import { MODULES, stageKey } from '../content/modules.ts'
import { leagueMission, weekOf } from '../content/daily.ts'
import { emptyProgress, type Progress } from '../engine/progress.ts'
import { parsePython } from '../engine/python.ts'

const N = Number(process.argv[2] ?? 30), port = 8811, base = `http://localhost:${port}`
const db = join(mkdtempSync(join(tmpdir(), 'glow-class-')), 'test.db')
const boot = async () => {
  const s = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/index.ts'], { env: { ...process.env, PORT: String(port), PUBLIC_URL: base, DEV_LOGIN: '1', ADMIN_EMAILS: 'boss@glow.example', DATABASE_PATH: db }, stdio: ['ignore', 'ignore', 'inherit'] })
  for (let i = 0; i < 80; i++) { if (await fetch(`${base}/api/health`).then((r) => r.ok, () => false)) return s; await wait(100) }
  throw new Error('The server did not start')
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const say = (ok: boolean, what: string, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`) }
const times: Record<string, number[]> = {}
type Person = { cookie: string }
async function call(p: Person, path: string, body?: unknown, method = body === undefined ? 'GET' : 'POST') {
  const t = performance.now()
  const r = await fetch(base + path, { method, headers: { ...(p.cookie ? { cookie: p.cookie } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) })
  const c = r.headers.get('set-cookie')
  if (c) p.cookie = c.split(';')[0]
  const x = await r.json()
  ;(times[`${method} ${path.replace(/[0-9a-f-]{36}/g, ':id')}`] ??= []).push(performance.now() - t)
  return { status: r.status, x: x as any } // eslint-disable-line
}
/** Listens to a live line and keeps the last thing said. */
function listen(p: Person, path: string) {
  const ctrl = new AbortController(), out: { last: any; n: number; stop: () => void } = { last: null, n: 0, stop: () => ctrl.abort() }
  void (async () => {
    const r = await fetch(base + path, { headers: { cookie: p.cookie }, signal: ctrl.signal })
    let buf = ''
    for await (const c of r.body!) { buf += Buffer.from(c).toString(); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = /^data: (.*)$/m.exec(buf.slice(0, i)); if (m) { out.last = JSON.parse(m[1]); out.n++ } buf = buf.slice(i + 2) } }
  })().catch(() => null)
  return out
}
/** Work of about the size a student has near the end of the course. */
function work(n: number): Progress {
  const p = emptyProgress(), t = Date.now()
  for (const m of MODULES) m.stages.forEach((_, i) => { p.done[stageKey(m, i)] = { t, stars: 3 } as never; p.xp[stageKey(m, i)] = 20 })
  for (const l of LEVELS) { p.done[`l:${l.id}`] = { t, stars: 3 } as never; p.tries[l.id] = 1 + (n % 7) }
  for (const m of MODULES) p.reflect[m.id] = { text: `Student ${n}. ${'I changed the turn because the robot stopped short. '.repeat(8)}`, t } as never
  return p
}

let server = await boot()
try {
  const boss: Person = { cookie: '' }
  await call(boss, '/api/dev/teacher', { email: 'boss@glow.example', name: 'Boss' })
  const made = await call(boss, '/api/classes', { name: 'TY Load' }), cls = made.x.class
  say(made.status === 201, 'teacher makes a class')

  // Everyone types the code in the same few seconds, from one school address
  const people: (Person & { back?: string; id?: string })[] = Array.from({ length: N }, () => ({ cookie: '' }))
  const joined = await Promise.all(people.map((p, i) => call(p, '/api/join', { code: cls.code, name: `${['Aoife', 'Ben', 'Ciara', 'Sam'][i % 4]} ${'ABCDEFGHIJ'[Math.floor(i / 4)]}` })))
  say(joined.every((r) => r.status === 200), `${N} students join at once`)
  const me = await Promise.all(people.map((p) => call(p, '/api/me')))
  me.forEach((r, i) => { people[i].back = r.x.comeback; people[i].id = r.x.user.id })
  say(new Set(people.map((p) => p.back)).size === N, 'every comeback code is different')

  // Live lesson
  const board = listen(boss, `/api/classes/${cls.id}/live`), screens = people.map((p) => listen(p, '/api/live'))
  await wait(400)
  const start = performance.now()
  await call(boss, `/api/classes/${cls.id}/live`, { live: { m: 'm5', k: 'share', eyes: false, vote: true } }, 'PUT')
  while (performance.now() - start < 3000 && !screens.every((s) => s.last?.live?.vote)) await wait(5)
  say(screens.every((s) => s.last?.live?.vote), 'every screen follows the teacher', `${Math.round(performance.now() - start)} ms`)
  const votes = await Promise.all(people.map((p, i) => call(p, '/api/live/vote', { n: i % 3 })))
  say(votes.every((v) => v.status === 200), 'everyone votes at once')

  // Everyone saves a full course of work, three times over, with a vote count going out
  for (let round = 0; round < 3; round++) {
    const r = await Promise.all(people.map((p, i) => call(p, '/api/progress', { state: { ...work(i), tries: { 'm0-first': round + 1 } } }, 'PUT')))
    say(r.every((x) => x.status === 200), `everyone saves at once, round ${round + 1}`)
  }
  await wait(1300)
  say(board.last?.votes?.reduce((a: number, b: number) => a + b, 0) === N && board.last.here === N, 'the board counts every vote and every screen', JSON.stringify(board.last?.votes))
  await Promise.all(people.map((p) => call(p, '/api/class/mission')))
  await Promise.all(people.map((p) => call(p, '/api/class/projects')))
  const roster = await call(boss, `/api/classes/${cls.id}/students`)
  say(roster.x.students.length === N && roster.x.students.every((s: any) => Object.keys(s.state.reflect).length === MODULES.length), 'the teacher sees everyone\'s work', `${Math.round(JSON.stringify(roster.x).length / 1000)} KB`)
  say(roster.x.students.every((s: any) => { const i = people.findIndex((p) => p.id === s.id); return s.state.reflect.m0.text.startsWith(`Student ${i}.`) }), 'nobody has anybody else\'s work')

  // The league runs each program again on the server
  const mission = leagueMission(weekOf()), program = parsePython(mission.model)
  const runs = await Promise.all(people.map((p) => call(p, '/api/league', { week: weekOf(), program })))
  say(runs.every((r) => r.status === 200), 'everyone enters the league at once')

  // The server restarts in the middle of the lesson
  const t0 = performance.now()
  const gone = new Promise((r) => server.once('exit', r))
  server.kill('SIGTERM')
  const quick = await Promise.race([gone.then(() => true), wait(8000).then(() => false)])
  say(quick, 'the server stops cleanly with a class connected', `${Math.round(performance.now() - t0)} ms`)
  if (!quick) { server.kill('SIGKILL'); await gone }
  screens.forEach((s) => s.stop()); board.stop()
  server = await boot()
  const back = await Promise.all(people.map((p) => call(p, '/api/progress')))
  say(back.every((r, i) => r.status === 200 && r.x.state.reflect.m0?.text.startsWith(`Student ${i}.`)), 'all work and every sign-in survives a restart')
  const again = people.map((p) => listen(p, '/api/live'))
  await wait(400)
  say(again.every((s) => s.last?.live?.m === 'm5' && s.last.live.vote), 'the live lesson carries on after the restart')
  again.forEach((s) => s.stop())
  // A new device, with the comeback code
  const fresh: Person = { cookie: '' }
  await call(fresh, '/api/join', { code: cls.code, comeback: people[3].back })
  say((await call(fresh, '/api/progress')).x.state.reflect.m0.text.startsWith('Student 3.'), 'a comeback code brings the work to a new device')
} catch (e) { say(false, 'stopped', String(e)) }
console.log('\nSlowest reply and middle reply, in milliseconds:')
for (const [k, v] of Object.entries(times)) { v.sort((a, b) => a - b); console.log(`  ${String(Math.round(v[v.length - 1])).padStart(5)} ${String(Math.round(v[v.length >> 1])).padStart(5)}  ${k}`) }
console.log(bad ? `${bad} problems` : 'all clear')
server.kill('SIGKILL')
process.exit(bad ? 1 : 0)

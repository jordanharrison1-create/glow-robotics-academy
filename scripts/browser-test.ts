// Runs the built site against the real server in a real browser. Build first: npm run build.
//   npm run test:browser              everything
//   npm run test:browser -- flows     one part: flows, layout, access, crawl or sync
// Uses Playwright from this machine. Set PLAYWRIGHT_DIR if it is installed somewhere else.
import { piloted, readSticks } from '../content/matches.ts'
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { CASES } from '../content/cases.ts'
import { JOBS } from '../content/jobs.ts'
import { MODULES, stageKey } from '../content/modules.ts'
import { packSnap } from '../content/family.ts'
import { encodeMission, SAMPLES } from '../content/studio.ts'

const { chromium } = createRequire(process.env.PLAYWRIGHT_DIR ?? '/opt/node-tools/')('playwright')
const PARTS = ['flows', 'layout-dark', 'layout-light', 'access', 'crawl', 'sync', 'games']
const part = process.argv[2]
if (!part || part === 'layout') {
  const run = PARTS.filter((p) => !part || p.startsWith(part))
  const codes = await Promise.all(run.map((p) => new Promise<number>((r) => spawn(process.execPath, [process.argv[1], p], { stdio: 'inherit' }).on('exit', (c) => r(c ?? 1)))))
  process.exit(codes.some(Boolean) ? 1 : 0)
}
const port = 8800 + PARTS.indexOf(part)
const base = `http://localhost:${port}`
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/index.ts'], { env: { ...process.env, PORT: String(port), PUBLIC_URL: base, DEV_LOGIN: '1', ADMIN_EMAILS: 'boss@glow.example', DATABASE_PATH: join(mkdtempSync(join(tmpdir(), 'glow-')), 'test.db') }, stdio: ['ignore', 'ignore', 'inherit'] })
for (let i = 0; i < 50 && !(await fetch(`${base}/api/health`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100))
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
/** The page of a step, by what it is, so the order of a lesson can change without breaking these tests. */
const step = (key: string) => { for (const m of MODULES) for (let i = 0; i < m.stages.length; i++) if (stageKey(m, i) === key) return `${m.id}-${i + 1}`; throw new Error(`no step ${key}`) }
/* eslint-disable @typescript-eslint/no-explicit-any */
let bad = 0
const say = (ok: boolean, what: string, more = '') => { if (!ok) bad++; if (!ok || part === 'flows') console.log(`${ok ? 'ok  ' : 'FAIL'} ${part}: ${what}${more ? ` (${more})` : ''}`) }
const outside: string[] = []
const missing = new Set<string>()
async function open(o: any = {}, settings: any = {}) {
  const c = await browser.newContext(o)
  await c.addInitScript((s: any) => { if (!localStorage['glow-settings']) localStorage['glow-settings'] = JSON.stringify({ quality: 'low', view: '2d', motion: false, sound: false, ...s }) }, settings)
  const p = await c.newPage()
  p.on('pageerror', (e: Error) => say(false, 'page error', `${p.url()} ${e.message}`))
  p.on('console', (m: any) => /Content Security|Refused/.test(m.text()) && say(false, 'blocked by our own security rules', m.text()))
  p.on('request', (r: any) => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) outside.push(r.url()) })
  p.on('response', (r: any) => { if (/\/art\//.test(r.url()) && !/^image/.test(r.headers()['content-type'] ?? 'image')) missing.add(r.url()) })
  return p
}
const go = async (p: any, h: string, wait = 350) => { await p.goto(`${base}/#${h}`); await p.waitForFunction(() => !document.querySelector('.spin') && !!document.querySelector('main')?.textContent, null, { timeout: 15000 }).catch(async () => { throw new Error(`#${h} never finished loading: ${await p.evaluate(() => document.querySelector('.spin')?.parentElement?.outerHTML.slice(0, 200) ?? 'empty page')}`) }); await p.waitForTimeout(wait) }
const api = (p: any, path: string, body?: any, method = body ? 'POST' : 'GET') => p.evaluate(async ([u, b, m]: any) => { const r = await fetch(u, { method: m, headers: b ? { 'content-type': 'application/json' } : {}, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, body: await r.json() } }, [path, body, method])
async function makeClass() {
  const t = await open({ viewport: { width: 1280, height: 800 } })
  await go(t, 'teacher')
  await api(t, '/api/dev/teacher', { email: 'boss@glow.example', name: 'Test Boss' })
  const code = (await api(t, '/api/classes', { name: 'TY Test' })).body.class.code as string
  await t.reload()
  return { t, code }
}

/** The front page film: labels over the drawing, then the build, then the robot that stays alive. */
async function film() {
  const p = await open({ viewport: { width: 390, height: 844 } }, { motion: true })
  await go(p, '')
  await p.waitForSelector('.hf.live .hr-note.on b', { timeout: 15000 })
  say(await p.evaluate(() => [...document.querySelectorAll('.hr-note.on')].every((n) => !!n.textContent && !!n.getBoundingClientRect().width)), 'labels flash over the drawing before it is built')
  // Android's in-app browser shows a grey play symbol in a film that has not started, so the drawing has to cover it
  say(await p.evaluate(() => { const i = document.querySelector('.hf-reel img')!, v = document.querySelectorAll<HTMLVideoElement>('.hf-reel video'); return getComputedStyle(i).opacity === '1' && [...v].every((x) => /webp$/.test(x.poster)) }), 'the drawing covers the film until it moves')
  await p.waitForSelector('.hf[data-at="live"] .hf-reel.done', { timeout: 40000 })
  await p.waitForFunction(() => { const v = document.querySelector<HTMLVideoElement>('.hf-reel video')!; return !v.paused && v.currentTime > 0.5 }, null, { timeout: 15000 })
  say(true, 'the film builds the robot, then the finished robot keeps moving')
  const r = await p.evaluate(() => fetch('/film/alive-s.mp4', { headers: { range: 'bytes=0-1' } }).then(async (x) => [x.status, x.headers.get('content-type'), (await x.arrayBuffer()).byteLength].join(' ')))
  say(r === '206 video/mp4 2', 'Safari can ask for part of a film', r)
  await p.context().close()
  const q = await open({ viewport: { width: 390, height: 844 } })
  await go(q, '')
  say(await q.evaluate(() => !document.querySelector('.hf video') && document.querySelectorAll('.hf .hr-pic img').length === 2), 'with movement off the front page shows a still picture')
  await q.context().close()
}

/** With movement on, everything that arrives as you scroll must have arrived, and still be there when you scroll back. */
async function arrivals() {
  const p = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { motion: true })
  for (const h of ['', 'robots', 'join', 'family', 'schools', 'home', 'jobs', 'drive', 'arena', 'ground']) {
    await go(p, h, 600)
    await p.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 160)) } })
    await p.waitForTimeout(3200)
    const r = await p.evaluate(() => {
      scrollTo(0, 0)
      // Once the front page film plays, it stands where its first picture was (film() checks that)
      const pics = [...document.querySelectorAll<HTMLImageElement>('main img')].filter((i) => !i.matches('.u-line,.an-full') && !i.closest('.hf.live') && i.getClientRects().length)
      const gone = pics.filter((i) => {
        const b = i.getBoundingClientRect()
        // The far end of a row you swipe loads when it is swiped to
        if (!i.complete || !i.naturalWidth) return b.left < innerWidth && b.right > 0
        for (let e: HTMLElement | null = i; e; e = e.parentElement) { const c = getComputedStyle(e); if (+c.opacity < 0.05 || c.visibility === 'hidden' || /inset\(100%/.test(c.clipPath)) return true }
        return false
      }).map((i) => i.getAttribute('src')!)
      return { n: pics.length, gone: [...new Set(gone)] }
    })
    say(!r.gone.length, `with movement on, all ${r.n} pictures on #${h || 'front page'} arrive and stay`, r.gone.slice(0, 6).join(', '))
  }
  await p.context().close()
}
async function flows() {
  if (process.env.ONLY !== 'arrivals') await film()
  if (process.env.ONLY === 'film') return
  await arrivals()
  if (process.env.ONLY === 'arrivals') return
  const { t, code } = await makeClass()
  await go(t, 'teacher-class')
  const text = () => t.locator('body').innerText() as Promise<string>
  say(!/Aoife|Sample class|made up/.test(await text()) && /No data yet/.test(await text()), 'a signed-in teacher sees no sample names or numbers')

  // By touch, on a phone
  const s = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await go(s, `join-${code}`)
  await s.getByLabel('First name or nickname').fill('Tara')
  await s.getByRole('button', { name: 'Join', exact: true }).tap()
  await s.waitForURL(/#home/)
  say(true, 'a student joins with a code and a first name')
  await go(s, step('l:m0-bay4'))
  const value = async (n: number, i: number) => { await s.locator('.b-val').nth(i).tap(); await s.locator('.sheet input').fill(String(n)); await s.getByRole('button', { name: 'Done' }).tap() }
  await s.locator('.palette').getByRole('button', { name: /Turn right/ }).tap()
  await s.locator('.palette').getByRole('button', { name: /Drive/ }).first().tap()
  await value(50, 0); await value(90, 1); await value(85, 2)
  await s.locator('.runbar .main').tap()
  await s.locator('.result.ok').waitFor({ timeout: 25000 })
  say(true, 'a whole program is built and passed by touch, with no dragging')
  {
    const l = await open({ viewport: { width: 1100, height: 700 } }, { view: '3d' })
    await go(l, 'level-m3-long')
    await l.locator('.stage canvas').waitFor({ timeout: 30000 })
    const reset = l.getByRole('button', { name: 'Put the view back' }), b = (await l.locator('.stage').boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2
    const none = (await reset.count()) === 0
    await l.mouse.move(x, y); await l.mouse.down(); await l.mouse.move(x + 60, y - 20, { steps: 4 }); await l.mouse.up()
    await reset.click()
    await l.waitForTimeout(100)
    const back = (await reset.count()) === 0
    await l.getByRole('button', { name: /^Camera/ }).focus()
    await l.keyboard.press('ArrowLeft')
    say(none && back && (await reset.count()) === 1, 'a 3D site turns by dragging or with the arrow keys, and goes back with one tap')
    await l.close()
  }
  say(!!(await s.locator('.lab [aria-live]').innerText()).match(/drove|turned/i), 'the run is described in words for screen readers', (await s.locator('.lab [aria-live]').innerText()).slice(0, 90))
  await s.waitForTimeout(2600)
  await go(t, 'teacher-class'); await t.reload(); await t.waitForTimeout(900)
  say(/Tara/.test(await text()) && /The route is blocked|1/.test(await text()), 'the teacher sees the result')

  // Wi-Fi drops in the middle of a lesson
  await s.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise((r) => setTimeout(r, 1500))))
  await s.reload(); await s.waitForTimeout(600)
  await s.context().setOffline(true)
  await s.reload(); await s.waitForTimeout(900)
  await go(s, step('l:m2-fix'))
  await s.locator('.blocks .b-main').first().tap(); await s.getByRole('button', { name: 'Move down' }).tap()
  await s.locator('.runbar .main').tap()
  await s.locator('.result.ok').waitFor({ timeout: 25000 })
  say(/offline/i.test(await s.locator('body').innerText()), 'the lesson reopens and works with no Wi-Fi')
  await s.context().setOffline(false)
  await s.waitForTimeout(3500)
  let st = (await api(s, '/api/progress')).body.state
  if (!st.done['l:m2-fix']) { await s.waitForTimeout(4000); st = (await api(s, '/api/progress')).body.state }
  say(!!st.done['l:m2-fix'] && !!st.done['l:m0-bay4'], 'work done offline reaches the server afterwards, and nothing is lost')

  // Build a mission, prove it, post it, and the teacher sees it
  await go(s, 'studio')
  await s.getByRole('button', { name: 'Test track' }).tap()
  await s.getByRole('button', { name: /Prove it can be done/ }).tap()
  // The mission comes half built: a crate stands in front of the robot, so it goes round
  for (const n of [/Turn right/, /^Drive$/, /Turn left/, /^Drive$/]) await s.locator('.palette').getByRole('button', { name: n }).tap()
  await value(90, 0); await value(70, 1); await value(90, 2); await value(65, 3)
  await s.locator('.runbar .main').tap()
  await s.locator('.result.ok').waitFor({ timeout: 25000 })
  await s.getByRole('button', { name: /Share it/ }).tap()
  await s.getByLabel('Name').fill('Corner shop')
  await s.getByRole('button', { name: /Post it to your class/ }).tap()
  await s.getByRole('button', { name: /Your class can see it/ }).waitFor({ timeout: 8000 })
  await go(t, 'studio'); await t.waitForTimeout(700)
  say(/Corner shop/.test(await text()), 'a student builds, solves and posts a mission, and the teacher sees it')

  // A live lesson: the student's screen follows, votes and pauses
  await go(s, 'home')
  await go(t, 'teacher-play-m5'); await t.waitForTimeout(600)
  await t.getByRole('button', { name: 'Go live' }).click()
  await s.getByRole('link', { name: 'Go there' }).waitFor({ timeout: 8000 })
  await t.getByRole('button', { name: /^Share/ }).first().click()
  await t.getByRole('button', { name: 'Vote on it' }).click()
  await s.getByRole('button', { name: 'As a backup' }).tap()
  await t.getByText('1 of 1 have voted').waitFor({ timeout: 8000 })
  await t.getByRole('button', { name: 'Eyes up' }).click()
  await s.getByText('Eyes on the board').waitFor({ timeout: 8000 })
  await t.getByRole('button', { name: 'Screens back on' }).click()
  await s.getByText('Eyes on the board').waitFor({ state: 'detached', timeout: 8000 })
  await t.getByRole('button', { name: /Stop live/ }).click()
  await s.locator('.livebar').waitFor({ state: 'detached', timeout: 8000 })
  say(true, 'student screens follow a live lesson, vote, pause and are let go')

  // Shared tablet
  await go(s, 'home')
  await s.getByRole('button', { name: 'Settings' }).tap()
  await s.getByRole('button', { name: 'Sign out' }).tap(); await s.waitForTimeout(700)
  await go(s, `join-${code}`)
  await s.getByLabel('First name or nickname').fill('Rob')
  await s.getByRole('button', { name: 'Join', exact: true }).tap()
  await s.waitForURL(/#home/); await s.waitForTimeout(1800)
  st = (await api(s, '/api/progress')).body.state
  say(Object.keys(st.done).length === 0, 'the next student on a shared tablet starts clean')
  await go(s, 'teacher')
  say(/for teachers/i.test(await s.locator('main').innerText()), 'a student cannot open teacher pages')

  // Keyboard only
  const k = await open({ viewport: { width: 1280, height: 800 } })
  await go(k, step('l:m0-first'))
  const tabTo = async (sel: string) => { for (let i = 0; i < 70; i++) { await k.keyboard.press('Tab'); if (await k.evaluate((x: string) => !!document.activeElement?.matches(x), sel)) return true } return false }
  const a = await tabTo('.b-val')
  await k.keyboard.press('Enter'); await k.waitForTimeout(200)
  await tabTo('.sheet input'); await k.keyboard.press('Control+A'); await k.keyboard.type('90'); await k.keyboard.press('Enter'); await k.waitForTimeout(150)
  await k.keyboard.press('Control+Enter')
  const won = await k.locator('.result.ok').waitFor({ timeout: 20000 }).then(() => true, () => false)
  say(a && won, 'a challenge is finished with the keyboard only')

  {
  // Dragging, with a mouse and with a finger
  const names = (p: any) => p.$$eval('.blocks .b-main', (l: any[]) => l.map((e) => e.innerText.trim()).join(','))
  await go(k, 'level-m2-fix')
  const was = await names(k), from = (await k.locator('.b-main').nth(0).boundingBox())!, to = (await k.locator('.b-main').nth(2).boundingBox())!
  await k.mouse.move(from.x + 20, from.y + 20); await k.mouse.down(); await k.mouse.move(to.x + 20, to.y + 40, { steps: 8 }); await k.waitForTimeout(120); await k.mouse.up(); await k.waitForTimeout(150)
  const now = await names(k)
  say(was !== now && was.split(',').sort().join() === now.split(',').sort().join(), 'a block can be dragged to a new place with a mouse')
  const f = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await go(f, 'level-m2-fix')
  const cdp = await f.context().newCDPSession(f), n0 = (await names(f)).split(',').length
  const chip = (await f.locator('[data-chip]').first().boundingBox())!, first = (await f.locator('.b-main').first().boundingBox())!
  const touch = (type: string, x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
  await touch('touchStart', chip.x + 30, chip.y + 20)
  for (let i = 1; i <= 8; i++) { await touch('touchMove', chip.x + 30 + ((first.x - chip.x) * i) / 8, chip.y + 20 + ((first.y - chip.y) * i) / 8); await f.waitForTimeout(25) }
  await f.waitForTimeout(120); await touch('touchEnd'); await f.waitForTimeout(150)
  say((await names(f)).split(',').length === n0 + 1, 'a block can be pulled out of the tray with a finger')
  }

  // Python
  await go(k, step('l:m8-edit'))
  await k.locator('.py-edit textarea').fill('while True:\n    x = 1')
  await k.keyboard.press('Control+Enter')
  await k.locator('.result.no').waitFor({ timeout: 25000 })
  say(true, 'an endless loop stops safely', (await k.locator('.result').innerText()).split('\n').slice(0, 2).join(': '))
  // Going back over a run that failed
  await go(k, 'level-m6-dog')
  await k.locator('.runbar .main').first().click()
  await k.locator('.result.no').waitFor({ timeout: 25000 })
  await k.getByRole('button', { name: 'Rewind' }).click()
  const clockAt = () => k.locator('.stage-top .mono').innerText()
  const end = await clockAt()
  await k.locator('.rewind input').fill('1')
  await k.waitForTimeout(400)
  say((await clockAt()) !== end && (await k.locator('[data-b].run').count()) > 0, 'a failed run can be wound back, and shows the block that was running', `${end} to ${await clockAt()}`)
  await k.getByRole('button', { name: 'Fix it' }).click()
  say((await k.locator('.rewind').count()) === 0 && (await k.locator('[data-chip]').count()) > 0, 'after winding back, the program can be changed')
  await go(k, step('l:m8-edit'))
  await k.locator('.py-edit textarea').fill('for i in range(3)\n    robot.drive(30)')
  await k.waitForTimeout(200)
  say(/colon/i.test(await k.locator('.py-err').innerText()), 'Python mistakes are explained in plain English', await k.locator('.py-err').innerText())
  await k.locator('.py-edit textarea').fill('for i in range(3):')
  await k.locator('.py-edit textarea').press('End')
  await k.keyboard.insertText('\n')
  await k.waitForTimeout(150)
  await k.keyboard.insertText('robot.drive(30)')
  say((await k.locator('.py-edit textarea').inputValue()) === 'for i in range(3):\n    robot.drive(30)', 'a tablet keyboard that hides its keys still gets the indent', JSON.stringify(await k.locator('.py-edit textarea').inputValue()))
  await k.locator('.py-edit textarea').fill('for i in range(3):\n    robot.drive(30)')
  await k.keyboard.press('Control+Enter')
  await k.locator('.result.ok').waitFor({ timeout: 25000 })
  say(true, 'a Python program passes')

  // An experiment from guess to finding, then the inquiry
  await go(k, 'experiments-brake')
  await k.locator('.opts .opt').nth(1).click()
  for (const v of [0, 3, 6]) { await k.locator('.xs button').nth(v).click(); await k.getByRole('button', { name: 'Run the test' }).click() }
  await k.getByRole('button', { name: 'Run the rest' }).click()
  say((await k.locator('.chart .dot').count()) === 9, 'an experiment puts every result on the graph', String(await k.locator('.chart .dot').count()))
  await k.locator('.claims .opt').nth(2).click()
  await k.locator('.note-box textarea').fill('At 20 it took 1.4 cm to stop and at 40 it took 6 cm.')
  await k.locator('.won').waitFor({ timeout: 5000 })
  await go(k, 'inquiry', 900)
  await k.locator('.claims .opt').nth(3).click()
  await k.locator('.note-box textarea').fill('It was set to 45 on the night the floor was wet. The test sheet shows nobody had tried both of those together before.')
  await k.locator('.rig input').nth(1).fill('34')
  await k.getByRole('button', { name: 'Run all four tests' }).click()
  await k.locator('.changes button').first().click()
  await k.locator('.won').waitFor({ timeout: 5000 })
  await go(k, 'folder-moments', 700)
  say(/Twice as fast[\s\S]*The Inquiry|The Inquiry[\s\S]*Twice as fast/.test(await k.locator('main').innerText()), 'finished investigations become evidence in the folder')

  // The TY folder: set a goal, look back at it, choose a moment, present, and show somebody at home
  const y = await open({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await y.goto(base)
  await api(y, '/api/join', { code, name: 'Roisin' })
  await go(y, 'folder')
  await y.reload()
  await go(y, 'folder-goals')
  await y.getByRole('button', { name: 'Career Exploration' }).tap()
  await y.locator('.goal-new input').fill('Ask my aunt about her job')
  await y.getByRole('button', { name: 'Add this goal' }).tap()
  await y.getByRole('button', { name: 'Partly' }).tap()
  await y.locator('.goal textarea').fill('She is hard to catch but I got ten minutes')
  await go(y, 'folder-back')
  await y.locator('main textarea').fill('word '.repeat(35))
  await go(y, 'folder')
  say((await y.locator('.folder-parts .done').count()) === 3, 'a goal, a review and a look back fill three parts of the folder', String(await y.locator('.folder-parts .done').count()))
  await go(y, 'folder-print')
  say(/Ask my aunt about her job[\s\S]*Partly\.[\s\S]*ten minutes/.test(await y.locator('.folder-paper').innerText()), 'the printed folder holds the goal and the review')
  await go(y, 'folder-show', 900)
  for (let i = 0; i < 2; i++) await y.getByRole('button', { name: 'Next' }).tap()
  say(/What changed|Any questions/i.test(await y.locator('.film-text').innerText()), 'the folder can be presented full screen')
  await go(y, 'folder-share')
  await y.getByRole('link', { name: /See the page/ }).tap()
  await y.waitForSelector('.family')
  const home = await open({ viewport: { width: 390, height: 844 } })
  await home.goto(y.url())
  await home.waitForSelector('.family')
  say(/Roisin/.test(await home.locator('.fam-top').innerText()) && /Ask my aunt/.test(await home.locator('.family').innerText()), 'a parent can open the page with no account')
  await y.waitForTimeout(3500)
  const mine = (await api(t, `/api/classes/${(await api(t, '/api/classes')).body.classes[0].id}/students`)).body.students.find((x: any) => x.name === 'Roisin')
  await go(t, `teacher-folder-${mine?.id}`, 900)
  say(/Ask my aunt about her job/.test(await text()), 'the teacher can read the folder')
  await go(t, 'teacher-year', 900)
  const box = t.getByLabel('Roisin, Interview')
  await box.fill('21')
  await t.getByText('Saved.', { exact: true }).waitFor({ timeout: 8000 })
  await t.reload()
  await t.waitForSelector('.year-table')
  say((await t.getByLabel('Roisin, Interview').inputValue()) === '21', 'draft credits are saved a moment after typing')

  // Making a class by hand, then its printed card and family slip
  await go(t, 'teacher-setup-new')
  await t.getByLabel('Class name').fill('TY Wednesday')
  await t.getByLabel(/First names, one on each line/).fill('Aoife K\nAoife M\nBen')
  await t.getByRole('switch', { name: /Let parents follow along/ }).or(t.getByLabel(/Let parents follow along/)).first().click()
  await t.getByRole('button', { name: 'Make the class' }).click()
  await t.waitForSelector('.big-code')
  await t.waitForTimeout(600)
  const made = (await api(t, '/api/classes')).body.classes.find((x: any) => x.name === 'TY Wednesday')
  const kids = (await api(t, `/api/classes/${made.id}/students`)).body.students
  say(kids.length === 3 && made.settings.families, 'a teacher makes a class with a student list and parents switched on', String(kids.length))
  await go(t, 'teacher-print-cards', 700)
  say(['Aoife K', 'Aoife M', 'Ben'].every((n) => kids.some((k: any) => k.name === n)) && /Aoife K[\s\S]*Ben/.test(await text()), 'login cards print for everyone')
  const kid = kids.find((x: any) => x.name === 'Aoife K')
  const card = await open({ viewport: { width: 390, height: 844 } })
  await go(card, `join-${made.code}-${kid.comeback}`)
  await card.getByRole('button', { name: 'Join', exact: true }).click()
  await card.waitForURL(/#home/, { timeout: 8000 }).catch(() => null)
  say((await api(card, '/api/me')).body.user?.name === 'Aoife K', 'a printed card signs the right student in')
  const mum = await open({ viewport: { width: 390, height: 844 } })
  await go(mum, 'parent')
  await mum.getByLabel('Family code').fill(kid.family)
  await mum.getByRole('button', { name: 'Open', exact: true }).click()
  await mum.waitForSelector('.fam-road')
  say(/Aoife K/.test(await mum.locator('main').innerText()) && !/Aoife M/.test(await mum.locator('main').innerText()), 'a parent signs in with a family code and sees one student')
  say([401, 403].includes((await api(mum, `/api/classes/${made.id}/students`)).status), 'a parent cannot reach the class list')

  // Test Drive by keyboard and by thumb
  const d1 = await open({ viewport: { width: 1000, height: 700 } }, { view: '3d' })
  await go(d1, 'drive-rover', 800)
  await d1.getByRole('button', { name: /^Start/ }).click()
  await d1.waitForSelector('.ph-drive', { timeout: 30000 })
  await d1.keyboard.down('w')
  await d1.waitForFunction(() => +(document.querySelector('[data-k=speed]')?.textContent ?? 0) > 10, null, { timeout: 30000 })
  await d1.keyboard.up('w')
  say(true, 'a robot can be driven with the keyboard')
  await d1.getByRole('button', { name: 'Pause' }).click()
  say(await d1.getByRole('button', { name: 'Carry on' }).isVisible(), 'a drive can be paused')

  // The Arena: by hand, then a brain, then a classmate's brain by its code
  await go(d1, 'arena-football', 800)
  await d1.getByRole('button', { name: /^Start/ }).click()
  await d1.waitForSelector('.arena.ph-drive', { timeout: 30000 })
  await d1.keyboard.down('w')
  await d1.waitForFunction(() => document.querySelector('.h-score [data-k=time]')?.textContent !== '1:30', null, { timeout: 30000 })
  await d1.keyboard.up('w')
  say(true, 'a football match runs with a robot driven by hand')
  await go(d1, 'arena-sumo', 800)
  await d1.getByRole('button', { name: 'Your brain' }).click()
  await d1.getByRole('button', { name: /^Edit brain/ }).click()
  await d1.getByRole('button', { name: 'Add a line' }).click()
  await d1.getByRole('button', { name: /^Play 20/ }).click()
  await d1.waitForFunction(() => /won/.test(document.querySelector('.ar-tally b')?.textContent ?? '') && !/Match/.test(document.querySelector('.ar-trial .btn')?.textContent ?? 'Match'), null, { timeout: 60000 })
  const sent = (await d1.locator('.ar-code').innerText()).trim()
  await d1.getByRole('button', { name: 'Watch it play' }).last().click()
  await go(d1, `arena-sumo-${sent}`, 800)
  say(await d1.locator('.rivals [aria-pressed=true]', { hasText: 'Classmate' }).isVisible(), 'a brain can be sent as a code and played against', sent)

  // Movement on: everything on the front page must have arrived by the time it has been scrolled past
  const f = await open({ viewport: { width: 390, height: 760 } }, { motion: true })
  await go(f, '')
  for (let y = 0; y < (await f.evaluate(() => document.documentElement.scrollHeight)); y += 600) { await f.evaluate((n: number) => scrollTo(0, n), y); await f.waitForTimeout(150) }
  await f.waitForTimeout(1200)
  const late = await f.evaluate(() => [document.querySelectorAll('[data-rise]').length, [...document.querySelectorAll('[data-rise]')].filter((e) => getComputedStyle(e).opacity !== '1').length, document.querySelectorAll('.route li:not(.passed)').length])
  say(late[0] > 10 && !late[1] && !late[2], 'with movement on, everything arrives as you scroll', late.join(', '))
  say(outside.length === 0, 'nothing is loaded from any other company', outside[0])
}

const SNAP = { name: 'Aoife', done: ['m0', 'm1', 'm5'], rank: 'Technician', when: '2027-01-11', moments: [{ title: 'Kept going on The square, the short way', line: 'Passed it on try 7.', why: 'I nearly gave up on this one.' }], goals: [{ text: 'Try five times before I ask for help', how: 'met' as const }], drives: [{ kind: 'rover', time: 31.4 }] }
const STUDENT = ['', 'home', 'play', 'extras', 'extra-ai', 'extra-hearing', 'extra-client', 'extra-arena', 'extra-debate', 'level-x-hearing', 'case-c15', 'case-c16', 'case-c17', 'night', 'level-night-ward', 'relay', 'level-relay-air', 'build', 'build-hill', 'sabotage', 'bug-nothing', 'm0-1', 'm0-2', 'm0-3', 'm0-4', 'm0-5', 'm0-6', 'm0-7', 'm1-1', 'm1-2', 'm3-2', 'm6-5', 'm7-3', 'm8-2', 'm8-5', 'm8-6', 'm2-5', 'm7-6', 'm9-2', 'm10-2', 'm10-3', 'm11-2', 'm11-3', 'm3-3', 'm3-7', 'handbook', 'handbook-m3', 'handbook-m8', 'experiments', 'experiments-brake', 'inquiry', 'jobs', 'jobs-hospital', 'robots', 'robots-dog', 'level-f-arm-sort', 'level-m10-help', 'level-m6-dog', 'case-c9', 'case-c12', 'debug', 'level-j-port-lap', 'python', 'check', 'level-p-maze', 'level-p-var', 'studio', 'play-WzEsIk92ZXIgdGhlIHJvb2Z0b3BzIiwiUGljayB1cCB0aGUgYm94LCBmbHkgaXQgb3ZlciB0aGUgaG91c2UgYW5kIHNldCBpdCBkb3duIG9uIHN0b3AgMS4gVGhlbiBsYW5kLiIsNywicyIsWzUwLDg1LDBdLFsxMCw5LDEzLDAsMSw3LDcsMCwwLDEsNiwwLDgsOCwxLDBdLDAsMCwicm9ib3QudXAoMjApXG5yb2JvdC5kcml2ZSgxNSlcbnJvYm90LmRvd24oMTApXG5yb2JvdC5ncmFiKClcbnJvYm90LnVwKDUwKVxucm9ib3QuZHJpdmUoNTApXG5yb2JvdC5kb3duKDQwKVxucm9ib3QucmVsZWFzZSgpXG5yb2JvdC50dXJuKDkwKVxucm9ib3QuZHJpdmUoMjIpXG5yb2JvdC5kb3duKDIwKSJd', 'play-WzFd', `play-${encodeMission(SAMPLES[1])}`, 'debug', 'stop', 'league', 'league-crews', 'league-you', 'matches', 'match-new', 'match-new-demo-6.sumo', 'match-s1', 'match-s3', 'portfolio', 'story', 'certificate', 'drive', 'drive-rover', 'drive-dog', 'arena', 'arena-football', 'arena-sumo', 'ground', 'ground-lane', 'ground-test-lane', 'folder', 'folder-goals', 'folder-growth', 'folder-civic', 'folder-moments', 'folder-back', 'folder-interview', 'folder-log', 'folder-share', 'folder-print', 'folder-show', 'family', `family-${packSnap(SNAP)}`, 'family-sample', 'join', 'join-GLOW-ABCDE', 'teacher-signin', 'parent', 'schools', 'privacy', 'privacy-students', 'speed']
const TEACHER = ['teacher', 'teacher-crews', 'teacher-crews-show', 'teacher-extras', 'teacher-night', 'teacher-extra-night', 'teacher-extra-hearing', 'teacher-extra-ai-print', 'teacher-cup', 'teacher-print-crib-m5', 'teacher-groups', 'teacher-inquiry', 'teacher-replay', 'teacher-report-demo-2', 'teacher-training', 'teacher-print-module', 'teacher-play-m5', 'teacher-lessons', 'teacher-lesson-m3', 'teacher-play-m3', 'teacher-class', 'teacher-student-demo-2', 'teacher-setup', 'teacher-setup-new', 'teacher-print-cards', 'teacher-print-families', 'teacher-print', 'teacher-print-plan-m3', 'teacher-print-rubric', 'teacher-print-map', 'teacher-answer-m6-dog', 'teacher-year', 'teacher-folder-demo-1', 'teacher-interview-demo-1']
const DONE = { v: 1, done: Object.fromEntries(['l:m0-first', 'm0:1', 'l:m0-bay4', 'm0:3', 'm0:4'].map((k) => [k, { t: 1, stars: 2 }])), xp: { a: 400 }, reflect: { m0: { text: 'The robot turned the other way and I had to think about which way it was facing.', t: 1 } }, best: { 'm0-first': { py: 'robot.drive(90)', time: 4.2, blocks: 1, stars: 3, t: 1 } }, plan: { team: 'Team One', user: 'An older person who lives alone', need: 'Help to carry a cup', job: '', steps: 'Drive, stop', sensors: ['Distance'], test: 'It works if nothing spills', site: 'home', zone: 'person', py: 'robot.drive(40)', t: 1 }, drives: { rover: 31.4 }, proof: { lane: 88 }, folder: { 'goal:1790000000000': { text: 'Try five times before I ask for help', a: 'growth', t: 1 }, 'review:1790000000000': { text: 'I counted, and it took seven.', a: 'part', t: 1 }, 'pick:first': { text: 'It was the first time anything I wrote moved.', a: '1', t: 1 }, 'dim:growth': { text: 'I used to delete everything when it went wrong. Now I change one number at a time and write down what happened, and that works better for me.', t: 1 }, 'log:2027-01-11.1': { text: 'Mower square', a: '60', t: 1 } } }
const only = process.argv[3]?.split(',')
async function pages(width: number, theme: string, each: (p: any, name: string) => Promise<void>) {
  const p = await open({ viewport: { width, height: width < 700 ? 760 : width < 1000 ? 1024 : 800 } }, { theme })
  await p.addInitScript((d: any) => { localStorage['glow-progress'] = JSON.stringify(d) }, DONE)
  for (const h of STUDENT) if (!only || only.includes(h)) { await go(p, h, 120); await each(p, `#${h}`) }
  await go(p, 'teacher'); await p.getByRole('button', { name: /sample class/ }).click()
  for (const h of TEACHER) if (!only || only.includes(h)) { await go(p, h, 120); await each(p, `#${h}`) }
  await p.context().close()
}
async function layout(theme: string) {
  await Promise.all([360, 390, 768, 1280, 1920].map((w) => pages(w, theme, async (p, name) => {
    const r = await p.evaluate(() => {
      const out: string[] = []
      const over = document.documentElement.scrollWidth - innerWidth
      if (over > 1) out.push(`scrolls sideways by ${over}px`)
      // Buttons and links must not sit on top of each other or run off the screen.
      const els = [...document.querySelectorAll<HTMLElement>('button,a[href],input,select,textarea')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.skip,.sr,details:not([open]) > :not(summary)') && !e.matches('.py-edit textarea') })
      const boxes = els.map((e) => ({ e, b: e.getBoundingClientRect(), fixed: !!e.closest('.tabbar,.top,.palette,.runbar,.player-foot,.result,.stage-tools,.code-bar,.path') }))
      for (const { e, b } of boxes) if ((b.right > innerWidth + 1 || b.left < -1) && !e.closest('.unit-strip,.path,.places,.lineup,.palette,.reel,.scroll,.py')) out.push(`off screen: ${e.innerText.slice(0, 30)}`)
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const x = boxes[i], y = boxes[j]
        if (x.fixed || y.fixed || x.e.contains(y.e) || y.e.contains(x.e)) continue
        const w = Math.min(x.b.right, y.b.right) - Math.max(x.b.left, y.b.left), h = Math.min(x.b.bottom, y.b.bottom) - Math.max(x.b.top, y.b.top)
        if (w > 3 && h > 3) out.push(`overlap: "${x.e.innerText.slice(0, 20)}" and "${y.e.innerText.slice(0, 20)}"`)
      }
      // Text cut off inside a button
      for (const { e } of boxes) if (e.matches('.btn,.chip,.opt') && e.scrollWidth > e.clientWidth + 2) out.push(`cut off: ${e.innerText.slice(0, 30)}`)
      // A robot is always shown whole. Only the faint drawings behind text may run off an edge.
      for (const i of document.querySelectorAll<HTMLImageElement>('main img[src*="art/unit/"]')) {
        const q = i.getBoundingClientRect(), s = getComputedStyle(i)
        if (!i.naturalWidth || !q.width || +s.opacity < 0.05) continue
        const a = i.naturalWidth / i.naturalHeight, k = s.objectFit === 'contain', w = k ? Math.min(q.width, q.height * a) : q.width, h = k ? Math.min(q.height, q.width / a) : q.height
        const at = s.objectPosition.split(' ').map((v) => parseFloat(v) / 100), x = q.left + (q.width - w) * at[0], y = q.top + (q.height - h) * at[1]
        let l = x, t = y, r = x + w, b = y + h, row = false
        for (let e = i.parentElement; e && e !== document.body; e = e.parentElement) {
          const c = getComputedStyle(e), z = e.getBoundingClientRect()
          if (/auto|scroll/.test(c.overflowX)) row = true
          else if (c.overflowX === 'visible' && !/polygon|inset/.test(c.clipPath)) continue
          if (!row) { l = Math.max(l, z.left); r = Math.min(r, z.right) }
          t = Math.max(t, z.top); b = Math.min(b, z.bottom)
        }
        const seen = (Math.max(0, r - l) * Math.max(0, b - t)) / (w * h)
        if (seen < 0.97) out.push(`${i.src.split('/').pop()} is cut off, ${Math.round(seen * 100)}% shows`)
        if (!k && s.objectFit === 'fill' && Math.abs(q.width / q.height / a - 1) > 0.03) out.push(`${i.src.split('/').pop()} is stretched`)
      }
      return [...new Set(out)].slice(0, 4)
    })
    say(!r.length, `${name} at ${w}px`, r.join('; '))
  })))
}
async function access() {
  const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
  await Promise.all([[390, 'dark'], [390, 'light'], [1280, 'dark'], [1280, 'light']].map(([w, theme]) => pages(w as number, theme as string, async (p, name) => {
    await p.evaluate(axe)
    // A block that has scrolled part of the way under the block tray is a full-size target again once it is scrolled into view
    const v = await p.evaluate(() => (window as any).axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }).then((r: any) => r.violations.map((x: any) => (x.id === 'target-size' ? { ...x, nodes: x.nodes.filter((n: any) => !(n.any.some((a: any) => /partially obscured/.test(a.message)) && document.querySelector(n.target.at(-1))?.closest('.b'))) } : x)).filter((x: any) => x.nodes.length).map((x: any) => `${x.id}: ${x.nodes.slice(0, 2).map((n: any) => `${n.target} ${(n.any[0]?.message ?? '').slice(0, 110)}`).join(' | ')}`)))
    say(!v.length, `${name} ${w}px ${theme}`, v.join(' ;; '))
  })))
}
/** Opens every step of every module, every job and every case, and moves every slider. Nothing may break. */
/** Saved work: a dropped connection, two tabs, and two students taking turns on one tablet. */
async function sync() {
  const { t, code } = await makeClass()
  await api(t, `/api/classes/${(await api(t, '/api/classes')).body.classes[0].id}`, { settings: { open: 11 } }, 'PATCH')
  const a = await open({ viewport: { width: 390, height: 844 } }, { motion: false }), ctx = a.context()
  await a.goto(base)
  await api(a, '/api/join', { code, name: 'Aoife' })
  await go(a, 'home')
  await a.reload()
  await a.waitForFunction(() => localStorage['glow-dirty'] === '0', null, { timeout: 8000 })
  const back = (await api(a, '/api/me')).body.comeback
  const reflect = async (p: any, m: string, text: string) => { await go(p, m); await p.locator('main textarea').first().fill(text, { timeout: 5000 }); await p.getByRole('button', { name: 'Save to my portfolio' }).click() }
  const stored = async (p: any) => (await api(p, '/api/progress')).body.state.reflect as Record<string, { text: string }>
  const words = 'one two three four five six seven eight nine'
  // The connection drops
  await ctx.setOffline(true)
  await reflect(a, step('m0:4'), `first ${words}`)
  await a.waitForTimeout(2200)
  say(await a.evaluate(() => localStorage['glow-dirty'] === '1'), 'work done offline is marked as unsaved')
  await go(a, 'home')
  await a.getByRole('button', { name: 'Settings' }).first().click({ timeout: 5000 })
  await a.getByRole('button', { name: 'Sign out' }).click()
  await a.waitForFunction(() => !localStorage['glow-owner'], null, { timeout: 5000 }).catch(() => null)
  const left = await a.evaluate(() => ({ prog: localStorage['glow-progress'] ?? '', all: JSON.stringify({ ...localStorage }) }))
  say(!left.prog.includes('first one two') && left.all.includes('first one two'), 'signing out offline keeps the work aside, out of the next student\'s sight')
  await go(a, 'join')
  say(/Aoife/.test(await a.locator('.held-note').innerText().catch(() => '')), 'the sign-in page says whose work is waiting')
  await ctx.setOffline(false)
  await a.waitForTimeout(1500)
  await a.reload()
  await a.waitForTimeout(1200)
  say((await api(a, '/api/me')).body.user === null, 'signing out offline ends the sign-in once the connection is back')
  // A different student first: they must not get it, or be told what it says
  await api(a, '/api/join', { code, name: 'Cian' })
  await a.reload()
  await a.waitForFunction(() => localStorage['glow-dirty'] === '0', null, { timeout: 8000 })
  say(Object.keys((await stored(a)) ?? {}).length === 0, 'the next student does not get it')
  await go(a, 'home')
  await a.getByRole('button', { name: 'Settings' }).first().click({ timeout: 5000 })
  await a.getByRole('button', { name: 'Sign out' }).click()
  await a.waitForFunction(() => !localStorage['glow-owner'], null, { timeout: 8000 })
  await api(a, '/api/join', { code, comeback: back })
  await a.reload()
  await a.waitForFunction(() => localStorage['glow-dirty'] === '0', null, { timeout: 20000 }).catch(() => null)
  say((await stored(a)).m0?.text.startsWith('first'), 'it goes into the right record when its owner signs in again')
  // The server fails once, with no change of connection
  let fails = 1
  await a.route('**/api/progress', (r: any) => (r.request().method() === 'PUT' && fails-- > 0 ? r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }) : r.continue()))
  await reflect(a, step('m1:3'), `second ${words}`)
  await a.waitForTimeout(8500)
  say((await stored(a)).m1?.text.startsWith('second'), 'a failed save tries again without being asked')
  // Two tabs of one student, both offline
  const b = await ctx.newPage()
  await go(b, 'home')
  await ctx.setOffline(true)
  await reflect(a, step('m2:4'), `third ${words}`)
  await reflect(b, `m3-${MODULES[3].stages.length}`, `fourth ${words}`)
  const m3 = await b.evaluate(() => Object.keys(JSON.parse(localStorage['glow-progress']).reflect).join())
  say(['m0', 'm1', 'm2', 'm3'].every((x) => m3.includes(x)), 'two tabs do not overwrite each other', m3)
  await ctx.setOffline(false)
  await a.waitForFunction(() => localStorage['glow-dirty'] === '0', null, { timeout: 20000 }).catch(() => null)
  // Another student takes over in the second tab, while the first tab is still open
  await go(b, 'home')
  await b.getByRole('button', { name: 'Settings' }).first().click({ timeout: 5000 })
  await b.getByRole('button', { name: 'Sign out' }).click()
  await b.waitForFunction(() => !localStorage['glow-owner'], null, { timeout: 8000 })
  await api(b, '/api/join', { code, name: 'Ben' })
  await b.reload()
  await b.waitForFunction(() => localStorage['glow-dirty'] === '0', null, { timeout: 8000 })
  await a.waitForTimeout(1500)
  await reflect(a, step('m0:4'), `ben ${words}`)
  await a.waitForTimeout(3000)
  const ben = await stored(b)
  say(ben.m0?.text.startsWith('ben') && Object.keys(ben).length === 1, 'a second student never picks up the first one\'s work', Object.keys(ben).join())
  const c = await open({ viewport: { width: 390, height: 844 } }, { motion: false })
  await c.goto(base)
  await api(c, '/api/join', { code, comeback: back })
  const mine = await stored(c)
  say(mine.m0.text.startsWith('first') && !!mine.m1 && !!mine.m2 && !!mine.m3, 'the first student gets everything back on another device', Object.keys(mine).join())
  // Work done before anyone signed in is not given to whoever signs in next
  const g = await open({ viewport: { width: 390, height: 844 } }, { motion: false })
  await g.goto(base)
  await reflect(g, step('m0:4'), `guest ${words}`)
  await api(g, '/api/join', { code, name: 'Dara' })
  await g.reload()
  await g.waitForSelector('.ask-cover', { timeout: 8000 })
  say(!(await stored(g))?.m0, 'work from before signing in waits for an answer')
  await g.getByRole('button', { name: 'No, leave it out' }).click()
  await g.waitForTimeout(1500)
  say(!(await stored(g))?.m0 && !(await g.evaluate(() => localStorage['glow-progress'].includes('guest one'))), 'work that is not theirs stays out')
  // The tablet loses its 3D picture
  const w = await open({ viewport: { width: 390, height: 844 } }, { motion: false, view: '3d' })
  await go(w, 'level-m0-first', 300)
  await w.waitForSelector('.stage canvas', { timeout: 20000 })
  await w.waitForTimeout(1500)
  const lose = () => w.evaluate(() => { const x = document.querySelector('.stage canvas') as HTMLCanvasElement; (x.getContext('webgl2') as WebGL2RenderingContext).getExtension('WEBGL_lose_context')!.loseContext() })
  {
    await lose()
    say(/3D view stopped/.test(await w.locator('.stage-wait').first().innerText({ timeout: 3000 }).catch(() => '')), 'losing the 3D picture is explained')
    await w.waitForTimeout(3500)
    say(await w.evaluate(() => { const x = document.querySelector('.stage canvas') as HTMLCanvasElement | null; return !!x && !(x.getContext('webgl2') as WebGL2RenderingContext).isContextLost() }), 'the 3D picture starts again')
    await lose(); await w.waitForTimeout(3500); await lose(); await w.waitForTimeout(1200)
    say(await w.locator('.stage.flat').count() === 1, 'after three losses the flat view takes over')
  }
  await t.close()
}
/** A class match between two students on two devices, through a real server, and what the class and its teacher see of it. */
async function classMatch() {
  const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, { t, code } = await makeClass(), id = (await api(t, '/api/classes')).body.classes[0].id
  await api(t, `/api/classes/${id}`, { settings: { open: 11, matchAll: true, crews: true } }, 'PATCH')
  const join = async (name: string) => { const p = await open(phone); await p.goto(base); await api(p, '/api/join', { code, name }); await p.reload(); await p.waitForFunction(() => localStorage['glow-dirty'] === '0', null, { timeout: 8000 }); return p }
  const a = await join('Aoife'), b = await join('Ben'), press = (p: any, name: string | RegExp) => p.getByRole('button', { name, exact: typeof name === 'string' }).or(p.getByRole('link', { name, exact: typeof name === 'string' })).first().click({ timeout: 10000 })
  // Aoife drives the Quay sprint and sends it
  await go(a, 'match-new', 700)
  await press(a, 'Ben'); await press(a, 'Play your side')
  await a.waitForTimeout(400)
  const d = JSON.parse(await a.evaluate(() => localStorage['glow-match'])) as { seed: number; games: string[] }
  const hands = (p: any, keen: number) => p.evaluate((l: unknown[]) => { (globalThis as any).glowHands = (x: any) => l[Math.min(l.length - 1, Math.round(x.sim.t * 50))] }, readSticks(piloted(d.games[0], d.seed, 0, keen)!, 20000)!)
  const drive = async (p: any, keen: number) => { await hands(p, keen); await press(p, 'Play'); await press(p, 'Start'); await p.getByRole('group', { name: 'Result' }).waitFor({ timeout: 120000 }); await press(p, /Back to the match/) }
  await drive(a, 0.8); await press(a, 'Send it to Ben')
  await a.getByRole('heading', { name: 'Sent to Ben' }).waitFor({ timeout: 8000 })
  say(await a.evaluate(() => !localStorage['glow-match']), 'a sent match is not left on the device')
  // Ben is told, races her and wins
  await go(b, 'home', 900)
  say(/A classmate has challenged you/.test(await b.locator('main').innerText()), 'the missions page says somebody is waiting')
  await go(b, 'matches', 700)
  await b.locator('.cm-list a').first().click()
  await press(b, 'Play my side'); await b.waitForTimeout(300)
  await drive(b, 1); await press(b, 'Send my answer')
  await b.getByRole('heading', { name: 'You beat Aoife' }).waitFor({ timeout: 8000 })
  await press(b, 'That was close'); await b.waitForTimeout(400)
  await go(a, 'matches', 900)
  say(/Ben won/.test(await a.locator('.cm-list').innerText()), 'the sender sees how it ended')
  await a.locator('.cm-list a').first().click()
  await a.getByText('Ben says: that was close').waitFor({ timeout: 8000 })
  const times = [await a.locator('.cm-table td.num').allInnerTexts(), (await b.locator('.cm-table td.num').allInnerTexts()).reverse()].map((l) => l.map((x: string) => x.replace(/[^\d.]/g, '')).join(' '))
  say(times[0] === times[1] && times[0].length > 8, 'both are shown the same times', times.join(' / '))
  // The rest of the class table, signed in
  for (const h of ['league', 'league-crews', 'league-you', 'matches', 'match-new']) { await go(a, h, 700); say(await a.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `#${h} fits a phone when signed in`) }
  await go(a, 'league-crews', 700)
  say(/Your three points/i.test(await a.locator('main').innerText()), 'a student sees their own crew points')
  await go(t, 'teacher-crews', 900)
  const desk = await t.locator('main').innerText()
  say(/Aoife and Ben/.test(desk) && /Quay sprint/.test(desk), 'the teacher sees who played whom')
  await go(t, 'teacher-crews-show', 900)
  say(!/Aoife|Ben/.test(await t.locator('main').innerText()), 'the big screen names no student')
  await api(t, `/api/classes/${id}`, { settings: { matches: 'off' } }, 'PATCH')
  await a.goto(base); await go(a, 'matches', 900)
  say(/matches are off/i.test(await a.locator('main').innerText()), 'a teacher can switch matches off')
  for (const p of [a, b, t]) await p.context().close()
}
/** The games added on 31 December 2026: each is played as far as a result. */
async function games() {
  await classMatch()
  const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, lvl = JOBS.find((j) => j.id === 'f-worker-check')!
  const p = await open(phone)
  await go(p, 'build-hill', 600)
  for (const t of ['Large battery', 'Treaded', 'Strong', 'Sound']) await p.locator('.build-kit fieldset button', { hasText: t }).click()
  await p.getByRole('button', { name: 'Send it out' }).click()
  await p.waitForTimeout(3000)
  say(/build:hill/.test(await p.evaluate(() => localStorage['glow-progress'] ?? '')) || /what went|try|star|budget|hill/i.test(await p.locator('main').innerText()), 'build to a brief gives a result')
  await go(p, 'night', 600)
  say((await p.locator('main').innerText()).length > 200, 'rescue night opens')
  await go(p, 'relay', 600)
  await p.locator('input[aria-label="Leg code"]').first().fill('nonsense')
  await p.locator('form button, .row button').last().click().catch(() => null)
  say((await p.locator('main').innerText()).length > 200, 'a bad relay code does no harm')
  await p.context().close()
  // Break it and send it: break a working program, send the link, mend it on another device
  const q = await open({ ...phone, permissions: ['clipboard-read', 'clipboard-write'] })
  await q.addInitScript((s: string) => { localStorage['glow-progress'] ??= s }, JSON.stringify({ v: 1, done: { [`l:${lvl.id}`]: { t: 1, stars: 3 } }, xp: {}, best: { [lvl.id]: { py: lvl.model, time: 10, blocks: 9, stars: 3, t: 5 } } }))
  await go(q, 'sabotage', 600)
  await q.locator('.sab-lines button:not(:disabled)').nth(2).click()
  await q.locator('[aria-label="How to break it"] button').first().click()
  const link = await q.getByRole('link', { name: 'Try it yourself' }).getAttribute('href')
  const r = await open(phone)
  await go(r, link!.slice(1), 600)
  say(/Case: Quality check/.test(await r.locator('main').innerText()), 'a broken program opens for somebody else')
  await r.getByRole('button', { name: 'Run', exact: true }).click()
  await r.waitForSelector('.result', { timeout: 60000 }).catch(() => null)
  say(await r.locator('.result').count() > 0 && !/Mission complete/i.test(await r.locator('.result').innerText()), 'the broken program fails')
  // Two players and a match
  for (const [g, o] of [['sumo', { two: true, kind: 'rover', kind2: 'dog' }], ['football', { kind: 'rover', team: true, kind2: 'worker', foe: 'champ' }]] as const) {
    const a = await open(phone)
    await a.addInitScript((x: string) => { localStorage['glow-arena'] = x }, JSON.stringify(o))
    await go(a, `arena-${g}`, 2500)
    await a.getByRole('button', { name: 'Start', exact: true }).click()
    await a.waitForTimeout(6000)
    say(await a.getByRole('button', { name: 'Start', exact: true }).count() === 0, `${g} starts`)
    await a.context().close()
  }
}
async function crawl() {
  const all = [...MODULES.flatMap((m) => m.stages.map((_, i) => `${m.id}-${i + 1}`)), ...JOBS.map((j) => `level-${j.id}`), ...CASES.map((c) => `case-${c.id}`)]
  await Promise.all([0, 1, 2, 3].map(async (n) => {
    const p = await open({ viewport: { width: 390, height: 844 } }, { motion: true })
    for (const h of all.filter((_, i) => i % 4 === n)) {
      await go(p, h, 60)
      const sliders = p.locator('main input[type=range]')
      for (let i = 0; i < (await sliders.count()); i++) for (const k of ['Home', 'End', 'ArrowLeft']) { await sliders.nth(i).focus().catch(() => { throw new Error(`a slider on #${h} cannot be reached`) }); await p.keyboard.press(k) }
      await p.waitForTimeout(60)
      say((await p.locator('main').innerText().catch(() => '')).length > 20, `#${h} shows something`)
    }
  }))
  // A colour chosen on the Robots page is kept, and a locked one is only tried on
  const paint = await open({ viewport: { width: 390, height: 844 } }, { motion: false })
  await go(paint, 'robots-dog', 600)
  await paint.locator('.paint').getByRole('button', { name: /Silver/ }).click()
  say(/rank 9/.test(await paint.locator('.paint p').innerText()), 'a locked colour says when it opens')
  await paint.reload()
  await paint.waitForSelector('.paint p')
  say((await paint.locator('.paint p').innerText()).trim() === 'Original', 'a locked colour is not kept')
  // Someone whose browser is set to very large text
  const big = await open({ viewport: { width: 390, height: 844 } }, { motion: false })
  await big.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { document.documentElement.style.fontSize = '175%' }))
  for (const [i, h] of ['', 'home', 'jobs', 'robots', 'league', 'play', 'portfolio', 'debug', 'schools', 'teacher'].entries()) {
    await big.goto(`${base}/?big=${i}#${h}`)
    await big.waitForTimeout(500)
    say(await big.evaluate(() => document.documentElement.classList.contains('big-text') && document.documentElement.scrollWidth <= innerWidth + 1), `large text fits: #${h}`, String(await big.evaluate(() => document.documentElement.scrollWidth)))
    const hit = await big.evaluate(() => { const p = document.querySelector('.shot.big .in'), im = document.querySelector('.shot.big > img'); return !!p && !!im && im.getBoundingClientRect().top < p.getBoundingClientRect().bottom - 2 })
    say(!hit, `large text clears the picture: #${h}`)
  }
  say(all.length > 100, 'enough pages to be worth it', String(all.length))
}
try { await (part === 'games' ? games() : part === 'crawl' ? crawl() : part === 'sync' ? sync() : part === 'flows' ? flows() : part === 'access' ? access() : layout(part.slice(7))) } catch (e) { say(false, 'stopped', (e as Error).message.split('\n').slice(0, 4).join(' ')) }
say(!missing.size, 'every picture exists', [...missing].slice(0, 5).join(', '))
console.log(`${part}: ${bad ? `${bad} problems` : 'all clear'}`)
await browser.close()
server.kill()
process.exit(bad ? 1 : 0)

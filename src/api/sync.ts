import { amount, capTimes, cleanProgress, emptyProgress, isBlank, mergeProgress, type Progress } from '../../engine/progress.ts'
import { now } from '../../engine/clock.ts'
import { KEY, ls, progress } from '../store.ts'
import { api, ApiError, backend, isPreview, setBackend, student, type ClassInfo, type ClassSettings, type Me, type RosterEntry } from './client.ts'
import { getGuest, hold, likeMine, setGuest, takeHeld } from './held.ts'

// Keeps this device and the school's server in step. The device always saves first, so lessons never
// wait for the network. Both sides combine copies rather than overwrite, so nothing is lost if a
// student works on two devices or goes offline half way through.
//
// Tablets are shared, so work never moves from one person to another by itself. When a sign-in ends with
// something unsaved, that work is set aside for the same student. Work done before anyone signed in is only
// added after a yes. See held.ts.

const OWNER = 'glow-owner' // which signed-in student this device's saved work belongs to
const NAME = 'glow-owner-name' // their first name, class and class code, to say whose unsaved work this is
const DIRTY = 'glow-dirty' // there is work here the server hasn't seen
const LEAVE = 'glow-leave' // someone signed out while offline: tell the server when we can
const SEEN = 'glow-last' // when somebody last touched this device
const PARTNER = 'glow-partner'
let timer: ReturnType<typeof setTimeout> | null = null
let applying = false
let on = false
let holds = ls.get(OWNER) // whose work this tab has in memory
let wait = 4000
const apply = (p: Progress) => { applying = true; try { progress.set(p) } finally { applying = false } }

export async function startBackend() {
  if (isPreview || location.protocol === 'file:') return setBackend({ status: 'demo' })
  try {
    setBackend({ config: await api('/api/config', { timeout: 6000 }), status: 'online' })
  } catch (e) {
    // A student who has joined before carries on offline. Otherwise there is no server here at all.
    setBackend({ status: ls.get(OWNER) || (e instanceof ApiError && e.status === 0 && !navigator.onLine) ? 'offline' : 'demo' })
    if (ls.get(OWNER)) { listen(); watchHands() }
    addEventListener('online', () => void startBackend(), { once: true })
    return
  }
  await refreshMe(true)
  watchHands()
  // Only while someone is using it. A tablet left open on a desk must not keep a student signed in for ever.
  setInterval(() => { if (document.visibilityState === 'visible' && now() - touched < 10 * 60_000) void refreshMe(false).then(() => flush()) }, 60_000)
  // Another tab did some work, or somebody else signed in there
  addEventListener('storage', (e) => {
    if (e.key === OWNER && e.newValue !== holds) return void refreshMe(false)
    if (e.key !== KEY || !e.newValue || ls.get(OWNER) !== holds) return
    try { const both = mergeProgress(progress.get(), cleanProgress(JSON.parse(e.newValue))); if (JSON.stringify(both) !== JSON.stringify(progress.get())) apply(both) } catch { /* not ours */ }
  })
  addEventListener('online', () => { setBackend({ status: 'online' }); void refreshMe(false).then(() => flush()) })
  addEventListener('offline', () => setBackend({ status: 'offline' }))
}

// ---------- "Are you Aoife?" ----------
let touched = Number(ls.get(SEEN)) || now(), watching = false
/** How long a device can sit before we check who has it: a change of class on a shared tablet, five days on your own. */
const GAP = () => (student(backend.get())?.user as { shared?: boolean } | null)?.shared === false ? 5 * 864e5 : 15 * 60_000
function watchHands() {
  if (watching) return
  watching = true
  const check = () => { if (ls.get(OWNER) && now() - touched > GAP() && !backend.get().ask) setBackend({ ask: { kind: 'who', name: ownerName().name || 'the last student' } }) }
  const seen = () => { check(); if (backend.get().ask?.kind === 'who') return; if (now() - touched > 20_000) ls.set(SEEN, String(now())); touched = now() }
  check()
  addEventListener('pointerdown', seen, { capture: true, passive: true })
  addEventListener('keydown', seen, { capture: true })
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
  setInterval(check, 30_000)
}
export function itsMe() { touched = now(); ls.set(SEEN, String(touched)); setBackend({ ask: null }); void refreshMe(false).then(() => flush()) }

const ownerName = () => { try { return { name: '', cls: '', code: '', ...(JSON.parse(ls.get(NAME) ?? '{}') as object) } } catch { return { name: '', cls: '', code: '' } } }
/** Puts unsaved work aside for the student it belongs to. */
function setAside() {
  const id = holds ?? ls.get(OWNER)
  if (id && ls.get(DIRTY) === '1' && !isBlank(progress.get())) hold({ id, ...ownerName(), p: progress.get() })
}
export async function refreshMe(first: boolean) {
  let me: Me
  if (ls.get(LEAVE)) try { await api('/api/logout', { body: {} }); ls.del(LEAVE) } catch { return }
  try { me = await api<Me>('/api/me') } catch { return }
  if (!me.user || me.user.kind === 'family') {
    // Signed out, timed out, or removed by the teacher: don't leave their work on a shared device, and don't lose it either.
    if (ls.get(OWNER) || holds) { setAside(); clearDevice() }
    setBackend({ me, ...(backend.get().ask?.kind === 'who' ? { ask: null } : {}) })
    return
  }
  if (me.user.kind === 'teacher') {
    setBackend({ me })
    if (first && me.user.status === 'approved') await loadClasses()
    return
  }
  if (first || holds !== me.user.id) await loadProgress(me.user.id, me.user.name, (me as { class: { name: string } }).class.name)
  setBackend({ me })
  listen()
  void flush()
}
function clearDevice() {
  holds = null
  for (const k of [OWNER, NAME, DIRTY, 'glow-league-board', 'glow-relay', 'glow-match']) ls.del(k)
  sessionStorage.removeItem(PARTNER)
  for (const k of Object.keys(localStorage)) if (k.startsWith('glow-draft:') || k.startsWith('glow-marks:')) ls.del(k)
  // What was here before anyone signed in, if they said it was not theirs
  apply(getGuest() ?? emptyProgress())
  setGuest(null)
}
async function loadProgress(id: string, name: string, cls: string) {
  const owner = holds ?? ls.get(OWNER)
  // Someone else's work is on this device: start clean, never mix two students.
  if (owner && owner !== id) {
    if (ls.get(OWNER) === id) apply(cleanProgress(JSON.parse(ls.get(KEY) ?? 'null') ?? emptyProgress())) // they signed in from another tab
    else { setAside(); clearDevice() }
  }
  // Work done before signing in. It could be anyone's, so it waits outside until they say.
  if (!ls.get(OWNER) && !isBlank(progress.get())) { setGuest(progress.get()); apply(emptyProgress()) }
  const r = await api<{ state: unknown }>('/api/progress').catch(() => null)
  holds = id
  const back = takeHeld(id)
  let mine = capTimes(progress.get(), now())
  if (back) mine = mergeProgress(mine, capTimes(back, now()))
  if (r?.state) mine = mergeProgress(mine, cleanProgress(r.state))
  apply(mine)
  ls.set(OWNER, id)
  ls.set(NAME, JSON.stringify({ ...ownerName(), name, cls }))
  ls.set(DIRTY, '1') // refreshMe sends it
  touched = now(); ls.set(SEEN, String(touched))
  const old = likeMine(name, cls), guest = getGuest()
  setBackend({ ask: old ? { kind: 'held', name, cls, id: old.id, ...amount(old.p) } : guest ? { kind: 'guest', ...amount(guest) } : null })
}
/** The answer to "Is this work yours?" */
export function answerAsk(yes: boolean | 'delete') {
  const a = backend.get().ask
  if (a?.kind === 'guest') {
    const g = getGuest()
    if (yes === true && g) progress.set(mergeProgress(progress.get(), capTimes(g, now())))
    if (yes) setGuest(null)
  }
  if (a?.kind === 'held' && yes) { const g = takeHeld(a.id); if (g && yes === true) progress.set(mergeProgress(progress.get(), capTimes(g, now()))) }
  const guest = a?.kind === 'held' ? getGuest() : null
  setBackend({ ask: guest ? { kind: 'guest', ...amount(guest) } : null })
  void flush()
}
function listen() {
  if (on) return
  on = true
  progress.subscribe(() => {
    if (applying || !ls.get(OWNER)) return
    ls.set(DIRTY, '1')
    if (backend.get().saved) setBackend({ saved: false })
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void flush(), 1500)
  })
  addEventListener('pagehide', () => void flush(true))
}
export async function flush(leaving = false) {
  if (!student(backend.get()) || ls.get(DIRTY) !== '1') return
  const sent = progress.get()
  try {
    const size = JSON.stringify(sent).length
    const r = await api<{ state?: unknown }>('/api/progress', { method: 'PUT', body: { state: sent, partner: sessionStorage.getItem(PARTNER) ?? undefined }, keepalive: leaving && size < 60_000 })
    const at = progress.get()
    if (r.state) apply(mergeProgress(at, cleanProgress(r.state)))
    if (at === sent) { ls.set(DIRTY, '0'); setBackend({ saved: true }) }
    wait = 4000
  } catch (e) {
    // The sign-in has ended. refreshMe puts this work aside for them.
    if (e instanceof ApiError && e.status === 401) return void refreshMe(false)
    // Still marked as unsaved. Try again, a little later each time and not in step with the rest of the class.
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void flush(), wait * (0.75 + Math.random() / 2))
    wait = Math.min(wait * 2, 60_000)
  }
}

export async function joinClass(code: string, name: string, comeback?: string, own = false) {
  await api('/api/join', { body: { code, name, comeback: comeback || undefined, own } })
  ls.del(LEAVE)
  ls.set(NAME, JSON.stringify({ ...(holds ? ownerName() : {}), code }))
  await refreshMe(true)
}
/** A parent or guardian. A second code adds a second child. */
export async function familySignIn(code: string) {
  await api('/api/family', { body: { code } })
  await refreshMe(true)
}
export async function devTeacher(email = 'teacher@example.ie') {
  await api('/api/dev/teacher', { body: { name: 'Test Teacher', email } })
  await refreshMe(true)
}
/** Always works, even offline: anything unsaved is set aside for this student, and the server hears about it later. */
export async function signOut(to = '', everywhere = false) {
  if (timer) clearTimeout(timer)
  await flush()
  try { await api('/api/logout', { body: { everywhere } }) } catch (e) { if (!ls.get(OWNER) || everywhere) throw e; ls.set(LEAVE, '1') }
  if (ls.get(OWNER) || holds) { setAside(); clearDevice() }
  setBackend({ me: { user: null }, classes: [], activeClass: null, ask: null })
  location.hash = to
}
export const seenNudge = () => api('/api/nudge/seen', { body: {} }).then(() => refreshMe(false), () => null)

/** Pair mode: the Navigator types their comeback code, and finished work saves to both records. */
export async function setPartner(code: string) {
  const r = await api<{ name: string }>('/api/pair', { body: { comeback: code } })
  sessionStorage.setItem(PARTNER, code)
  return r.name
}
export const clearPartner = () => sessionStorage.removeItem(PARTNER)
export const hasPartner = () => { try { return !!sessionStorage.getItem(PARTNER) } catch { return false } }

// ---------- teacher ----------
const ACTIVE = 'glow-active-class'
export async function loadClasses() {
  const r = await api<{ classes: ClassInfo[] }>('/api/classes').catch(() => ({ classes: [] as ClassInfo[] }))
  const saved = ls.get(ACTIVE)
  setBackend({ classes: r.classes, activeClass: r.classes.find((c) => c.id === saved)?.id ?? r.classes[0]?.id ?? null })
}
export function setActiveClass(id: string) {
  ls.set(ACTIVE, id)
  setBackend({ activeClass: id })
}
export async function createClass(name: string, settings?: Partial<ClassSettings>) {
  const r = await api<{ class: ClassInfo }>('/api/classes', { body: { name, settings } })
  ls.set(ACTIVE, r.class.id)
  await loadClasses()
  return r.class
}
export async function updateClass(id: string, p: { name?: string; settings?: Partial<ClassSettings> }) {
  await api(`/api/classes/${id}`, { method: 'PATCH', body: p })
  await loadClasses()
}
export const deleteClass = (id: string) => api(`/api/classes/${id}`, { method: 'DELETE' }).then(loadClasses)
const rosters = new Map<string, { rev: number; list: Map<string, RosterEntry> }>()
/** The class. After the first time only the students who did something are fetched. */
export async function getRoster(id: string, fresh = false) {
  const had = fresh ? undefined : rosters.get(id)
  const r = await api<{ rev: number; seen: Record<string, number | null>; students: RosterEntry[] }>(`/api/classes/${id}/students${had ? `?since=${had.rev}` : ''}`)
  const list = new Map(had?.list ?? [])
  for (const s of r.students) list.set(s.id, { ...s, state: cleanProgress(s.state) })
  for (const [k, s] of list) if (k in r.seen) { if (s.lastSeen !== r.seen[k]) list.set(k, { ...s, lastSeen: r.seen[k] }) } else list.delete(k)
  rosters.set(id, { rev: r.rev, list })
  return [...list.values()].sort((a, b) => a.name.localeCompare(b.name, 'en-IE'))
}
export const addStudents = (c: string, names: string[]) => api<{ added: string[]; skipped: { name: string; why: string }[] }>(`/api/classes/${c}/students`, { body: { names } })
export const newClassCode = (c: string) => api<{ class: ClassInfo }>(`/api/classes/${c}/code`, { body: {} }).then((r) => loadClasses().then(() => r.class.code))
export const newFamilyCodes = (c: string) => api(`/api/classes/${c}/families`, { body: {} })
export const newCard = (c: string, s: string) => api<{ comeback: string }>(`/api/classes/${c}/students/${s}/reset`, { body: {} })
export const saveMarks = (c: string, s: string, marks: unknown) => api(`/api/classes/${c}/students/${s}/marks`, { method: 'PUT', body: { marks }, keepalive: true })
export type Helper = { id: string; name: string; email: string | null }
export const helpers = (c: string) => api<{ teachers: Helper[] }>(`/api/classes/${c}/teachers`).then((r) => r.teachers)
export const shareClass = (c: string, email: string, give = false) => api<{ teachers?: Helper[] }>(`/api/classes/${c}/teachers`, { body: { email, give } })
export const unshareClass = (c: string, t: string) => api<{ teachers: Helper[] }>(`/api/classes/${c}/teachers/${t}`, { method: 'DELETE' }).then((r) => r.teachers)
export const newFamilyCode = (c: string, s: string) => api<{ family: string }>(`/api/classes/${c}/students/${s}/family`, { body: {} })
export const nudgeStudent = (c: string, s: string, text: string) => api(`/api/classes/${c}/students/${s}/nudge`, { body: { text } })
export const removeStudent = (c: string, s: string) => api(`/api/classes/${c}/students/${s}`, { method: 'DELETE' })
export const renameStudent = (c: string, s: string, name: string) => api(`/api/classes/${c}/students/${s}`, { method: 'PATCH', body: { name } })
export const exportUrl = (c: string, s: string) => `/api/classes/${c}/students/${s}/export`

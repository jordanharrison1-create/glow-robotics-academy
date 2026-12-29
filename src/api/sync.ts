import { cleanProgress, emptyProgress, mergeProgress, type Progress } from '../../engine/progress.ts'
import { KEY, ls, progress } from '../store.ts'
import { api, ApiError, backend, isPreview, setBackend, student, type ClassInfo, type ClassSettings, type Me, type RosterEntry } from './client.ts'

// Keeps this device and the school's server in step. The device always saves first, so lessons never
// wait for the network. Both sides combine copies rather than overwrite, so nothing is lost if a
// student works on two devices or goes offline half way through.

const OWNER = 'glow-owner' // which signed-in student this device's saved work belongs to
const DIRTY = 'glow-dirty' // there is work here the server hasn't seen
const PARTNER = 'glow-partner'
let timer: ReturnType<typeof setTimeout> | null = null
let applying = false
let on = false
let holds = ls.get(OWNER) // whose work this tab has in memory
let wait = 4000

export async function startBackend() {
  if (isPreview || location.protocol === 'file:') return setBackend({ status: 'demo' })
  try {
    setBackend({ config: await api('/api/config', { timeout: 6000 }), status: 'online' })
  } catch (e) {
    // A student who has joined before carries on offline. Otherwise there is no server here at all.
    setBackend({ status: ls.get(OWNER) || (e instanceof ApiError && e.status === 0 && !navigator.onLine) ? 'offline' : 'demo' })
    if (ls.get(OWNER)) listen()
    addEventListener('online', () => void startBackend(), { once: true })
    return
  }
  await refreshMe(true)
  setInterval(() => { if (document.visibilityState === 'visible') void refreshMe(false).then(() => flush()) }, 60_000)
  // Another tab did some work, or somebody else signed in there
  addEventListener('storage', (e) => {
    if (e.key === OWNER && e.newValue !== holds) return void refreshMe(false)
    if (e.key !== KEY || !e.newValue || ls.get(OWNER) !== holds) return
    try { const both = mergeProgress(progress.get(), cleanProgress(JSON.parse(e.newValue))); if (JSON.stringify(both) !== JSON.stringify(progress.get())) { applying = true; progress.set(both); applying = false } } catch { applying = false }
  })
  addEventListener('online', () => { setBackend({ status: 'online' }); void flush() })
  addEventListener('offline', () => setBackend({ status: 'offline' }))
}

export async function refreshMe(first: boolean) {
  let me: Me
  try { me = await api<Me>('/api/me') } catch { return }
  if (!me.user) {
    // Signed out, or removed by the teacher: don't leave their work on a shared device.
    if (ls.get(OWNER) || holds) clearDevice()
    setBackend({ me })
    return
  }
  if (me.user.kind === 'family') {
    if (ls.get(OWNER) || holds) clearDevice()
    setBackend({ me })
    return
  }
  if (me.user.kind === 'teacher') {
    setBackend({ me })
    if (first && me.user.status === 'approved') await loadClasses()
    return
  }
  if (first || holds !== me.user.id) await loadProgress(me.user.id)
  setBackend({ me })
  listen()
  void flush()
}
function clearDevice() {
  holds = null
  ls.del(OWNER)
  ls.del(DIRTY)
  sessionStorage.removeItem(PARTNER)
  for (const k of Object.keys(localStorage)) if (k.startsWith('glow-draft:')) ls.del(k)
  applying = true
  progress.set(emptyProgress())
  applying = false
}
async function loadProgress(id: string) {
  const owner = holds ?? ls.get(OWNER)
  // Someone else's work is on this device: start clean, never mix two students.
  if (owner && owner !== id) {
    if (ls.get(OWNER) === id) { applying = true; progress.set(cleanProgress(JSON.parse(ls.get(KEY) ?? 'null') ?? emptyProgress())); applying = false } // they signed in from another tab
    else clearDevice()
  }
  const r = await api<{ state: unknown }>('/api/progress').catch(() => null)
  holds = id
  applying = true
  if (r?.state) progress.set(mergeProgress(progress.get(), cleanProgress(r.state)))
  applying = false
  ls.set(OWNER, id)
  ls.set(DIRTY, '1') // includes anything they did before joining. refreshMe sends it.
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
    const r = await api<{ state: unknown }>('/api/progress', { method: 'PUT', body: { state: sent, partner: sessionStorage.getItem(PARTNER) ?? undefined }, keepalive: leaving && size < 60_000 })
    applying = true
    const now = progress.get()
    progress.set(mergeProgress(now, cleanProgress(r.state)))
    applying = false
    if (now === sent) { ls.set(DIRTY, '0'); setBackend({ saved: true }) }
    wait = 4000
  } catch {
    // Still marked as unsaved. Try again, a little later each time and not in step with the rest of the class.
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => void flush(), wait * (0.75 + Math.random() / 2))
    wait = Math.min(wait * 2, 60_000)
  }
}

export async function joinClass(code: string, name: string, comeback?: string) {
  await api('/api/join', { body: { code, name, comeback: comeback || undefined } })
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
export async function signOut(to = '') {
  await flush()
  if (student(backend.get()) && ls.get(DIRTY) === '1') throw new ApiError(0, 'Your latest work is not saved yet. Get back online, then sign out.')
  await api('/api/logout', { body: {} })
  clearDevice()
  setBackend({ me: { user: null }, classes: [], activeClass: null })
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
export const getRoster = (id: string) => api<{ students: RosterEntry[] }>(`/api/classes/${id}/students`).then((r) => r.students.map((s) => ({ ...s, state: cleanProgress(s.state) as Progress })))
export const addStudents = (c: string, names: string[]) => api<{ added: string[]; skipped: { name: string; why: string }[] }>(`/api/classes/${c}/students`, { body: { names } })
export const newFamilyCode = (c: string, s: string) => api<{ family: string }>(`/api/classes/${c}/students/${s}/family`, { body: {} })
export const nudgeStudent = (c: string, s: string, text: string) => api(`/api/classes/${c}/students/${s}/nudge`, { body: { text } })
export const removeStudent = (c: string, s: string) => api(`/api/classes/${c}/students/${s}`, { method: 'DELETE' })
export const renameStudent = (c: string, s: string, name: string) => api(`/api/classes/${c}/students/${s}`, { method: 'PATCH', body: { name } })
export const exportUrl = (c: string, s: string) => `/api/classes/${c}/students/${s}/export`

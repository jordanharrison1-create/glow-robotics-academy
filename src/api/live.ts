import type { Live, LiveCount, LiveSeen } from '../../content/live.ts'
import { makeStore } from '../store.ts'
import { api, backend, student } from './client.ts'

// Live lessons on this device. The browser keeps the line open and reconnects by itself.
// In the demo there is no server, so the made-up class votes and works along in this tab.

export const liveNow = makeStore<LiveSeen>({ live: null, mine: null })
export const liveCount = makeStore<LiveCount>({ live: null, here: 0, done: 0, votes: [] })

let line: EventSource | null = null, who = ''
/** Keeps a signed-in student's screen listening. */
export function listenLive() {
  const me = student(backend.get()), id = me?.user?.id ?? ''
  if (id === who) return
  who = id
  line?.close()
  line = null
  if (!id) { if (backend.get().status !== 'demo') liveNow.set({ live: null, mine: null }); return }
  line = new EventSource('/api/live')
  line.onmessage = (e) => liveNow.set(JSON.parse(e.data) as LiveSeen)
}
export function sendVote(n: number) {
  liveNow.set({ ...liveNow.get(), mine: n })
  if (backend.get().status === 'demo') { const c = liveCount.get(); liveCount.set({ ...c, votes: c.votes.map((v, i) => v + (i === n ? 1 : 0)) }); return }
  void api('/api/live/vote', { body: { n } }).catch(() => liveNow.set({ ...liveNow.get(), mine: null }))
}

// ---------- teacher ----------
/** Opens the teacher's line to a class. Returns a function that closes it. */
const pretendClass = (id: string) => backend.get().status === 'demo' || id === 'demo'
export function watchClass(id: string) {
  if (pretendClass(id)) return () => { /* nothing to close */ }
  const s = new EventSource(`/api/classes/${id}/live`)
  s.onmessage = (e) => liveCount.set(JSON.parse(e.data) as LiveCount)
  return () => s.close()
}
export async function setLive(id: string, live: Live | null, options: number) {
  if (!pretendClass(id)) { await api(`/api/classes/${id}/live`, { method: 'PUT', body: { live } }); return }
  const was = liveCount.get()
  const fresh = live?.vote && !was.live?.vote
  liveNow.set({ live, mine: fresh || !live ? null : liveNow.get().mine })
  liveCount.set({ live, here: live ? 14 : 0, done: live && live.k === was.live?.k && live.m === was.live.m ? was.done : 0, votes: fresh || !live ? Array(options).fill(0) : was.votes })
  pretend()
}
let tick: ReturnType<typeof setInterval> | null = null
/** The sample class, answering in its own time. */
function pretend() {
  if (tick) clearInterval(tick)
  let n = 0
  tick = setInterval(() => {
    const c = liveCount.get()
    if (!c.live || n++ > 40) { if (tick) clearInterval(tick); return }
    const cast = c.votes.reduce((a, b) => a + b, 0), voting = c.live.vote && cast < 13
    if (c.live.eyes) return
    const i = [0, 2, 0, 1, 0, 1, 0, 2, 1, 0, 0, 1, 2][cast % 13] % Math.max(1, c.votes.length)
    liveCount.set({ ...c, votes: voting ? c.votes.map((v, k) => v + (k === i ? 1 : 0)) : c.votes, done: n % 3 === 0 ? Math.min(11, c.done + 1) : c.done })
  }, 700)
}

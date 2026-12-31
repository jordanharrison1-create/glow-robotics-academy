import type { IncomingMessage, ServerResponse } from 'node:http'
import { cleanLive, EYES_FOR, LIVE_FOR, stageOf, voteOf, type Live, type LiveCount, type LiveSeen } from '../content/live.ts'
import { MODULES, stageKey } from '../content/modules.ts'
import type { Progress } from '../engine/progress.ts'

// Votes are kept in memory only: they are never written down, and end with the lesson. The step the
// lesson is on is written down, so that a server restart does not drop a class half way through.

type Room = { live: Live | null; votes: Map<string, number>; students: Map<ServerResponse, string>; teachers: Set<ServerResponse>; eyes?: NodeJS.Timeout; end?: NodeJS.Timeout; soon?: NodeJS.Timeout }

export type LiveStore = { load: (id: string) => { live: unknown; until: number } | null; save: (id: string, live: Live | null, until: number) => void }

export function liveRooms(classWork: (classId: string) => Progress[], store: LiveStore) {
  const rooms = new Map<string, Room>()
  function room(id: string) {
    const old = rooms.get(id)
    if (old) return old
    const r: Room = { live: null, votes: new Map(), students: new Map(), teachers: new Set() }
    rooms.set(id, r)
    const kept = store.load(id), live = kept && kept.until > Date.now() ? cleanLive(kept.live) : null
    if (kept && live) {
      r.live = { ...live, eyes: false }
      r.end = setTimeout(() => set(id, null), kept.until - Date.now()).unref()
    }
    return r
  }
  const send = (res: ServerResponse, x: unknown) => void res.write(`data: ${JSON.stringify(x)}\n\n`)
  const seen = (r: Room, who: string): LiveSeen => ({ live: r.live, mine: r.votes.get(who) ?? null })
  function count(id: string, r: Room): LiveCount {
    const m = MODULES.find((x) => x.id === r.live?.m)
    const votes = m ? voteOf(m.id).options.map((_, i) => [...r.votes.values()].filter((v) => v === i).length) : []
    const key = m && r.live ? stageKey(m, stageOf(m, r.live.k)) : ''
    return { live: r.live, here: new Set(r.students.values()).size, done: key ? classWork(id).filter((p) => p.done[key]).length : 0, votes }
  }
  /** Tells the teacher's screens, at most once a second however many students are working. */
  function tally(id: string) {
    const r = rooms.get(id)
    if (!r?.teachers.size || r.soon) return
    r.soon = setTimeout(() => { r.soon = undefined; const c = count(id, r); for (const t of r.teachers) send(t, c) }, 1000).unref()
  }
  function tell(id: string, r: Room) {
    for (const [res, who] of r.students) send(res, seen(r, who))
    const c = count(id, r)
    for (const t of r.teachers) send(t, c)
  }
  function set(id: string, raw: unknown) {
    const r = room(id), next = cleanLive(raw)
    clearTimeout(r.eyes); clearTimeout(r.end)
    if (!next || next.m !== r.live?.m || (next.vote && !r.live.vote)) r.votes.clear()
    r.live = next
    store.save(id, next, Date.now() + LIVE_FOR)
    if (next?.eyes) r.eyes = setTimeout(() => { if (r.live) { r.live = { ...r.live, eyes: false }; tell(id, r) } }, EYES_FOR).unref()
    if (next) r.end = setTimeout(() => set(id, null), LIVE_FOR).unref()
    tell(id, r)
    if (!next) tidy(id, r)
  }
  const tidy = (id: string, r: Room) => { if (!r.live && !r.students.size && !r.teachers.size) rooms.delete(id) }
  function open(req: IncomingMessage, res: ServerResponse, id: string, student: string | null) {
    const r = room(id)
    // One screen per student is plenty, plus a spare for a tab left open.
    if (student) { const mine = [...r.students].filter(([, s]) => s === student); if (mine.length > 2) mine[0][0].end() } else if (r.teachers.size > 5) [...r.teachers][0].end()
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' })
    res.write('retry: 4000\n\n')
    if (student) { r.students.set(res, student); send(res, seen(r, student)); tally(id) } else { r.teachers.add(res); send(res, count(id, r)) }
    const beat = setInterval(() => res.write(': still here\n\n'), 25_000).unref()
    req.on('close', () => { clearInterval(beat); r.students.delete(res); r.teachers.delete(res); tally(id); tidy(id, r) })
  }
  function vote(id: string, student: string, n: unknown) {
    const r = rooms.get(id)
    if (!r?.live?.vote || !Number.isInteger(n) || (n as number) < 0 || (n as number) >= voteOf(r.live.m).options.length) return false
    r.votes.set(student, n as number)
    for (const [res, who] of r.students) if (who === student) send(res, seen(r, who))
    tally(id)
    return true
  }
  /** Removed students and deleted classes stop hearing at once. */
  function close(id: string, student?: string) {
    const r = rooms.get(id)
    if (!r) return
    for (const [res, who] of [...r.students]) if (!student || who === student) res.end()
    if (student) r.votes.delete(student)
    else { clearTimeout(r.eyes); clearTimeout(r.end); for (const t of [...r.teachers]) t.end(); r.live = null }
  }
  /** The same news in one short answer, for schools whose filter won't hold a line open. */
  const look = (id: string, student: string | null) => { const r = room(id), x = student ? seen(r, student) : count(id, r); tidy(id, r); return x }
  return { set, open, vote, close, tally, look }
}

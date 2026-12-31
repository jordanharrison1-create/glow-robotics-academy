import { now } from '../engine/clock.ts'
import { useSyncExternalStore } from 'react'
import { cleanProgress, emptyProgress, type Best, type Progress } from '../engine/progress.ts'
import { countBlocks } from '../engine/program.ts'
import type { Program } from '../engine/types.ts'
import { BADGES, dayKey, FINISHES, gradeName, gradeOf, lookOf, ROBOT_PARTS, questsFor, rankOf, totalXp, XP } from '../content/game.ts'

// Everything the student has done, kept on this device first. api/sync.ts copies it to the school's
// server when there is one. Settings stay on the device and are never uploaded.

export const ls = {
  get: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } },
  del: (k: string) => { try { localStorage.removeItem(k) } catch { /* private mode */ } },
}
export function makeStore<T>(initial: T, onChange?: (v: T) => void) {
  let value = initial
  const subs = new Set<() => void>()
  return {
    get: () => value,
    set(next: T) {
      value = next
      onChange?.(next)
      subs.forEach((f) => f())
    },
    subscribe(f: () => void) {
      subs.add(f)
      return () => void subs.delete(f)
    },
    use<U>(sel: (v: T) => U): U {
      return useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f) }, () => sel(value))
    },
  }
}
const parse = (s: string | null) => { try { return JSON.parse(s ?? 'null') as unknown } catch { return null } }

// ---------- progress ----------
export const KEY = 'glow-progress'
export const progress = makeStore<Progress>(cleanProgress(parse(ls.get(KEY)) ?? emptyProgress()), (p) => ls.set(KEY, JSON.stringify(p)))
export const useProgress = <U,>(f: (p: Progress) => U) => progress.use(f)

// ---------- settings (this device only) ----------
export type Settings = {
  theme: 'dark' | 'light' | 'auto'; size: number; font: 'default' | 'lexend'; contrast: boolean; motion: boolean; sound: boolean
  view: '3d' | '2d'; quality: 'auto' | 'high' | 'mid' | 'low'; pair: boolean; relaxed: boolean
  /** Test Drive: which thumb steers, one stick or two, how quickly it turns, whether the phone buzzes, and music. */
  thumb: 'left' | 'right'; sticks: 'one' | 'two'; quick: number; buzz: boolean; music: boolean
}
const SKEY = 'glow-settings'
const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
export const settings = makeStore<Settings>(
  { theme: 'auto', size: 100, font: 'default', contrast: false, motion: !calm, sound: true, view: '3d', quality: 'auto', pair: false, relaxed: false, thumb: 'left', sticks: 'one', quick: 1, buzz: true, music: false, ...(parse(ls.get(SKEY)) as object | null) },
  (s) => ls.set(SKEY, JSON.stringify(s)),
)
/** The 3D quality to draw at: what the person picked, or what this device managed last time, or a guess. */
export const levelNow = (guess: () => 'low' | 'mid' | 'high') => { const q = settings.get().quality; return q === 'auto' ? ((ls.get('glow-quality') as 'low' | 'mid' | 'high' | null) ?? guess()) : q }
export const setSettings = (p: Partial<Settings>) => settings.set({ ...settings.get(), ...p })

// ---------- celebrations and small messages ----------
export type Toast = { id: number; title: string; line: string; kind: 'badge' | 'rank' | 'quest' | 'info'; badge?: { id: string; look: 1 | 2 | 3 } }
export const toasts = makeStore<Toast[]>([])
let tid = 0
export function toast(title: string, line = '', kind: Toast['kind'] = 'info', badge?: Toast['badge']) {
  const t: Toast = { id: ++tid, title, line, kind, badge }
  toasts.set([...toasts.get(), t].slice(-3))
  setTimeout(() => toasts.set(toasts.get().filter((x) => x.id !== t.id)), 5200)
}

// ---------- changes ----------
/** Every change goes through here, so rank-ups, badges and quests are noticed in one place. */
function change(f: (p: Progress) => Progress) {
  const a = progress.get()
  let b = f(a)
  if (b === a) return
  const day = dayKey()
  for (const q of questsFor(day)) {
    const k = `quest:${day}:${q.id}`
    if (!b.xp[k] && (b.counts[day]?.[q.count] ?? 0) >= q.need) {
      b = { ...b, xp: { ...b.xp, [k]: q.xp } }
      toast('Daily quest done', `${q.text} · +${q.xp} XP`, 'quest')
    }
  }
  progress.set(b)
  for (const x of BADGES) { const was = gradeOf(x, a), now = gradeOf(x, b); if (now > was) toast(was ? `${x.name} is now ${gradeName(x, now).toLowerCase()}` : `Badge: ${x.name}`, x.tiers[now - 1].line, 'badge', { id: x.id, look: lookOf(x, now) }) }
  const r0 = rankOf(totalXp(a)), r1 = rankOf(totalXp(b))
  if (r1.level > r0.level) {
    const won = [...FINISHES, ...ROBOT_PARTS].filter((x) => x.rank > r0.level && x.rank <= r1.level).map((x) => x.name)
    // The result lands first, then the rank takes the screen
    setTimeout(() => toast(`Rank ${r1.level}: ${r1.name}`, won.length ? `Unlocked for your robot: ${won.join(', ')}` : 'Every new rank takes more than the last.', 'rank'), 1700)
  }
}
function active(p: Progress, count?: string, n = 1): Progress {
  const day = dayKey()
  const today = p.counts[day] ?? {}
  return {
    ...p,
    days: p.days.includes(day) ? p.days : [...p.days, day],
    // Only the last fortnight of daily counts is kept.
    counts: count ? { ...Object.fromEntries(Object.entries(p.counts).sort().slice(-14)), [day]: { ...today, [count]: (today[count] ?? 0) + n } } : p.counts,
  }
}
const withXp = (p: Progress, key: string, n: number): Progress => ({ ...p, xp: { ...p.xp, [key]: Math.max(n, p.xp[key] ?? 0) } })

export function completeStage(key: string, xp: number, count?: string) {
  change((p) => active(withXp({ ...p, done: p.done[key] ? p.done : { ...p.done, [key]: { t: now() } } }, key, xp), count))
}
export function saveReflection(id: string, key: string, text: string) {
  change((p) => active(withXp({ ...p, reflect: { ...p.reflect, [id]: { text: text.slice(0, 2000), t: now() } }, done: p.done[key] ? p.done : { ...p.done, [key]: { t: now() } } }, key, XP.reflect), 'reflect'))
}
export function recordFail(id: string, headline: string, py = '') {
  change((p) => active({ ...p, last: { ...p.last, [id]: { py: py.slice(0, 4000), t: now() } }, tries: { ...p.tries, [id]: (p.tries[id] ?? 0) + 1 }, slips: { ...p.slips, [id]: { ...p.slips[id], [headline]: (p.slips[id]?.[headline] ?? 0) + 1 } } }, 'run'))
}
export const countRun = () => change((p) => active(p, 'run'))

export function recordPass(id: string, program: Program, py: string, time: number, stars: number, base: number) {
  const key = `l:${id}`
  const blocks = countBlocks(program)
  const old = progress.get().best[id]
  const best: Best = { py, time, blocks, stars, t: now() }
  const better = !old || stars > old.stars || (stars === old.stars && (time < old.time - 0.05 || blocks < old.blocks))
  change((p) => {
    const was = p.done[key]?.stars ?? 0
    let q: Progress = { ...p, done: { ...p.done, [key]: { t: p.done[key]?.t ?? now(), stars: Math.max(was, stars) } }, tries: { ...p.tries, [id]: (p.tries[id] ?? 0) + (was ? 0 : 1) } }
    q = withXp(q, key, base + (stars - 1) * XP.star)
    if (better) q = { ...q, best: { ...q.best, [id]: best } }
    q = active(active(q, 'run'), 'pass')
    if (!was && (p.tries[id] ?? 0) > 0) q = active(q, 'fix')
    if (stars > was) q = active(q, 'star', stars - was)
    if (old && better) q = active(q, 'better')
    return q
  })
  return { better: !!old && better, old }
}
/** A finished round of Find the Part. */
export function recordParts(kind: string, stars: number) {
  const key = `parts:${kind}`
  change((p) => {
    const was = p.done[key]?.stars ?? 0
    return active(withXp({ ...p, done: { ...p.done, [key]: { t: p.done[key]?.t ?? now(), stars: Math.max(was, stars) } } }, key, XP.parts + (stars - 1) * 5))
  })
}
/** A finished Test Drive. Returns the old best time, if there was one. */
export function recordDrive(kind: string, time: number, stars: number) {
  const key = `drive:${kind}`, old = progress.get().drives[kind]
  change((p) => {
    const was = p.done[key]?.stars ?? 0
    const q: Progress = { ...p, drives: { ...p.drives, [kind]: Math.min(time, old ?? 9999) }, done: { ...p.done, [key]: { t: p.done[key]?.t ?? now(), stars: Math.max(was, stars) } } }
    const r = active(active(withXp(q, key, XP.drive + (stars - 1) * 5), 'drive'), 'course')
    return old !== undefined && time < old ? active(r, 'better') : r
  })
  return old
}
/** The other things to go for on a course: touching nothing, every cell, a rule of your own. Returns the new ones. */
export function recordGoals(keys: string[], xp: number = XP.goal) {
  const fresh = keys.filter((k) => !progress.get().done[k])
  if (fresh.length) change((p) => fresh.reduce((q, k) => active(withXp({ ...q, done: { ...q.done, [k]: { t: now() } } }, k, xp), 'drive'), p))
  return fresh
}
/** A finished match in the Arena, won or lost. */
export const recordMatch = () => change((p) => active(p, 'match'))
/** How many of 100 new sites a program got through. */
export function recordProof(id: string, n: number, stars: number) {
  const old = progress.get().proof[id] ?? 0, key = `ground:${id}`
  change((p) => {
    const q: Progress = { ...p, proof: { ...p.proof, [id]: Math.max(n, old) }, ...(stars ? { done: { ...p.done, [key]: { t: p.done[key]?.t ?? now(), stars: Math.max(p.done[key]?.stars ?? 0, stars) } } } : {}) }
    const r = active(stars ? withXp(q, key, stars * XP.proof) : q, 'run')
    return old && n > old ? active(r, 'better') : r
  })
  return old
}
/** Writes one entry in the TY folder. An empty text deletes it, on every device. */
export const saveNote = (k: string, text: string, a?: string) => change((p) => {
  const old = p.folder[k], next = { text: text.slice(0, 1500), ...(a ? { a } : {}), t: now() }
  if (old ? old.text === next.text && old.a === next.a : !text && !a) return p
  return active({ ...p, folder: { ...p.folder, [k]: next } })
})
export const takeHint = (id: string, n: number) => change((p) => ({ ...p, hints: { ...p.hints, [id]: Math.max(n, p.hints[id] ?? 0) } }))
export const answerQuiz = (id: string, ok: boolean, more: { a?: number; c?: number } = {}) => change((p) => (p.quiz[id] ? p : { ...p, quiz: { ...p.quiz, [id]: { ok, t: now(), ...more } } }))
export const saveDaily = (day: string, score: number) =>
  change((p) => (p.daily[day] !== undefined ? p : active(withXp({ ...p, daily: { ...p.daily, [day]: score } }, `daily:${day}`, Math.round(score / 20)), 'daily')))
export const patchProgress = (f: Partial<Progress>) => change((p) => active({ ...p, ...f }))


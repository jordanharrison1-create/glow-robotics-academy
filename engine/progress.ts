// A student's saved progress, and how two copies of it are combined. Shared by the browser and the
// server, so a phone that was offline and a laptop that wasn't can both save without losing anything.

export type Done = { t: number; stars?: number }
export type Note = { text: string; /** A tag or a number that goes with it. */ a?: string; t: number }
export type Best = { py: string; time: number; blocks: number; stars: number; t: number }
export type Plan = { team: string; user: string; need: string; job: string; steps: string; sensors: string[]; test: string; site: string; zone: string; py?: string; t: number }
export type Progress = {
  v: 1
  done: Record<string, Done>
  xp: Record<string, number>
  reflect: Record<string, { text: string; t: number }>
  best: Record<string, Best>
  tries: Record<string, number>
  hints: Record<string, number>
  /** What went wrong, by level: feedback headline to count. Teachers see the common ones. */
  slips: Record<string, Record<string, number>>
  days: string[]
  daily: Record<string, number>
  counts: Record<string, Record<string, number>>
  plan: Plan | null
  look: { finish: string; part: string; /** Horn, floor, win move and number for the Arena. */ kit?: Partial<Record<'horn' | 'floor' | 'win' | 'plate', string>>; t: number }
  passport: string[]
  /** The first answer to each question: right or not, which one (a), and how sure they were (c, 0 to 2). */
  quiz: Record<string, { ok: boolean; t: number; a?: number; c?: number }>
  /** The last program that did not pass, so a teacher can see where someone is stuck. */
  last: Record<string, { py: string; t: number }>
  /** Best time on each Test Drive course, in seconds. */
  drives: Record<string, number>
  /** Proving Ground: the most sites out of 100 a program has got through. */
  proof: Record<string, number>
  /** The TY folder: goals, reviews, own words and practice hours. See content/folder.ts for the keys. An empty text is a deleted one. */
  folder: Record<string, Note>
}

export const emptyProgress = (): Progress => ({
  v: 1, done: {}, xp: {}, reflect: {}, best: {}, tries: {}, hints: {}, slips: {}, days: [], daily: {}, counts: {}, plan: null, look: { finish: 'coral', part: 'none', t: 0 }, passport: [], quiz: {}, last: {}, drives: {}, proof: {}, folder: {},
})

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const numb = (v: unknown, max = 1e15) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const KEY = /^[\w:.\- ]{1,80}$/
function mapOf<T>(v: unknown, f: (x: unknown) => T | null, limit = 600): Record<string, T> {
  const out: Record<string, T> = {}
  for (const [k, x] of Object.entries(obj(v)).slice(0, limit)) {
    if (!KEY.test(k) || k === '__proto__') continue
    const y = f(x)
    if (y !== null) out[k] = y
  }
  return out
}

/** Keeps only the fields we know, at sensible sizes. Everything from the network or old storage goes through here. */
export function cleanProgress(raw: unknown): Progress {
  const r = obj(raw)
  const p = obj(r.plan)
  const look = obj(r.look)
  return {
    v: 1,
    done: mapOf(r.done, (x) => ({ t: numb(obj(x).t), ...(obj(x).stars ? { stars: numb(obj(x).stars, 3) } : {}) })),
    xp: mapOf(r.xp, (x) => numb(x, 200)),
    reflect: mapOf(r.reflect, (x) => ({ text: text(obj(x).text, 2000), t: numb(obj(x).t) })),
    best: mapOf(r.best, (x) => ({ py: text(obj(x).py, 6000), time: numb(obj(x).time), blocks: numb(obj(x).blocks), stars: numb(obj(x).stars, 3), t: numb(obj(x).t) })),
    tries: mapOf(r.tries, (x) => numb(x, 1e6)),
    hints: mapOf(r.hints, (x) => numb(x, 3)),
    slips: mapOf(r.slips, (x) => mapOf(x, (n) => numb(n, 1e6), 12)),
    days: Array.isArray(r.days) ? [...new Set(r.days.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d)))].sort().slice(-250) : [],
    daily: mapOf(r.daily, (x) => numb(x, 500), 300),
    counts: mapOf(r.counts, (x) => mapOf(x, (n) => numb(n, 1e5), 20), 60),
    plan: r.plan ? { team: text(p.team, 40), user: text(p.user, 300), need: text(p.need, 600), job: text(p.job, 600), steps: text(p.steps, 1000), sensors: Array.isArray(p.sensors) ? p.sensors.filter((x): x is string => typeof x === 'string').slice(0, 5) : [], test: text(p.test, 600), site: text(p.site, 20), zone: text(p.zone, 40), py: text(p.py, 6000), t: numb(p.t) } : null,
    look: { finish: text(look.finish, 20) || 'coral', part: text(look.part, 20) || 'none', ...(look.kit ? { kit: Object.fromEntries(['horn', 'floor', 'win', 'plate'].flatMap((k) => { const v = text(obj(look.kit)[k], 12); return v ? [[k, v]] : [] })) } : {}), t: numb(look.t) },
    passport: Array.isArray(r.passport) ? r.passport.filter((x): x is string => typeof x === 'string').slice(0, 12) : [],
    quiz: mapOf(r.quiz, (x) => ({ ok: obj(x).ok === true, t: numb(obj(x).t), ...(typeof obj(x).a === 'number' ? { a: numb(obj(x).a, 9) } : {}), ...(typeof obj(x).c === 'number' ? { c: numb(obj(x).c, 2) } : {}) }), 160),
    last: mapOf(r.last, (x) => ({ py: text(obj(x).py, 4000), t: numb(obj(x).t) }), 40),
    drives: mapOf(r.drives, (x) => numb(x, 9999), 60),
    proof: mapOf(r.proof, (x) => numb(x, 100), 60),
    folder: mapOf(r.folder, (x) => ({ text: text(obj(x).text, 1500), ...(text(obj(x).a, 20) ? { a: text(obj(x).a, 20) } : {}), t: numb(obj(x).t) }), 260),
  }
}

function join<T>(a: Record<string, T>, b: Record<string, T>, f: (x: T, y: T) => T) {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) out[k] = k in out ? f(out[k], v) : v
  return out
}
const newer = <T extends { t: number }>(x: T, y: T) => (y.t > x.t ? y : x)
const bigger = (x: number, y: number) => Math.max(x, y)

export function mergeProgress(a: Progress, b: Progress): Progress {
  return {
    v: 1,
    done: join(a.done, b.done, (x, y) => ({ t: Math.min(x.t, y.t), ...(x.stars || y.stars ? { stars: Math.max(x.stars ?? 0, y.stars ?? 0) } : {}) })),
    xp: join(a.xp, b.xp, bigger),
    reflect: join(a.reflect, b.reflect, newer),
    best: join(a.best, b.best, (x, y) => (y.stars > x.stars || (y.stars === x.stars && y.time < x.time) ? y : x)),
    tries: join(a.tries, b.tries, bigger),
    hints: join(a.hints, b.hints, bigger),
    slips: join(a.slips, b.slips, (x, y) => join(x, y, bigger)),
    days: [...new Set([...a.days, ...b.days])].sort().slice(-250),
    daily: join(a.daily, b.daily, bigger),
    counts: join(a.counts, b.counts, (x, y) => join(x, y, bigger)),
    plan: a.plan && b.plan ? newer(a.plan, b.plan) : (a.plan ?? b.plan),
    look: newer(a.look, b.look),
    passport: [...new Set([...a.passport, ...b.passport])],
    quiz: join(a.quiz, b.quiz, (x, y) => (y.t < x.t ? y : x)),
    last: Object.fromEntries(Object.entries(join(a.last, b.last, newer)).sort((x, y) => y[1].t - x[1].t).slice(0, 12)),
    drives: join(a.drives, b.drives, Math.min),
    proof: join(a.proof, b.proof, bigger),
    folder: join(a.folder, b.folder, newer),
  }
}

/** Nothing can have been written in the future. A device whose clock is ahead would otherwise win every argument. */
export function capTimes(p: Progress, max: number): Progress {
  const cap = <T extends { t: number }>(m: Record<string, T>) => (Object.values(m).some((x) => x.t > max) ? Object.fromEntries(Object.entries(m).map(([k, x]) => [k, x.t > max ? { ...x, t: max } : x])) : m)
  return { ...p, done: cap(p.done), reflect: cap(p.reflect), best: cap(p.best), quiz: cap(p.quiz), last: cap(p.last), folder: cap(p.folder), plan: p.plan && p.plan.t > max ? { ...p.plan, t: max } : p.plan, look: p.look.t > max ? { ...p.look, t: max } : p.look }
}
/** How much is in here, for asking whose it is without showing any of it. */
export const amount = (p: Progress) => ({ steps: Object.keys(p.done).length, writing: Object.values(p.reflect).filter((x) => x.text).length + Object.values(p.folder).filter((x) => x.text).length + (p.plan?.need ? 1 : 0) })
export const isBlank = (p: Progress) => { const a = amount(p); return !a.steps && !a.writing && !Object.keys(p.best).length && !Object.keys(p.tries).length && !Object.keys(p.xp).length && !p.passport.length && !Object.keys(p.quiz).length }

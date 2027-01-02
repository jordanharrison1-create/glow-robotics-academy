import { iso } from '../../content/calendar.ts'
import { CHECK, checkKey } from '../../content/check.ts'
import { useCallback, useEffect, useState } from 'react'
import { CASES } from '../../content/cases.ts'
import { moduleDone, totalXp } from '../../content/game.ts'
import { LESSONS } from '../../content/lessons.ts'
import { findLevel } from '../../content/find.ts'
import { itemsFor } from '../../content/course.ts'
import { cupKey } from '../../content/cup.ts'
import { brainCode, FOES, PLAYERS, SHELF, type Game } from '../../engine/arena.ts'
import { coreOf, MODULES, stageKey, type Module } from '../../content/modules.ts'
import { rng } from '../../engine/maths.ts'
import { emptyProgress, type Progress } from '../../engine/progress.ts'
import { teacher, useBackend, type ClassInfo } from '../api/client.ts'
import { getRoster } from '../api/sync.ts'
import { BANK } from '../../content/recall.ts'
import { EXITS } from '../../content/exit.ts'
import { countBlocks } from '../../engine/program.ts'
import { parsePython } from '../../engine/python.ts'
import { makeStore } from '../store.ts'
import { sample, sampleFail } from './samples.ts'

// What the teacher pages show. Signed in: only real students. Signed out: a made-up class, under a
// banner that says so. The two never mix, because the made-up class is built only when nobody is
// signed in.

export type Pupil = { id: string; name: string; comeback: string; family: string | null; account: boolean; lastSeen: number | null; p: Progress; /** Stars from our own run of each program. */ checked?: Record<string, number>; marks?: unknown }
export const demoOn = makeStore(false)
export function useDemo() {
  const t = useBackend(teacher), s = useBackend((b) => b.status), on = demoOn.use((x) => x)
  return !t && (s === 'demo' || on)
}

const DEMO_CLASS: ClassInfo = { id: 'demo', name: 'Sample class', code: 'GLOW-DEMO', settings: { league: true, matches: 'on', matchAll: false, crews: true, pace: 'together', open: 5, families: true, start: iso(new Date(Date.now() - 40 * 864e5)), days: [4], join: 'open', shared: true, workshop: true, course: 'twelve', double: false, mission: '' }, retainUntil: '' }
export const demoClass = makeStore(DEMO_CLASS)
export function demoPupils(): Pupil[] {
  const names = ['Aoife', 'Ben', 'Ciara', 'Daniel', 'Ella', 'Fionn', 'Grace', 'Hugo', 'Isla', 'Jack', 'Kamila', 'Liam', 'Maya', 'Noah']
  const r = rng(11)
  const now = Date.now()
  return names.map((name, i) => {
    const p = emptyProgress()
    const reach = [5, 6, 5, 3, 5, 4, 6, 5, 5, 2, 5, 5, 6, 4][i]
    MODULES.slice(0, reach + 1).forEach((m) => m.stages.forEach((s, k) => {
      const last = m.n === reach
      if (last && k >= 1 + (i % 3)) {
        if (s.k === 'level' && !Object.keys(p.tries).some((x) => x === s.id) && k === 1 + (i % 3) && i % 3 !== 1) { p.tries[s.id] = 2 + Math.floor(r() * 6); p.hints[s.id] = Math.floor(r() * 3); const bad = sampleFail(s.id, i); if (bad) p.last[s.id] = { py: bad, t: now - i * 6e4 }; p.slips[s.id] = { [m.n === 5 ? 'It hit the crate' : 'Not yet']: p.tries[s.id] } }
        return
      }
      const key = stageKey(m, k)
      const t = now - (reach - m.n) * 7 * 864e5 - i * 6e4
      p.done[key] = { t, ...(s.k === 'level' ? { stars: 1 + Math.floor(r() * 3) } : {}) }
      p.xp[key] = 25
      if (s.k === 'level') { p.tries[s.id] = 1 + Math.floor(r() * 5); p.hints[s.id] = r() > 0.7 ? 1 : 0; const py = sample(s.id, i); if (py) p.best[s.id] = { py, time: 6 + r() * 6, blocks: countBlocks(parsePython(py)), stars: p.done[key].stars!, t } }
      if (s.k === 'reflect') p.reflect[m.id] = { text: 'This is a sample reflection. In a real class you would read the student\'s own words here.', t }
    }))
    BANK.filter((q) => q.m < reach).forEach((q, k) => { if ((k + i) % 2 === 0) p.quiz[q.id] = { ok: r() > (q.id === 'd3' || q.id === 'e3' ? 0.65 : 0.2), t: now } })
    MODULES.filter((m) => m.n < reach).forEach((m) => {
      const e = EXITS[m.id], easy = m.id === 'm3' || m.id === 'm4' ? 0.5 : 0.78, ok = r() < easy, bad = e.options.map((_, k) => k).filter((k) => k !== e.answer), t = now - (reach - m.n) * 7 * 864e5
      p.quiz[`exit:${m.id}`] = { ok, t, a: ok ? e.answer : bad[r() < 0.75 ? 0 : 1], c: r() < 0.25 ? 0 : r() < 0.6 ? 1 : 2 }
      if (!ok) p.quiz[`exit2:${m.id}`] = { ok: r() < 0.55, t }
    })
    if (i % 5 !== 2) {
      const t = now - 40 * 864e5, say = 'Sample text. In a real class this is where the student writes, in their own words, what changed for them and what happened that shows it, with one example from the missions.'
      p.folder = { 'goal:1': { text: 'Try five times before I ask for help', a: 'growth', t }, ...(i % 2 ? { 'review:1': { text: 'Sample review of the goal by the student.', a: 'met', t } } : {}), ...(i % 3 ? { 'dim:growth': { text: say, t }, 'dim:learner': { text: say, t } } : {}), ...(i % 4 === 1 ? { overall: { text: say, t }, 'pick:first': { text: 'Sample reason for choosing this one.', a: '1', t } } : {}) }
    }
    CHECK.forEach((s, k) => { p.quiz[checkKey('start', s.id)] = { ok: r() * 100 < [64, 55, 50, 22, 14, 66, 26, 34, 10, 24][k], t: now - 45 * 864e5 } })
    p.folder = { ...p.folder, ...(i % 4 !== 3 ? { [cupKey('football')]: { text: demoCode('football', i), t: now } } : {}), ...(i % 3 ? { [cupKey('sumo')]: { text: demoCode('sumo', i), t: now } } : {}), ...(i % 5 !== 4 ? { route: { text: '', a: ['coder', 'designer', 'investigator', 'designer', ''][i % 5], t: now } } : {}) }
    return { id: `demo-${i}`, name, comeback: 'SAMPLE', family: 'HOME-SAMP-LE00', account: false, lastSeen: now - (i === 9 ? 9 * 864e5 : (i * 37 % 50) * 6e4), p }
  })
}
/** The made-up class writes brains like the ones on the shelf. */
export function demoCode(g: Game, i: number) { const all = [...FOES[g].slice(0, 3), ...SHELF[g]], f = all[(i * 5 + (i >> 2)) % all.length]; return brainCode(g, PLAYERS[(i * 5 + 2) % PLAYERS.length], f.brain) }
let demoCache: Pupil[] | null = null

export function useClass() {
  const demo = useDemo()
  const real = useBackend((b) => b.classes.find((c) => c.id === b.activeClass) ?? null)
  const dc = demoClass.use((x) => x)
  const cls = demo ? dc : real
  const [pupils, setPupils] = useState<Pupil[] | null>(demo ? (demoCache ??= demoPupils()) : null)
  const [err, setErr] = useState('')
  const id = cls?.id
  const load = useCallback(() => {
    if (demo) return setPupils((demoCache ??= demoPupils()))
    if (!id) return setPupils([])
    getRoster(id).then((l) => { setPupils(l.map((s) => ({ id: s.id, name: s.name, comeback: s.comeback, family: s.family, account: s.account, lastSeen: s.lastSeen, p: s.state as Progress, checked: s.checked, marks: s.marks }))); setErr('') }, (e: Error) => setErr(e.message))
  }, [demo, id])
  useEffect(() => {
    if (!demo) setPupils(null)
    load()
    if (demo) return
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 20_000)
    return () => clearInterval(t)
  }, [load, demo])
  return { cls, pupils, err, reload: load, demo }
}

// ---------- reading the class ----------
export const part = (p: Progress, m: Module) => coreOf(m).filter((s) => p.done[s.key!]).length / coreOf(m).length
/** Four or more failed runs on something not yet passed. */
export function stuckOn(p: Progress) {
  return Object.entries(p.tries).filter(([id, n]) => n >= 4 && !p.done[`l:${id}`] && !id.startsWith('league')).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, n, title: findLevel(id)?.title ?? 'Boss mission', hints: p.hints[id] ?? 0 }))
}
export const isLive = (x: Pupil) => !!x.lastSeen && Date.now() - x.lastSeen < 10 * 6e4
/** Today's lesson: the first module in this class's course that fewer than six in ten students have finished. */
export function currentModule(pupils: Pupil[], cls: ClassInfo | null): Module {
  if (!pupils.length) return MODULES[0]
  const own = new Set(itemsFor(cls?.settings.course).map((x) => x.m)), l = MODULES.filter((x) => own.has(x.id))
  return l.find((x) => pupils.filter((s) => moduleDone(s.p, x.id)).length < pupils.length * 0.6) ?? l[l.length - 1]
}
export function slips(pupils: Pupil[]) {
  const all: Record<string, { level: string; what: string; who: Set<string> }> = {}
  for (const s of pupils) for (const [l, m] of Object.entries(s.p.slips)) for (const what of Object.keys(m)) if (!l.startsWith('league')) (all[`${l}|${what}`] ??= { level: l, what, who: new Set() }).who.add(s.id)
  return Object.values(all).map((x) => ({ level: x.level, title: findLevel(x.level)?.title ?? x.level, module: findLevel(x.level)?.module ?? 0, what: x.what, n: x.who.size })).sort((a, b) => b.n - a.n)
}
/** Plain suggestions worked out from the class's own results. Nothing shows when there is nothing to say. */
export function suggest(pupils: Pupil[], now: Module): { text: string; href: string; link: string }[] {
  const out: { text: string; href: string; link: string }[] = []
  if (!pupils.length) return out
  const top = slips(pupils).filter((s) => s.module === now.n)[0]
  if (top && top.n >= Math.max(2, pupils.length * 0.25)) out.push({ text: `${top.n} students got "${top.what}" on ${top.title}. Show the answer on the board and ask what is different from theirs.`, href: `#teacher-answer-${top.level}`, link: 'Run the answer' })
  const quiet = pupils.filter((s) => !s.lastSeen || Date.now() - s.lastSeen > 7 * 864e5)
  if (quiet.length) out.push({ text: `${quiet.map((s) => s.name).slice(0, 4).join(', ')}${quiet.length > 4 ? ` and ${quiet.length - 4} more` : ''} ${quiet.length === 1 ? 'has' : 'have'} not opened the course in a week.`, href: '#teacher-class', link: 'See the class' })
  const ahead = pupils.filter((s) => moduleDone(s.p, now.id) && now.stretch && !s.p.done[`l:${now.stretch}`])
  if (ahead.length >= 2 && now.stretch) out.push({ text: `${ahead.length} students have finished ${now.title}. Point them to the stretch task, ${findLevel(now.stretch)!.title}.`, href: `#teacher-lesson-${now.id}`, link: 'Open the lesson' })
  const hints = pupils.filter((s) => Object.values(s.p.hints).filter((n) => n >= 3).length >= 3)
  if (hints.length) out.push({ text: `${hints.map((s) => s.name).slice(0, 3).join(', ')} often ${hints.length === 1 ? 'opens' : 'open'} the third hint. Pair mode may help.`, href: '#teacher-class', link: 'See the class' })
  return out.slice(0, 3)
}
export const caseCount = (p: Progress) => CASES.filter((c) => p.done[`case:${c.id}`]).length
export const starCount = (p: Progress) => Object.values(p.done).reduce((a, d) => a + (d.stars ?? 0), 0)
export const xpOf = totalXp
export const lessonOf = (m: Module) => LESSONS[m.n]
export const ago = (t: number | null) => {
  if (!t) return 'Never'
  const m = Math.round((Date.now() - t) / 6e4)
  return m < 10 ? 'Now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} day${m < 2160 ? '' : 's'} ago`
}
/** Warm-up questions the class got wrong most often the first time. Needs at least four answers to count. */
export function recallGaps(pupils: Pupil[]) {
  return BANK.map((q) => { const a = pupils.flatMap((s) => (s.p.quiz[q.id] ? [s.p.quiz[q.id].ok] : [])); return { q, n: a.length, right: a.filter(Boolean).length } }).filter((x) => x.n >= 4).sort((a, b) => a.right / a.n - b.right / b.n)
}

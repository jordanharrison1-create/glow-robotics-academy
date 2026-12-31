import type { Progress } from '../engine/progress.ts'
import { CASES } from './cases.ts'
import { courseOf, MEDALS } from './drive.ts'
import { EXPERIMENTS, unpack } from './experiments.ts'
import { askKey, EXTRAS } from './extra.ts'
import { findLevel } from './find.ts'
import { moduleDone, modulesDone } from './game.ts'
import { trial, GROUND_SITES } from './ground.ts'
import { coreOf, MODULES, stageKey } from './modules.ts'
import { robotInfo } from './robots.ts'
import { WORLD } from './world.ts'

// The TY folder. Transition Year asks for a portfolio with goals and reviews, a record of learning over
// time, progress in four areas and honest reflection, then a short interview or presentation near the
// end of the year (Transition Year Programme Statement, Department of Education, 2024, section on
// reporting). This works out the evidence from what a student has done. The words are always theirs.
// Every sentence here is our own. Schools decide what counts and how much.

export type DimId = 'growth' | 'learner' | 'civic' | 'career'
export const DIMS: { id: DimId; name: string; short: string; /** The same, in the student's own voice. */ mine: string; ask: string; starters: string[]; signs: string[] }[] = [
  { id: 'growth', name: 'Personal Growth', mine: 'How I have changed', short: 'How you have changed', ask: 'What are you better at handling now than in September? Say what happened that shows it.', starters: ['When something went wrong, I', 'I used to think', 'I surprised myself when'],
    signs: ['Sets goals and looks back at them', 'Keeps going when a task is difficult', 'Treats a setback as something to work on'] },
  { id: 'learner', name: 'Being a Learner', mine: 'How I learn best', short: 'How you learn best', ask: 'How did you get better at this? Pick one method that worked for you and one that did not.', starters: ['The way I learn best is', 'A mistake that taught me something was', 'I still want to understand'],
    signs: ['Makes things with digital technology, as well as using it', 'Learns from mistakes and changes approach', 'Explains ideas clearly to others'] },
  { id: 'civic', name: 'Civic and Community Engagement', mine: 'What it means for others', short: 'What it means for others', ask: 'Who could a robot help, and who might lose out? Use a person or place you know something about.', starters: ['Somebody this could help is', 'A robot should not', 'In our team, I'],
    signs: ['Works with others towards one result', 'Designs with a real person\'s need in mind', 'Thinks about the effect of technology on people'] },
  { id: 'career', name: 'Career Exploration', mine: 'Where it could take me', short: 'Where it could take you', ask: 'Which job or course looks different to you now? Say what changed your mind, either way.', starters: ['A job I had not thought of is', 'I would not enjoy', 'To find out more, I could'],
    signs: ['Connects what is learned to real jobs', 'Knows more about own interests and strengths', 'Has looked at routes after school'] },
]
export const dim = (id: string) => DIMS.find((d) => d.id === id)

export type Evidence = { key: string; t: number; title: string; line: string; dims: DimId[]; kind: 'module' | 'hard' | 'case' | 'drive' | 'proof' | 'people' | 'world' | 'job' | 'python' | 'check' | 'first'; /** A saved program that can be replayed. */ run?: string; /** Worth suggesting as a key moment. */ big?: number }

const stageOf = (k: string) => MODULES.flatMap((m) => m.stages.flatMap((s, i) => (s.k === k ? [{ m, key: stageKey(m, i) }] : [])))
const secs = (n: number) => `${n.toFixed(1)} seconds`

/** Python steps where the student types lines of their own, not only a number or an order. */
const PY_WRITTEN = ['p-for', 'p-while', 'p-var', 'p-store', 'p-i', 'p-mod', 'p-count', 'p-own', 'm8-stack', 'm8-stretch']

/** Everything a student could point to, oldest first. Nothing here is guessed: each line comes from a saved result. */
export function evidence(p: Progress): Evidence[] {
  const out: Evidence[] = []
  const add = (e: Evidence) => out.push(e)
  const passes = Object.entries(p.done).filter(([k]) => k.startsWith('l:')).map(([k, d]) => ({ id: k.slice(2), t: d.t, stars: d.stars ?? 0 })).sort((a, b) => a.t - b.t)
  const run = (id: string) => (p.best[id]?.py ? id : undefined)
  if (passes[0]) add({ key: 'first', t: passes[0].t, title: 'First program', line: `Passed ${findLevel(passes[0].id)?.title ?? 'a first challenge'}.`, dims: ['learner'], kind: 'first', run: run(passes[0].id), big: 1 })
  for (const m of MODULES) if (moduleDone(p, m.id)) add({ key: `mod.${m.id}`, t: Math.max(...coreOf(m).map((s) => p.done[s.key!].t)), title: `Finished ${m.title}`, line: `${m.idea}.`, dims: ['learner'], kind: 'module', run: m.stages.flatMap((s) => (s.k === 'level' && run(s.id) ? [s.id] : [])).pop() })
  for (const x of passes) {
    const n = p.tries[x.id] ?? 0, l = findLevel(x.id)
    if (l && n >= 4) add({ key: `hard.${x.id}`, t: x.t, title: `Kept going on ${l.title}`, line: `Passed it on try ${n}.`, dims: ['growth'], kind: 'hard', run: run(x.id), big: Math.min(9, n) })
    if (x.id === 'boss') add({ key: 'boss', t: x.t, title: 'Beat Blackout', line: 'One program that worked in three places it had not seen.', dims: ['growth', 'learner'], kind: 'hard', run: run('boss'), big: 10 })
  }
  for (const c of CASES) { const n = ['saw', 'why', 'proof'].map((k) => p.folder[`bug:${c.id}:${k}`]); if (n[1]?.text) add({ key: `bug.${c.id}`, t: n[1].t, title: 'Wrote a bug report', line: `${c.title}. Cause: ${n[1].text}`.slice(0, 160), dims: ['growth', 'career'], kind: 'case' }) }
  const cases = CASES.filter((c) => p.done[`case:${c.id}`])
  if (cases.length) add({ key: 'cases', t: Math.max(...cases.map((c) => p.done[`case:${c.id}`].t)), title: `Traced ${cases.length} fault${cases.length === 1 ? '' : 's'}`, line: `Found the cause from the data and fixed it. Latest: ${cases[cases.length - 1].title}`, dims: ['growth', 'learner'], kind: 'case', big: cases.length >= 5 ? 6 : 2 })
  for (const [k, time] of Object.entries(p.drives)) {
    const c = courseOf(k), s = p.done[`drive:${k}`]
    if (c && s) add({ key: `drive.${k}`, t: s.t, title: `Drove the ${robotInfo(c.kind).name.toLowerCase()} by hand`, line: `${c.name} in ${secs(time)}${s.stars ? `, ${MEDALS[3 - s.stars].toLowerCase()}` : ''}.`, dims: ['growth'], kind: 'drive', big: s.stars === 3 ? 3 : 0 })
  }
  for (const [k, n] of Object.entries(p.proof)) {
    const g = trial(k), s = p.done[`ground:${k}`]
    if (g && s) add({ key: `proof.${k}`, t: s.t, title: `${g.title}: ${n} of ${GROUND_SITES} sites`, line: 'Tested one program in places it had never seen.', dims: ['learner', 'growth'], kind: 'proof', run: run(`g-${k}`), big: n >= 85 ? 8 : 4 })
  }
  for (const e of EXPERIMENTS) { const n = p.folder[`exp:${e.id}`], s = p.done[`exp:${e.id}`]; if (n?.text && s) add({ key: `exp.${e.id}`, t: s.t, title: `Experiment: ${e.title}`, line: `${unpack(p.folder[`expd:${e.id}`]?.text).length} results. Finding: ${e.claims[e.best].toLowerCase()}.`, dims: ['learner', 'growth'], kind: 'proof', big: 7 }) }
  if (p.done['inq:corridor']) add({ key: 'inquiry', t: p.done['inq:corridor'].t, title: 'The Inquiry', line: 'Worked out why a robot hit somebody, fixed it, and said what had to change.', dims: ['civic', 'learner', 'career'], kind: 'people', big: 9 })
  for (const x of EXTRAS) { const d = p.done[`x:${x.id}`]; if (d) { const own = [...x.asks].reverse().find((a) => !a.opts && p.folder[askKey(x, a)]?.text); add({ key: `x.${x.id}`, t: d.t, title: x.title, line: `${x.record}${own ? ` In their own words: ${p.folder[askKey(x, own)].text.slice(0, 140)}` : ''}`, dims: x.dims, kind: x.dims[0] === 'career' ? 'world' : 'people', big: ['client', 'hearing', 'primary'].includes(x.id) ? 9 : 6 }) } }
  for (const { m, key } of stageOf('world')) if (p.done[key] && WORLD[m.id] && wrote(p, `job:${m.id}`, 6)) add({ key: `world.${m.id}`, t: p.done[key].t, title: WORLD[m.id].title, line: `${WORLD[m.id].role}. In their own words: ${p.folder[`job:${m.id}`].text.slice(0, 160)}`, dims: ['career'], kind: 'world' })
  for (const { key } of stageOf('meet')) if (p.done[key]) add({ key: 'meet', t: p.done[key].t, title: 'Practised an interview', line: 'Asked a made-up person questions until the real need came out.', dims: ['civic'], kind: 'people', big: 3 })
  if (wrote(p, 'real:who', 2) && wrote(p, 'real:said', 12) && p.done['m10:real']) add({ key: 'real', t: p.folder['real:said'].t, title: 'Interviewed somebody real', line: `${p.folder['real:who'].text}. ${p.folder['real:said'].text.slice(0, 160)}`, dims: ['civic', 'learner'], kind: 'people', big: 9 })
  if (wrote(p, 'real:after', 10)) add({ key: 'after', t: p.folder['real:after'].t, title: 'Changed a design after a test', line: `${{ yes: 'The team’s own test passed.', part: 'The team’s own test partly passed.', no: 'The team’s own test failed.' }[p.folder['real:after'].a ?? ''] ?? ''} ${p.folder['real:after'].text.slice(0, 160)}`.trim(), dims: ['civic', 'growth'], kind: 'people', big: 9 })
  for (const { key } of stageOf('plan')) if (p.done[key] && p.plan) add({ key: 'plan', t: p.done[key].t, title: (wrote(p, 'real:said', 12) ? 'Designed a robot for somebody real' : 'Designed a robot for a practice brief'), line: p.plan.user ? `For: ${p.plan.user}` : 'A team project.', dims: ['civic', 'career'], kind: 'people', big: 9 })
  for (const { key } of stageOf('present')) if (p.done[key] && wrote(p, 'pres:q', 4)) add({ key: 'present', t: p.done[key].t, title: 'Presented to the class', line: `Asked by the class: ${p.folder['pres:q'].text.slice(0, 120)}`, dims: ['civic', 'learner'], kind: 'people', big: 7 })
  const jobs = passes.filter((x) => findLevel(x.id)?.job), clients = [...new Set(jobs.map((x) => findLevel(x.id)!.job!.client))]
  if (jobs.length) add({ key: 'jobs', t: jobs[jobs.length - 1].t, title: `${jobs.length} job${jobs.length === 1 ? '' : 's'} from the board`, line: `Programs for: ${clients.slice(0, 4).join(', ').toLowerCase()}${clients.length > 4 ? ' and more' : ''}.`, dims: ['career'], kind: 'job', run: run(jobs[jobs.length - 1].id), big: jobs.length >= 5 ? 4 : 1 })
  const py = passes.filter((x) => x.id.startsWith('p-') || findLevel(x.id)?.module === 8)
  const own = py.filter((x) => PY_WRITTEN.includes(x.id))
  if (py.length) add({ key: 'python', t: py[0].t, title: own.length ? 'Wrote Python' : 'Read and changed Python', line: own.some((x) => x.id === 'p-own') ? 'Including one program from a blank page.' : own.length ? `Wrote lines of ${own.length} program${own.length === 1 ? '' : 's'} in a text language.` : `${py.length} challenge${py.length === 1 ? '' : 's'} passed in a text language.`, dims: ['learner', 'career'], kind: 'python', run: run(py[py.length - 1].id), big: 5 })
  return out.sort((a, b) => a.t - b.t)
}

// ---------- what a student writes ----------
export type Goal = { id: string; text: string; dim: DimId; t: number; review: string; how: '' | 'met' | 'part' | 'moved' }
export const HOW: [Goal['how'], string][] = [['met', 'I met it'], ['part', 'Partly'], ['moved', 'I changed it']]
export const goals = (p: Progress): Goal[] =>
  Object.entries(p.folder).filter(([k, n]) => k.startsWith('goal:') && n.text).map(([k, n]) => { const id = k.slice(5), r = p.folder[`review:${id}`]; return { id, text: n.text, dim: (dim(n.a ?? '')?.id ?? 'learner'), t: +id || n.t, review: r?.text ?? '', how: (r?.a ?? '') as Goal['how'] } }).sort((a, b) => a.t - b.t)
export const GOAL_IDEAS: [DimId, string][] = [
  ['growth', 'Try five times before I ask for help'], ['growth', 'Take on one stretch task I think I will fail'], ['learner', 'Explain how a loop works to somebody at home'], ['learner', 'Write a program in Python with no blocks'],
  ['civic', 'Listen to everyone\'s idea before I give mine'], ['civic', 'Design something for a person I know'], ['career', 'Find out how one person got a job in engineering'], ['career', 'Look up two courses that use what I am learning'],
]
export type LogRow = { key: string; day: string; mins: number; what: string }
export const practice = (p: Progress): LogRow[] => Object.entries(p.folder).filter(([k, n]) => k.startsWith('log:') && n.text).map(([k, n]) => ({ key: k, day: k.slice(4, 14), mins: +(n.a ?? 0) || 0, what: n.text })).sort((a, b) => (a.key < b.key ? -1 : 1))
/** Weeks (Monday to Sunday) with at least an hour in the log. Gaisce Bronze asks for an hour a week. */
export function fullWeeks(rows: LogRow[]) {
  const w: Record<string, number> = {}
  for (const r of rows) { const d = new Date(`${r.day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); const k = d.toISOString().slice(0, 10); w[k] = (w[k] ?? 0) + r.mins }
  return Object.values(w).filter((n) => n >= 60).length
}
export const moments = (p: Progress, all = evidence(p)) => Object.entries(p.folder).filter(([k, n]) => k.startsWith('pick:') && n.a === '1').sort((a, b) => a[1].t - b[1].t).flatMap(([k, n]) => { const e = all.find((x) => x.key === k.slice(5)); return e ? [{ e, why: n.text }] : [] }).sort((a, b) => a.e.t - b.e.t)
export const suggested = (p: Progress, all = evidence(p)) => all.filter((e) => e.big && p.folder[`pick:${e.key}`]?.a !== '1').sort((a, b) => b.big! - a.big!)
const words = (s = '') => s.trim().split(/\s+/).filter(Boolean).length
export const wrote = (p: Progress, k: string, n = 8) => words(p.folder[k]?.text) >= n

export type Question = { id: string; q: string; tip: string; from: (e: Evidence) => boolean }
export const QUESTIONS: Question[] = [
  { id: 'new', q: 'What can you do now that you could not do in September?', tip: 'Name one thing, say how you learned it, then give an example.', from: (e) => ['module', 'python', 'first'].includes(e.kind) },
  { id: 'hard', q: 'What was the hardest problem you faced, and how did you get past it?', tip: 'Spend most of your answer on what you did, not on how hard it was.', from: (e) => e.kind === 'hard' || e.kind === 'case' },
  { id: 'proud', q: 'Which piece of work are you proudest of?', tip: 'Have it open in front of you. Point to the part you like.', from: (e) => (e.big ?? 0) >= 5 },
  { id: 'wrong', q: 'Tell us about something that went wrong. What did you change?', tip: 'Before, change, after. Three sentences is enough.', from: (e) => e.kind === 'hard' || e.kind === 'case' || e.kind === 'proof' },
  { id: 'goal', q: 'Tell us about a goal you set. Did you meet it?', tip: 'Not meeting it is a good answer if you can say what you learned.', from: () => false },
  { id: 'team', q: 'Describe working with other people. What was your part?', tip: 'Say "I" for what you did and "we" for what the team did.', from: (e) => e.kind === 'people' },
  { id: 'help', q: 'Who could your work help?', tip: 'Talk about one person and one need. Avoid "everybody".', from: (e) => e.kind === 'people' || e.kind === 'job' },
  { id: 'trust', q: 'How do you know your program works?', tip: 'One good run is luck. What did you test it on?', from: (e) => e.kind === 'proof' || e.key === 'boss' || e.kind === 'case' },
  { id: 'job', q: 'Has this changed what you might do after school?', tip: 'Finding out what you do not want is a real answer too.', from: (e) => e.dims.includes('career') },
  { id: 'teach', q: 'Explain something technical to us as if we had never heard of it.', tip: 'Pick one idea, like a loop or a sensor. Use an everyday example.', from: (e) => e.kind === 'module' },
  { id: 'again', q: 'What would you do differently if you started the year again?', tip: 'Choose one thing, and say what you would do in its place.', from: (e) => e.kind === 'hard' },
  { id: 'three', q: 'Which three words describe how you worked this year?', tip: 'Pick words you can prove. Give an example for at least one.', from: (e) => (e.big ?? 0) >= 4 },
]
export const answered = (p: Progress) => QUESTIONS.filter((q) => wrote(p, `ans:${q.id}`, 5)).length
export const NEED_ANSWERS = 5, NEED_MOMENTS = 3

/** The nine parts of a finished folder, in the order they make sense through the year. */
export function parts(p: Progress) {
  const g = goals(p), m = moments(p).filter((x) => words(x.why) >= 5).length, a = answered(p)
  return [
    { id: 'goals', name: 'Set a goal', done: g.length > 0, line: g.length ? `${g.length} set` : 'Start of the year' },
    { id: 'goals', name: 'Look back at a goal', done: g.some((x) => x.how && words(x.review) >= 5), line: 'Any time after a few weeks' },
    ...DIMS.map((d) => ({ id: d.id as string, name: d.name, done: wrote(p, `dim:${d.id}`, 20), line: d.short })),
    { id: 'moments', name: 'Three key moments', done: m >= NEED_MOMENTS, line: `${Math.min(m, NEED_MOMENTS)} of ${NEED_MOMENTS} chosen, with a reason` },
    { id: 'back', name: 'Looking back', done: wrote(p, 'overall', 30), line: 'Near the end of the year' },
    { id: 'interview', name: 'Interview practice', done: a >= NEED_ANSWERS, line: `${a} of ${NEED_ANSWERS} answers ready` },
  ]
}
export const partsDone = (p: Progress) => parts(p).filter((x) => x.done).length
export const summary = (p: Progress) => `${modulesDone(p)} of ${MODULES.length} modules, ${Object.keys(p.best).length} programs saved, ${CASES.filter((c) => p.done[`case:${c.id}`]).length} faults traced`

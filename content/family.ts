import type { Progress } from '../engine/progress.ts'
import { courseOf } from './drive.ts'
import { moments, goals, suggested, type Goal } from './folder.ts'
import { moduleDone, rankOf, totalXp } from './game.ts'
import { MODULES } from './modules.ts'

// For parents and guardians. A student can make a page about their own work and send the link to somebody
// at home. Everything on it is inside the link itself, after the #, which browsers do not send to a
// server. Nothing is stored, nobody signs in, and the student picks what goes on it.

/** One question per module that gets a better answer than "fine", and what a good answer sounds like. */
export const TALK: Record<string, { ask: string; listen: string }> = {
  m0: { ask: 'What did your robot do that you did not expect?', listen: 'They describe what they told it to do and what it did, and why those were different.' },
  m1: { ask: 'If the washing machine was a robot, which part does the sensing?', listen: 'They can point to something that measures, something that decides and something that moves.' },
  m2: { ask: 'Give me instructions to make toast, and I will do exactly what you say.', listen: 'They start noticing the steps they left out. Be annoying about it. That is the point.' },
  m3: { ask: 'What job at home is a loop?', listen: 'They name the part that repeats and say when it should stop.' },
  m4: { ask: 'You have a big job due. How would you cut it into pieces?', listen: 'Each piece is small enough to finish and check before starting the next one.' },
  m5: { ask: 'How does a car know it is too close to the one in front?', listen: 'They mention a number going down, and a limit somebody had to choose.' },
  m6: { ask: 'Tell me a rule in this house as an "if" and an "else".', listen: 'There is a test you could check, and both sides have something happen.' },
  m7: { ask: 'What was the last thing you fixed, and how did you find the fault?', listen: 'They changed one thing at a time and looked at the evidence, rather than trying everything.' },
  m8: { ask: 'Show me some Python and read it to me in English.', listen: 'They can read a line aloud and say what the robot does. It does not matter if you follow it all.' },
  m9: { ask: 'Would you let a robot mower loose here while we are out?', listen: 'They talk about what it cannot see, and what it should do when it is not sure.' },
  m10: { ask: 'Who did you design for, and what did they really need?', listen: 'They describe a person before they describe a robot.' },
  m11: { ask: 'Explain your best program to me. I will ask why twice.', listen: 'They can defend a choice they made and say what they would change.' },
}
/** The last few modules finished, newest first. The opening questions if it is early days. */
export const talkFor = (done: string[]) => { const d = MODULES.filter((m) => done.includes(m.id)).reverse(); return (d.length ? d : MODULES.slice(0, 3)).slice(0, 3).map((m) => ({ id: m.id, title: m.title, ...TALK[m.id] })) }

export type Snap = { name: string; done: string[]; rank: string; when: string; moments: { title: string; line: string; why: string }[]; goals: { text: string; how: Goal['how'] }[]; drives: { kind: string; time: number }[] }
export type Show = { moments: boolean; goals: boolean; drives: boolean }
export function snapOf(p: Progress, name: string, show: Show, today: string): Snap {
  const m = moments(p)
  return {
    name: name.slice(0, 30), done: MODULES.filter((x) => moduleDone(p, x.id)).map((x) => x.id), rank: rankOf(totalXp(p)).name, when: today,
    moments: show.moments ? (m.length ? m : suggested(p).slice(0, 3).map((e) => ({ e, why: '' }))).slice(0, 4).map(({ e, why }) => ({ title: e.title, line: e.line, why: why.slice(0, 220) })) : [],
    goals: show.goals ? goals(p).slice(-3).map((g) => ({ text: g.text, how: g.how })) : [],
    drives: show.drives ? Object.entries(p.drives).filter(([k]) => courseOf(k)).slice(0, 9).map(([kind, time]) => ({ kind, time: Math.round(time * 10) / 10 })) : [],
  }
}
const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const packSnap = (s: Snap) => b64(JSON.stringify([1, s.name, s.done.map((id) => MODULES.findIndex((m) => m.id === id)), s.rank, s.when, s.moments.map((m) => [m.title, m.line, m.why]), s.goals.map((g) => [g.text, g.how]), s.drives.map((d) => [d.kind, d.time])]))
/** Anybody can type a link, so nothing in one is trusted: sizes are capped and unknown values are dropped. */
export function openSnap(code: string): Snap | null {
  try {
    if (!/^[\w-]{10,8000}$/.test(code)) return null
    const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))) as unknown
    if (!Array.isArray(raw) || raw[0] !== 1) return null
    const str = (x: unknown, n: number) => (typeof x === 'string' ? x.slice(0, n) : ''), rows = (x: unknown, n: number) => (Array.isArray(x) ? x.filter(Array.isArray).slice(0, n) as unknown[][] : [])
    const [, name, done, rank, when, m, g, d] = raw as unknown[]
    if (!/^\d{4}-\d\d-\d\d$/.test(str(when, 10))) return null
    return {
      name: str(name, 30), done: MODULES.filter((_, i) => Array.isArray(done) && done.includes(i)).map((x) => x.id), rank: str(rank, 24), when: str(when, 10),
      moments: rows(m, 4).map((x) => ({ title: str(x[0], 90), line: str(x[1], 160), why: str(x[2], 220) })).filter((x) => x.title),
      goals: rows(g, 3).map((x) => ({ text: str(x[0], 160), how: (['met', 'part', 'moved'].includes(x[1] as string) ? x[1] : '') as Goal['how'] })).filter((x) => x.text),
      drives: rows(d, 9).flatMap((x) => (courseOf(x[0] as string) && typeof x[1] === 'number' && x[1] > 0 && x[1] < 9999 ? [{ kind: x[0] as string, time: x[1] }] : [])),
    }
  } catch { return null }
}

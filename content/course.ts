import { planDates, type Slot } from './calendar.ts'
import { extra, type Extra } from './extra.ts'
import { MODULES, moduleById, type Module } from './modules.ts'

// What a class does each week. Three lengths, because schools run Transition Year modules differently.

export type Course = 'six' | 'twelve' | 'year'
export type Item = { key: string; title: string; line: string; href: string; /** The module this class belongs to, if it is one. */ m?: string; more?: [string, string][] }
export const COURSES: { id: Course; name: string; line: string }[] = [
  { id: 'six', name: '6 classes', line: 'A taster. From the first program to finding faults. No project.' },
  { id: 'twelve', name: '12 classes', line: 'The usual weekly slot. Ten modules, one class of argument, and a project for somebody real.' },
  { id: 'year', name: 'Full year', line: 'All twelve modules, then a route each student chooses and a real client.' },
]
const mod = (id: string, line?: string, title?: string, key = id): Item => { const m = moduleById(id)!; return { key, title: title ?? m.title, line: line ?? m.idea, href: `teacher-lesson-${id}`, m: id } }
const more = (x: Extra, line = x.line, title = x.title, key: string = x.id): Item => ({ key, title, line, href: `teacher-extra-${x.id}` })
const INQUIRY: Item = { key: 'inquiry', title: 'The Inquiry', line: 'A robot hit somebody. Find out why', href: 'teacher-inquiry' }
const project = [mod('m10', 'Practise an interview, then talk to somebody real', 'Robots for People: ask and plan', 'm10a'), mod('m10', 'Build it, test it with them, change it', 'Robots for People: build and test', 'm10b')]

const SIX = ['m0', 'm2', 'm3', 'm5', 'm6', 'm7'].map((id) => mod(id))
const TWELVE: Item[] = [
  ...['m0', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'].map((id) => mod(id)),
  { key: 'argue', title: 'The Inquiry, or Rules or learning?', line: 'One class of evidence and argument. With a double class, do both', href: 'teacher-inquiry', more: [['The Inquiry', 'teacher-inquiry'], ['Rules or learning?', 'teacher-extra-ai']] },
  ...project, mod('m11', 'Every team presents. The boss is for whoever is ready'),
]
const YEAR: Item[] = [
  ...MODULES.slice(0, 9).map((m) => mod(m.id)),
  { key: 'python2', title: 'Python path', line: 'A second Python class, in pairs', href: 'python' },
  mod('m9'), INQUIRY, more(extra('ai')!),
  ...[1, 2, 3].map((n) => ({ key: `route${n}`, title: `Routes, week ${n}`, line: 'Coder, Investigator or Designer. Each student chooses', href: 'teacher-extras' })),
  more(extra('arena')!),
  ...[1, 2].map((n) => more(extra('hearing')!, n === 1 ? 'The hearing and the vote' : 'Program the rule you agreed', `The robot hearing, part ${n}`, `hearing${n}`)),
  mod('m10', 'Practise an interview, then find a client', 'Robots for People: practise asking', 'm10a'),
  ...['Find and ask', 'Model it', 'Show the client', 'Change and present'].map((line, n) => more(extra('client')!, line, `A real client, class ${n + 1}`, `client${n}`)),
  mod('m11', 'Every team presents. The boss is for whoever is ready'),
]
export const itemsFor = (c: Course = 'twelve'): Item[] => (c === 'six' ? SIX : c === 'year' ? YEAR : TWELVE)
/** Modules that this length leaves for home, or for students who want more. */
export const spareFor = (c: Course = 'twelve'): Module[] => { const have = new Set(itemsFor(c).map((x) => x.m)); return MODULES.filter((m) => !have.has(m.id)) }

export type Dated = Item & { n: number; slot?: Slot }
type Plan = { start: string; days: number[]; course?: Course; double?: boolean }
/** Every class with its date. A double class does the same topic with more time, so the count stays the same. */
export function courseFor(s: Plan): Dated[] {
  const items = itemsFor(s.course), slots = planDates(s.start, s.days, items.length)
  return items.map((x, n) => ({ ...x, n, slot: slots[n] }))
}
/** The next class on or after a day. */
export const nextOn = (l: Dated[], day: string) => l.find((x) => x.slot && x.slot.date >= day)
export const dateOf = (s: Plan, module: string) => courseFor(s).find((x) => x.m === module)?.slot?.date

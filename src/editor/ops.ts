import type { BlockId } from '../../content/levels.ts'
import { num } from '../../engine/program.ts'
import type { Expr, Program, Stmt } from '../../engine/types.ts'

// Editing a program. Every change makes a new program, so undo is just "go back one".
// A cursor says where the next block goes: after a block, inside one, or after its closing line.

export type Cursor = { at: 'start' } | { at: 'after' | 'in' | 'else'; id: string } | { at: 'def'; name: string }
export const uid = () => `b${Math.random().toString(36).slice(2, 9)}`

const cond: Expr = { t: 'op', op: '<', a: { t: 'sensor', s: 'distance' }, b: num(20) }
export function makeBlock(b: BlockId, name = ''): Stmt | null {
  const id = uid()
  switch (b) {
    case 'drive': return { id, t: 'drive', cm: num(20) }
    case 'back': return { id, t: 'drive', cm: num(10), back: true }
    case 'right': return { id, t: 'turn', deg: num(90) }
    case 'left': return { id, t: 'turn', deg: num(90), left: true }
    case 'go': return { id, t: 'go' }
    case 'stop': return { id, t: 'stop' }
    case 'speed': return { id, t: 'speed', v: num(30) }
    case 'wait': return { id, t: 'wait', s: num(1) }
    case 'repeat': return { id, t: 'repeat', n: num(2), body: [] }
    case 'forever': return { id, t: 'forever', body: [] }
    case 'until': return { id, t: 'until', c: structuredClone(cond), body: [] }
    case 'waitUntil': return { id, t: 'waitUntil', c: structuredClone(cond) }
    case 'if': return { id, t: 'if', c: structuredClone(cond), body: [] }
    case 'ifelse': return { id, t: 'if', c: structuredClone(cond), body: [], else: [] }
    case 'set': return { id, t: 'set', name: name || 'side', v: num(20) }
    case 'change': return { id, t: 'change', name: name || 'side', v: num(5) }
    case 'light': return { id, t: 'light', colour: { t: 'str', v: 'red' } }
    case 'beep': return { id, t: 'beep' }
    case 'show': return { id, t: 'show', v: { t: 'sensor', s: 'distance' } }
    case 'call': return { id, t: 'call', name }
    case 'up': return { id, t: 'rise', cm: num(40) }
    case 'down': return { id, t: 'rise', cm: num(40), down: true }
    case 'reach': return { id, t: 'reach', cm: num(20) }
    case 'pull': return { id, t: 'reach', cm: num(20), back: true }
    case 'grab': return { id, t: 'grab' }
    case 'drop': return { id, t: 'drop' }
    case 'stance': return { id, t: 'stance', v: { t: 'str', v: 'climb' } }
    case 'def': return null
  }
}
type ListFn = (l: Stmt[], owner: string) => Stmt[]
/** Applies f to every list of blocks, inside out. */
function mapLists(p: Program, f: ListFn): Program {
  const go = (l: Stmt[], owner: string): Stmt[] =>
    f(l.map((s) => {
      if (s.t === 'if') return { ...s, body: go(s.body, s.id), ...(s.else ? { else: go(s.else, `${s.id}/else`) } : {}) }
      return 'body' in s ? { ...s, body: go(s.body, s.id) } : s
    }), owner)
  return { main: go(p.main, ''), defs: p.defs.map((d) => ({ ...d, body: go(d.body, `def:${d.name}`) })) }
}
export function insert(p: Program, c: Cursor, s: Stmt): Program {
  return mapLists(p, (l, owner) => {
    if (c.at === 'start') return owner === '' ? [s, ...l] : l
    if (c.at === 'def') return owner === `def:${c.name}` ? [s, ...l] : l
    if (c.at === 'in') return owner === c.id ? [s, ...l] : l
    if (c.at === 'else') return owner === `${c.id}/else` ? [s, ...l] : l
    const i = l.findIndex((x) => x.id === c.id)
    return i < 0 ? l : [...l.slice(0, i + 1), s, ...l.slice(i + 1)]
  })
}
export const remove = (p: Program, id: string) => mapLists(p, (l) => l.filter((s) => s.id !== id))
export const update = (p: Program, id: string, f: (s: Stmt) => Stmt) => mapLists(p, (l) => l.map((s) => (s.id === id ? f(s) : s)))
export function find(p: Program, id: string): Stmt | null {
  let r: Stmt | null = null
  mapLists(p, (l) => { for (const s of l) if (s.id === id) r = s; return l })
  return r
}
const relabel = (s: Stmt): Stmt => {
  const n = { ...s, id: uid() } as Stmt
  if ('body' in n) n.body = n.body.map(relabel)
  if (n.t === 'if' && n.else) n.else = n.else.map(relabel)
  return n
}
export function duplicate(p: Program, id: string): [Program, string] {
  const s = find(p, id)
  if (!s) return [p, id]
  const n = relabel(s)
  return [insert(p, { at: 'after', id }, n), n.id]
}
/** Every place a block could go, top to bottom. */
function places(p: Program): Cursor[] {
  const out: Cursor[] = []
  const go = (l: Stmt[]) => {
    for (const s of l) {
      if ('body' in s) {
        out.push({ at: 'in', id: s.id })
        go(s.body)
      }
      if (s.t === 'if' && s.else) {
        out.push({ at: 'else', id: s.id })
        go(s.else)
      }
      out.push({ at: 'after', id: s.id })
    }
  }
  for (const d of p.defs) {
    out.push({ at: 'def', name: d.name })
    go(d.body)
  }
  out.push({ at: 'start' })
  go(p.main)
  return out
}
/** Moves a block one place up or down, stepping into and out of loops on the way. */
export function move(p: Program, id: string, by: -1 | 1): Program {
  const s = find(p, id)
  if (!s) return p
  const flat = places(p).map((c) => JSON.stringify(c))
  const without = remove(p, id)
  const slots = places(without).map((c) => JSON.stringify(c))
  // Where the block is now: the slot just before its own first one
  const mine = 'body' in s ? { at: 'in', id } : { at: 'after', id }
  const here = slots.indexOf(flat[flat.indexOf(JSON.stringify(mine)) - 1])
  const to = here + by
  if (here < 0 || to < 0 || to >= slots.length) return p
  return insert(without, JSON.parse(slots[to]) as Cursor, s)
}
/** Puts a block somewhere else in one go. Dropping it on itself changes nothing. */
export function moveTo(p: Program, id: string, to: Cursor): Program {
  const s = find(p, id)
  if (!s || ('id' in to && (to.id === id || find({ main: [s], defs: [] }, to.id)))) return p
  return insert(remove(p, id), to, s)
}
export const hasDef = (p: Program, name: string) => p.defs.some((d) => d.name === name)
export function cleanName(s: string) {
  const n = s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 20)
  return /^\d/.test(n) || ['robot', 'if', 'else', 'elif', 'while', 'for', 'in', 'def', 'pass', 'and', 'or', 'not', 'print', 'return', 'import', 'from', 'break', 'continue', 'range', 'randint', 'true', 'false', 'none', 'int', 'str', 'round', 'float', 'random'].includes(n) ? `my_${n}` : n
}

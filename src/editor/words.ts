import type { Expr, Stmt } from '../../engine/types.ts'

// How each block reads. Kept in one file so another language can be added later.

export type Tone = 'move' | 'sense' | 'flow' | 'out' | 'data'
const SENSOR = { distance: 'distance', colour: 'colour', touch: 'bumper pressed', heading: 'heading', timer: 'timer' } as const
export function exprWords(e: Expr): string {
  switch (e.t) {
    case 'num': return String(e.v)
    case 'str': return e.v
    case 'bool': return e.v ? 'yes' : 'no'
    case 'sensor': return SENSOR[e.s]
    case 'at': return `at ${e.zone}`
    case 'var': return e.name
    case 'random': return `random ${exprWords(e.a)} to ${exprWords(e.b)}`
    case 'fn': return `${e.name}(…)`
    case 'not': return e.a.t === 'op' && (e.a.op === 'or' || e.a.op === 'and') ? `not (${exprWords(e.a)})` : `not ${exprWords(e.a)}`
    case 'op': {
      const col = e.b.t === 'str'
      const op = { '==': col ? 'is' : '=', '!=': col ? 'is not' : '≠', '<=': '≤', '>=': '≥', '*': '×', '/': '÷', '//': '÷', '-': '−' }[e.op as string] ?? e.op
      const wrap = (x: Expr) => (x.t === 'op' && ['+', '-', '*', '/', 'or'].includes(x.op) && !['<', '>', '<=', '>=', '==', '!='].includes(e.op) ? `(${exprWords(x)})` : exprWords(x))
      return `${wrap(e.a)} ${op} ${wrap(e.b)}`
    }
  }
}
export type Slot = 'cm' | 'deg' | 'v' | 's' | 'n' | 'c' | 'colour' | 'name'
export type Face = { tone: Tone; before: string; slot?: Slot; unit?: string; after?: string }
export function face(s: Stmt): Face {
  switch (s.t) {
    case 'drive': return { tone: 'move', before: s.back ? 'drive back' : 'drive forward', slot: 'cm', unit: 'cm' }
    case 'turn': return { tone: 'move', before: s.left ? 'turn left' : 'turn right', slot: 'deg', unit: '°' }
    case 'go': return { tone: 'move', before: s.back ? 'start reversing' : 'start driving' }
    case 'stop': return { tone: 'move', before: 'stop' }
    case 'speed': return { tone: 'move', before: 'set speed', slot: 'v', unit: 'cm/s' }
    case 'wait': return { tone: 'flow', before: 'wait', slot: 's', unit: 's' }
    case 'waitUntil': return { tone: 'sense', before: 'wait until', slot: 'c' }
    case 'repeat': return { tone: 'flow', before: 'repeat', slot: 'n', unit: 'times' }
    case 'forever': return { tone: 'flow', before: 'repeat forever' }
    case 'until': return { tone: 'flow', before: 'repeat until', slot: 'c' }
    case 'while': return { tone: 'flow', before: 'repeat while', slot: 'c' }
    case 'for': return { tone: 'flow', before: `count ${s.name} from ${exprWords(s.from)} to`, after: exprWords(s.to) }
    case 'if': return { tone: 'sense', before: 'if', slot: 'c' }
    case 'set': return { tone: 'data', before: `set ${s.name} to`, slot: 'v' }
    case 'change': return { tone: 'data', before: `change ${s.name} by`, slot: 'v' }
    case 'call': return { tone: 'data', before: s.name.replace(/_/g, ' ') }
    case 'light': return { tone: 'out', before: 'light', slot: 'colour' }
    case 'beep': return { tone: 'out', before: 'beep' }
    case 'show': return { tone: 'out', before: 'show', slot: 'v' }
    case 'break': return { tone: 'flow', before: 'leave the loop' }
    case 'continue': return { tone: 'flow', before: 'next time round' }
    case 'return': return { tone: 'data', before: 'return', slot: 'v' }
  }
}
export const faceText = (s: Stmt) => {
  const f = face(s)
  const e = f.slot && f.slot !== 'name' ? (s as unknown as Record<string, Expr | undefined>)[f.slot] : undefined
  return `${f.before}${e ? ` ${exprWords(e)}` : ''}${f.unit === '°' ? ' degrees' : f.unit ? ` ${f.unit}` : ''}${f.after ? ` ${f.after}` : ''}`
}

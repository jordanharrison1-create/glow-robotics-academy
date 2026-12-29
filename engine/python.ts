import type { BinOp, Def, Expr, Program, SensorName, Stmt } from './types.ts'

// A small, honest subset of Python: everything a beginner needs to run a robot (variables, if, while,
// for, functions, sums and comparisons), read straight into the same tree that blocks make.
// Doing it this way means Python steps, highlights, stops safely and scores exactly like blocks,
// with nothing extra to download.

export class PythonError extends Error {
  line: number
  constructor(message: string, line: number) {
    super(message)
    this.line = line
  }
}

type Tok = { k: 'num' | 'str' | 'name' | 'op' | 'nl' | 'in' | 'out' | 'end'; v: string; line: number }
const KEYWORDS = new Set(['if', 'elif', 'else', 'while', 'for', 'in', 'def', 'return', 'break', 'continue', 'pass', 'and', 'or', 'not', 'True', 'False', 'import', 'from', 'None'])

/** Characters that a tablet keyboard, or another language, puts in. Each gets advice that fits it. */
const ODD: Record<string, string> = {
  ';': 'Put each command on its own line. Python has no need for ;', '&': 'To join two checks, write and.', '|': 'To accept either check, write or.', '!': 'To turn a check round, write not in front of it.',
  '°': 'Write the number on its own. Turns are always in degrees.', '{': 'Python uses a colon and four spaces, not curly brackets.', '}': 'Python uses a colon and four spaces, not curly brackets.', '×': 'To multiply, use *', '÷': 'To divide, use /',
}
/** Words from blocks and other languages, and how Python says them. */
const SAY: Record<string, string> = {
  repeat: 'In Python, repeat is written: for i in range(4):', forever: 'In Python, forever is written: while True:', loop: 'In Python, a loop starts with for or while, such as: for i in range(4):', until: 'Python has no until. Use while with the opposite check.',
  end: 'Python has no end. Take away the four spaces and the loop is over.', function: 'In Python, your own block starts with def, such as: def corner():', wait: 'Start with robot, like this: robot.wait(1)', then: 'Python has no then. A colon does that job.', let: 'Python has no let. Write steps = 3', var: 'Python has no var. Write steps = 3',
}
/** Colours the light and the names of places are text, so they need quotes. */
export const COLOUR_WORDS = ['red', 'green', 'blue', 'yellow', 'teal', 'white', 'black', 'grey', 'off']

function tokenize(src: string): Tok[] {
  const out: Tok[] = []
  const indents = [0]
  const lines = src.replace(/\r/g, '').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/[–−]/g, '-').replace(/\u00a0/g, ' ').split('\n')
  let depth = 0, opened = 0
  lines.forEach((raw, i) => {
    const line = i + 1
    const text = raw.replace(/\t/g, '    ')
    if (!depth) {
      if (/^\s*(#.*)?$/.test(text)) return
      const ind = text.length - text.trimStart().length
      if (ind > indents[indents.length - 1]) {
        indents.push(ind)
        out.push({ k: 'in', v: '', line })
      }
      while (ind < indents[indents.length - 1]) {
        indents.pop()
        out.push({ k: 'out', v: '', line })
      }
      if (ind !== indents[indents.length - 1]) throw new PythonError("The spaces at the start of this line don't match the lines above it.", line)
    }
    const re = /\s*(?:(#.*)|(\d+\.?\d*|\.\d+)|([A-Za-z_]\w*)|"([^"]*)"|'([^']*)'|(\*\*|\/\/|<=|>=|==|!=|\+=|-=|\*=|\/=|[-+*/%<>=().,:[\]]))/y
    let pos = 0
    const end = text.trimEnd().length
    while (pos < end) {
      re.lastIndex = pos
      const m = re.exec(text)
      if (!m) {
        const bad = text.slice(pos).trim()[0]
        throw new PythonError(bad === '"' || bad === "'" ? 'This text is missing its closing quote mark.' : ODD[bad] ?? `Python doesn't understand "${bad}" here.`, line)
      }
      pos = re.lastIndex
      if (m[1] !== undefined) break
      if (m[2] !== undefined) out.push({ k: 'num', v: m[2], line })
      else if (m[3] !== undefined) out.push({ k: 'name', v: m[3], line })
      else if (m[4] !== undefined || m[5] !== undefined) out.push({ k: 'str', v: m[4] ?? m[5], line })
      else {
        if (m[6] === '(' && !depth++) opened = line
        if (m[6] === ')') depth = Math.max(0, depth - 1)
        out.push({ k: 'op', v: m[6], line })
      }
    }
    if (!depth) out.push({ k: 'nl', v: '', line })
  })
  const last = lines.length
  if (depth) throw new PythonError('A bracket was opened but never closed. Count the ( and ) on this line.', opened)
  while (indents.length > 1) {
    indents.pop()
    out.push({ k: 'out', v: '', line: last })
  }
  out.push({ k: 'end', v: '', line: last })
  return out
}

const SENSORS: Record<string, SensorName> = { distance: 'distance', colour: 'colour', color: 'colour', touching: 'touch', heading: 'heading', timer: 'timer', height: 'height', height_ahead: 'ahead' }
const ACTIONS = ['drive', 'turn', 'forward', 'backward', 'stop', 'speed', 'wait', 'light', 'beep', 'show', 'up', 'down', 'reach', 'grab', 'release', 'stance']

export function nearest(word: string, list: string[]) {
  if (word.length < 3) return ""
  let best = "", score = 3
  for (const w of list) {
    const d = Array.from({ length: word.length + 1 }, (_, i) => [i, ...Array(w.length).fill(0)] as number[])
    for (let j = 1; j <= w.length; j++) d[0][j] = j
    for (let i = 1; i <= word.length; i++) for (let j = 1; j <= w.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (word[i - 1] === w[j - 1] ? 0 : 1))
    if (d[word.length][w.length] < score) [best, score] = [w, d[word.length][w.length]]
  }
  return best
}

export function parsePython(src: string): Program {
  const toks = tokenize(src)
  let p = 0
  let ids = 0
  const defs: Def[] = []
  // Real Python stops for these, so they are caught here too: what works in the portal works outside it.
  let inLoop = 0, inDef = 0
  const brought = new Set<string>()
  const early: { name: string; line: number }[] = []
  const used = (name: string, line: number) => { if (!inDef && !defs.some((d) => d.name === name)) early.push({ name, line }) }
  const peek = () => toks[p]
  const is = (v: string) => (peek().k === 'op' || peek().k === 'name') && peek().v === v
  const eat = (v: string) => (is(v) ? (p++, true) : false)
  const fail = (m: string, line = peek().line): never => {
    throw new PythonError(m, line)
  }
  const describe = (t: Tok) => (t.k === 'nl' || t.k === 'end' ? 'the end of the line' : t.k === 'in' ? 'extra spaces' : `"${t.v}"`)
  const need = (v: string, why = '') => {
    if (eat(v)) return
    const t = peek(), next = toks[p + 1]
    if (v === ':' && t.k === 'op') {
      if (t.v === '=' && (next.v === '<' || next.v === '>') && next.k === 'op') fail(`Swap those two round: ${next.v}= is the way Python writes it.`)
      if (t.v === '=') fail('Use == to compare two things. A single = stores a value.')
    }
    if (v === ':' && t.k !== 'nl' && t.k !== 'end') fail(t.v === 'if' && toks[p - 1].v === 'else' ? 'Python writes else if as one word: elif' : `Didn't expect ${describe(t)} here. ${SAY[t.v] ?? 'This line should finish with a colon ( : )'}`)
    if (v === ')' && t.k === 'name' && /^(cm|mm|m|s|sec|seconds?|deg|degrees)$/i.test(t.v) && toks[p - 1].k === 'num') fail(`Write the number on its own: ${toks[p - 1].v}, without "${t.v}".`)
    if (v === ')' && t.k === 'num' && toks[p - 1].k === 'num') fail(`There is a space in the middle of a number: ${toks[p - 1].v} ${t.v}`)
    fail(v === ':' ? 'This line needs a colon ( : ) at the end.' : `Expected "${v}"${why} but found ${describe(peek())}.`)
  }
  const newline = () => {
    if (peek().k === 'nl') p++
    else if (peek().k !== 'end') fail(is('=') ? 'Use == to compare two things. A single = stores a value.' : is(')') ? 'There is one ) too many on this line.' : is('//') ? 'In Python, a note starts with #, not //' : peek().k === 'name' && toks[p - 1].v === ')' ? `Put each command on its own line. Press Enter before "${peek().v}".` : `Didn't expect ${describe(peek())} here.`)
  }
  const id = () => `s${ids++}`

  function name(): string {
    const t = peek()
    if (t.k !== 'name') return fail(`Expected a name but found ${describe(t)}.`)
    if (KEYWORDS.has(t.v)) fail(`"${t.v}" is a word Python keeps for itself, so it can't be used as a name.`)
    p++
    return t.v
  }
  function args(): Expr[] {
    need('(')
    const a: Expr[] = []
    while (!is(')')) {
      a.push(expr())
      if (!eat(',')) break
    }
    need(')', ' to close the bracket')
    return a
  }

  // ---------- expressions, loosest first ----------
  const expr = (): Expr => or()
  function left(next: () => Expr, ops: string[]): Expr {
    let a = next()
    for (;;) {
      const t = peek()
      if ((t.k === 'op' || t.k === 'name') && ops.includes(t.v)) {
        p++
        a = { t: 'op', op: t.v as BinOp, a, b: next() }
      } else return a
    }
  }
  const or = (): Expr => left(and, ['or'])
  const and = (): Expr => left(not, ['and'])
  const not = (): Expr => (eat('not') ? { t: 'not', a: not() } : compare())
  function compare(): Expr {
    const a = sum()
    const t = peek()
    if (t.k === 'op' && ['<', '>', '<=', '>=', '==', '!='].includes(t.v)) {
      p++
      return { t: 'op', op: t.v as BinOp, a, b: sum() }
    }
    return a
  }
  const sum = (): Expr => left(term, ['+', '-'])
  const term = (): Expr => left(unary, ['*', '/', '//', '%'])
  function unary(): Expr {
    if (eat('-')) {
      const a = unary()
      return a.t === 'num' ? { t: 'num', v: -a.v } : { t: 'op', op: '-', a: { t: 'num', v: 0 }, b: a }
    }
    return atom()
  }
  function atom(): Expr {
    const t = peek()
    if (t.k === 'num') return p++, { t: 'num', v: Number(t.v) }
    if (t.k === 'str') return p++, { t: 'str', v: t.v }
    if (eat('(')) {
      const e = expr()
      need(')', ' to close the bracket')
      return e
    }
    if (eat('True')) return { t: 'bool', v: true }
    if (eat('False')) return { t: 'bool', v: false }
    if (t.v === 'true' || t.v === 'false') return fail(`Python needs a capital letter: ${t.v === 'true' ? 'True' : 'False'}`)
    if (is('[')) return fail('Lists in square brackets are real Python, but this robot does not use them.')
    if (t.k === 'op' && '<>'.includes(t.v[0]) && ['and', 'or'].includes(toks[p - 1].v)) return fail(`Each side of "${toks[p - 1].v}" has to be a whole check. Say what is being compared again, before the ${t.v}`)
    if (is('+') && toks[p - 1].v === '=' && toks[p - 2]?.k === 'name') return fail(`Swap those two round: ${toks[p - 2].v} += 1`)
    if (t.k !== 'name') return fail(`Expected a value but found ${describe(t)}.`)
    if (t.v === 'robot') {
      p++
      need('.')
      const m = name()
      if (m === 'at') {
        const a = args()
        const z = a[0]
        return a.length === 1 && z.t === 'str' ? { t: 'at', zone: z.v } : fail('robot.at() needs the name of a place in quotes, such as robot.at("bay 4").', t.line)
      }
      if (!SENSORS[m]) {
        if (ACTIONS.includes(m)) fail(`robot.${m}() tells the robot to do something, so it goes on its own line.`, t.line)
        const g = nearest(m, [...Object.keys(SENSORS), 'at'])
        fail(`The robot has no sensor called "${m}".${g ? ` Did you mean robot.${g}()?` : ''}`, t.line)
      }
      if (!is('(')) fail(`Add brackets: robot.${m}()`, t.line)
      args()
      return { t: 'sensor', s: SENSORS[m] }
    }
    let n = name()
    if (n === 'random' && eat('.')) {
      if (!brought.has('random')) fail('Add this as the first line: import random', t.line)
      n = name()
      if (n !== 'randint') fail('From random, this robot only uses randint, such as random.randint(1, 6).', t.line)
    } else if (n === 'randint' && is('(') && !brought.has('randint')) fail('randint has to be brought in first. Add this as the first line: from random import randint', t.line)
    if (is('(')) {
      const a = args()
      if (n === 'randint') return a.length === 2 ? { t: 'random', a: a[0], b: a[1] } : fail('randint needs two numbers, such as randint(1, 6).', t.line)
      if (n === 'int' || n === 'round' || n === 'float' || n === 'str') return a.length === 1 ? (n === 'int' ? { t: 'op', op: '//', a: a[0], b: { t: 'num', v: 1 } } : a[0]) : fail(`${n}() needs one value.`, t.line)
      used(n, t.line)
      return { t: 'fn', name: n, args: a }
    }
    return { t: 'var', name: n }
  }

  // ---------- statements ----------
  function suite(what: string): Stmt[] {
    const loop = / loop$/.test(what)
    if (loop) inLoop++
    const body = lines(what)
    if (loop) inLoop--
    return body
  }
  function lines(what: string): Stmt[] {
    need(':')
    if (peek().k !== 'nl') return simple()
    p++
    if (peek().k !== 'in') fail(`The lines inside ${what} need to be indented. Press Tab or add four spaces.`)
    p++
    const body: Stmt[] = []
    while (peek().k !== 'out' && peek().k !== 'end') body.push(...statement())
    if (peek().k === 'out') p++
    return body
  }
  function simple(): Stmt[] {
    const r = small()
    newline()
    return r
  }
  function small(): Stmt[] {
    const t = peek()
    const line = t.line
    if (eat('pass')) return []
    if ((is('break') || is('continue')) && !inLoop) fail(`${t.v} only works inside a loop.`)
    if (is('return') && !inDef) fail('return only works inside a function, below its def line.')
    if (eat('break')) return [{ id: id(), line, t: 'break' }]
    if (eat('continue')) return [{ id: id(), line, t: 'continue' }]
    if (eat('return')) return [{ id: id(), line, t: 'return', ...(peek().k === 'nl' || peek().k === 'end' ? {} : { v: expr() }) }]
    if (is('import') || is('from')) {
      const words: string[] = []
      while (peek().k !== 'nl' && peek().k !== 'end') words.push(toks[p++].v)
      const s = words.join(' ')
      if (s === 'import random') brought.add('random')
      if (/^from random import (.*\brandint\b|\*)/.test(s)) brought.add('randint')
      return []
    }
    if (is('robot')) return action()
    if (t.k === 'name' && !KEYWORDS.has(t.v)) {
      const n = name()
      if (is('(')) {
        const a = args()
        if (n === 'print') return [{ id: id(), line, t: 'show', v: a[0] ?? { t: 'str', v: '' } }]
        const g = ACTIONS.includes(n)
        if (g) fail(`Start with robot, like this: robot.${n}(...)`, line)
        used(n, line)
        return [{ id: id(), line, t: 'call', name: n, ...(a.length ? { args: a } : {}) }]
      }
      if (eat('=')) return [{ id: id(), line, t: 'set', name: n, v: expr() }]
      if (eat('+=')) return [{ id: id(), line, t: 'change', name: n, v: expr() }]
      if (eat('-=')) {
        const v = expr()
        return [{ id: id(), line, t: 'change', name: n, v: v.t === 'num' ? { t: 'num', v: -v.v } : { t: 'op', op: '-', a: { t: 'num', v: 0 }, b: v } }]
      }
      for (const o of ['*', '/'] as const) if (eat(`${o}=`)) return [{ id: id(), line, t: 'set', name: n, v: { t: 'op', op: o, a: { t: 'var', name: n }, b: expr() } }]
      const t2 = peek(), after = toks[p + 1]
      if (t2.v === '+' && after.v === '+') fail(`Python has no ++. To add one, write ${n} += 1`)
      if (t2.v === '-' && after.v === '-') fail(`Python has no --. To take one away, write ${n} -= 1`)
      if (t2.v === '==') fail(`To store a value, use a single = sign: ${n} = ...`)
      if (n === 'time' && is('.')) fail('To wait, use robot.wait(1).')
      if (SAY[n]) fail(SAY[n], line)
      if (t2.k === 'name' && after.v === '=') fail(`A name can't have a space in it. Join the words: ${n}_${t2.v}`)
      const g = nearest(n, ['robot', 'while', 'for', 'if', 'else', 'def', 'print', ...defs.map((d) => d.name)])
      return fail(g ? `Python doesn't know "${n}". Did you mean "${g}"?` : `"${n}" on its own doesn't do anything. To run your own block, add brackets: ${n}()`, line)
    }
    return fail(t.k === 'in' ? 'This line has extra spaces at the start.' : t.k === 'num' && toks[p + 1].k === 'name' ? "A name can't start with a number. Put a letter first." : t.k === 'num' && toks[p + 1].v === '=' ? 'The name goes first: steps = 3' : `Didn't expect ${describe(t)} at the start of a line.`)
  }
  function action(): Stmt[] {
    const line = peek().line
    p++
    if (!eat('.')) fail('After robot, add a full stop and a command, such as robot.drive(20).', line)
    if (peek().k !== 'name') fail('Add a command after the full stop, such as robot.drive(20).', line)
    const m = name()
    if (!ACTIONS.includes(m)) {
      if (m in SENSORS || m === 'at') fail(`robot.${m}() reads a sensor. Use it inside an if, a while or a variable.`, line)
      const g = nearest(m, ACTIONS)
      fail(`The robot has no command called "${m}".${g ? ` Did you mean robot.${g}()?` : ''}`, line)
    }
    if (!is('(')) {
      const v = is('=') ? toks[p + 1] : peek()
      fail(`${is('=') ? 'A command uses brackets, not =' : 'Add brackets after the command'}: robot.${m}(${v.k === 'num' ? v.v : v.k === 'str' ? JSON.stringify(v.v) : ''})`, line)
    }
    const a = args()
    const b = { id: id(), line }
    const one = (eg: string): Expr => (a.length === 1 ? a[0] : fail(`robot.${m}() needs one value, such as robot.${m}(${eg}).`, line))
    const none = () => a.length && fail(`robot.${m}() doesn't take a value. ${m === 'forward' ? 'To go a set distance, use robot.drive(20).' : ''}`.trim(), line)
    switch (m) {
      case 'drive': {
        const e = one('20')
        return [{ ...b, t: 'drive', ...(e.t === 'num' && e.v < 0 ? { cm: { t: 'num', v: -e.v }, back: true } : { cm: e }) } as Stmt]
      }
      case 'turn': {
        const e = one('90')
        return [{ ...b, t: 'turn', ...(e.t === 'num' && e.v < 0 ? { deg: { t: 'num', v: -e.v }, left: true } : { deg: e }) } as Stmt]
      }
      case 'up':
      case 'down': {
        const e = one('30')
        const less = e.t === 'num' && e.v < 0
        return [{ ...b, t: 'rise', cm: less ? { t: 'num', v: -e.v } : e, ...((m === 'down') !== less ? { down: true } : {}) } as Stmt]
      }
      case 'reach': {
        const e = one('20')
        return [{ ...b, t: 'reach', ...(e.t === 'num' && e.v < 0 ? { cm: { t: 'num', v: -e.v }, back: true } : { cm: e }) } as Stmt]
      }
      case 'grab': return none(), [{ ...b, t: 'grab' }]
      case 'release': return none(), [{ ...b, t: 'drop' }]
      case 'stance': return [{ ...b, t: 'stance', v: one('"climb"') }]
      case 'forward': return none(), [{ ...b, t: 'go' }]
      case 'backward': return none(), [{ ...b, t: 'go', back: true }]
      case 'stop': return none(), [{ ...b, t: 'stop' }]
      case 'speed': return [{ ...b, t: 'speed', v: one('30') }]
      case 'wait': return [{ ...b, t: 'wait', s: one('1') }]
      case 'light': return [{ ...b, t: 'light', colour: one('"red"') }]
      case 'beep': return [{ ...b, t: 'beep' }]
      default: return [{ ...b, t: 'show', v: one('"hello"') }]
    }
  }
  function ifTail(line: number): Stmt {
    const c = expr()
    const s: Stmt = { id: id(), line, t: 'if', c, body: suite('the if') }
    if (is('elif')) {
      const l = peek().line
      p++
      s.else = [ifTail(l)]
    } else if (eat('else')) s.else = suite('the else')
    return s
  }
  function statement(): Stmt[] {
    const line = peek().line
    if (peek().k === 'in') fail('This line has extra spaces at the start.')
    if (eat('if')) return [ifTail(line)]
    if (is('elif') || is('else')) fail(`This "${peek().v}" has no "if" lined up above it.`)
    if (eat('while')) {
      const c = expr()
      const b = { id: id(), line }
      const body = suite('the while loop')
      if (c.t === 'bool' && c.v) return [{ ...b, t: 'forever', body }]
      const stop = opposite(c)
      if (stop) return [body.length ? { ...b, t: 'until', c: stop, body } : { ...b, t: 'waitUntil', c: stop }]
      return [body.length ? { ...b, t: 'while', c, body } : { ...b, t: 'waitUntil', c: { t: 'not', a: c } }]
    }
    if (eat('for')) {
      const v = name()
      if (!is('in')) fail(`Add the word in: for ${v} in range(4):`, line)
      p++
      if (!eat('range')) fail('Our robot counts with range, like this: for i in range(4):', line)
      if (!is('(')) fail(`Put the number in brackets: range(${peek().k === 'num' ? peek().v : 4})`, line)
      const a = args()
      if (!a.length || a.length > 3) fail('range() needs one to three numbers.', line)
      const b = { id: id(), line }
      const body = suite('the for loop')
      const counts = JSON.stringify(body).includes(`"t":"var","name":"${v}"`)
      if (a.length === 1 && !counts) return [{ ...b, t: 'repeat', n: a[0], body }]
      const n0: Expr = { t: 'num', v: 0 }
      return [{ ...b, t: 'for', name: v, from: a.length > 1 ? a[0] : n0, to: a.length > 1 ? a[1] : a[0], by: a[2] ?? { t: 'num', v: 1 }, body }]
    }
    if (eat('def')) {
      const n = name()
      if (!is('(')) fail(`Add brackets after the name: def ${n}():`, line)
      p++
      const params: string[] = []
      while (!is(')')) {
        params.push(name())
        if (!eat(',')) break
      }
      need(')')
      const d: Def = { name: n, id: id(), line, body: [], ...(params.length ? { params } : {}) }
      if (defs.some((x) => x.name === n)) fail(`There are two blocks called "${n}". Give one a new name.`, line)
      defs.push(d)
      const outer = inLoop
      inLoop = 0
      inDef++
      d.body = suite(`${n}()`)
      inDef--
      inLoop = outer
      return []
    }
    return simple()
  }

  const main: Stmt[] = []
  while (peek().k !== 'end') {
    if (peek().k === 'nl') p++
    else main.push(...statement())
  }
  const soon = early.find((e) => defs.some((d) => d.name === e.name))
  if (soon) fail(`Python reads from the top, and ${soon.name}() has not been made yet at this line. Move its def above here.`, soon.line)
  return { main, defs }
}

// ---------- writing Python ----------
const PREC: Record<string, number> = { or: 1, and: 2, '<': 4, '>': 4, '<=': 4, '>=': 4, '==': 4, '!=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '//': 6, '%': 6 }
const SENSOR_PY: Record<SensorName, string> = { distance: 'robot.distance()', colour: 'robot.colour()', touch: 'robot.touching()', heading: 'robot.heading()', timer: 'robot.timer()', height: 'robot.height()', ahead: 'robot.height_ahead()' }

export function exprPy(e: Expr, prec = 0): string {
  switch (e.t) {
    case 'num': return String(e.v)
    case 'str': return JSON.stringify(e.v)
    case 'bool': return e.v ? 'True' : 'False'
    case 'sensor': return SENSOR_PY[e.s]
    case 'at': return `robot.at(${JSON.stringify(e.zone)})`
    case 'var': return e.name
    case 'random': return `randint(${exprPy(e.a)}, ${exprPy(e.b)})`
    case 'fn': return `${e.name}(${e.args.map((a) => exprPy(a)).join(', ')})`
    case 'not': return wrapIf(`not ${exprPy(e.a, 3)}`, prec > 3)
    case 'op': {
      const q = PREC[e.op]
      const cmp = q === 4 ? 5 : q
      return wrapIf(`${exprPy(e.a, cmp)} ${e.op} ${exprPy(e.b, q === 4 ? 5 : q + 1)}`, prec > q)
    }
  }
}
const wrapIf = (s: string, y: boolean) => (y ? `(${s})` : s)
const neg = (e: Expr): string => (e.t === 'num' ? String(-e.v) : `-${exprPy(e, 7)}`)

/** Turns a program into Python, and says which line each block became. */
// Blocks say "wait until distance < 10". Python says "while distance >= 10", which means the same
// thing and is how a programmer would write it. These turn one into the other, both ways.
const FLIP: Record<string, string> = { '<': '>=', '>=': '<', '>': '<=', '<=': '>', '==': '!=', '!=': '==' }
function opposite(c: Expr): Expr | null {
  if (c.t === 'not') return c.a
  return c.t === 'op' && FLIP[c.op] ? ({ ...c, op: FLIP[c.op] } as Expr) : null
}
function untilPy(c: Expr) {
  const o = c.t === 'not' ? null : opposite(c)
  return o ? exprPy(o) : `not ${exprPy(c, 3)}`
}
export function toPython(prog: Program): { text: string; lines: Record<string, number> } {
  const out: string[] = []
  const lines: Record<string, number> = {}
  const put = (d: number, s: string, id?: string) => {
    out.push('    '.repeat(d) + s)
    if (id) lines[id] = out.length
  }
  const body = (l: Stmt[], d: number) => (l.length ? l.forEach((s) => stmt(s, d)) : put(d, 'pass'))
  function ifs(s: Extract<Stmt, { t: 'if' }>, d: number, word: string) {
    put(d, `${word} ${exprPy(s.c)}:`, s.id)
    body(s.body, d + 1)
    if (s.else?.length === 1 && s.else[0].t === 'if') ifs(s.else[0], d, 'elif')
    else if (s.else) {
      put(d, 'else:')
      body(s.else, d + 1)
    }
  }
  let loop = 0
  function stmt(s: Stmt, d: number) {
    const one = (t: string) => put(d, t, s.id)
    switch (s.t) {
      case 'drive': return one(`robot.drive(${s.back ? neg(s.cm) : exprPy(s.cm)})`)
      case 'turn': return one(`robot.turn(${s.left ? neg(s.deg) : exprPy(s.deg)})`)
      case 'go': return one(s.back ? 'robot.backward()' : 'robot.forward()')
      case 'stop': return one('robot.stop()')
      case 'speed': return one(`robot.speed(${exprPy(s.v)})`)
      case 'wait': return one(`robot.wait(${exprPy(s.s)})`)
      case 'light': return one(`robot.light(${exprPy(s.colour)})`)
      case 'beep': return one('robot.beep()')
      case 'rise': return one(`robot.${s.down ? 'down' : 'up'}(${exprPy(s.cm)})`)
      case 'reach': return one(`robot.reach(${s.back ? neg(s.cm) : exprPy(s.cm)})`)
      case 'grab': return one('robot.grab()')
      case 'drop': return one('robot.release()')
      case 'stance': return one(`robot.stance(${exprPy(s.v)})`)
      case 'show': return one(`robot.show(${exprPy(s.v)})`)
      case 'set': return one(`${s.name} = ${exprPy(s.v)}`)
      case 'change': {
        // Taking away reads better as -= 8 than as += -8
        const less = s.v.t === 'num' && s.v.v < 0 ? { ...s.v, v: -s.v.v } : s.v.t === 'op' && s.v.op === '-' && s.v.a.t === 'num' && !s.v.a.v ? s.v.b : null
        return one(less ? `${s.name} -= ${exprPy(less)}` : `${s.name} += ${exprPy(s.v)}`)
      }
      case 'call': return one(`${s.name}(${(s.args ?? []).map((a) => exprPy(a)).join(', ')})`)
      case 'break':
      case 'continue': return one(s.t)
      case 'return': return one(s.v ? `return ${exprPy(s.v)}` : 'return')
      case 'if': return ifs(s, d, 'if')
      case 'waitUntil':
        one(`while ${untilPy(s.c)}:`)
        return put(d + 1, 'pass')
      case 'repeat':
        one(`for ${'ijkmn'[loop % 5]} in range(${exprPy(s.n)}):`)
        loop++
        body(s.body, d + 1)
        loop--
        return
      case 'forever': one('while True:'); return body(s.body, d + 1)
      case 'until': one(`while ${untilPy(s.c)}:`); return body(s.body, d + 1)
      case 'while': one(`while ${exprPy(s.c)}:`); return body(s.body, d + 1)
      case 'for': {
        const from = s.from.t === 'num' && s.from.v === 0, by = s.by.t === 'num' && s.by.v === 1
        one(`for ${s.name} in range(${by ? (from ? '' : `${exprPy(s.from)}, `) + exprPy(s.to) : `${exprPy(s.from)}, ${exprPy(s.to)}, ${exprPy(s.by)}`}):`)
        return body(s.body, d + 1)
      }
    }
  }
  if (JSON.stringify(prog).includes('"t":"random"')) {
    put(0, 'from random import randint')
    put(0, '')
  }
  for (const f of prog.defs) {
    put(0, `def ${f.name}(${(f.params ?? []).join(', ')}):`, f.id)
    body(f.body, 1)
    put(0, '')
  }
  prog.main.forEach((s) => stmt(s, 0))
  return { text: out.join('\n'), lines }
}

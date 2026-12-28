import type { Expr, Program, Stmt } from './types.ts'

export const num = (v: number): Expr => ({ t: 'num', v })
export const emptyProgram = (): Program => ({ main: [], defs: [] })

export function bodies(s: Stmt): Stmt[][] {
  if (s.t === 'if') return s.else ? [s.body, s.else] : [s.body]
  return 'body' in s ? [s.body] : []
}
export function walk(list: Stmt[], f: (s: Stmt) => void) {
  for (const s of list) {
    f(s)
    for (const b of bodies(s)) walk(b, f)
  }
}
export function allStmts(p: Program): Stmt[] {
  const out: Stmt[] = []
  walk(p.main, (s) => out.push(s))
  for (const d of p.defs) walk(d.body, (s) => out.push(s))
  return out
}
/** Program length for the league. Each block counts once, and so does each block the student makes. */
export const countBlocks = (p: Program) => allStmts(p).length + p.defs.length

export function exprsOf(s: Stmt): Expr[] {
  const out: Expr[] = []
  for (const v of Object.values(s)) if (v && typeof v === 'object' && !Array.isArray(v) && 't' in v) out.push(v as Expr)
  if (s.t === 'call' && s.args) out.push(...s.args)
  return out
}
export function walkExpr(e: Expr, f: (e: Expr) => void) {
  f(e)
  if (e.t === 'op' || e.t === 'random') {
    walkExpr(e.a, f)
    walkExpr(e.b, f)
  } else if (e.t === 'not') walkExpr(e.a, f)
  else if (e.t === 'fn') e.args.forEach((x) => walkExpr(x, f))
}
export function allExprs(p: Program): Expr[] {
  const out: Expr[] = []
  for (const s of allStmts(p)) for (const e of exprsOf(s)) walkExpr(e, (x) => out.push(x))
  return out
}

const PY_ONLY = new Set(['while', 'for', 'break', 'continue', 'return'])
/** Can this program be shown as blocks? Python can say a few things our blocks can't. */
export const fitsBlocks = (p: Program) =>
  allStmts(p).every((s) => !PY_ONLY.has(s.t) && !(s.t === 'call' && s.args?.length)) &&
  p.defs.every((d) => !d.params?.length) && allExprs(p).every((e) => e.t !== 'fn')

const LIMITS = { blocks: 400, depth: 30 }
/** Checks a program that came from outside (a saved file or the network) before we run it. */
export function validProgram(p: unknown): p is Program {
  const KINDS = new Set(['drive', 'turn', 'go', 'stop', 'speed', 'wait', 'waitUntil', 'repeat', 'forever', 'until', 'if', 'set', 'change', 'call', 'light', 'beep', 'show', 'rise', 'reach', 'grab', 'drop', 'stance', ...PY_ONLY])
  const NEEDS: Record<string, string[]> = { drive: ['cm'], turn: ['deg'], speed: ['v'], wait: ['s'], waitUntil: ['c'], repeat: ['n'], until: ['c'], if: ['c'], set: ['v'], change: ['v'], light: ['colour'], show: ['v'], rise: ['cm'], reach: ['cm'], stance: ['v'], while: ['c'], for: ['from', 'to', 'by'] }
  const BODY = new Set(['repeat', 'forever', 'until', 'if', 'while', 'for'])
  let n = 0
  const okE = (e: unknown, d: number): boolean => {
    if (!e || typeof e !== 'object' || d > LIMITS.depth || ++n > 4000) return false
    const x = e as Record<string, unknown>
    switch (x.t) {
      case 'num': return typeof x.v === 'number' && Number.isFinite(x.v)
      case 'str': return typeof x.v === 'string' && x.v.length <= 60
      case 'bool': return typeof x.v === 'boolean'
      case 'sensor': return ['distance', 'colour', 'touch', 'heading', 'timer', 'height', 'ahead'].includes(x.s as string)
      case 'at': return typeof x.zone === 'string' && x.zone.length <= 40
      case 'var': return typeof x.name === 'string' && x.name.length <= 40
      case 'op': return ['+', '-', '*', '/', '//', '%', '<', '>', '<=', '>=', '==', '!=', 'and', 'or'].includes(x.op as string) && okE(x.a, d + 1) && okE(x.b, d + 1)
      case 'random': return okE(x.a, d + 1) && okE(x.b, d + 1)
      case 'not': return okE(x.a, d + 1)
      case 'fn': return typeof x.name === 'string' && Array.isArray(x.args) && x.args.length < 9 && x.args.every((a) => okE(a, d + 1))
      default: return false
    }
  }
  const okL = (l: unknown, d: number): boolean =>
    Array.isArray(l) && d <= LIMITS.depth && l.every((s) => {
      if (!s || typeof s !== 'object' || ++n > 4000) return false
      const x = s as Record<string, unknown>
      if (typeof x.id !== 'string' || !KINDS.has(x.t as string)) return false
      if ((NEEDS[x.t as string] ?? []).some((k) => !okE(x[k], d + 1))) return false
      if (BODY.has(x.t as string) && !okL(x.body, d + 1)) return false
      if (x.else !== undefined && !okL(x.else, d + 1)) return false
      if (['set', 'change', 'call', 'for'].includes(x.t as string) && (typeof x.name !== 'string' || x.name.length > 40)) return false
      if (x.args !== undefined && !(Array.isArray(x.args) && x.args.every((a) => okE(a, d + 1)))) return false
      return x.t !== 'return' || x.v === undefined || okE(x.v, d + 1)
    })
  if (!p || typeof p !== 'object') return false
  const q = p as { main?: unknown; defs?: unknown }
  if (!okL(q.main, 0) || !Array.isArray(q.defs) || q.defs.length > 20) return false
  if (!q.defs.every((d) => d && typeof d.name === 'string' && d.name.length <= 40 && okL(d.body, 0) && (d.params === undefined || (Array.isArray(d.params) && d.params.every((x: unknown) => typeof x === 'string'))))) return false
  return countBlocks(q as Program) <= LIMITS.blocks
}

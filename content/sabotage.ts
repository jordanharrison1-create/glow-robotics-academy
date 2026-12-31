import { judgeRun, stopEarly } from '../engine/judge.ts'
import { countBlocks, validProgram } from '../engine/program.ts'
import { parsePython } from '../engine/python.ts'
import { runAll } from '../engine/sim.ts'
import { findLevel } from './find.ts'
import type { Level } from './levels.ts'

// Break it and send it: take a program that works, change one thing so that it doesn't, and give it to a
// classmate as a new case. Every break is run first, so a "broken" program that still works can't be sent.

export type Break = { line: number; was: string; now: string; how: string }
const passes = (l: Level, py: string) => { try { const p = parsePython(py); return validProgram(p) && l.sites.every((s) => judgeRun(runAll(s, p, { maxTime: l.maxTime, seed: 5 }, stopEarly(l)), l).pass) } catch { return false } }
const SWAP: [RegExp, string, string][] = [[/ < /, ' > ', 'Turn the test the other way round'], [/ > /, ' < ', 'Turn the test the other way round'], [/ >= /, ' < ', 'Turn the test the other way round'], [/ <= /, ' > ', 'Turn the test the other way round'], [/ != /, ' == ', 'Turn the test the other way round'], [/ == /, ' != ', 'Turn the test the other way round'], [/\.turn\(-/, '.turn(', 'Turn the other way'], [/\.turn\((?=\d)/, '.turn(-', 'Turn the other way'], [/"red"/, '"blue"', 'Look for a different colour'], [/"yellow"/, '"red"', 'Look for a different colour'], [/"green"/, '"red"', 'Look for a different colour']]
/** Every small change to this program that really stops it working. */
export function breaksFor(l: Level, py: string): Break[] {
  const lines = py.split('\n'), out: Break[] = []
  if (!passes(l, py)) return out
  const add = (line: number, now: string | null, how: string) => {
    const was = lines[line], code = lines.map((x, i) => (i === line ? now : x)).filter((x) => x !== null).join('\n')
    if (now !== was && !out.some((b) => b.line === line && b.now === (now ?? '')) && isProgram(code) && !passes(l, code)) out.push({ line, was, now: now ?? '', how })
  }
  lines.forEach((t, i) => {
    const s = t.trim()
    if (!s || s === 'pass' || s === 'else:' || s.startsWith('def ')) return
    const n = /^(.*[^\w.])(\d+)([^\d.]*)$/.exec(t)
    if (n && +n[2] > 1) for (const [k, how] of [[0.7, 'Make the number smaller'], [1.3, 'Make the number bigger']] as const) add(i, n[1] + Math.max(1, Math.round(+n[2] * k)) + n[3], how)
    for (const [a, b, how] of SWAP) if (a.test(t)) add(i, t.replace(a, b), how)
    if (!s.endsWith(':')) add(i, null, 'Take the line out')
  })
  return out.slice(0, 40)
}
const isProgram = (code: string) => { try { const p = parsePython(code); return countBlocks(p) > 0 && validProgram(p) } catch { return false } }
export const applyBreak = (py: string, b: Break) => py.split('\n').flatMap((x, i) => (i === b.line ? (b.now ? [b.now] : []) : [x])).join('\n')
const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const packBug = (id: string, py: string) => b64(JSON.stringify([id, py]))
/** Opens a case somebody sent. It has to be a mission we know, and it has to be broken. */
export function openBug(code: string): { level: Level; py: string } | null {
  const c = /[\w-]{8,8000}$/.exec(code.trim().replace(/^.*#bug-/, ''))?.[0]
  if (!c) return null
  try {
    const x = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(c.replace(/-/g, '+').replace(/_/g, '/')), (q) => q.charCodeAt(0)))) as unknown
    if (!Array.isArray(x) || typeof x[0] !== 'string' || typeof x[1] !== 'string' || x[1].length > 4000) return null
    const level = findLevel(x[0])
    return level && !/^(g|league|s)-/.test(x[0]) && isProgram(x[1]) && !passes(level, x[1]) ? { level, py: x[1] } : null
  } catch { return null }
}

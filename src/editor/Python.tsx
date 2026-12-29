import type { RobotKind } from '../../engine/types.ts'
import { useRef } from 'react'
import { cx } from '../ui/ui.tsx'

// A small Python editor: line numbers, colours, helpful errors, and buttons for the characters
// that are hard to find on a tablet keyboard.

const RULES: [RegExp, string][] = [
  [/^#.*/, 'c'], [/^("[^"]*"?|'[^']*'?)/, 's'], [/^\b(while|for|in|if|elif|else|not|and|or|def|return|pass|break|continue|True|False)\b/, 'k'], [/^\b\d+\.?\d*\b/, 'n'], [/^\b(robot|range|randint|print)\b/, 'f'], [/^[A-Za-z_]\w*/, ''], [/^\s+/, ''], [/^./, ''],
]
export function PyLine({ text }: { text: string }) {
  const out: { t: string; c: string }[] = []
  let s = text
  while (s) {
    for (const [r, c] of RULES) {
      const m = r.exec(s)
      if (!m) continue
      const p = out[out.length - 1]
      if (p && p.c === c) p.t += m[0]
      else out.push({ t: m[0], c })
      s = s.slice(m[0].length)
      break
    }
  }
  return <>{out.map((x, i) => (x.c ? <span key={i} className={`py-${x.c}`}>{x.t}</span> : x.t))}</>
}

export function PyView({ code, active, picked, onPick, bad }: { code: string; active?: number; picked?: number; onPick?: (n: number) => void; bad?: number }) {
  return (
    <div className="py ro mono" role="group" tabIndex={onPick ? undefined : 0} aria-label="Python program">
      {code.split('\n').map((l, i) => {
        const cls = cx('py-row', active === i + 1 && 'run', bad === i + 1 && 'err', picked === i + 1 && 'picked')
        const inner = <><i>{i + 1}</i><code><PyLine text={l} />{'\n'}</code></>
        return onPick && l.trim() ? <button key={i} className={cls} onClick={() => onPick(i + 1)} aria-pressed={picked === i + 1}>{inner}</button> : <div key={i} className={cls}>{inner}</div>
      })}
    </div>
  )
}

const HANDS = ['robot.drive()', 'robot.turn()', 'robot.grab()', 'robot.release()', 'robot.colour()', 'robot.distance()']
const MOVES: Partial<Record<RobotKind, string[]>> = {
  drone: ['robot.up()', 'robot.drive()', 'robot.turn()', 'robot.down()', 'robot.height()', 'robot.distance()', 'robot.colour()'],
  dog: ['robot.drive()', 'robot.turn()', 'robot.stance("")', 'robot.forward()', 'robot.stop()', 'robot.distance()', 'robot.height_ahead()'],
  arm: ['robot.down()', 'robot.grab()', 'robot.up()', 'robot.turn()', 'robot.release()', 'robot.reach()', 'robot.colour()', 'robot.height()'],
  worker: HANDS, humanoid: HANDS,
}
const BASIC = ['robot.drive()', 'robot.turn()', 'robot.forward()', 'robot.stop()', 'robot.distance()', 'robot.colour()']
const KEYS = [ 'for i in range():', 'while True:', 'if ', 'else:', 'pass', '    ', '<', '>', '==', '"', ':', '=']
export function PyEdit({ code, onChange, active, error, robot }: { robot?: RobotKind; code: string; onChange: (s: string) => void; active?: number; error?: { line: number; message: string } | null }) {
  const ta = useRef<HTMLTextAreaElement>(null)
  const lines = code.split('\n')
  const put = (text: string, caret: number) => {
    onChange(text)
    requestAnimationFrame(() => {
      ta.current?.focus({ preventScroll: true })
      ta.current?.setSelectionRange(caret, caret)
    })
  }
  const type = (k: string) => {
    const t = ta.current!
    const a = t.selectionStart, b = t.selectionEnd
    const inside = k.indexOf('(')
    put(code.slice(0, a) + k + code.slice(b), a + (k.includes('("') ? inside + 2 : k.includes('()') ? inside + 1 : k.length))
  }
  const indent = (line: string) => ' '.repeat(line.length - line.trimStart().length + (line.trimEnd().endsWith(':') ? 4 : 0))
  // Some tablet keyboards never say which key was pressed, so a new line is also spotted by what it did to the text.
  const typed = (t: HTMLTextAreaElement) => {
    const v = t.value, a = t.selectionStart
    if (v[a - 1] === '\n' && v.split('\n').length === lines.length + 1 && v.length <= code.length + 2) {
      const pad = indent(v.slice(v.lastIndexOf('\n', a - 2) + 1, a - 1))
      if (pad && !v.slice(a).startsWith(pad)) return put(v.slice(0, a) + pad + v.slice(a), a + pad.length)
    }
    onChange(v)
  }
  const key = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const t = e.currentTarget
    const a = t.selectionStart
    const start = code.lastIndexOf('\n', a - 1) + 1
    const line = code.slice(start, a)
    if (e.key === 'Enter') {
      e.preventDefault()
      const pad = indent(line)
      put(`${code.slice(0, a)}\n${pad}${code.slice(t.selectionEnd)}`, a + 1 + pad.length)
    } else if (e.key === 'Backspace' && a === t.selectionEnd && line.length && !line.trim()) {
      e.preventDefault()
      const n = line.length % 4 || 4
      put(code.slice(0, a - n) + code.slice(a), a - n)
    }
  }
  return (
    <div className="py-edit">
      <div className="py mono">
        <div className="py-back" aria-hidden="true">
          {lines.map((l, i) => <div key={i} className={cx('py-row', active === i + 1 && 'run', error?.line === i + 1 && 'err')}><i>{i + 1}</i><code><PyLine text={l} />{'\n'}</code></div>)}
        </div>
        <textarea ref={ta} value={code} rows={Math.max(8, lines.length + 1)} onChange={(e) => typed(e.target)} onKeyDown={key} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" aria-label="Python program. Press Escape, then Tab, to leave." aria-invalid={!!error} aria-describedby="py-err" wrap="off" />
      </div>
      <p id="py-err" className="py-err" role="status">{error ? <><b>Line {error.line}.</b> {error.message}</> : ''}</p>
      <div className="palette py-keys" role="group" aria-label="Type for me">
        {[...(MOVES[robot ?? 'rover'] ?? BASIC), ...KEYS].map((k) => <button key={k} className="chip mono" onPointerDown={(e) => e.preventDefault()} onClick={() => type(k)}>{k === '    ' ? 'indent' : k.trim()}</button>)}
      </div>
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Icon } from '../ui/icons.tsx'
import { cx } from '../ui/ui.tsx'
import { PyLine } from './Python.tsx'

// Python without typing: the lines are all here, out of order, and some of them don't belong.
// Tap one to add it under the line you picked. The spaces at the front stay, because in Python they matter.

const split = (t: string) => t.split('\n').filter((l) => l.trim())
export function Arrange({ lines, code, onChange, error }: { lines: string[]; code: string; onChange: (s: string) => void; error?: { line: number; message: string } | null }) {
  const placed = split(code)
  const [at, setAt] = useState(-1)
  const left = useMemo(() => {
    const rest = [...placed]
    return lines.map((l, i) => { const k = rest.indexOf(l); if (k >= 0) rest.splice(k, 1); return { l, i, used: k >= 0 } })
  }, [lines, code]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (l: string[], pick: number) => { onChange(l.join('\n')); setAt(pick) }
  const here = Math.min(at, placed.length - 1)
  const add = (l: string) => {
    if (here < 0) return set([...placed, l], -1)
    set([...placed.slice(0, here + 1), l, ...placed.slice(here + 1)], here + 1)
  }
  const move = (by: number) => { const l = [...placed], to = here + by; [l[here], l[to]] = [l[to], l[here]]; set(l, to) }
  return (
    <div className="arrange">
      <ol className="py mono arr-list" aria-label="Your program">
        {placed.map((l, i) => (
          <li key={i} className={cx(error?.line === i + 1 && 'bad', here === i && 'on')}>
            <button className="py-row" aria-pressed={here === i} onClick={() => setAt(here === i ? -1 : i)}><i>{i + 1}</i><code><PyLine text={l} /></code></button>
            {here === i && <span className="arr-tools">
              <button className="ib" aria-label="Move this line up" disabled={i === 0} onClick={() => move(-1)}><Icon id="up" /></button>
              <button className="ib" aria-label="Move this line down" disabled={i === placed.length - 1} onClick={() => move(1)}><Icon id="down" /></button>
              <button className="ib" aria-label="Take this line out" onClick={() => set(placed.filter((_, k) => k !== i), -1)}><Icon id="x" /></button>
            </span>}
          </li>
        ))}
        {placed.length < lines.length && <li className="arr-gap" aria-hidden="true">{placed.length ? here >= 0 ? `The next line goes under line ${here + 1}` : 'The next line goes here' : 'Tap a line below to start your program'}</li>}
      </ol>
      <p className="py-err" role="status">{error ? <><b>Line {error.line}.</b> {error.message}</> : ''}</p>
      <div className="arr-bank" role="group" aria-label="Lines to use">
        {left.map(({ l, i, used }) => used ? null : <button key={i} className="mono" onClick={() => add(l)}><Icon id="plus" size={16} /><code><PyLine text={l} /></code></button>)}
        {left.every((x) => x.used) && <p className="note">Every line is in use. Tap a line to move it or take it out.</p>}
      </div>
    </div>
  )
}

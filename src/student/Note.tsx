import { useEffect, useRef, useState } from 'react'
import { progress, saveNote, useProgress } from '../store.ts'

/** A box that saves itself. */
export function Note({ k, a, label, hint, rows = 4, max = 1200, need, starters }: { k: string; a?: string; label: string; hint?: string; rows?: number; max?: number; need?: number; starters?: string[] }) {
  const saved = useProgress((p) => p.folder[k]?.text ?? ''), [t, setT] = useState(saved), [state, setState] = useState('')
  const now = useRef({ t: saved, a }), box = useRef<HTMLTextAreaElement>(null)
  now.current = { t, a }
  const save = () => { if (now.current.t.trim() !== (progress.get().folder[k]?.text ?? '')) saveNote(k, now.current.t.trim(), now.current.a) }
  useEffect(() => { if (state !== 'typing') return; const h = setTimeout(() => { save(); setState('saved') }, 900); return () => clearTimeout(h) }, [t]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => save(), []) // eslint-disable-line react-hooks/exhaustive-deps
  const n = t.trim().split(/\s+/).filter(Boolean).length
  return (
    <div className="note-box">
      <label className="field">{label}{hint && <span className="hint">{hint}</span>}<textarea ref={box} rows={rows} maxLength={max} value={t} onChange={(e) => { setT(e.target.value); setState('typing') }} onBlur={() => { save(); if (state) setState('saved') }} /></label>
      {starters && !t && <div className="row starters">{starters.map((s) => <button key={s} className="btn sm" onClick={() => { setT(`${s} `); setState('typing'); box.current?.focus() }}>{s}…</button>)}</div>}
      <p className="note-foot"><span className="mono">{need ? (n >= need ? `${n} words` : `${n} of about ${need} words`) : ''}</span><span role="status">{state === 'saved' ? 'Saved' : ''}</span></p>
    </div>
  )
}

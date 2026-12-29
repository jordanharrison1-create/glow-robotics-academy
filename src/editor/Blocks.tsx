import { useEffect, useMemo, useRef, useState } from 'react'
import type { BlockId } from '../../content/levels.ts'
import { allStmts } from '../../engine/program.ts'
import type { Expr, Program, RobotKind, Site, Stmt } from '../../engine/types.ts'
import { Icon } from '../ui/icons.tsx'
import { cx, Sheet } from '../ui/ui.tsx'
import { cleanName, duplicate, find, hasDef, insert, makeBlock, move, moveTo, remove, update, type Cursor } from './ops.ts'
import { useDrag } from './drag.ts'
import { ValueSheet } from './ValueSheet.tsx'
import { exprWords, face, faceText, type Slot, type Tone } from './words.ts'

// The block editor. Tap a block below to add it where the teal line is. Tap a block in the program to
// move, change or delete it. Blocks can be dragged too, but never have to be, and everything works from a keyboard.

const CHIP: Record<BlockId, [Tone, string]> = {
  drive: ['move', 'Drive'], back: ['move', 'Drive back'], right: ['move', 'Turn right'], left: ['move', 'Turn left'], go: ['move', 'Start driving'], stop: ['move', 'Stop'], speed: ['move', 'Set speed'],
  repeat: ['flow', 'Repeat'], forever: ['flow', 'Forever'], until: ['flow', 'Repeat until'], wait: ['flow', 'Wait'], waitUntil: ['sense', 'Wait until'], if: ['sense', 'If'], ifelse: ['sense', 'If, else'],
  light: ['out', 'Light'], beep: ['out', 'Beep'], show: ['out', 'Show'], set: ['data', 'Set variable'], change: ['data', 'Change variable'], def: ['data', 'Make a block'], call: ['data', 'Run block'],
  up: ['move', 'Up'], down: ['move', 'Down'], reach: ['move', 'Reach out'], pull: ['move', 'Pull in'], grab: ['out', 'Pick up'], drop: ['out', 'Let go'], stance: ['move', 'Legs'],
}
const chipWord = (b: BlockId, k?: RobotKind) => {
  const go = k === 'drone' ? 'Fly' : k === 'dog' || k === 'humanoid' || k === 'worker' ? 'Walk' : ''
  return go && b === 'drive' ? go : go && b === 'back' ? `${go} back` : go && b === 'go' ? (go === 'Fly' ? 'Start flying' : 'Start walking') : CHIP[b][1]
}
type Props = {
  program: Program
  onChange?: (p: Program) => void
  blocks: BlockId[]
  site: Site
  active?: string
  errorId?: string
  /** Read-only lists can still let the student point at a block. */
  onPick?: (id: string) => void
  picked?: string
}
export function varsOf(p: Program) {
  return [...new Set(allStmts(p).flatMap((s) => (s.t === 'set' || s.t === 'for' ? [s.name] : [])))]
}

export function Blocks({ program, onChange, blocks, site, active, errorId, onPick, picked }: Props) {
  const edit = !!onChange
  const last = program.main[program.main.length - 1]
  const [cur, setCur0] = useState<Cursor>(last ? { at: 'after', id: last.id } : { at: 'start' })
  const [slot, setSlot] = useState<{ id: string; slot: Slot } | null>(null)
  const [naming, setNaming] = useState<{ kind: 'def' | 'set'; id?: string } | null>(null)
  const setCur = (c: Cursor) => { setTouched(true); setCur0(c) }
  const list = useRef<HTMLDivElement>(null)
  const focusNext = useRef<string | null>(null)
  // If the cursor's block has gone (undo, reset), fall back to the end of the program
  const known = cur.at === 'start' || (cur.at === 'def' ? hasDef(program, cur.name) : !!find(program, cur.id))
  const cursor: Cursor = known ? cur : last ? { at: 'after', id: last.id } : { at: 'start' }
  // The buttons on a block appear once someone has tapped it, so a new program opens tidy.
  const [touched, setTouched] = useState(false)
  const sel = touched && (cursor.at === 'after' || cursor.at === 'in') ? cursor.id : null
  const vars = useMemo(() => varsOf(program), [program])

  useEffect(() => {
    if (!active) return
    const e = list.current?.querySelector<HTMLElement>(`[data-b="${active}"]`)
    // In the lab the whole column scrolls. Anywhere else it stays put, so a slider never moves from under a finger.
    const box = list.current?.closest<HTMLElement>('.lab-code') ?? list.current
    if (e && box) {
      const a = e.getBoundingClientRect(), b = box.getBoundingClientRect()
      if (a.top < b.top + 8 || a.bottom > b.bottom - 8) box.scrollTop += a.top - b.top - b.height / 2
    }
  }, [active])
  useEffect(() => {
    if (!focusNext.current) return
    const e = list.current?.querySelector<HTMLElement>(`[data-b="${focusNext.current}"] > .b-main`)
    focusNext.current = null
    e?.focus({ preventScroll: true })
    e?.scrollIntoView({ block: 'nearest' })
  })

  const add = (b: BlockId, name?: string, at: Cursor = cursor) => {
    if (!onChange) return
    if (b === 'def') return setNaming({ kind: 'def' })
    if ((b === 'set' || b === 'change') && !name && !vars.length) return setNaming({ kind: 'set' })
    const s = makeBlock(b, name ?? vars[0])
    if (!s) return
    onChange(insert(program, at, s))
    setCur('body' in s ? { at: 'in', id: s.id } : { at: 'after', id: s.id })
    focusNext.current = s.id
  }
  const root = useRef<HTMLDivElement>(null)
  useDrag(root, edit, (h, to) => {
    if (to === 'bin') { if (h.kind === 'block') act('del', h.id); return }
    if (h.kind === 'chip') { const [b, name] = h.chip.split(':'); return add(b as BlockId, name, to) }
    const s = find(program, h.id), next = moveTo(program, h.id, to)
    if (!s || JSON.stringify(next) === JSON.stringify(program)) return
    onChange!(next)
    setCur('body' in s ? { at: 'in', id: s.id } : { at: 'after', id: s.id })
  })
  const act = (what: 'up' | 'down' | 'copy' | 'del', id: string) => {
    if (!onChange) return
    if (what === 'del') {
      const all = allStmts(program), i = all.findIndex((s) => s.id === id)
      onChange(remove(program, id))
      const prev = all[i - 1]
      setCur(prev ? ('body' in prev ? { at: 'in', id: prev.id } : { at: 'after', id: prev.id }) : { at: 'start' })
      focusNext.current = prev?.id ?? null
    } else if (what === 'copy') {
      const [p, n] = duplicate(program, id)
      onChange(p)
      setCur({ at: 'after', id: n })
      focusNext.current = n
    } else {
      onChange(move(program, id, what === 'up' ? -1 : 1))
      focusNext.current = id
    }
  }
  const key = (e: React.KeyboardEvent, s: Stmt) => {
    if (!edit) return
    const rows = [...(list.current?.querySelectorAll<HTMLElement>('.b-main') ?? [])]
    const i = rows.indexOf(e.currentTarget as HTMLElement)
    if (e.key === 'Delete' || e.key === 'Backspace') act('del', s.id)
    else if (e.key === 'ArrowUp' && e.altKey) act('up', s.id)
    else if (e.key === 'ArrowDown' && e.altKey) act('down', s.id)
    else if (e.key === 'ArrowUp') rows[i - 1]?.focus()
    else if (e.key === 'ArrowDown') rows[i + 1]?.focus()
    else return
    e.preventDefault()
  }

  const Line = () => (edit ? <div className="cursor" aria-hidden="true"><span>next block goes here</span></div> : null)
  const Spot = ({ c }: { c: Cursor }) => (edit ? <i className="drop" data-c={JSON.stringify(c)} aria-hidden="true" /> : null)
  const isCur = (c: Cursor) => edit && JSON.stringify(c) === JSON.stringify(cursor)

  const row = (s: Stmt) => {
    const f = face(s, site.robot)
    const v = f.slot && f.slot !== 'name' ? (s as unknown as Record<string, Expr | undefined>)[f.slot] : undefined
    const on = sel === s.id && edit
    const box = 'body' in s
    const choose = () => (onPick ? onPick(s.id) : setCur(box ? { at: 'in', id: s.id } : { at: 'after', id: s.id }))
    return (
      <div key={s.id} className="b-wrap">
        <div className={cx('b', `t-${f.tone}`, on && 'sel', active === s.id && 'run', errorId === s.id && 'err', picked === s.id && 'picked')} data-b={s.id}>
          <button className="b-main" onClick={choose} onKeyDown={(e) => key(e, s)} aria-pressed={edit ? on : onPick ? picked === s.id : undefined} aria-label={faceText(s, site.robot)} disabled={!edit && !onPick}>{f.before}</button>
          {v && (edit ? <button className="b-val mono" onClick={() => { setCur(box ? { at: 'in', id: s.id } : { at: 'after', id: s.id }); setSlot({ id: s.id, slot: f.slot! }) }} aria-label={`Change ${exprWords(v)}${f.unit ? ` ${f.unit}` : ''}`}>{exprWords(v)}{f.unit && f.unit !== 'times' ? (f.unit === '°' ? '°' : ` ${f.unit}`) : ''}</button> : <span className="b-val mono">{exprWords(v)}{f.unit && f.unit !== 'times' ? (f.unit === '°' ? '°' : ` ${f.unit}`) : ''}</span>)}
          {f.unit === 'times' && <span className="b-after">times</span>}
          {f.after && <span className="b-after">{f.after}</span>}
          {on && (
            <span className="b-tools">
              <button onClick={() => act('up', s.id)} aria-label="Move up"><Icon id="up" size={18} /></button>
              <button onClick={() => act('down', s.id)} aria-label="Move down"><Icon id="down" size={18} /></button>
              <button onClick={() => act('copy', s.id)} aria-label="Copy"><Icon id="copy" size={18} /></button>
              <button onClick={() => act('del', s.id)} aria-label="Delete"><Icon id="trash" size={18} /></button>
            </span>
          )}
        </div>
        {box && (
          <div className={cx('b-in', `t-${f.tone}`)}>
            <Spot c={{ at: 'in', id: s.id }} />
            {isCur({ at: 'in', id: s.id }) && <Line />}
            {s.body.map(row)}
            {!s.body.length && !isCur({ at: 'in', id: s.id }) && (edit ? <button className="b-empty" onClick={() => setCur({ at: 'in', id: s.id })}>Tap to add blocks in here</button> : <div className="b-empty">empty</div>)}
          </div>
        )}
        {s.t === 'if' && s.else && (
          <>
            <div className={cx('b b-else', `t-${f.tone}`, isCur({ at: 'else', id: s.id }) && 'sel')}><button className="b-main" onClick={() => setCur({ at: 'else', id: s.id })} disabled={!edit}>else</button></div>
            <div className={cx('b-in', `t-${f.tone}`)}>
              <Spot c={{ at: 'else', id: s.id }} />
              {isCur({ at: 'else', id: s.id }) && <Line />}
              {s.else.map(row)}
              {!s.else.length && !isCur({ at: 'else', id: s.id }) && <button className="b-empty" disabled={!edit} onClick={() => setCur({ at: 'else', id: s.id })}>Tap to add blocks in here</button>}
            </div>
          </>
        )}
        {box && edit && <button className={cx('b-end', `t-${f.tone}`)} onClick={() => setCur({ at: 'after', id: s.id })} aria-pressed={isCur({ at: 'after', id: s.id })}>add after this {s.t === 'if' ? 'if' : 'loop'}</button>}
        <Spot c={{ at: 'after', id: s.id }} />
        {isCur({ at: 'after', id: s.id }) && <Line />}
      </div>
    )
  }
  const stmt = slot && find(program, slot.id)
  return (
    <div className={cx('blocks', !edit && 'ro')} ref={root}>
      <div className="b-list" ref={list} role="group" aria-label="Your program">
        {program.defs.map((d) => (
          <div key={d.id} className="b-def">
            <div className={cx('b t-data', isCur({ at: 'def', name: d.name }) && 'sel')}>
              <button className="b-main" onClick={() => setCur({ at: 'def', name: d.name })} disabled={!edit}>my block</button><span className="b-val mono">{d.name.replace(/_/g, ' ')}</span>
              {edit && <span className="b-tools"><button aria-label={`Delete the block ${d.name}`} onClick={() => onChange!({ main: remove(program, '').main.filter((s) => !(s.t === 'call' && s.name === d.name)), defs: program.defs.filter((x) => x !== d) })}><Icon id="trash" size={18} /></button></span>}
            </div>
            <div className="b-in t-data">
              <Spot c={{ at: 'def', name: d.name }} />
              {isCur({ at: 'def', name: d.name }) && <Line />}
              {d.body.map(row)}
              {!d.body.length && !isCur({ at: 'def', name: d.name }) && <button className="b-empty" disabled={!edit} onClick={() => setCur({ at: 'def', name: d.name })}>Tap to add blocks in here</button>}
            </div>
          </div>
        ))}
        <button className="b b-hat" onClick={() => setCur({ at: 'start' })} disabled={!edit}>when Run is pressed</button>
        <Spot c={{ at: 'start' }} />
        {isCur({ at: 'start' }) && <Line />}
        {program.main.map(row)}
      </div>
      {edit && (
        <div className="palette" role="group" aria-label="Add a block">
          <span className="bin" aria-hidden="true"><Icon id="trash" size={20} />Drop here to delete</span>
          {blocks.map((b) => <button key={b} data-chip={b === 'def' || ((b === 'set' || b === 'change') && !vars.length) ? undefined : b} className={`chip t-${CHIP[b][0]}`} onClick={() => add(b)}><Icon id="plus" size={14} />{chipWord(b, site.robot)}</button>)}
          {program.defs.map((d) => <button key={d.name} data-chip={`call:${d.name}`} className="chip t-data" onClick={() => add('call', d.name)}><Icon id="plus" size={14} />{d.name.replace(/_/g, ' ')}</button>)}
          {vars.length > 0 && blocks.includes('set') && <button className="chip t-data" onClick={() => setNaming({ kind: 'set' })}><Icon id="plus" size={14} />New variable</button>}
        </div>
      )}
      {stmt && slot && <ValueSheet stmt={stmt} slot={slot.slot} ctx={{ blocks, site, vars }} onClose={() => setSlot(null)} onDone={(e) => { onChange!(update(program, slot.id, (s) => ({ ...s, [slot.slot]: e }) as Stmt)); setSlot(null) }} />}
      {naming && (
        <NameSheet
          kind={naming.kind} taken={program.defs.map((d) => d.name)} onClose={() => setNaming(null)}
          onDone={(n) => {
            setNaming(null)
            if (naming.kind === 'def') {
              onChange!({ ...program, defs: [...program.defs, { id: `d${n}`, name: n, body: [] }] })
              setCur({ at: 'def', name: n })
            } else add('set', n)
          }}
        />
      )}
    </div>
  )
}

function NameSheet({ kind, taken, onDone, onClose }: { kind: 'def' | 'set'; taken: string[]; onDone: (n: string) => void; onClose: () => void }) {
  const [v, setV] = useState('')
  const n = cleanName(v)
  const ideas = kind === 'def' ? ['corner', 'lane', 'look', 'park'] : ['side', 'steps', 'gap', 'count']
  const clash = taken.includes(n)
  return (
    <Sheet title={kind === 'def' ? 'Name your block' : 'Name your variable'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (n && !clash) onDone(n) }}>
        <p className="note">{kind === 'def' ? 'Put blocks inside it once, then use it as many times as you like.' : 'A variable is a name for a value that can change.'}</p>
        <label className="field">Name<input value={v} onChange={(e) => setV(e.target.value)} maxLength={20} autoComplete="off" /></label>
        <div className="picks">{ideas.filter((i) => !taken.includes(i)).map((i) => <button type="button" key={i} onClick={() => setV(i)}>{i}</button>)}</div>
        {clash && <p className="note warn">You already have a block with that name.</p>}
        <button className="btn main wide" disabled={!n || clash}>Make it</button>
      </form>
    </Sheet>
  )
}

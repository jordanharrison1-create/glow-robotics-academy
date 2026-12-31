import { useState } from 'react'
import type { BlockId } from '../../content/levels.ts'
import type { BinOp, Colour, Expr, SensorName, Site, Stmt } from '../../engine/types.ts'
import { num } from '../../engine/program.ts'
import { Seg, Sheet } from '../ui/ui.tsx'
import { exprWords, type Slot } from './words.ts'

const COLOURS: Colour[] = ['blue', 'red', 'green', 'yellow', 'white', 'black', 'grey']
const LAMPS = ['red', 'yellow', 'green', 'blue', 'teal', 'white', 'off']
const HEX: Record<string, string> = { red: '#c8493e', green: '#4f9a50', blue: '#2f7fd6', yellow: '#eab23d', white: '#eef1f5', black: '#14171d', grey: '#6a7486', teal: '#54c3c5', off: 'transparent' }

const STANCE = [['walk', 'Normal speed on flat ground'], ['climb', 'Steps up to 22 cm high, but slowly'], ['crouch', 'Fits under anything 14 cm up or more, slowly']]

type Ctx = { blocks: BlockId[]; site: Site; vars: string[] }
const LIMIT: Partial<Record<Slot, [number, number, number[], number, number]>> = {
  // min, max, quick picks, small step, big step
  cm: [0, 300, [10, 20, 30, 50, 70, 100], 1, 10], deg: [0, 360, [45, 90, 120, 180], 1, 15], v: [0, 300, [10, 20, 30, 45], 1, 5], s: [0, 30, [0.5, 1, 2, 5], 0.5, 1], n: [0, 100, [2, 3, 4, 6, 10], 1, 5], c: [0, 360, [5, 10, 15, 20, 40, 60], 1, 5],
}

export function ValueSheet({ stmt, slot, ctx, onDone, onClose }: { stmt: Stmt; slot: Slot; ctx: Ctx; onDone: (e: Expr) => void; onClose: () => void }) {
  const [e, setE] = useState<Expr>((stmt as unknown as Record<string, Expr>)[slot])
  const stance = stmt.t === 'stance'
  const title = stance ? 'How should it move?' : { cm: stmt.t === 'rise' ? (stmt.down ? 'How far down?' : 'How far up?') : 'How far?', deg: 'How much to turn?', v: stmt.t === 'speed' ? 'How fast?' : stmt.t === 'show' ? 'What should it show?' : 'What value?', s: 'How long?', n: 'How many times?', c: stmt.t === 'if' ? 'When should this happen?' : 'What is it waiting for?', colour: 'Which colour?', name: 'Name' }[slot]
  return (
    <Sheet title={title} onClose={onClose} peek>
      <form onSubmit={(ev) => { ev.preventDefault(); onDone(e) }}>
        {slot === 'c' ? <CondEdit e={e} set={setE} ctx={ctx} />
          : stance ? (
            <div className="stances">{STANCE.map(([v, line]) => <button type="button" key={v} aria-pressed={e.t === 'str' && e.v === v} onClick={() => setE({ t: 'str', v })}><b>{v}</b><span>{line}</span></button>)}</div>
          ) : slot === 'colour' ? (
            <div className="picks">{LAMPS.map((c) => <button type="button" key={c} className="swatch" aria-pressed={e.t === 'str' && e.v === c} onClick={() => setE({ t: 'str', v: c })}><i style={{ background: HEX[c] }} />{c}</button>)}</div>
          ) : <NumEdit e={e} set={setE} ctx={ctx} slot={slot} words={stmt.t === 'show'} unit={slot === 'cm' ? 'cm' : slot === 'deg' ? 'degrees' : slot === 's' ? 'seconds' : slot === 'n' ? 'times' : stmt.t === 'speed' ? 'cm per second' : ''} />}
        <button className="btn main wide" type="submit">Done</button>
      </form>
    </Sheet>
  )
}

function Stepper({ v, set, slot, unit, label, fast }: { fast?: boolean; v: number; set: (n: number) => void; slot: Slot; unit?: string; label: string }) {
  const [min, max, usual, small, big] = LIMIT[slot] ?? LIMIT.cm!, picks = fast ? [25, 50, 70, 90, 110] : usual
  const [text, setText] = useState<string | null>(null)
  const go = (n: number) => { setText(null); set(Math.min(max, Math.max(slot === 'v' ? -max : min, Math.round(n * 100) / 100))) }
  return (
    <div className="stepper">
      <div className="step-row">
        <button type="button" onClick={() => go(v - big)} aria-label={`Take away ${big}`}>−{big}</button>
        <button type="button" onClick={() => go(v - small)} aria-label={`Take away ${small}`}>−{small}</button>
        <label><span className="sr">{label}</span><input className="mono" type="text" inputMode="decimal" value={text ?? String(v)} onFocus={(e) => e.target.select()} onChange={(e) => { setText(e.target.value); const n = Number(e.target.value); if (e.target.value.trim() && Number.isFinite(n)) set(Math.min(max, Math.max(slot === 'v' ? -max : min, n))) }} onBlur={() => setText(null)} />{unit && <small>{unit}</small>}</label>
        <button type="button" onClick={() => go(v + small)} aria-label={`Add ${small}`}>+{small}</button>
        <button type="button" onClick={() => go(v + big)} aria-label={`Add ${big}`}>+{big}</button>
      </div>
      <div className="picks">{picks.map((n) => <button type="button" key={n} aria-pressed={v === n} onClick={() => go(n)}>{n}</button>)}</div>
    </div>
  )
}

type Kind = 'num' | 'var' | 'sensor' | 'random' | 'sum' | 'words'
function NumEdit({ e, set, ctx, slot, unit, words, label = 'Value' }: { e: Expr; set: (e: Expr) => void; ctx: Ctx; slot: Slot; unit?: string; words?: boolean; label?: string }) {
  const kind: Kind = e.t === 'num' ? 'num' : e.t === 'var' ? 'var' : e.t === 'sensor' ? 'sensor' : e.t === 'random' ? 'random' : e.t === 'str' ? 'words' : 'sum'
  const data = ctx.blocks.includes('set')
  const kinds: [Kind, string][] = [['num', 'Number'], ...(words ? [['words', 'Words'] as [Kind, string]] : []), ...(data && ctx.vars.length ? [['var', 'Variable'] as [Kind, string]] : []), ...(data || words ? [['sensor', 'Sensor'] as [Kind, string]] : []), ...(data && !words ? [['random', 'Random'] as [Kind, string], ['sum', 'Sum'] as [Kind, string]] : [])]
  const n = e.t === 'num' ? e.v : 20
  const change = (k: Kind) => set(k === 'num' ? num(20) : k === 'var' ? { t: 'var', name: ctx.vars[0] } : k === 'sensor' ? { t: 'sensor', s: 'distance' } : k === 'random' ? { t: 'random', a: num(slot === 'deg' ? 90 : 10), b: num(slot === 'deg' ? 160 : 50) } : k === 'words' ? { t: 'str', v: 'hello' } : { t: 'op', op: '+', a: e.t === 'var' ? e : num(n), b: num(5) })
  return (
    <div>
      {kinds.length > 1 && <Seg label="Kind of value" value={kind} options={kinds} onChange={change} />}
      {e.t === 'num' && <Stepper v={e.v} set={(v) => set(num(v))} slot={slot} unit={unit} label={label} fast={ctx.site.quick && slot === 'v' && unit === 'cm per second'} />}
      {e.t === 'str' && <label className="field">Words (up to 24 letters)<input value={e.v} maxLength={24} onChange={(x) => set({ t: 'str', v: x.target.value })} /></label>}
      {e.t === 'var' && <div className="picks">{ctx.vars.map((v) => <button type="button" key={v} className="mono" aria-pressed={e.name === v} onClick={() => set({ t: 'var', name: v })}>{v}</button>)}</div>}
      {e.t === 'sensor' && <div className="picks">{(['distance', 'heading', 'timer', ...extra(ctx.site), ...(words ? ['colour'] : [])] as SensorName[]).map((s) => <button type="button" key={s} aria-pressed={e.s === s} onClick={() => set({ t: 'sensor', s })}>{exprWords({ t: 'sensor', s })}</button>)}</div>}
      {e.t === 'random' && <div className="pairs"><Small label="From" e={e.a} set={(a) => set({ ...e, a })} ctx={ctx} /><Small label="To" e={e.b} set={(b) => set({ ...e, b })} ctx={ctx} /></div>}
      {e.t === 'op' && (
        <div className="pairs three">
          <Small label="First" e={e.a} set={(a) => set({ ...e, a })} ctx={ctx} />
          <label className="field">Sum<select value={e.op} onChange={(x) => set({ ...e, op: x.target.value as BinOp })}><option value="+">plus</option><option value="-">minus</option><option value="*">times</option><option value="/">divided by</option></select></label>
          <Small label="Second" e={e.b} set={(b) => set({ ...e, b })} ctx={ctx} />
        </div>
      )}
      {kind === 'sum' && e.t !== 'op' && <p className="note">This value was written in Python: <code>{exprWords(e)}</code>. Pick a kind above to replace it.</p>}
    </div>
  )
}
/** Sensors that only some robots carry. */
const extra = (s: Site): SensorName[] => (s.robot === 'drone' || s.robot === 'arm' ? ['height'] : s.robot === 'dog' ? ['ahead'] : [])
/** One small box that takes a number, a variable or the distance. */
function Small({ e, set, ctx, label }: { e: Expr; set: (e: Expr) => void; ctx: Ctx; label: string }) {
  const [text, setText] = useState<string | null>(null)
  const kind = e.t === 'num' ? '#' : e.t === 'var' ? `v:${e.name}` : e.t === 'sensor' ? `s:${e.s}` : '?'
  return (
    <div className="field">
      <label>{label}
        <select value={kind} onChange={(x) => { const k = x.target.value; set(k === '#' ? num(10) : k.startsWith('v:') ? { t: 'var', name: k.slice(2) } : { t: 'sensor', s: k.slice(2) as SensorName }) }}>
          <option value="#">a number</option>
          {ctx.vars.map((v) => <option key={v} value={`v:${v}`}>{v}</option>)}
          <option value="s:distance">distance</option><option value="s:heading">heading</option><option value="s:timer">timer</option>{extra(ctx.site).map((x) => <option key={x} value={`s:${x}`}>{exprWords({ t: 'sensor', s: x })}</option>)}
          {kind === '?' && <option value="?">{exprWords(e)}</option>}
        </select>
      </label>
      {e.t === 'num' && <input className="mono" inputMode="decimal" aria-label={`${label} number`} value={text ?? String(e.v)} onChange={(x) => { setText(x.target.value); const n = Number(x.target.value); if (x.target.value.trim() && Number.isFinite(n)) set(num(n)) }} onBlur={() => setText(null)} />}
    </div>
  )
}

const CMP: BinOp[] = ['<', '>', '<=', '>=', '==', '!=']
type Simple = 'distance' | 'colour' | 'touch' | 'at' | 'heading' | 'timer' | 'height' | 'ahead' | 'var'
function kindOf(e: Expr): Simple | null {
  const x = e.t === 'not' ? e.a : e
  if (x.t === 'sensor' && x.s === 'touch') return 'touch'
  if (x.t === 'at') return 'at'
  if (e.t !== 'op' || !CMP.includes(e.op)) return null
  if (e.a.t === 'sensor') return e.a.s === 'touch' ? null : e.a.s
  return e.a.t === 'var' ? 'var' : null
}
function CondEdit({ e, set, ctx }: { e: Expr; set: (e: Expr) => void; ctx: Ctx }) {
  const joined = e.t === 'op' && (e.op === 'and' || e.op === 'or')
  if (joined)
    return (
      <div className="stack">
        <OneCond e={e.a} set={(a) => set({ ...e, a })} ctx={ctx} />
        <Seg label="Join the two checks" value={e.op as 'and' | 'or'} options={[['and', 'and'], ['or', 'or']]} onChange={(op) => set({ ...e, op })} />
        <OneCond e={e.b} set={(b) => set({ ...e, b })} ctx={ctx} />
        <button type="button" className="btn ghost sm" onClick={() => set(e.a)}>Remove the second check</button>
      </div>
    )
  return (
    <div className="stack">
      <OneCond e={e} set={set} ctx={ctx} />
      {ctx.blocks.includes('if') && ctx.blocks.includes('set') && <button type="button" className="btn ghost sm" onClick={() => set({ t: 'op', op: 'and', a: e, b: { t: 'sensor', s: 'touch' } })}>Add a second check</button>}
    </div>
  )
}
function OneCond({ e, set, ctx }: { e: Expr; set: (e: Expr) => void; ctx: Ctx }) {
  const k = kindOf(e)
  const zones = [...new Set(ctx.site.zones.filter((z) => z.role === 'goal' || z.role === 'mark').map((z) => z.name))]
  const kinds: [Simple, string][] = [['distance', 'Distance'], ['colour', 'Colour'], ...(ctx.site.robot === 'drone' || ctx.site.robot === 'arm' ? [] : [['touch', 'Bumper'] as [Simple, string]]), ...extra(ctx.site).map((x): [Simple, string] => [x as Simple, x === 'ahead' ? 'Height ahead' : 'Height']), ...(zones.length ? [['at', 'Place'] as [Simple, string]] : []), ...(ctx.blocks.includes('set') ? [['heading', 'Heading'], ['timer', 'Timer']] as [Simple, string][] : []), ...(ctx.vars.length ? [['var', 'Variable'] as [Simple, string]] : [])]
  const change = (n: Simple) => set(n === 'touch' ? { t: 'sensor', s: 'touch' } : n === 'at' ? { t: 'at', zone: zones[0] } : n === 'colour' ? { t: 'op', op: '==', a: { t: 'sensor', s: 'colour' }, b: { t: 'str', v: 'blue' } } : n === 'var' ? { t: 'op', op: '>', a: { t: 'var', name: ctx.vars[0] }, b: num(10) } : { t: 'op', op: '<', a: { t: 'sensor', s: n }, b: num(20) })
  const not = e.t === 'not'
  return (
    <div className="cond">
      <Seg label="What to check" value={k ?? ('' as Simple)} options={kinds} onChange={change} />
      {(k === 'touch' || k === 'at') && (
        <>
          {k === 'at' && zones.length > 1 && <div className="picks">{zones.map((z) => <button type="button" key={z} aria-pressed={(e.t === 'not' ? e.a : e).t === 'at' && ((e.t === 'not' ? e.a : e) as { zone: string }).zone === z} onClick={() => set(not ? { t: 'not', a: { t: 'at', zone: z } } : { t: 'at', zone: z })}>{z}</button>)}</div>}
          <Seg label="Is it?" value={not ? 'n' : 'y'} options={[['y', k === 'touch' ? 'is pressed' : 'is here'], ['n', k === 'touch' ? 'is not pressed' : 'is not here']]} onChange={(v) => set(v === 'n' ? (not ? e : { t: 'not', a: e }) : not ? e.a : e)} />
        </>
      )}
      {k === 'colour' && e.t === 'op' && (
        <>
          <Seg label="Compare" value={e.op as '==' | '!='} options={[['==', 'is'], ['!=', 'is not']]} onChange={(op) => set({ ...e, op })} />
          <div className="picks">{COLOURS.map((c) => <button type="button" key={c} className="swatch" aria-pressed={e.b.t === 'str' && e.b.v === c} onClick={() => set({ ...e, b: { t: 'str', v: c } })}><i style={{ background: HEX[c] }} />{c}</button>)}</div>
        </>
      )}
      {(k === 'distance' || k === 'heading' || k === 'timer' || k === 'height' || k === 'ahead' || k === 'var') && e.t === 'op' && (
        <>
          {k === 'var' && ctx.vars.length > 1 && <div className="picks">{ctx.vars.map((v) => <button type="button" key={v} aria-pressed={e.a.t === 'var' && e.a.name === v} onClick={() => set({ ...e, a: { t: 'var', name: v } })}>{v}</button>)}</div>}
          <Seg label="Compare" value={e.op as string} options={[['<', 'less than'], ['>', 'more than'], ...(k === 'var' ? [['==', 'equal to'] as [string, string]] : [])]} onChange={(op) => set({ ...e, op: op as BinOp })} />
          <NumEdit e={e.b} set={(b) => set({ ...e, b })} ctx={{ ...ctx, blocks: ctx.vars.length ? ctx.blocks : [] }} slot="c" unit={k === 'distance' || k === 'height' || k === 'ahead' ? 'cm' : k === 'heading' ? 'degrees' : k === 'timer' ? 'seconds' : ''} />
        </>
      )}
      {!k && <p className="note">This check is <code>{exprWords(e)}</code>. Pick one above to replace it.</p>}
    </div>
  )
}

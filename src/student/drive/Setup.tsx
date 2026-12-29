import { GOALS, goalKey, goalsFor, MEDALS, MODES, modesFor, type Course } from '../../../content/drive.ts'
import { ACTS, asPython, COPILOT, MAX_RULES, SENSES, type Rule } from '../../../engine/copilot.ts'
import { POWER } from '../../../engine/sim.ts'
import { setSettings, settings, useProgress } from '../../store.ts'
import { Icon } from '../../ui/icons.tsx'
import { cx, Seg, Sheet, Switch } from '../../ui/ui.tsx'
import { helpFor, type Controls } from './controls.ts'

// What a person can choose before a run: the conditions, who to race, their own rules and how the controls feel.

export const sec = (t: number) => `${t.toFixed(1)} s`
export const Medalet = ({ n, size = 26 }: { n: number; size?: number }) => <span className={cx('medalet', n ? `m${n}` : 'none')} style={{ width: size, height: size }} role="img" aria-label={n ? `${MEDALS[3 - n]} medal` : 'No medal yet'}><Icon id="star" size={size * 0.56} fill={n > 0} /></span>
export const MODE_ICON = { mirror: 'mirror', night: 'moon', rain: 'rain', wind: 'wind' } as const

export type RivalId = 'you' | 'gold' | 'silver' | 'bronze' | 'none' | 'code'
export const RIVALS: Record<Exclude<RivalId, 'you' | 'none' | 'code'>, { name: string; line: string }> = { bronze: { name: 'Trainee', line: 'Finishes, just' }, silver: { name: 'Engineer', line: 'Silver pace' }, gold: { name: 'Test pilot', line: 'Gold pace' } }

/** The conditions, with the medal won in each. */
export function Conditions({ c }: { c: Course }) {
  const done = useProgress((p) => p.done), all = [undefined, ...modesFor(c.kind)]
  return (
    <div className="conds" role="group" aria-label="Conditions">
      {all.map((m) => {
        const key = m ? `${c.kind}:${m}` : c.kind, n = done[`drive:${key}`]?.stars ?? 0
        return <button key={key} aria-pressed={c.key === key} className={n ? `m${n}` : ''} onClick={() => location.replace(`#drive-${key}`)}><Icon id={m ? MODE_ICON[m] : 'sun'} size={20} /><span>{m ? MODES[m].name : 'Day'}</span>{n > 0 && <i aria-hidden="true"><Icon id="star" size={11} fill /></i>}{n > 0 && <span className="sr">{MEDALS[3 - n]}</span>}</button>
      })}
    </div>
  )
}

export function RivalPick({ c, value, onChange, best, code }: { /** The program to beat, when this is a mission. */ code?: { name: string; run: { time: number } }; c: Course; value: RivalId; onChange: (r: RivalId) => void; best?: number }) {
  const list: [RivalId, string, string][] = [...(best ? [['you', 'You', sec(best)] as [RivalId, string, string]] : []), ...(code ? [['code', code.name, sec(code.run.time)]] as [RivalId, string, string][] : [['bronze', RIVALS.bronze.name, sec(c.times[2] * 0.85)], ['silver', RIVALS.silver.name, sec(c.times[1])], ['gold', RIVALS.gold.name, sec(c.times[0])]] as [RivalId, string, string][]), ['none', 'Nobody', 'Alone']]
  return <div className="rivals" role="group" aria-label="Who to race">{list.map(([id, n, t]) => <button key={id} aria-pressed={value === id} onClick={() => onChange(id)}><b>{n}</b><small className="mono">{t}</small></button>)}</div>
}

export function Goals({ kind, now }: { kind: Course['kind']; now?: Partial<Record<string, boolean>> }) {
  const done = useProgress((p) => p.done)
  return <ul className="goal-ticks">{goalsFor(kind).map((g) => { const had = !!done[goalKey(kind, g.id)]; return <li key={g.id} className={cx(had && 'on', now?.[g.id] && 'new')}><Icon id={had ? 'check' : 'target'} size={16} />{GOALS.find((x) => x.id === g.id)!.name}<span className="sr">{had ? ', done' : ', to do'}</span></li> })}</ul>
}

/** Writing the rules that drive along with you. */
export function CoPilot({ c, rules, onChange, onClose }: { c: Course; rules: Rule[]; onChange: (r: Rule[]) => void; onClose: () => void }) {
  const can = COPILOT[c.kind]!, set = (i: number, r: Partial<Rule>) => onChange(rules.map((x, k) => (k === i ? { ...x, ...r } : x)))
  return (
    <Sheet title="Co-pilot" onClose={onClose}>
      <p>{can.why} The robot checks your rules 50 times a second while you drive, as a car that brakes by itself does.</p>
      <ol className="rules">
        {rules.map((r, i) => {
          const s = SENSES[r.when]
          return (
            <li key={i}>
              <div className="rule-row"><b>When</b>
                <select aria-label={`Rule ${i + 1}: what to measure`} value={r.when} onChange={(e) => { const when = e.target.value as Rule['when'], q = SENSES[when]; set(i, { when, n: Math.max(q.min, Math.min(q.max, r.n)) }) }}>{can.senses.map((k) => <option key={k} value={k}>{SENSES[k].name}</option>)}</select>
                <button className="op" onClick={() => set(i, { op: r.op === '<' ? '>' : '<' })} aria-label={`Is ${r.op === '<' ? 'less' : 'more'} than. Tap to swap.`}>{r.op === '<' ? 'is under' : 'is over'}</button>
              </div>
              <label className="rule-n"><input type="range" min={s.min} max={s.max} step={s.step} value={r.n} onChange={(e) => set(i, { n: +e.target.value })} aria-label={`Rule ${i + 1}: ${s.name} in ${s.unit}`} /><output className="mono">{r.n} {s.unit}</output></label>
              <div className="rule-row"><b>then</b>
                <select aria-label={`Rule ${i + 1}: what to do`} value={r.then} onChange={(e) => set(i, { then: e.target.value as Rule['then'] })}>{can.acts.map((k) => <option key={k} value={k}>{ACTS[k].name}</option>)}</select>
                <button className="ib" onClick={() => onChange(rules.filter((_, k) => k !== i))} aria-label={`Remove rule ${i + 1}`}><Icon id="trash" size={18} /></button>
              </div>
            </li>
          )
        })}
      </ol>
      <div className="row">
        {rules.length < MAX_RULES && <button className="btn" onClick={() => onChange([...rules, can.try[rules.length] ?? { when: 'distance', op: '<', n: 30, then: 'slow' }])}><Icon id="plus" size={18} />{rules.length ? 'Add a rule' : 'Add your first rule'}</button>}
        {rules.length > 0 && <button className="btn ghost" onClick={() => onChange([])}>Clear</button>}
      </div>
      {rules.length > 0 && <div className="as-code"><h3>The same thing as code</h3><pre>{asPython(rules)}</pre><p className="note">A loop that never ends, and an if for each rule. If two rules disagree, the lower one wins.{/if (speed|battery|turning|ring_height)|handbrake/.test(asPython(rules)) && ' Names without robot. in front only work here, not in mission programs.'}</p></div>}
      <button className="btn main wide" onClick={onClose}>Done</button>
    </Sheet>
  )
}

export function ControlSheet({ c, used, onClose }: { c: Course; used: Controls['used']; onClose: () => void }) {
  const s = settings.use((x) => x), P = POWER[c.kind], touch = used === 'touch'
  return (
    <Sheet title="Controls" onClose={onClose}>
      <dl className="keys">{helpFor(c.kind, used, P.name, P.does, s.sticks === 'two').map(([k, d]) => <div key={k}><dt>{k}</dt><dd>{d}</dd></div>)}{touch && <div><dt>Drag the picture</dt><dd>Look round</dd></div>}</dl>
      {touch && <>
        <div className="field">Sticks<Seg label="Sticks" value={s.sticks} onChange={(sticks) => setSettings({ sticks })} options={[['one', 'One thumb'], ['two', 'Two thumbs']]} /><small>{s.sticks === 'one' ? 'One stick does everything.' : c.kind === 'drone' ? 'Height and turn on one thumb, forward and back on the other. Real drone pilots fly this way.' : 'One thumb steers and the other is the pedal.'}</small></div>
        <div className="field">Steer with<Seg label="Steer with" value={s.thumb} onChange={(thumb) => setSettings({ thumb })} options={[['left', 'Left thumb'], ['right', 'Right thumb']]} /></div>
      </>}
      <div className="field">Steering<Seg label="Steering" value={String(s.quick)} onChange={(q) => setSettings({ quick: +q })} options={[['0.75', 'Gentle'], ['1', 'Normal'], ['1.3', 'Quick']]} /></div>
      <div>
        {touch && 'vibrate' in navigator && <Switch on={s.buzz} onChange={(buzz) => setSettings({ buzz })} label="Buzz" line="A tap in your hand for gates, cells and bumps" />}
        <Switch on={s.sound} onChange={(sound) => setSettings({ sound })} label="Sound" />
        <Switch on={s.music} onChange={(music) => setSettings({ music })} label="Music" line="A beat that builds while your run stays clean" />
      </div>
      <button className="btn main wide" onClick={onClose}>Done</button>
    </Sheet>
  )
}

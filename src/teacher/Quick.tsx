import { useState } from 'react'
import { commonWrong, exitResult, EXITS } from '../../content/exit.ts'
import { GROUPS, lastLesson, pairs, place3, taskFor, type Need, type Placed } from '../../content/groups.ts'
import { MODULES, moduleById, type Module } from '../../content/modules.ts'
import { CodeCard } from '../student/ExitCheck.tsx'
import { Icon } from '../ui/icons.tsx'
import { asset, cx, Seg } from '../ui/ui.tsx'
import { useClass, type Pupil } from './data.ts'

/** What the class said to the quick check, and what each wrong answer means. */
export function ExitBoard({ list, m, names = true, big }: { list: Pupil[]; m: Module; names?: boolean; big?: boolean }) {
  const e = EXITS[m.id], r = exitResult(list, m.id)
  if (!r) return <p className="mute">Nobody has done this quick check yet.</p>
  return (
    <div className={cx('exit-board', big && 'big')}>
      <h3>{e.q}</h3>{e.code && <CodeCard code={e.code} python={m.n >= 8} />}
      <ul>{e.options.map((o, i) => { const n = r.who[i].length, ok = i === e.answer; return <li key={o} className={ok ? 'ok' : ''}>
        <span className="row spread"><b>{ok && <Icon id="check" size={16} />}{o}</b><span className="mono">{n}</span></span>
        <span className="vote-bar"><i style={{ width: `${(n / r.n) * 100}%` }} /></span>
        {names && n > 0 && !ok && <small>{e.wrong[i]!.think}: {r.who[i].join(', ')}</small>}
      </li> })}</ul>
      {names && (r.sureWrong.length > 0 || r.lucky.length > 0) && <p className="note">{r.sureWrong.length > 0 && `Certain, but wrong: ${r.sureWrong.join(', ')}. Talk to them first. `}{r.lucky.length > 0 && `Right, but guessing: ${r.lucky.join(', ')}.`}</p>}
    </div>
  )
}
export function FixCard({ m, n }: { m: Module; n?: string }) {
  const f = EXITS[m.id].fix
  return <div className="fix-card"><p className="eyebrow">Three minutes{n ? `. ${n}` : ''}</p><h3>“{f.say}”</h3><p>{f.do}</p><p><b>Then ask:</b> {f.ask}</p></div>
}
/** The start of the next class: only when enough of them share a mix-up to be worth everyone's time. */
export function starter(list: Pupil[], before: Module | undefined) {
  if (!before) return null
  const r = exitResult(list, before.id), w = r && commonWrong(r, before.id)
  return r && w && r.n >= 3 && 1 - r.right / r.n >= 0.25 ? { m: before, r, w } : null
}

const ORDER: Need[] = ['again', 'practise', 'on']
export function Groups({ id }: { id: string }) {
  const { cls, pupils } = useClass()
  const [how, setHow] = useState<'groups' | 'pairs'>('pairs'), [board, setBoard] = useState(false), [moved, setMoved] = useState<Record<string, Need>>({})
  if (!pupils) return <div className="wrap mute">Loading</div>
  const m = moduleById(id) ?? lastLesson(pupils)
  if (!cls || !m || !pupils.length) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>No groups yet</h1><p>Groups are worked out from the quick check at the end of each lesson. They will be here once some of the class have done one.</p><a className="btn main" href="#teacher-class">Back to the class</a></div>
  const auto = place3(pupils, m), all = ORDER.flatMap((n) => auto[n]), at = (x: Placed) => moved[x.s.id] ?? x.need, next = MODULES[m.n + 1]
  const groups = ORDER.map((n) => ({ n, list: all.filter((x) => at(x) === n) }))
  if (board) return (
    <div className="wrap group-board">
      <div className="row spread no-print"><h1>{how === 'pairs' ? 'Your partner today' : 'Your team today'}</h1><button className="btn sm" onClick={() => setBoard(false)}>Back to my view</button></div>
      {how === 'pairs' ? <ol className="pair-grid">{pairs(pupils, m).map((g) => <li key={g[0].s.id}>{g.map((x) => x.s.name).sort().map((n) => <b key={n}>{n}</b>)}</li>)}</ol>
        : <div className="teams">{groups.filter((g) => g.list.length).map(({ n, list }) => <section key={n}><img src={asset(`art/unit/${GROUPS[n].robot}-s.webp`)} alt="" /><h2>{GROUPS[n].board}</h2><ul>{list.map((x) => <li key={x.s.id}>{x.s.name}</li>)}</ul><p><b>Start with:</b> {n === 'again' ? `${m.title}, with your teacher` : taskFor(n, m).text}</p></section>)}</div>}
    </div>
  )
  return (
    <div className="wrap">
      <a className="btn ghost sm" href="#teacher-class"><Icon id="back" size={16} />Class</a>
      <div className="row spread" style={{ margin: '12px 0 6px' }}><h1>Groups for the next class</h1><div className="row"><Seg label="Arrange by" value={how} onChange={setHow} options={[['pairs', 'Mixed pairs'], ['groups', 'By need']]} /><button className="btn main" onClick={() => { setBoard(true); scrollTo(0, 0) }}><Icon id="eye" size={18} />Put on the board</button></div></div>
      <p className="mute" style={{ maxWidth: '64ch' }}>From lesson {m.n + 1}, {m.title}. {how === 'groups' ? `Use the first ten minutes${next ? ` before ${next.title}` : ''}. The board shows robot names only, so nobody can see why they are where they are. Move anyone you like.` : 'Each pair is a little apart, so one can explain and the other can ask. Swap who drives every five minutes.'}</p>
      <div className="row" style={{ margin: '14px 0' }}><label className="row note">Lesson <select value={m.id} onChange={(e) => { location.hash = `teacher-groups-${e.target.value}` }} style={{ width: 'auto' }}>{MODULES.filter((x) => exitResult(pupils, x.id)).map((x) => <option key={x.id} value={x.id}>{x.n + 1}. {x.title}</option>)}</select></label></div>
      {how === 'pairs' ? <ol className="pair-grid">{pairs(pupils, m).map((g) => <li key={g[0].s.id}>{g.map((x) => <span key={x.s.id}><b>{x.s.name}</b><small>{x.why}</small></span>)}</li>)}</ol> : (
        <div className="teams">{groups.map(({ n, list }) => { const t = taskFor(n, m); return (
          <section key={n} className="card">
            <div className="row" style={{ flexWrap: 'nowrap' }}><img src={asset(`art/unit/${GROUPS[n].robot}-s.webp`)} alt="" /><div><h2>{GROUPS[n].teacher}</h2><small>{GROUPS[n].board} on the board</small></div></div>
            <p className="mute">{GROUPS[n].line}</p>
            {n === 'again' ? <FixCard m={m} /> : <p><b>Give them:</b> <a href={t.href}>{t.text}</a>{'more' in t && t.more && t.more !== t.text ? `, then ${t.more}` : ''}</p>}
            {list.length ? <ul className="plain">{list.map((x) => <li key={x.s.id}><span><a href={`#teacher-student-${x.s.id}`}>{x.s.name}</a><small style={{ display: 'block' }}>{moved[x.s.id] ? 'You moved them here' : x.why}</small></span><select aria-label={`Move ${x.s.name}`} value={n} onChange={(e) => setMoved({ ...moved, [x.s.id]: e.target.value as Need })} style={{ width: 'auto' }}>{ORDER.map((o) => <option key={o} value={o}>{GROUPS[o].board.replace('Team ', '')}</option>)}</select></li>)}</ul> : <p className="note">Nobody this time.</p>}
          </section>) })}</div>
      )}
      <section className="sec"><h2>What they answered</h2><div className="card"><ExitBoard list={pupils} m={m} /></div></section>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { dayKey, moduleDone, modulesDone, questsFor, rankOf, SITE_ORDER, streak, totalXp } from '../../content/game.ts'
import { SITE_KINDS } from '../../content/sites.ts'
import { MODULES, stageKey, type Module } from '../../content/modules.ts'
import type { Progress } from '../../engine/progress.ts'
import { api, student, useBackend } from '../api/client.ts'
import { seenNudge } from '../api/sync.ts'
import { useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, Bar, cx, Hex } from '../ui/ui.tsx'

export const nextStage = (p: Progress, m: Module) => { const i = m.stages.findIndex((_, k) => !p.done[stageKey(m, k)]); return i < 0 ? 0 : i }
export function useOpenTo() {
  const s = useBackend((b) => student(b)?.class.settings)
  return s?.pace === 'together' ? s.open : 99
}
const ART: Record<string, string> = { warehouse: 'art/warehouse.webp', garden: 'art/garden.webp', rescue: 'art/rescue.webp' }

export function Missions() {
  const p = useProgress((x) => x)
  const me = useBackend(student)
  const openTo = useOpenTo()
  const xp = totalXp(p), r = rankOf(xp), day = dayKey()
  const next = MODULES.find((m) => !moduleDone(p, m.id) && m.n <= openTo) ?? null
  const counts = p.counts[day] ?? {}
  const st = streak(p.days)
  return (
    <div className="wrap">
      {me?.nudge && <div className="card row" style={{ marginBottom: 16 }}><Icon id="speaker" /><span className="grow"><b>From your teacher:</b> {me.nudge.text}</span><button className="btn sm" onClick={() => void seenNudge()}>Got it</button></div>}
      <div className="row spread" style={{ marginBottom: 16 }}>
        <h1>{me ? `Missions, ${me.user!.name}` : 'Missions'}</h1>
        <span className="row" style={{ gap: 18 }}>{st > 0 && <span className="lv"><Icon id="flame" />{st} day{st === 1 ? '' : 's'}</span>}</span>
      </div>
      <div className="shot-grid">
        {next ? (
          <a className="shot big" href={`#${next.id}-${nextStage(p, next) + 1}`}>
            <img src={asset(`art/${next.id}.webp`)} alt="" />
            <span className="tag">Up next</span>
            <div className="in"><h2>{next.title}</h2><p>{next.hook}</p>{nextStage(p, next) > 0 && <Bar part={next.stages.filter((_, i) => p.done[stageKey(next, i)]).length / next.stages.length} label="Progress in this module" />}</div>
          </a>
        ) : (
          <a className="shot big" href="#portfolio"><img src={asset('art/hero.webp')} alt="" /><span className="tag teal">All done</span><div className="in"><h2>{openTo < 99 && modulesDone(p) < 12 ? 'You are up to date' : 'Course complete'}</h2><p>{openTo < 99 && modulesDone(p) < 12 ? 'Your teacher opens the next module. Until then, try a stretch task or the league.' : 'Collect your certificate from your portfolio.'}</p></div></a>
        )}
        <a className="shot" href="#stop"><img src={asset('art/stop.webp')} alt="" /><span className={cx('tag', p.daily[day] !== undefined ? 'quiet' : 'teal')}>{p.daily[day] !== undefined ? <><Icon id="check" size={16} />{p.daily[day]} of 500 today</> : 'Daily'}</span><div className="in"><h2>Where Will It Stop?</h2><p>Read the code. Tap the spot.</p></div></a>
        <a className="shot" href="#debug"><img src={asset('art/debug.webp')} alt="" /><span className="tag quiet">{Object.keys(p.done).filter((k) => k.startsWith('case:')).length} of 8 solved</span><div className="in"><h2>Debugging Detective</h2><p>Eight broken robots. Find the line.</p></div></a>
      </div>
      <div className="two sec">
        <div className="card">
          <div className="row"><Hex tone="coral" size={62}>{r.level}</Hex><div className="grow"><h2>{r.name}</h2><small className="mono">{xp} XP{r.to ? `, ${r.to - xp} to the next rank` : ''}</small><div style={{ marginTop: 8 }}><Bar part={r.part} label="Progress to the next rank" /></div></div></div>
        </div>
        <div className="card">
          <h3>Today</h3>
          <ul className="quests">{questsFor(day).map((q) => { const n = Math.min(q.need, counts[q.count] ?? 0); return <li key={q.id} className={n >= q.need ? 'done' : ''}><span>{q.text}</span><span className="mono">{n >= q.need ? 'Done' : `+${q.xp} XP`}</span><Bar part={n / q.need} label={q.text} /></li> })}</ul>
        </div>
      </div>
      {me && <ClassMission />}
      <section className="sec">
        <h2>Sites</h2>
        <div className="cards">
          {SITE_ORDER.map((s) => {
            const open = !s.needs || moduleDone(p, s.needs)
            const mods = MODULES.filter((m) => m.site === s.kind && m.n < 10)
            const done = mods.filter((m) => moduleDone(p, m.id)).length
            const to = mods.find((m) => !moduleDone(p, m.id) && m.n <= openTo) ?? mods[0]
            const inner = <><img src={asset(ART[s.kind])} alt="" loading="lazy" /><span className={cx('tag', 'quiet')}>{open ? `${done} of ${mods.length} missions` : <><Icon id="lock" size={16} />Locked</>}</span><div className="in"><h2>{SITE_KINDS[s.kind].name}</h2><p>{open ? SITE_KINDS[s.kind].line : s.open}</p></div></>
            return open ? <a key={s.kind} className="shot" href={`#${to.id}-1`}>{inner}</a> : <div key={s.kind} className="shot locked">{inner}</div>
          })}
        </div>
      </section>
      <section className="sec">
        <h2>All modules</h2>
        <div className="mods">
          {MODULES.map((m) => {
            const done = m.stages.filter((_, i) => p.done[stageKey(m, i)]).length
            const full = done === m.stages.length, locked = m.n > openTo
            const body = <><Hex size={46} tone={full ? 'teal' : 'navy'} off={!full && !done && m !== next}>{full ? <Icon id="check" size={20} /> : m.n}</Hex><span><b>{m.title}</b><small>{m.idea}</small></span><span className="mono mute">{locked ? <Icon id="lock" size={18} /> : `${done}/${m.stages.length}`}</span></>
            return locked ? <div key={m.id} className="mod mute">{body}</div> : <a key={m.id} className={cx('mod', m === next && 'now')} href={`#${m.id}-${nextStage(p, m) + 1}`}>{body}</a>
          })}
        </div>
      </section>
    </div>
  )
}

/** The whole class works towards one target, counted from real passes only. */
function ClassMission() {
  const [m, setM] = useState<{ passed: number; goal: number; students: number } | null>(null)
  useEffect(() => { api<typeof m>('/api/class/mission').then(setM, () => null) }, [])
  if (!m) return null
  return <div className="card sec"><div className="row spread"><h3>Class mission</h3><span className="mono">{m.passed} of {m.goal}</span></div><Bar part={m.passed / m.goal} label="Class mission progress" /><small>{m.passed >= m.goal ? 'Target met. Your class has finished the shared mission.' : `Challenges passed by the ${m.students} ${m.students === 1 ? 'person' : 'people'} in your class. Every pass counts once.`}</small></div>
}

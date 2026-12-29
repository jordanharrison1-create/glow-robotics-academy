import { useEffect, useState } from 'react'
import { dayKey, moduleDone, modulesDone, questsFor, rankOf, streak, totalXp } from '../../content/game.ts'
import { CHECK, checkCount, endOpen } from '../../content/check.ts'
import { SITE_KINDS } from '../../content/sites.ts'
import { MODULES, stageKey, type Module } from '../../content/modules.ts'
import type { Progress } from '../../engine/progress.ts'
import { api, student, useBackend } from '../api/client.ts'
import { seenNudge } from '../api/sync.ts'
import { useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { toneOf } from '../ui/Marks.tsx'
import { asset, Bar, cx, Hex } from '../ui/ui.tsx'

export const nextStage = (p: Progress, m: Module) => { const i = m.stages.findIndex((_, k) => !p.done[stageKey(m, k)]); return i < 0 ? 0 : i }
export function useOpenTo() {
  const s = useBackend((b) => student(b)?.class.settings)
  return s?.pace === 'together' ? s.open : 99
}
// Counted by hand so this page doesn't load every job. tests/structure checks it.
export const JOB_COUNT = 44
export const CASE_COUNT = 14
const isJob = (k: string) => /^l:([jf]-|m2-corner$|m5-dock$|m6-both$|m8-deliver$)/.test(k)

export function Missions() {
  const p = useProgress((x) => x)
  const me = useBackend(student)
  const openTo = useOpenTo()
  const xp = totalXp(p), r = rankOf(xp), day = dayKey()
  const next = MODULES.find((m) => !moduleDone(p, m.id) && m.n <= openTo) ?? null
  const counts = p.counts[day] ?? {}
  const st = streak(p.days), jobsDone = Object.keys(p.done).filter(isJob).length
  const pySteps = Object.keys(p.done).filter((k) => k.startsWith('l:p-')).length
  return (
    <div className="wrap">
      {me?.nudge && <div className="card row" style={{ marginBottom: 16 }}><Icon id="speaker" /><span className="grow"><b>From your teacher:</b> {me.nudge.text}</span><button className="btn sm" onClick={() => void seenNudge()}>Got it</button></div>}
      <div className="me-row">
        <h1>{me ? `Missions, ${me.user!.name}` : 'Missions'}</h1>
        <span className="row">{st > 0 && <span className="lv"><Icon id="flame" />{st} day{st === 1 ? '' : 's'}</span>}</span>
      </div>
      <div className="shot-grid">
        {next ? (
          <a className={`shot big c-${toneOf(next.n)}`} href={`#${next.id}-${nextStage(p, next) + 1}`}>
            <img src={asset(`art/${next.id}.webp`)} alt="" className="travel" />
            <div className="in"><span className="tag">{nextStage(p, next) ? 'Carry on' : `Week ${next.n + 1}`}</span><h2>{next.title}</h2><p>{next.hook}</p>{nextStage(p, next) > 0 && <Bar part={next.stages.filter((_, i) => p.done[stageKey(next, i)]).length / next.stages.length} label="Progress in this module" />}<span className="btn dark go">{nextStage(p, next) ? 'Carry on' : 'Start'}<Icon id="next" size={18} /></span></div>
          </a>
        ) : (
          <a className="shot big c-amber" href="#portfolio"><img src={asset('art/trophy.webp')} alt="" /><div className="in"><span className="tag">All done</span><h2>{openTo < 99 && modulesDone(p) < 12 ? 'You are up to date' : 'Course complete'}</h2><p>{openTo < 99 && modulesDone(p) < 12 ? 'Your teacher opens the next module. Until then, try a stretch task or the league.' : 'Collect your certificate from your portfolio.'}</p></div></a>
        )}
        <a className="shot c-amber" href="#stop"><img src={asset('art/stop.webp')} alt="" /><div className="in"><span className={cx('tag', p.daily[day] !== undefined ? 'quiet' : 'teal')}>{p.daily[day] !== undefined ? <><Icon id="check" size={16} />{p.daily[day]} of 500 today</> : 'Daily'}</span><h2>Where Will It Stop?</h2><p>Read the code. Tap the spot.</p></div></a>
        <a className="shot c-coral" href="#debug"><img src={asset('art/debug.webp')} alt="" /><div className="in"><span className="tag quiet">{Object.keys(p.done).filter((k) => k.startsWith('case:')).length} of {CASE_COUNT} solved</span><h2>Debugging Detective</h2><p>Robots that went wrong. Wind back and find the block.</p></div></a>
      </div>
      <div className="two sec">
        <div className="card c-lime rank-card">
          <div className="row"><Hex tone="navy" size={62}>{r.level}</Hex><div className="grow"><h2>{r.name}</h2><small className="mono">{xp} XP{r.to ? `, ${r.to - xp} to the next rank` : ''}</small><div style={{ marginTop: 8 }}><Bar part={r.part} label="Progress to the next rank" /></div></div></div>
        </div>
        <div className="card">
          <h3>Today</h3>
          <ul className="quests">{questsFor(day).map((q) => { const n = Math.min(q.need, counts[q.count] ?? 0); return <li key={q.id} className={n >= q.need ? 'done' : ''}><span>{q.text}</span><span className="mono">{n >= q.need ? 'Done' : `+${q.xp} XP`}</span><Bar part={n / q.need} label={q.text} /></li> })}</ul>
        </div>
      </div>
      {me && <ClassMission />}
      <section className="sec">
        <div className="sec-head"><h2>Course</h2><span className="mono mute">{modulesDone(p)} of {MODULES.length}</span></div>
        {(checkCount(p, 'start') < CHECK.length || (endOpen(p) && checkCount(p, 'end') < CHECK.length)) && <a className="check-cta c-amber" href="#check"><b className="mono">{checkCount(p, 'start') < CHECK.length ? '0' : '12'}</b><span><b>{checkCount(p, 'start') < CHECK.length ? 'Before you start' : 'How far have you come?'}</b><small>Ten quick questions. No mark, and "I don't know" is fine.</small></span><Icon id="next" /></a>}
        <ol className="weeks">
          {MODULES.map((m) => {
            const done = m.stages.filter((_, i) => p.done[stageKey(m, i)]).length
            const full = done === m.stages.length, locked = m.n > openTo
            const body = <><b className="wk"><img src={asset(`art/s/${m.id}.webp`)} alt="" loading="lazy" /><i>{full ? <Icon id="check" size={15} /> : m.n + 1}</i></b><span><b>{m.title}</b><small>{m.idea}</small></span><span className="mono">{locked ? <Icon id="lock" size={18} /> : `${done}/${m.stages.length}`}</span></>
            return <li key={m.id} data-rise className={`c-${toneOf(m.n)}`}>{locked ? <div className="lock">{body}</div> : <a className={cx(m === next && 'now', !done && m !== next && 'todo')} href={`#${m.id}-${nextStage(p, m) + 1}`}>{body}</a>}</li>
          })}
        </ol>
      </section>
      <a className="py-cta sec" href="#python"><img src={asset('art/python.webp')} alt="" loading="lazy" /><div><h2>Python path</h2><p>Twelve short steps from one command to a blank page. Start whenever you like.</p></div><span className="mono">{pySteps}/12</span></a>
      <a className="meet sec c-blue" href="#robots"><h2>Seven robots</h2><p>One flies, one climbs, one has hands. See how each moves and pick one to program.</p><div className="row3">{['dog', 'humanoid', 'drone'].map((k) => <img key={k} src={asset(`art/unit/${k}-s.webp`)} alt="" loading="lazy" />)}</div></a>
      <section className="sec">
        <div className="sec-head"><h2>Job board</h2><a href="#jobs">{JOB_COUNT - jobsDone} jobs open</a></div>
        <div className="places">{(['wind', 'plant', 'factory', 'home', 'street', 'hospital', 'port', 'farm'] as const).map((k, i) => <a key={k} className={`c-${toneOf(i)}`} href={`#jobs-${k}`}><img src={asset(`art/s/${k}.webp`)} alt="" loading="lazy" /><span>{SITE_KINDS[k].name}</span></a>)}</div>
        <section className="studio-cta" style={{ marginTop: 14 }}><img src={asset('art/studio.webp')} alt="" loading="lazy" /><div><h2>Mission Studio</h2><p>Draw a site, set the rules and send it to a friend.</p></div><a className="btn main" href="#studio"><Icon id="wrench" size={18} />Build one</a></section>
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

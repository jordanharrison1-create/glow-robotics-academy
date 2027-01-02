import { Waiting } from '../ui/Asks.tsx'
import { useEffect, useState } from 'react'
import { BADGES, dayKey, moduleDone, modulesDone, nearly, questsFor, activeWeeks, rankOf, totalXp } from '../../content/game.ts'
import { CHECK, checkCount, endOpen } from '../../content/check.ts'
import { SITE_KINDS } from '../../content/sites.ts'
import { itemsFor, spareFor } from '../../content/course.ts'
import { coreOf, MODULES, nextStep, type Module } from '../../content/modules.ts'
import { ROUTES, routeOf } from '../../content/extra.ts'
import type { Progress } from '../../engine/progress.ts'
import { api, student, useBackend } from '../api/client.ts'
import { useWaiting } from '../api/play.ts'
import { seenNudge } from '../api/sync.ts'
import { partsDone } from '../../content/folder.ts'
import { ls, useProgress } from '../store.ts'
import { FolderBand } from './FolderBand.tsx'
import { Icon } from '../ui/icons.tsx'
import { toneOf } from '../ui/tone.ts'
import { asset, Bar, cx, Ring, Segments, Shield, Stripes } from '../ui/ui.tsx'
import { FilmSlot, UnitCards } from '../ui/unit.tsx'

export const nextStage = (p: Progress, m: Module) => nextStep(p.done, m)
export function useOpenTo() {
  const s = useBackend((b) => student(b)?.class.settings)
  return s?.pace === 'together' ? s.open : 99
}
// Counted by hand so this page doesn't load every job. tests/structure checks it.
export const JOB_COUNT = 52
import { Near } from './Near.tsx'
export const CASE_COUNT = 17
const isJob = (k: string) => /^l:([jf]-|m2-corner$|m5-dock$|m6-both$|m8-deliver$)/.test(k)

export function Missions() {
  const p = useProgress((x) => x)
  const me = useBackend(student), wait = useWaiting()
  const openTo = useOpenTo()
  const xp = totalXp(p), r = rankOf(xp), day = dayKey()
  const course = me?.class.settings.course, spare = new Set(me ? spareFor(course).map((m) => m.id) : []), week = (m: Module) => { const i = itemsFor(course).findIndex((x) => x.m === m.id); return me && i >= 0 ? i + 1 : m.n + 1 }
  const left = MODULES.filter((m) => !moduleDone(p, m.id) && m.n <= openTo), next = left.find((m) => !spare.has(m.id)) ?? left[0] ?? null
  const counts = p.counts[day] ?? {}, [said, setKept] = useState(false), kept = said || !!ls.get(`glow-kept:${me?.user?.id}`)
  const st = activeWeeks(p.days), jobsDone = Object.keys(p.done).filter(isJob).length
  const pySteps = Object.keys(p.done).filter((k) => k.startsWith('l:p-')).length
  const [all, setAll] = useState(false), doneMods = MODULES.filter((m) => moduleDone(p, m.id)), shutMods = MODULES.filter((m) => m.n > openTo), fold = (m: Module) => !all && ((doneMods.length > 2 && moduleDone(p, m.id)) || (shutMods.length > 2 && m.n > openTo))
  const folded = MODULES.filter(fold)
  const got = BADGES.filter((b) => b.have(p)), quests = questsFor(day), near = nearly(p, 3)
  return (
    <div className="wrap deck">
      <Waiting />
      {me && modulesDone(p) > 0 && !kept && <div className="card row" style={{ marginBottom: 16 }}><Icon id="flag" /><span className="grow"><b>Write this down: <span className="mono">{me.comeback}</span></b><br />It is your comeback code. It gets you back in on any device, so keep it in your journal, not in a message.</span><button className="btn sm" onClick={() => { ls.set(`glow-kept:${me.user!.id}`, '1'); setKept(true) }}>I have it</button></div>}
      {me && (day.slice(5, 7) === '05' || day.slice(5, 7) === '06' || day.slice(5, 7) === '09') && partsDone(p) > 0 && <a className="card row" style={{ marginBottom: 16, textDecoration: 'none', color: 'inherit' }} href="#folder"><Icon id="folder" /><span className="grow"><b>Keep a copy of your folder</b><br />Everything here is deleted on 30 September. Print it or save it as a file while you still can.</span><Icon id="next" size={18} /></a>}
      {wait.in > 0 && <a className="card row cm-note" href="#matches"><Icon id="flag" /><span className="grow"><b>{wait.in === 1 ? 'A classmate has challenged you' : `${wait.in} classmates have challenged you`}</b></span><span className="btn sm">See it</span></a>}
      {me?.nudge && <div className="card row" style={{ marginBottom: 16 }}><Icon id="speaker" /><span className="grow"><b>From your teacher:</b> {me.nudge.text}</span><button className="btn sm" onClick={() => void seenNudge()}>Got it</button></div>}
      <a className="status" href="#portfolio">
        <Shield n={r.level} size={84} />
        <span className="st-main"><span className="row spread"><b>{r.name}{r.stripes > 0 && <Stripes n={r.stripes} />}</b><span className="mono">{xp} XP of {r.to}</span></span><Segments part={r.part} /><small>{r.to - xp} XP to {r.next}</small></span>
        <span className="st-stat"><Icon id="flame" size={22} /><b>{st}</b><small>active week{st === 1 ? '' : 's'}</small></span>
        <span className="st-stat"><Icon id="star" size={22} /><b>{got.length}</b><small>of {BADGES.length} badges</small></span>
      </a>
      <h1 className="sr">{me ? `Missions, ${me.user!.name}` : 'Missions'}</h1>
      <div className="shot-grid">
        {next ? (
          <a className="shot big" href={`#${next.id}-${nextStage(p, next) + 1}`}>
            <i className="corners" aria-hidden="true" />
            <img src={asset(`art/${next.id}.webp`)} alt="" />
            <div className="in"><p className="kick mono"><b>{String(next.n + 1).padStart(2, '0')}</b><i>/</i>{nextStage(p, next) ? 'Carry on' : (spare.has(next.id) ? 'At home' : `Week ${week(next)}`)}</p><h2>{next.title}</h2><p>{next.hook}</p>{nextStage(p, next) > 0 && <Bar part={coreOf(next).filter((s) => p.done[s.key!]).length / coreOf(next).length} label="Progress in this module" />}<span className="btn main slant go">{nextStage(p, next) ? 'Carry on' : 'Start'}<Icon id="arrow" size={20} /></span></div>
          </a>
        ) : (
          <a className="shot big" href="#portfolio"><i className="corners" aria-hidden="true" /><img src={asset('art/unit/exo.webp')} alt="" /><div className="in"><p className="kick mono"><b>12</b><i>/</i>All done</p><h2>{openTo < 99 && modulesDone(p) < 12 ? 'You are up to date' : 'Course complete'}</h2><p>{openTo < 99 && modulesDone(p) < 12 ? 'Your teacher opens the next module. Until then, try a stretch task or the league.' : 'Collect your certificate from your portfolio.'}</p></div></a>
        )}
        <a className="shot" href="#stop"><img src={asset('art/stop.webp')} alt="" /><div className="in"><p className="kick mono">{p.daily[day] !== undefined ? <><Icon id="check" size={16} />{p.daily[day]} of 500 today</> : 'Daily'}</p><h2>Where Will It Stop?</h2><p>Read the code. Tap the spot.</p></div></a>
        <a className="shot" href="#debug"><img src={asset('art/debug.webp')} alt="" /><div className="in"><p className="kick mono">{Object.keys(p.done).filter((k) => k.startsWith('case:')).length} of {CASE_COUNT} solved</p><h2>Debugging Detective</h2><p>Robots that went wrong. Wind back and find the block.</p></div></a>
      </div>
      <div className="deck-row sec">
        <div className="card">
          <div className="row spread"><h3>Today</h3><span className="mono mute">{quests.filter((q) => (counts[q.count] ?? 0) >= q.need).length} of {quests.length} done</span></div>
          <ul className="quests">{quests.map((q) => { const n = Math.min(q.need, counts[q.count] ?? 0); return <li key={q.id} className={n >= q.need ? 'done' : ''}><Ring part={n / q.need} /><span>{q.text}</span><span className="mono">{n >= q.need ? 'Done' : `+${q.xp} XP`}</span></li> })}</ul>
        </div>
        <a className="card next-badges" href="#portfolio">
          <h3>Nearly there</h3>
          {near.length ? <Near list={near} /> : <p>You have every badge there is, in every grade.</p>}
        </a>
        <FilmSlot id={(next ?? MODULES[11]).id} />
      </div>
      {me && <ClassMission />}
      <section className="sec">
        <div className="sec-head"><h2>Course</h2><span className="mono mute">{modulesDone(p)} of {MODULES.length}</span></div>
        {(checkCount(p, 'start') < CHECK.length || (endOpen(p) && checkCount(p, 'end') < CHECK.length)) && <a className="check-cta c-amber" href="#check"><b className="mono">{checkCount(p, 'start') < CHECK.length ? '0' : '12'}</b><span><b>{checkCount(p, 'start') < CHECK.length ? 'Before you start' : 'How far have you come?'}</b><small>Ten quick questions. No mark, and "I don't know" is fine.</small></span><Icon id="next" /></a>}
        <ol className="weeks">
          {MODULES.filter((m) => !fold(m)).map((m) => {
            const core = coreOf(m), done = core.filter((s) => p.done[s.key!]).length, more = m.stages.filter((s) => s.when !== 'class' && p.done[s.key!]).length
            const full = done === core.length, locked = m.n > openTo
            const body = <><b className="wk"><img src={asset(`art/s/${m.id}.webp`)} alt="" loading="lazy" /><i>{full ? <Icon id="check" size={15} /> : m.n + 1}</i></b><span><b>{m.title}</b><small>{spare.has(m.id) ? 'At home, if you want more' : m.idea}</small></span><span className="mono">{locked ? <Icon id="lock" size={18} /> : full && more ? `+${more}` : `${done}/${core.length}`}</span></>
            return <li key={m.id} data-rise className={`c-${toneOf(m.n)}`}>{locked ? <div className="lock">{body}</div> : <a className={cx(m === next && 'now', !done && m !== next && 'todo')} href={`#${m.id}-${nextStage(p, m) + 1}`}>{body}</a>}</li>
          })}
        </ol>
        {(folded.length > 0 || all) && <button className="btn quiet wide" onClick={() => setAll(!all)} aria-expanded={all}>{all ? 'Show less' : [folded.some((m) => moduleDone(p, m.id)) && `${folded.filter((m) => moduleDone(p, m.id)).length} finished`, folded.some((m) => !moduleDone(p, m.id)) && `${folded.filter((m) => !moduleDone(p, m.id)).length} not open yet`].filter(Boolean).join(', ') + '. Show them'}</button>}
      </section>
      {(modulesDone(p) >= 5 || routeOf(p)) && <a className="drive-cta sec" href="#extras"><Icon id="route" size={30} /><span><b>{routeOf(p) ? `Your route: ${ROUTES.find((r) => r.id === routeOf(p))!.name}` : 'Choose your route'}</b><small>{routeOf(p) ? ROUTES.find((r) => r.id === routeOf(p))!.steps.find((s) => !s.done(p))?.t ?? 'Finished. Have a look at the other two' : 'Coder, Investigator or Designer. For the second half of the year.'}</small></span><Icon id="arrow" /></a>}
      <div className="sec"><FolderBand /></div>
      <section className="sec">
        <div className="sec-head"><h2>Think like an engineer</h2></div>
        <div className="think">
          <a href="#inquiry" className="dark"><img src={asset('art/unit/courier.webp')} alt="" loading="lazy" /><div><p className="kick mono">{p.done['inq:corridor'] ? 'Closed' : 'One class, or on your own'}</p><h3>The Inquiry</h3><p>A robot hit somebody. It was doing what it was told. Find out why.</p></div></a>
          <a href="#experiments"><svg viewBox="0 0 200 90" aria-hidden="true"><path d="M8 82H194M8 8V82" /><path className="c" pathLength="1" d="M12 80C70 78 130 60 190 12" />{[[12, 80], [48, 77], [84, 69], [120, 56], [156, 37], [190, 12]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.500" />)}</svg><div><p className="kick mono">{Object.keys(p.done).filter((k) => k.startsWith('exp:')).length} of 4 finished</p><h3>Experiments</h3><p>If you double the speed, how much further does it take to stop?</p></div></a>
          <a href="#handbook"><Icon id="book" size={44} /><div><p className="kick mono">12 ideas, one page each</p><h3>Handbook</h3><p>Stuck, or missed a class? Every idea in the course, said another way.</p></div></a>
        </div>
      </section>
      <a className="drive-band sec to-play" href="#play"><img src={asset('art/arena-football.webp')} alt="" loading="lazy" /><div><p className="kick mono"><b>Play</b><i>/</i>By hand or in code</p><h2>Football, sumo, nine robots to drive</h2><p>And 100 places your program has never seen.</p><span className="btn go"><Icon id="play" size={18} />Go to Play</span></div></a>
      <a className="py-cta sec" href="#python"><div><p className="kick mono">{pySteps} of 12 steps</p><h2>Python path</h2><p>Twelve short steps from one command to a blank page. Start whenever you like.</p></div><pre aria-hidden="true">{'for side in range(4):\n    robot.drive(60)\n    robot.turn(90)'}</pre></a>
      <section className="sec">
        <div className="sec-head"><h2>Nine units</h2><a href="#robots">Meet them all</a></div>
        <div className="unit-strip"><UnitCards /></div>
      </section>
      <section className="sec">
        <div className="sec-head"><h2>Job board</h2><a href="#jobs">{JOB_COUNT - jobsDone} jobs open</a></div>
        <div className="places">{(['wind', 'plant', 'factory', 'home', 'street', 'hospital', 'port', 'farm'] as const).map((k, i) => <a key={k} className={`c-${toneOf(i)}`} href={`#jobs-${k}`}><img src={asset(`art/s/${k}.webp`)} alt="" loading="lazy" /><span>{SITE_KINDS[k].name}</span></a>)}</div>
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

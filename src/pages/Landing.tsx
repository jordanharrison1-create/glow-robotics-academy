import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { MODULES } from '../../content/modules.ts'
import { IDEAS } from '../../content/ideas.ts'
import { SITE_KINDS } from '../../content/sites.ts'
import type { SiteKind } from '../../engine/types.ts'
import { settings } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { Marks, SET_A, toneOf, type MarkSpot } from '../ui/Marks.tsx'
import { Route } from '../ui/Route.tsx'
import { asset, cx } from '../ui/ui.tsx'

const LiveDemo = lazy(() => import('./LiveDemo.tsx').then((m) => ({ default: m.LiveDemo })))
const IdeaBench = lazy(() => import('../student/Explore.tsx').then((m) => ({ default: m.IdeaBench })))
const HERO: MarkSpot[] = [['tri', 'teal', 45, 13, 34, 24], ['wave', 'coral', 40, 88, 40, -6], ['x', 'amber', 38, 24, 20], ['plus', 'coral', 50, 82, 22, 10], ['gem', 'blue', 52, 26, 16]]
const PLACES: [SiteKind, string][] = [['warehouse', 'Deliver a crate and stop in time'], ['farm', 'Walk the rows, find the dry patch'], ['hospital', 'Bring medicine to the right bed'], ['port', 'Line up under the crane'], ['garden', 'Mow a lawn round a pool'], ['rescue', 'Search a building nobody can enter']]
const TY = [['Personal growth', 'Students fail safely, fix it and see their own progress.'], ['Being a learner', 'They set a goal, reflect every week and build a portfolio.'], ['Civic and community engagement', 'The final project starts with somebody else\'s problem.'], ['Career exploration', 'Every module shows who does this work and how they got there.']]

/** Loads its content only when it is about to be seen. */
function Near({ children, height }: { children: ReactNode; height: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setOn(true); o.disconnect() } }, { rootMargin: '300px' })
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [])
  return <div ref={ref} style={{ minHeight: on ? undefined : height }}>{on && <Suspense fallback={<div style={{ height }} />}>{children}</Suspense>}</div>
}

export function Landing() {
  const motion = settings.use((s) => s.motion)
  const [demo, setDemo] = useState(false), [ready, setReady] = useState(false)
  useEffect(() => {
    // The picture shows at once. The live robot follows, unless the person is saving data or prefers no motion.
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
    if (!motion || saving) return
    const t = setTimeout(() => setDemo(true), 700)
    return () => clearTimeout(t)
  }, [motion])
  return (
    <div className="home">
      <section className={cx('hero2', ready && 'ready')}>
        <div className="hero-art"><img src={asset('art/hero.webp')} alt="A white wheeled robot stopping in front of a crate in a warehouse aisle" fetchPriority="high" />{demo && <Suspense fallback={null}><LiveDemo onReady={() => setReady(true)} /></Suspense>}</div>
        <div className="hero-text">
          <Marks at={HERO} />
          <h1><i>Real code.</i><i>Real jobs.</i><i><span>No robot needed.</span></i></h1>
          <p>A twelve-week coding and robotics course for Transition Year. It runs in the browser on any phone, tablet or laptop.</p>
          <div className="row"><a className="btn main" href="#m0-1"><Icon id="play" size={18} />Drive the robot</a><a className="btn line" href="#teacher">See the teacher side</a></div>
        </div>
      </section>

      <section className="band"><div className="wrap">
        <div className="head" data-rise><h2>Go on, try one</h2><p className="lead">Close the shape. This is a real activity from week four.</p></div>
        <div className="try"><Near height={520}><IdeaBench d={IDEAS.m3} /></Near></div>
      </div></section>

      <section className="band alt"><div className="wrap">
        <div className="head" data-rise><h2>One robot, six places to work</h2><p className="lead">Each one asks for a different way of thinking, and each job comes from somebody who needs it done.</p></div>
        <div className="six">{PLACES.map(([k, t], i) => <a key={k} data-rise href={`#jobs-${k}`} className={`c-${toneOf(i)}`}><img src={asset(`art/${k}.webp`)} alt="" loading="lazy" /><span><b>{SITE_KINDS[k].name}</b>{t}</span></a>)}</div>
      </div></section>

      <section className="band"><div className="wrap">
        <div className="head" data-rise><h2>Twelve weeks, from first drive to final project</h2><p className="lead">Tap blocks together at first. In week nine the same program appears as Python, and they carry on in the real language.</p></div>
        <Route><ol className="weeks">{MODULES.map((m) => <li key={m.id} className={`c-${toneOf(m.n)}`}><a href={`#${m.id}-1`}><b className="wk">{m.n + 1}</b><span><b>{m.title}</b><small>{m.idea}</small></span></a></li>)}</ol></Route>
      </div></section>

      <section className="band teach"><div className="wrap">
        <Marks at={SET_A} />
        <div className="head" data-rise><h2>Built for the teacher who has never coded</h2><p className="lead">Press start. The lesson player says what to say, what screens should show and what usually goes wrong.</p></div>
        <div className="shots">
          {([['live', 'Student screens follow the lesson, and the class can vote', '#teacher-play-m5'], ['player', 'Every class planned to the minute', '#teacher-lessons'], ['replay', 'Watch the whole class run at once', '#teacher-class'], ['student', 'See any student\'s code and where they got stuck', '#teacher-class']] as const).map(([f, t, h]) => <a key={f} data-rise href={h}><img src={asset(`art/ui-${f}.webp`)} alt="" loading="lazy" /><span>{t}</span></a>)}
        </div>
        <div className="two even" style={{ marginTop: 40 }}>
          <div><h3 className="display big">A 40-minute class</h3><ul className="plan-line">{[['5 min', 'Hook', 'Two warm-up questions, then a robot run to open'], ['7 min', 'Predict', 'Play with the idea, then guess before anything moves'], ['17 min', 'Main task', 'Change a program, then write one'], ['6 min', 'Share', 'Compare answers and talk about the real world'], ['5 min', 'Reflect', 'A few sentences for the portfolio']].map(([t, n, l]) => <li key={n} data-rise><b className="mono">{t}</b><span><b>{n}</b><br /><span className="soft">{l}</span></span></li>)}</ul></div>
          <div><h3 className="display big">Made for the TY Programme</h3><dl className="ty">{TY.map(([n, l], i) => <div key={n} data-rise className={`c-${toneOf(i)}`}><dt>{n}</dt><dd>{l}</dd></div>)}</dl><a className="btn line" href="#teacher-print-module">See the module descriptor</a></div>
        </div>
      </div></section>

      <section className="band"><div className="wrap two even">
        <div className="price" data-rise="pop"><Marks at={SET_A} /><h2>€12</h2><p><b>a student, for the school year.</b> The least a school pays is €300, and the most is €1,250. Schools that book our workshop get 25% off.</p><a className="btn dark" href="#schools">Work out a price</a></div>
        <div className="stack" style={{ alignContent: 'center' }}><h2>Students give a first name. That is all.</h2><p className="lead">They join with a class code. No email, no photo, no date of birth and no adverts. Everything is deleted at the end of the school year.</p><div><a className="btn" href="#privacy">Read the privacy notice</a></div></div>
      </div></section>
    </div>
  )
}

import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { MODULES } from '../../content/modules.ts'
import { IDEAS } from '../../content/ideas.ts'
import { SITE_KINDS } from '../../content/sites.ts'
import type { SiteKind } from '../../engine/types.ts'
import { Icon } from '../ui/icons.tsx'
import { Marks, SET_A, toneOf } from '../ui/Marks.tsx'
import { Crew } from '../ui/Crew.tsx'
import { Route } from '../ui/Route.tsx'
import { Spin } from './Spin.tsx'
import { asset } from '../ui/ui.tsx'

const IdeaBench = lazy(() => import('../student/Explore.tsx').then((m) => ({ default: m.IdeaBench })))
const PLACES: [SiteKind, string][] = [['wind', 'Inspect a turbine from the air'], ['plant', 'Climb, crouch and patrol'], ['factory', 'Sort and stack without a mistake'], ['home', 'Fetch the right box for someone'], ['street', 'Cross when nobody is in the way'], ['hospital', 'Bring medicine to the right bed'], ['port', 'Line up under the crane'], ['farm', 'Walk the rows, find the dry patch'], ['warehouse', 'Deliver a crate and stop in time'], ['garden', 'Mow a lawn round a pool'], ['rescue', 'Search a building nobody can enter']]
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

const TICKER = ['Drive', 'Sense', 'Decide', 'Debug', 'Loop', 'Build', 'Test', 'Explain']

export function Landing() {
  return (
    <div className="home">
      <Spin>
        <h1><i>Code a</i><i>robot.</i><i>No kit</i><i>needed.</i></h1>
        <p>Twelve weeks of coding and robotics for Transition Year, in the browser, on any phone or laptop.</p>
        <div className="row"><a className="btn main" href="#m0-1"><Icon id="play" size={18} />Drive it now</a><a className="btn line" href="#teacher">For teachers</a></div>
      </Spin>
      <div className="strip" aria-hidden="true"><div>{[0, 1].flatMap((k) => [...TICKER, ...TICKER].map((t, i) => <span key={`${k}${i}`}>{t}</span>))}</div></div>

      <section className="band"><div className="wrap">
        <div className="head" data-rise><h2>Go on. Close the shape.</h2><p className="lead">A real activity from week four. Move the sliders until the robot ends where it started.</p></div>
        <div className="try" data-rise="pop"><Near height={520}><IdeaBench d={IDEAS.m3} /></Near></div>
      </div></section>

      <section className="band"><div className="wrap">
        <div className="head" data-rise><h2>Seven robots. Same code.</h2><p className="lead">Learn to drive one and you can fly another. Each new robot moves in its own way and brings one new idea.</p></div>
        <Crew />
      </div></section>

      <section className="band"><div className="wrap">
        <div className="head" data-rise><h2>Twelve places to work</h2><p className="lead">Each one asks for a different way of thinking, and every job comes from somebody who needs it done.</p></div>
        <div className="reel">{PLACES.map(([k, t], i) => <a key={k} href={`#jobs-${k}`} className={`c-${toneOf(i)}`}><b>{SITE_KINDS[k].name}</b><span>{t}</span><img src={asset(`art/${k}.webp`)} alt="" loading="lazy" /></a>)}</div>
      </div></section>

      <section className="band"><div className="wrap">
        <div className="head" data-rise><h2>Went wrong? Wind it back.</h2><p className="lead">Any run that fails can be dragged back to the second it went wrong. The robot, the readings and the block that was running all go back with it.</p></div>
        <a className="shot-wide" data-rise="pop" href="#case-c9"><img src={asset('art/ui-rewind.webp')} alt="A robot dog stopped in front of a low pipe, with a slider for moving through the run" loading="lazy" /><span className="btn dark">Solve a case<Icon id="next" size={18} /></span></a>
      </div></section>

      <section className="band"><div className="wrap">
        <div className="head" data-rise><h2>Twelve weeks, first drive to final project</h2><p className="lead">Tap blocks together at first. In week nine the same program appears as Python, and they carry on in the real language.</p></div>
        <Route><ol className="weeks">{MODULES.map((m) => <li key={m.id} className={`c-${toneOf(m.n)}`}><a href={`#${m.id}-1`}><b className="wk"><img src={asset(`art/${m.id}.webp`)} alt="" loading="lazy" /><i>{m.n + 1}</i></b><span><b>{m.title}</b><small>{m.idea}</small></span></a></li>)}</ol></Route>
      </div></section>

      <section className="band teach tread"><div className="wrap">
        <Marks at={SET_A} />
        <div className="head" data-rise><h2>Never coded? You can teach this.</h2><p className="lead">Press start. The lesson player says what to say, what screens should show and what usually goes wrong.</p></div>
        <div className="shots">
          {([['live', 'Student screens follow the lesson, and the class can vote', '#teacher-play-m5'], ['player', 'Every class planned to the minute', '#teacher-lessons'], ['replay', 'Watch the whole class run at once', '#teacher-class'], ['student', 'See any student\'s code and where they got stuck', '#teacher-class']] as const).map(([f, t, h]) => <a key={f} data-rise href={h}><img src={asset(`art/ui-${f}.webp`)} alt="" loading="lazy" /><span>{t}</span></a>)}
        </div>
        <div className="two even" style={{ marginTop: 48 }}>
          <div><h3 className="display big">A 40-minute class</h3><ul className="plan-line">{[['5 min', 'Hook', 'Two warm-up questions, then a robot run to open'], ['7 min', 'Predict', 'Play with the idea, then guess before anything moves'], ['17 min', 'Main task', 'Change a program, then write one'], ['6 min', 'Share', 'Compare answers and talk about the real world'], ['5 min', 'Reflect', 'A few sentences for the portfolio']].map(([t, n, l]) => <li key={n} data-rise><b className="mono">{t}</b><span><b>{n}</b><br /><span className="soft">{l}</span></span></li>)}</ul></div>
          <div><h3 className="display big">Made for the TY Programme</h3><dl className="ty">{TY.map(([n, l], i) => <div key={n} data-rise className={`c-${toneOf(i)}`}><dt>{n}</dt><dd>{l}</dd></div>)}</dl><a className="btn white" href="#teacher-print-module">See the module descriptor</a></div>
        </div>
      </div></section>

      <section className="band"><div className="wrap two even">
        <div className="price" data-rise="pop"><Marks at={SET_A} /><h2>€12</h2><p><b>a student, for the school year.</b> The least a school pays is €300, and the most is €1,250. Schools that book our workshop get 25% off.</p><a className="btn dark" href="#schools">Work out a price</a></div>
        <div className="stack" style={{ alignContent: 'center' }}><h2>A first name. That is all we ask.</h2><p className="lead">Students join with a class code. No email, no photo, no date of birth and no adverts. Everything is deleted at the end of the school year.</p><div><a className="btn" href="#privacy">Read the privacy notice</a></div></div>
      </div></section>

      <section className="last tread"><div className="wrap"><h2 className="loud" data-rise>Your first program takes one minute</h2><a className="btn dark" href="#m0-1"><Icon id="play" size={18} />Drive it now</a></div><img src={asset('art/robot.webp')} alt="" loading="lazy" /></section>
    </div>
  )
}

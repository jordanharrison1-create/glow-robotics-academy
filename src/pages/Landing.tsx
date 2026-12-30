import { lazy, useState } from 'react'
import { IDEAS } from '../../content/ideas.ts'
import { SITE_KINDS } from '../../content/sites.ts'
import type { RobotKind, SiteKind } from '../../engine/types.ts'
import { Icon } from '../ui/icons.tsx'
import { BADGES, gradeName, lookOf } from '../../content/game.ts'
import { Doors } from '../ui/Doors.tsx'
import { Journey } from './Journey.tsx'
import { asset, By, Medal, RankCards } from '../ui/ui.tsx'
import { FilmSlot, Head, Unit, UnitCards } from '../ui/unit.tsx'
import { Near } from '../ui/Near.tsx'
import { Anatomy, Hero } from './Hero.tsx'

const IdeaBench = lazy(() => import('../student/Explore.tsx').then((m) => ({ default: m.IdeaBench })))
const Workshop = lazy(() => import('../student/Workshop.tsx').then((m) => ({ default: m.Workshop })))
const Reel = lazy(() => import('./Reel.tsx').then((m) => ({ default: m.Reel })))
const PLACES: [SiteKind, string][] = [['wind', 'Inspect a turbine from the air'], ['plant', 'Climb, crouch and patrol'], ['factory', 'Sort and stack without a mistake'], ['home', 'Fetch the right box for someone'], ['street', 'Cross when nobody is in the way'], ['hospital', 'Bring medicine to the right bed'], ['port', 'Line up under the crane'], ['farm', 'Walk the rows, find the dry patch'], ['warehouse', 'Deliver a crate and stop in time'], ['garden', 'Mow a lawn round a pool'], ['rescue', 'Search a building nobody can enter'], ['track', 'Prove it before it goes out']]
const GAMES: [string, string, string, string][] = [['game-street', '#drive-courier', 'Streets that move', 'People, bikes and traffic, and none of them wait'], ['game-night', '#drive-rover:night', 'After dark, in the rain', 'Run the same course at night, in the wet or mirrored'], ['game-dog', '#drive-dog', 'Hand over to your code', 'Write rules for a co-pilot, then see who drives better']]
const TY = [['Personal growth', 'Students fail safely, fix it and see their own progress.'], ['Being a learner', 'They set goals, look back at them and build a folder for the end of the year.'], ['Civic and community engagement', 'The final project starts with somebody else\'s problem.'], ['Career exploration', 'Every module shows who does this work and how they got there.']]

function Bench() {
  const [kind, setKind] = useState<RobotKind>('dog')
  return <Workshop kind={kind} pick={setKind} />
}

const STEPS: [string, string, string][] = [['5 min', 'Hook', 'Two warm-up questions, then a robot run to open'], ['7 min', 'Predict', 'Play with the idea, then guess before anything moves'], ['17 min', 'Main task', 'Change a program, then write one'], ['6 min', 'Share', 'Compare answers and talk about the real world'], ['5 min', 'Reflect', 'A few sentences for the portfolio']]
const SHOW: [string, number][] = [['on-the-mark', 2], ['sensor', 1], ['detective', 3], ['python', 1], ['autonomy', 2], ['streak5', 1], ['pilot', 3], ['weather', 1], ['arena', 3], ['steady', 2], ['tester', 3], ['blackout', 2]]
const GRADE = BADGES.find((b) => b.id === 'perfect')!

export function Landing() {
  return (
    <div className="home">
      <Hero />
      <section className="ways" aria-labelledby="ways-h"><div className="wrap"><h2 id="ways-h">Sign in</h2><Doors /></div></section>
      <div className="hero-by"><By>Where Creativity Meets Coding</By></div>
      <Anatomy />

      <section className="band"><div className="wrap">
        <Head n="03" kicker="The units" title="Nine robots. Same code.">Learn to drive one and you can fly another. Each robot moves in its own way and brings one new idea.</Head>
        <UnitCards />
      </div></section>

      <section className="band"><div className="wrap">
        <Head n="04" kicker="The workshop" title="Take one apart">Slide any robot open and tap a part to see what it is for. Then play Find the Part against the clock.</Head>
        <Near height={620}><Bench /></Near>
      </div></section>

      <section className="band alt"><div className="wrap">
        <Head n="05" kicker="Try it" title="Close the shape">A real activity from week four. Move the sliders until the robot ends where it started.</Head>
        <div className="try" data-rise><Near height={520}><IdeaBench d={IDEAS.m3} /></Near></div>
      </div></section>

      <section className="band"><div className="wrap">
        <Head n="06" kicker="Missions" title="Twelve places to work">Every mission is a 3D site with a job to do, and every job comes from somebody who needs it done.</Head>
        <div className="reel-top"><Near height={560}><Reel /></Near></div>
        <div className="reel">{PLACES.map(([k, t]) => <a key={k} href={`#jobs-${k}`}><img src={asset(`art/${k}.webp`)} alt="" loading="lazy" /><span className="u-txt"><b>{SITE_KINDS[k].name}</b><span>{t}</span><Icon id="arrow" size={22} /></span></a>)}</div>
      </div></section>

      <section className="band"><div className="wrap">
        <Head n="07" kicker="By hand" title="Take the controls">All nine robots drive the way their machines would. Set a time, then let the Academy write the code for the drive you just did, and try to beat yourself with it.</Head>
        <div className="duo"><a className="drive-band" data-rise href="#drive-rover"><img src={asset('art/drive.webp')} alt="" loading="lazy" /><div><p className="kick mono"><b>9 robots</b><i>/</i>No account needed</p><h2>Test Drive</h2><p>Twelve gates on the quay. Lift off before the corners.</p><span className="btn go"><Icon id="wheel" size={18} />Drive now</span></div></a>
          <a className="ground-band" data-rise href="#ground"><span className="dots" aria-hidden="true">{Array.from({ length: 100 }, (_, i) => <i key={i} className={[13, 37, 38, 62, 91].includes(i) ? 'n' : ''} />)}</span><p className="kick mono"><b>100 sites</b><i>/</i>Never the same twice</p><h2>Proving Ground</h2><p>One good run could be luck. Send a program to a hundred new places and find out.</p></a></div>
        <div className="duo even arena-duo">
          <a className="drive-band" data-rise href="#arena-football"><img src={asset('art/arena-football.webp')} alt="" loading="lazy" /><div><p className="kick mono"><b>The Arena</b><i>/</i>No account needed</p><h2>Robot football</h2><p>Play it yourself, or write the brain that plays for you.</p><span className="btn go"><Icon id="play" size={18} />Kick off</span></div></a>
          <a className="drive-band" data-rise href="#arena-sumo"><img src={asset('art/arena-sumo.webp')} alt="" loading="lazy" /><div><p className="kick mono"><b>The Arena</b><i>/</i>First to two</p><h2>Robot sumo</h2><p>Push the other robot out before the ring drops away. Then send your brain to a classmate.</p><span className="btn go"><Icon id="play" size={18} />Step in</span></div></a>
        </div>
        <div className="reel games3">{GAMES.map(([f, h, t, l]) => <a key={f} href={h}><img src={asset(`art/${f}.webp`)} alt="" loading="lazy" /><span className="u-txt"><b>{t}</b><span>{l}</span><Icon id="arrow" size={22} /></span></a>)}</div>
      </div></section>

      <section className="band alt"><div className="wrap">
        <Head n="08" kicker="Debugging" title="Went wrong? Wind it back.">Any run that fails can be dragged back to the second it went wrong. The robot, the readings and the block that was running all go back with it.</Head>
        <a className="shot-wide" data-rise href="#case-c13"><img src={asset('art/ui-rewind.webp')} alt="The delivery robot about to meet someone crossing the road, with a slider for moving through the run" loading="lazy" /><span className="btn main slant">Solve a case<Icon id="arrow" size={22} /></span></a>
        <div className="think two-up" style={{ marginTop: 18 }}>
          <a href="#inquiry" className="dark" data-rise><img src={asset('art/unit/courier.webp')} alt="" loading="lazy" /><div><p className="kick mono">For a whole class</p><h3>The Inquiry</h3><p>A delivery robot hit somebody. Five students each know part of the story. They question each other, check the evidence and fix it.</p></div></a>
          <a href="#experiments-brake" data-rise><svg viewBox="0 0 200 90" aria-hidden="true"><path d="M8 82H194M8 8V82" /><path className="c" pathLength="1" d="M12 80C70 78 130 60 190 12" />{[[12, 80], [48, 77], [84, 69], [120, 56], [156, 37], [190, 12]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.500" />)}</svg><div><p className="kick mono">Real results, real graphs</p><h3>Experiments</h3><p>Double the speed. How much further before it stops?</p></div></a>
        </div>
      </div></section>

      <section className="band jy-band"><div className="wrap">
        <Head n="09" kicker="The course" title="Twelve weeks, first drive to final project">Tap blocks together at first. In week nine the same program appears as Python, and they carry on in the real language.</Head>
        </div><Journey />
      </section>

      <section className="band dark"><div className="wrap">
        <Head n="10" kicker="Achievements" title={`Ten ranks. ${BADGES.length} badges.`}>Students earn XP for finishing, fixing and explaining. Every rank has its own robot and opens something new for theirs.</Head>
        <div data-rise><RankCards /></div>
        <div className="grades"><div><h3 className="display big">Win it. Then make it better.</h3><p>Most badges come in three grades. Steel says you can do it. Black says you can do it every time.</p></div>
          <ol>{GRADE.tiers.map((t, i) => <li key={i} data-rise><Medal id={GRADE.id} look={lookOf(GRADE, i + 1)} size={170} /><b>{gradeName(GRADE, i + 1)}</b><small>{t.line}</small></li>)}</ol></div>
        <div className="medal-row">{SHOW.map(([id, g]) => { const b = BADGES.find((x) => x.id === id)!; return <figure key={id} data-rise><Medal id={id} look={lookOf(b, g)} size={150} /><figcaption><b>{b.name}</b><small>{b.line}</small></figcaption></figure> })}</div>
        <img className="ghost-draw" src={asset('art/draw/worker-rear.webp')} alt="" loading="lazy" />
      </div></section>

      <section className="band"><div className="wrap">
        <Head n="11" kicker="On camera" title="Hear it from Jordan and Chris">Short videos open every module, so there is always a person explaining what comes next.</Head>
        <div className="films"><FilmSlot id="welcome" wide /><FilmSlot id="robots" /><FilmSlot id="debugging" /></div>
      </div></section>

      <section className="band alt"><div className="wrap">
        <Head n="12" kicker="For teachers" title="Never coded? You can teach this.">Press start. The lesson player says what to say, what screens should show and what usually goes wrong.</Head>
        <div className="shots">
          {([['live', 'Student screens follow the lesson, and the class can vote', '#teacher-play-m5'], ['player', 'Every class planned to the minute', '#teacher-lessons'], ['replay', 'Watch the whole class run at once', '#teacher-class'], ['student', 'See any student\'s code and where they got stuck', '#teacher-class']] as const).map(([f, t, h]) => <a key={f} data-rise href={h}><img src={asset(`art/ui-${f}.webp`)} alt="" loading="lazy" /><span>{t}</span></a>)}
        </div>
        <div className="two even" style={{ marginTop: 56 }}>
          <div><h3 className="display big">A 40-minute class</h3><ol className="plan-line">{STEPS.map(([t, n, l]) => <li key={n} data-rise><b className="mono">{t}</b><span><b>{n}</b><br /><span className="soft">{l}</span></span></li>)}</ol></div>
          <div><h3 className="display big">Made for the TY Programme</h3><dl className="ty">{TY.map(([n, l]) => <div key={n} data-rise><dt>{n}</dt><dd>{l}</dd></div>)}</dl><a className="btn frame" href="#teacher-print-module">See the module descriptor</a></div>
        </div>
      </div></section>

      <section className="band"><div className="wrap">
        <Head n="13" kicker="The end of the year" title="They finish with something to show">Transition Year often ends with a portfolio and an interview. The folder collects the evidence as students work. They set the goals, choose the moments and do the writing.</Head>
        <a className="folder-top" data-rise href="#folder"><i className="corners" aria-hidden="true" /><div className="cover" style={{ '--n': 0.62 } as React.CSSProperties} aria-hidden="true"><img src={asset('art/unit/exo-line.webp')} alt="" loading="lazy" /><img className="real" src={asset('art/unit/exo.webp')} alt="" loading="lazy" /></div>
          <div className="in"><h3 className="display big">The TY folder</h3><ul className="ticks">{['Goals, and an honest look back at them', 'Evidence under the four TY dimensions', 'Interview practice against the clock', 'Full-screen presenting, with their own robots running'].map((x) => <li key={x}><Icon id="check" size={18} />{x}</li>)}</ul><span className="btn main">Open the folder<Icon id="next" size={18} /></span></div></a>
        <div className="row" style={{ marginTop: 16 }}><a className="btn" href="#family">For parents</a><a className="btn" href="#teacher-year">For teachers</a></div>
      </div></section>

      <section className="band"><div className="wrap two even">
        <div className="price plate" data-rise><p className="kick mono"><b>14</b><i>/</i>Price</p><h2>€12</h2><p><b>a student, for the school year.</b> The least a school pays is €300, and the most is €1,250. Schools that book our workshop get 25% off.</p><a className="btn main slant" href="#schools">Work out a price<Icon id="arrow" size={22} /></a></div>
        <div className="stack" style={{ alignContent: 'center' }}><h2>A first name. That is all we ask.</h2><p className="lead">Students join with a class code. No email, no photo, no date of birth and no adverts. Everything is deleted at the end of the school year.</p><div><a className="btn frame" href="#privacy"><Icon id="shield" size={18} />Read the privacy notice</a></div></div>
      </div></section>

      <section className="last"><div className="wrap"><div><p className="kick mono"><b>15</b><i>/</i>Your turn</p><h2 className="loud" data-rise>Your first program takes one minute</h2><a className="btn main slant" href="#m0-1">Start driving<Icon id="arrow" size={22} /></a></div><Unit k="worker" draw /></div></section>
    </div>
  )
}

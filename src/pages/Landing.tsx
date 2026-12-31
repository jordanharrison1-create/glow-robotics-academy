import { lazy, useState } from 'react'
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

const Workshop = lazy(() => import('../student/Workshop.tsx').then((m) => ({ default: m.Workshop })))
const Reel = lazy(() => import('./Reel.tsx').then((m) => ({ default: m.Reel })))
const PLACES: [SiteKind, string][] = [['wind', 'Inspect a turbine from the air'], ['plant', 'Climb, crouch and patrol'], ['factory', 'Sort and stack without a mistake'], ['home', 'Fetch the right box for someone'], ['street', 'Cross when nobody is in the way'], ['hospital', 'Bring medicine to the right bed'], ['port', 'Line up under the crane'], ['farm', 'Walk the rows, find the dry patch'], ['warehouse', 'Deliver a crate and stop in time'], ['garden', 'Mow a lawn round a pool'], ['rescue', 'Search a building nobody can enter'], ['track', 'Prove it before it goes out']]

function Bench() {
  const [kind, setKind] = useState<RobotKind>('dog')
  return <Workshop kind={kind} pick={setKind} />
}

const SHOW: [string, number][] = [['on-the-mark', 2], ['detective', 3], ['python', 1], ['pilot', 3], ['arena', 3], ['blackout', 2]]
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

      <section className="band"><div className="wrap">
        <Head n="05" kicker="Missions" title="Twelve places to work">Every mission is a 3D site with a job to do, and every job comes from somebody who needs it done.</Head>
        <div className="reel-top"><Near height={560}><Reel /></Near></div>
        <div className="reel">{PLACES.slice(0, 6).map(([k, t]) => <a key={k} href={`#jobs-${k}`}><img src={asset(`art/${k}.webp`)} alt="" loading="lazy" /><span className="u-txt"><b>{SITE_KINDS[k].name}</b><span>{t}</span><Icon id="arrow" size={22} /></span></a>)}</div>
      </div></section>

      <section className="band"><div className="wrap">
        <Head n="06" kicker="By hand" title="Take the controls">All nine robots drive the way their machines would. Set a time, then let the Academy write the code for the drive you just did, and try to beat yourself with it.</Head>
        <div className="duo"><a className="drive-band" data-rise href="#drive-rover"><img src={asset('art/drive.webp')} alt="" loading="lazy" /><div><p className="kick mono"><b>9 robots</b><i>/</i>No account needed</p><h2>Test Drive</h2><p>Twelve gates on the quay. Lift off before the corners.</p><span className="btn go"><Icon id="wheel" size={18} />Drive now</span></div></a>
          <a className="ground-band" data-rise href="#ground"><span className="dots" aria-hidden="true">{Array.from({ length: 100 }, (_, i) => <i key={i} className={[13, 37, 38, 62, 91].includes(i) ? 'n' : ''} />)}</span><p className="kick mono"><b>100 sites</b><i>/</i>Never the same twice</p><h2>Proving Ground</h2><p>One good run could be luck. Send a program to a hundred new places and find out.</p></a></div>
        <div className="duo even arena-duo">
          <a className="drive-band" data-rise href="#arena-football"><img src={asset('art/arena-football.webp')} alt="" loading="lazy" /><div><p className="kick mono"><b>The Arena</b><i>/</i>No account needed</p><h2>Robot football</h2><p>Play it yourself, or write the brain that plays for you.</p><span className="btn go"><Icon id="play" size={18} />Kick off</span></div></a>
          <a className="drive-band" data-rise href="#arena-sumo"><img src={asset('art/arena-sumo.webp')} alt="" loading="lazy" /><div><p className="kick mono"><b>The Arena</b><i>/</i>First to two</p><h2>Robot sumo</h2><p>Push the other robot out before the ring drops away. Then send your brain to a classmate.</p><span className="btn go"><Icon id="play" size={18} />Step in</span></div></a>
        </div>
      </div></section>

      <section className="band alt"><div className="wrap">
        <Head n="07" kicker="Debugging" title="Went wrong? Wind it back.">Any run that fails can be dragged back to the second it went wrong. The robot, the readings and the block that was running all go back with it.</Head>
        <a className="shot-wide" data-rise href="#case-c13"><img src={asset('art/ui-rewind.webp')} alt="The delivery robot about to meet someone crossing the road, with a slider for moving through the run" loading="lazy" /><span className="btn main slant">Solve a case<Icon id="arrow" size={22} /></span></a>
        <div className="think two-up" style={{ marginTop: 18 }}>
          <a href="#inquiry" className="dark" data-rise><img src={asset('art/unit/courier.webp')} alt="" loading="lazy" /><div><p className="kick mono">For a whole class</p><h3>The Inquiry</h3><p>A delivery robot hit somebody. Five students each know part of the story. They question each other, check the evidence and fix it.</p></div></a>
          <a href="#experiments-brake" data-rise><svg viewBox="0 0 200 90" aria-hidden="true"><path d="M8 82H194M8 8V82" /><path className="c" pathLength="1" d="M12 80C70 78 130 60 190 12" />{[[12, 80], [48, 77], [84, 69], [120, 56], [156, 37], [190, 12]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.500" />)}</svg><div><p className="kick mono">Real results, real graphs</p><h3>Experiments</h3><p>Double the speed. How much further before it stops?</p></div></a>
        </div>
      </div></section>

      <section className="band jy-band"><div className="wrap">
        <Head n="08" kicker="The course" title="Twelve weeks, first drive to final project">Tap blocks together at first. In week nine the same program appears as Python, and they carry on in the real language.</Head>
        </div><Journey />
      </section>

      <section className="band dark"><div className="wrap">
        <Head n="09" kicker="Achievements" title={`Ten ranks. ${BADGES.length} badges.`}>Students earn XP for finishing, fixing and explaining. Every rank has its own robot and opens something new for theirs.</Head>
        <div data-rise><RankCards /></div>
        <div className="grades"><div><h3 className="display big">Win it. Then make it better.</h3><p>Most badges come in three grades. Steel says you can do it. Black says you can do it every time.</p></div>
          <ol>{GRADE.tiers.map((t, i) => <li key={i} data-rise><Medal id={GRADE.id} look={lookOf(GRADE, i + 1)} size={170} /><b>{gradeName(GRADE, i + 1)}</b><small>{t.line}</small></li>)}</ol></div>
        <div className="medal-row">{SHOW.map(([id, g]) => { const b = BADGES.find((x) => x.id === id)!; return <figure key={id} data-rise><Medal id={id} look={lookOf(b, g)} size={150} /><figcaption><b>{b.name}</b><small>{b.line}</small></figcaption></figure> })}</div>
        <img className="ghost-draw" src={asset('art/draw/worker-rear.webp')} alt="" loading="lazy" />
      </div></section>

      <section className="band"><div className="wrap">
        <Head n="10" kicker="On camera" title="Hear it from Jordan and Chris">Short videos open every module, so there is always a person explaining what comes next.</Head>
        <div className="films"><FilmSlot id="welcome" wide /><FilmSlot id="robots" /><FilmSlot id="debugging" /></div>
      </div></section>

      <section className="band alt"><div className="wrap">
        <Head n="11" kicker="For teachers" title="Never coded? You can teach this.">Press start. The lesson player says what to say, what screens should show and what usually goes wrong. Students finish the year with a folder of work they can stand over.</Head>
        <div className="shots two-up">
          {([['live', 'Student screens follow the lesson, and the class can vote', '#teacher-play-m5'], ['replay', 'Watch the whole class run at once', '#teacher-class']] as const).map(([f, t, h]) => <a key={f} data-rise href={h}><img src={asset(`art/ui-${f}.webp`)} alt="" loading="lazy" /><span>{t}</span></a>)}
        </div>
        <div className="row" style={{ marginTop: 26 }}><a className="btn main slant" href="#schools">Plans, costs and the TY folder<Icon id="arrow" size={22} /></a><a className="btn" href="#family">For parents</a></div>
      </div></section>

      <section className="band"><div className="wrap two even">
        <div className="price plate" data-rise><p className="kick mono"><b>12</b><i>/</i>Price</p><h2>€12</h2><p><b>a student, for the school year.</b> The least a school pays is €300, and the most is €1,250. Schools that book our workshop get 25% off.</p><a className="btn main slant" href="#schools">Work out a price<Icon id="arrow" size={22} /></a></div>
        <div className="stack" style={{ alignContent: 'center' }}><h2>A first name. That is all we ask.</h2><p className="lead">Students join with a class code. No email, no photo, no date of birth and no adverts. Everything is deleted at the end of the school year.</p><div><a className="btn frame" href="#privacy"><Icon id="shield" size={18} />Read the privacy notice</a></div></div>
      </div></section>

      <section className="last"><div className="wrap"><div><p className="kick mono"><b>13</b><i>/</i>Your turn</p><h2 className="loud" data-rise>Your first program takes one minute</h2><a className="btn main slant" href="#m0-1">Start driving<Icon id="arrow" size={22} /></a></div><Unit k="worker" draw /></div></section>
    </div>
  )
}

import { useMemo } from 'react'
import { leagueMission, weekOf } from '../../content/daily.ts'
import { dayKey } from '../../content/game.ts'
import { robotOf } from '../../engine/types.ts'
import { student, useBackend } from '../api/client.ts'
import { useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset } from '../ui/ui.tsx'

// Everything that is a game, in one place, so nobody has to go looking for it.
export function PlayHome() {
  const p = useProgress((x) => x), league = useBackend((b) => student(b)?.class.settings.league ?? true), day = dayKey()
  const week = useMemo(() => leagueMission(weekOf()), [])
  return (
    <div className="wrap deck play-home">
      <h1>Play</h1>
      <p className="lead">By hand, in code, or one against the other.</p>
      <div className="duo even">
        <a className="drive-band" href="#arena-football"><img src={asset('art/arena-football.webp')} alt="" /><div><p className="kick mono"><b>The Arena</b><i>/</i>90 seconds</p><h2>Robot football</h2><p>Play it yourself, or write the brain that plays for you.</p><span className="btn go"><Icon id="play" size={18} />Kick off</span></div></a>
        <a className="drive-band" href="#arena-sumo"><img src={asset('art/arena-sumo.webp')} alt="" /><div><p className="kick mono"><b>The Arena</b><i>/</i>First to two</p><h2>Robot sumo</h2><p>Push the other robot out before the ring drops away. Then send your brain to a classmate.</p><span className="btn go"><Icon id="play" size={18} />Step in</span></div></a>
      </div>
      <div className="duo">
        <a className="drive-band" href="#drive"><img src={asset('art/drive.webp')} alt="" loading="lazy" /><div><p className="kick mono"><b>{Object.keys(p.drives).filter((k) => !k.includes(':')).length} of 9</b><i>/</i>By hand</p><h2>Test Drive</h2><p>Take the controls of all nine robots. Then turn your drive into code and beat it.</p><span className="btn go"><Icon id="wheel" size={18} />Drive</span></div></a>
        <a className="ground-band" href="#ground"><span className="dots" aria-hidden="true">{Array.from({ length: 100 }, (_, i) => <i key={i} className={[13, 37, 38, 62, 91].includes(i) ? 'n' : ''} />)}</span><p className="kick mono"><b>{Object.keys(p.proof).length} of 8</b><i>/</i>Never the same twice</p><h2>Proving Ground</h2><p>Your program against 100 sites it has never seen. How many will it get through?</p><span className="btn dark">Put it to the test</span></a>
      </div>
      <div className="shot-grid trio">
        {league && <a className="shot" href="#league"><img src={asset(`art/unit/${robotOf(week.site)}.webp`)} alt="" loading="lazy" /><div className="in"><p className="kick mono">This week</p><h2>Robot League</h2><p>{week.title}. One mission, the whole class, three ways to win.</p></div></a>}
        <a className="shot" href="#stop"><img src={asset('art/stop.webp')} alt="" loading="lazy" /><div className="in"><p className="kick mono">{p.daily[day] !== undefined ? `${p.daily[day]} of 500 today` : 'Daily'}</p><h2>Where Will It Stop?</h2><p>Read the code. Tap the spot.</p></div></a>
        <a className="shot" href="#robots"><img src={asset('art/unit/worker.webp')} alt="" loading="lazy" /><div className="in"><p className="kick mono">Against the clock</p><h2>Find the Part</h2><p>Slide a robot open and name what is inside.</p></div></a>
      </div>
      <section className="studio-cta"><img src={asset('art/studio.webp')} alt="" loading="lazy" /><div><h2>Mission Studio</h2><p>Draw a site, set the rules, prove it can be done and send it to a friend.</p></div><a className="btn main slant" href="#studio">Build one<Icon id="arrow" size={18} /></a></section>
    </div>
  )
}

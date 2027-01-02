import { useMemo } from 'react'
import { leagueMission, weekOf } from '../../content/daily.ts'
import { dayKey } from '../../content/game.ts'
import { student, useBackend } from '../api/client.ts'
import { useWaiting } from '../api/play.ts'
import { useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, cx } from '../ui/ui.tsx'

// Everything that is a game, in one place, so nobody has to go looking for it.
export function PlayHome() {
  const p = useProgress((x) => x), league = useBackend((b) => student(b)?.class.settings.league ?? true), day = dayKey()
  const matches = useBackend((b) => (student(b)?.class.settings.matches ?? 'on') !== 'off'), wait = useWaiting()
  const week = useMemo(() => leagueMission(weekOf()), [])
  return (
    <div className="wrap deck play-home">
      <h1>Play</h1>
      <p className="lead">By hand, in code, or one against the other.</p>
      <div className="duo even cm-bands">
        {matches && <a className={cx('ground-band', wait.in + wait.out > 0 && 'lit')} href="#matches"><p className="kick mono">{wait.in ? <b>{wait.in} waiting for you</b> : wait.out ? <b>{wait.out} new result{wait.out === 1 ? '' : 's'}</b> : <><b>With your class</b><i>/</i>In your own time</>}</p><h2>Class matches</h2><p>Race a classmate's drive, or send a brain to beat theirs. Every module opens a new way to play.</p><span className="btn dark"><Icon id="flag" size={18} />{wait.in ? 'Answer' : 'Challenge somebody'}</span></a>}
        <a className="ground-band" href="#league"><p className="kick mono"><b>This week</b><i>/</i>{league ? week.title : 'Crews and your own times'}</p><h2>Class table</h2><p>{league ? 'The League board, the crews, and a page of your own that nobody else sees.' : 'The crews, and a page of your own that nobody else sees.'}</p><span className="btn dark"><Icon id="chart" size={18} />See the table</span></a>
      </div>
      <div className="duo even">
        <a className="drive-band" href="#arena-football"><img src={asset('art/arena-football.webp')} alt="" /><div><p className="kick mono"><b>The Arena</b><i>/</i>90 seconds</p><h2>Robot football</h2><p>One a side or two. Against the computer, or a friend on the same screen.</p><span className="btn go"><Icon id="play" size={18} />Kick off</span></div></a>
        <a className="drive-band" href="#arena-sumo"><img src={asset('art/arena-sumo.webp')} alt="" /><div><p className="kick mono"><b>The Arena</b><i>/</i>First to two</p><h2>Robot sumo</h2><p>Push the other robot out before the ring drops away. There is a new rule every week.</p><span className="btn go"><Icon id="play" size={18} />Step in</span></div></a>
      </div>
      <div className="duo">
        <a className="drive-band" href="#drive"><img src={asset('art/drive.webp')} alt="" loading="lazy" /><div><p className="kick mono"><b>{Object.keys(p.drives).filter((k) => !k.includes(':')).length} of 9</b><i>/</i>By hand</p><h2>Test Drive</h2><p>Take the controls of all nine robots. Then turn your drive into code and beat it.</p><span className="btn go"><Icon id="wheel" size={18} />Drive</span></div></a>
        <a className="ground-band" href="#ground"><span className="dots" aria-hidden="true">{Array.from({ length: 100 }, (_, i) => <i key={i} className={[13, 37, 38, 62, 91].includes(i) ? 'n' : ''} />)}</span><p className="kick mono"><b>{Object.keys(p.proof).filter((k) => !k.endsWith('+')).length} of 8</b><i>/</i>Never the same twice</p><h2>Proving Ground</h2><p>Your program against 100 sites it has never seen. How many will it get through?</p><span className="btn dark">Put it to the test</span></a>
      </div>
      <div className="duo even">
        <a className="drive-band" href="#night"><img src={asset('art/hospital.webp')} alt="" loading="lazy" /><div><p className="kick mono"><b>{Object.keys(p.done).filter((k) => k.startsWith('l:night-')).length} of 12</b><i>/</i>With your class</p><h2>Rescue night</h2><p>A hospital with no power. Every room you solve gets its lights back.</p><span className="btn go"><Icon id="play" size={18} />Go in</span></div></a>
        <a className="drive-band" href="#relay"><img src={asset('art/street.webp')} alt="" loading="lazy" /><div><p className="kick mono"><b>Teams of three</b><i>/</i>Total time</p><h2>The relay</h2><p>One parcel, passed from a drone to a delivery robot to a humanoid. One of you programs each.</p><span className="btn go"><Icon id="users" size={18} />Take a leg</span></div></a>
      </div>
      <div className="shot-grid trio">
        <a className="shot" href="#stop"><img src={asset('art/stop.webp')} alt="" loading="lazy" /><div className="in"><p className="kick mono">{p.daily[day] !== undefined ? `${p.daily[day]} of 500 today` : 'Daily'}</p><h2>Where Will It Stop?</h2><p>Read the code. Tap the spot.</p></div></a>
        <a className="shot" href="#robots"><img src={asset('art/unit/worker.webp')} alt="" loading="lazy" /><div className="in"><p className="kick mono">{Object.keys(p.done).filter((k) => k.startsWith('fix:')).length} of 18 fixed</p><h2>What is broken?</h2><p>Read the complaint, test the parts, replace the right one.</p></div></a>
        <a className="shot" href="#build"><img src={asset('art/unit/courier.webp')} alt="" loading="lazy" /><div className="in"><p className="kick mono">{Object.keys(p.done).filter((k) => k.startsWith('build:')).length} of 4 briefs</p><h2>Build to a brief</h2><p>Weight, money and a client. Choose the parts, then send it out.</p></div></a>
      </div>
      <section className="studio-cta"><img src={asset('art/studio.webp')} alt="" loading="lazy" /><div><h2>Mission Studio</h2><p>Draw a site, set the rules, prove it can be done and send it to a friend.</p></div><a className="btn main slant" href="#studio">Build one<Icon id="arrow" size={18} /></a></section>
    </div>
  )
}

import { useState } from 'react'
import { XP } from '../../content/game.ts'
import { JOBS } from '../../content/jobs.ts'
import { SITE_KINDS } from '../../content/sites.ts'
import type { SiteKind } from '../../engine/types.ts'
import { useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { SiteMap } from '../lab/SiteMap.tsx'
import { toneOf } from '../ui/tone.ts'
import { asset, cx, Stars } from '../ui/ui.tsx'

// Work for the robot, chosen by the student. Twelve places, real sorts of client, three grades.

export const PLACES = ['wind', 'plant', 'factory', 'home', 'street', 'farm', 'hospital', 'port', 'warehouse', 'garden', 'rescue', 'track'] as const satisfies readonly SiteKind[]
const GRADE = ['', 'Drives and turns', 'Loops and sensors', 'Decisions']

export function Jobs({ at }: { at: string }) {
  const [place, setPlace] = useState<string>(PLACES.includes(at as (typeof PLACES)[number]) ? at : 'wind')
  const done = useProgress((p) => p.done)
  const list = JOBS.filter((j) => j.sites[0].kind === place).sort((a, b) => a.job!.grade - b.job!.grade)
  const total = JOBS.filter((j) => done[`l:${j.id}`]).length
  const n = PLACES.indexOf(place as (typeof PLACES)[number])
  return (
    <div className={`jobs c-${toneOf(n)}`}>
      <div className="place"><img src={asset(`art/${place}.webp`)} alt="" key={place} /><div className="wrap"><p className="eyebrow">Job board, {total} of {JOBS.length} done</p><h1>{SITE_KINDS[place as SiteKind].name}</h1><p>{SITE_KINDS[place as SiteKind].line}</p><a className="btn dark" style={{ marginTop: 16 }} href="#robots">Meet the robots</a></div></div>
      <div className="wrap">
        <div className="places" role="group" aria-label="Places">
          {PLACES.map((k, i) => <button key={k} className={`c-${toneOf(i)}`} aria-pressed={k === place} onClick={() => { setPlace(k); history.replaceState(null, '', `#jobs-${k}`) }}><img src={asset(`art/s/${k}.webp`)} alt="" loading="lazy" /><span>{SITE_KINDS[k].name}</span></button>)}
        </div>
        <div className="tickets">
          {list.map((j) => {
            const d = done[`l:${j.id}`], g = j.job!.grade
            return (
              <a key={j.id} data-rise className="ticket" href={`#level-${j.id}`}>
                <SiteMap site={j.sites[0]} className="thumb" label="" />{j.sites[0].robot && <span className="by"><img src={asset(`art/unit/${j.sites[0].robot}-s.webp`)} alt="" loading="lazy" /></span>}
                <div><p className="eyebrow">{j.job!.client}</p><h2>{j.title}</h2><p>{j.brief}</p>
                  <div className="row"><span className="grade" title={`Level ${g} of 3`}>{[1, 2, 3].map((x) => <i key={x} className={cx(x <= g && 'on')} />)}<span className="sr">Level {g} of 3. </span>{GRADE[g]}</span>{d ? <Stars n={d.stars ?? 1} /> : <span className="mono mute">+{XP.job + (g - 1) * 10} XP</span>}</div>
                </div>
              </a>
            )
          })}
        </div>
        <a className="drive-cta sec" href="#ground"><Icon id="shield" size={30} /><span><b>Proving Ground</b><small>Eight missions that change every time. One program, 100 unseen sites.</small></span><Icon id="arrow" /></a>
        <a className="drive-cta" href="#arena"><Icon id="trophy" size={30} /><span><b>The Arena</b><small>Robot football and robot sumo. Play by hand, or write the brain that plays for you.</small></span><Icon id="arrow" /></a>
        <a className="drive-cta" href="#drive"><Icon id="wheel" size={30} /><span><b>Test Drive</b><small>Nine courses to drive by hand, one for each robot.</small></span><Icon id="arrow" /></a>
        <section className="sec studio-cta"><img src={asset('art/studio.webp')} alt="" loading="lazy" /><div><h2>Build your own job</h2><p>Draw a site, set the rules, prove it can be done, then send it to a friend.</p></div><a className="btn main" href="#studio"><Icon id="wrench" size={18} />Open Mission Studio</a></section>
      </div>
    </div>
  )
}

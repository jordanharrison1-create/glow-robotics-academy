import { useMemo } from 'react'
import { JOBS } from '../../content/jobs.ts'
import { LEVELS } from '../../content/levels.ts'
import { raceOf } from '../../content/race.ts'
import { decodeMission, missionLevel, problem, solved } from '../../content/studio.ts'
import { progress } from '../store.ts'
import { HandRace } from './Drive.tsx'

/** A solved mission, or one from Mission Studio, driven by hand against its program. */
export function RacePage({ id }: { id: string }) {
  const race = useMemo(() => {
    if (id.startsWith('m-')) {
      const m = decodeMission(id.slice(2))
      if (!m || problem(m) || !solved(m)) return null
      const l = missionLevel(m), mine = progress.get().best[l.id]?.py
      return raceOf(l, mine ?? m.proof, { key: `race:${l.id}`, name: mine ? 'Your program' : 'Its maker', back: `#play-${id.slice(2)}` })
    }
    const l = [...LEVELS, ...JOBS].find((x) => x.id === id), mine = progress.get().best[id]?.py
    // Their own program is the rival, so a mission has to be solved before it can be raced
    return l && mine ? raceOf(l, mine, { key: `race:${id}`, name: 'Your program', back: `#level-${id}` }) : null
  }, [id])
  if (!race) return <div className="wrap narrow intro" style={{ minHeight: '60dvh' }}><h1>Not this one</h1><p>You can race a mission by hand once your program has passed it. Some are about sensors or timing, and those stay in code.</p><a className="btn main" href="#jobs">Job board</a></div>
  return <HandRace race={race} />
}

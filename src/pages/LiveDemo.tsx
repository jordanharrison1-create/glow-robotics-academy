import { useEffect, useMemo, useState } from 'react'
import { JOBS } from '../../content/jobs.ts'
import { level, programOf } from '../../content/levels.ts'
import { toPython } from '../../engine/python.ts'
import { PyView } from '../editor/Python.tsx'
import { Stage } from '../lab/Stage.tsx'
import { useRun } from '../lab/useRun.ts'

// The home page robot. It is the real engine running real answers from the course, not a video.

const SHOWS: [id: string, say: string, speed: number][] = [
  ['m5-dock', 'Three sensors, one delivery', 1], ['j-farm-dry', 'Finds the dry patch and calls for water', 1.5], ['m9-auto', 'Mows a lawn with no route at all', 3], ['j-port-berth', 'Lines up under the crane', 1.5],
]
const find = (id: string) => level(id) ?? JOBS.find((j) => j.id === id)
export function LiveDemo({ onReady }: { onReady: () => void }) {
  const list = useMemo(() => SHOWS.map(([id, say, speed]) => ({ l: find(id)!, say, speed })).filter((x) => x.l), [])
  const [i, setI] = useState(0)
  const { l, say, speed } = list[i]
  const prog = useMemo(() => programOf(l.model), [l])
  const py = useMemo(() => toPython(prog), [prog])
  const sites = useMemo(() => [l.sites[0]], [l])
  const [won, setWon] = useState(0)
  const run = useRun(sites, { goal: useMemo(() => ({ ...l, maxTime: Math.min(l.maxTime ?? 60, 60) }), [l]), onEnd: () => { setWon(3); return 'stop' } })
  useEffect(() => {
    setWon(0)
    run.reset()
    run.setSpeed(speed)
    const t = setTimeout(() => { run.start(prog); onReady() }, 1500)
    return () => clearTimeout(t)
  }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  const over = run.state === 'done'
  useEffect(() => {
    if (!over) return
    const t = setTimeout(() => setI((n) => (n + 1) % list.length), 3200)
    return () => clearTimeout(t)
  }, [over, list.length])
  return (
    <>
      <div className="live-stage"><Stage run={run} title="" bare camera="chase" won={won} /></div>
      <div className="live-code"><p><b>{say}</b></p><PyView code={py.text} active={py.lines[run.active]} />
        <div className="picks">{list.map((x, k) => <button key={x.l.id} aria-pressed={k === i} onClick={() => setI(k)} aria-label={x.say}><i /></button>)}</div>
      </div>
    </>
  )
}

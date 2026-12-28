import { ROBOTS } from '../../content/robots.ts'
import type { RobotKind } from '../../engine/types.ts'
import { toneOf } from './Marks.tsx'
import { asset } from './ui.tsx'

const ORDER: [RobotKind, string][] = [['humanoid', 'Carries things in places built for people'], ['dog', 'Climbs the step, crawls under the pipe'], ['arm', 'Stays put and hits the mark'], ['drone', 'Adds up and down'], ['courier', 'Waits for people to pass'], ['cleaner', 'Covers a room with no map'], ['rover', 'Where everyone starts']]
/** Every robot students program, one tile each. */
export function Crew() {
  return <div className="crew">{ORDER.map(([k, line], i) => <a key={k} data-rise className={`at-${k} c-${toneOf(i)}`} href={`#robots-${k}`}><b>{ROBOTS.find((r) => r.kind === k)!.name}</b><span>{line}</span><img src={asset(`art/bot-${k}.webp`)} alt="" loading="lazy" /></a>)}</div>
}

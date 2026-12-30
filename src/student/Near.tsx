import { gradeName, lookOf, type Badge, type nearly } from '../../content/game.ts'
import { Bar, Medal } from '../ui/ui.tsx'

/** The badges closest to being won or raised a grade, with how far there is to go. */
export function Near({ list, onPick }: { list: ReturnType<typeof nearly>; onPick?: (b: Badge) => void }) {
  return <ul className="near">{list.map((x) => {
    const inside = <><Medal id={x.b.id} size={76} look={lookOf(x.b, x.grade - 1)} off={x.grade === 1} /><span className="nr-txt"><b>{x.b.name}{x.b.tiers.length > 1 && <i>{gradeName(x.b, x.grade)}</i>}</b><small>{x.line}</small><span className="nr-bar"><Bar part={x.part} label={`Progress to ${x.b.name}`} /><span className="mono">{x.got} of {x.need}</span></span></span></>
    return <li key={x.b.id}>{onPick ? <button onClick={() => onPick(x.b)}>{inside}</button> : <span className="nr-row">{inside}</span>}</li>
  })}</ul>
}

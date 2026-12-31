import { DRIVE_LEVELS } from './drive.ts'
import { dayKey } from './game.ts'
import { groundLevel } from './ground.ts'
import { leagueMission } from './daily.ts'
import { JOBS } from './jobs.ts'
import { level, type Level } from './levels.ts'
import { PY_LEVELS } from './pypath.ts'
import { TEAM_LEVELS } from './team.ts'

/** Any challenge a student can have a result for, whichever part of the site it came from. */
export function findLevel(id: string): Level | undefined {
  return level(id) ?? JOBS.find((j) => j.id === id) ?? PY_LEVELS.find((j) => j.id === id) ?? DRIVE_LEVELS.find((j) => j.id === id) ?? TEAM_LEVELS.find((j) => j.id === id) ?? (id.startsWith('g-') ? groundLevel(id.slice(2), dayKey()) : undefined) ?? (id.startsWith('league-') ? { ...(leagueMission(id.slice(7)) as unknown as Level), id, module: 5, title: 'Robot League' } : undefined)
}
/** Its name, even for missions made in the Studio, which only live in a link. */
export const levelTitle = (id: string) => findLevel(id)?.title ?? (id.startsWith('s-') ? 'A Studio mission' : 'Another challenge')

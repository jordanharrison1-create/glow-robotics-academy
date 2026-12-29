import type { Check, RobotKind, Site } from '../engine/types.ts'
import type { BlockId } from './levels.ts'
import { ARM, DATA, FLY, GO, HANDS, WALK } from './fleet.ts'
import { projectFactory, projectHome, projectPlant, projectStreet, projectWind } from './fleet-sites.ts'
import { junction, mower3, trackMark, whTwoBays } from './sites.ts'

// What a team can build with in the design project: a robot, and somewhere real to test it.

const spot = (name: string, x: number, y: number) => ({ name, x: x - 9, y: y - 9, w: 18, h: 18, role: 'goal' as const, colour: 'white' as const, label: name[0].toUpperCase() + name.slice(1) })
const DRIVE: BlockId[] = ['drive', 'back', 'right', 'left', ...GO]
const SENSOR = 'Start driving, wait until distance is less than 12, stop, then turn.'
export type ProjectSite = { robot: RobotKind; label: string; site: Site; zones: string[]; blocks: BlockId[]; hint: string; check: (zone: string) => Check }
const end = (zone: string): Check => ({ k: 'end', zone })
const rover = (label: string, site: Site, zones: string[]): ProjectSite => ({ robot: 'rover', label, site, zones, blocks: DRIVE, hint: SENSOR, check: end })
export const PROJECT_SITES: Record<string, ProjectSite> = {
  flat: { robot: 'humanoid', label: 'In a home', site: projectHome, zones: ['armchair', 'front door'], blocks: [...HANDS, ...GO], hint: 'Step up to the counter, pick up, step back, then carry it over.', check: end },
  wind: { robot: 'drone', label: 'Over a farm', site: projectWind, zones: ['far field', 'back door'], blocks: [...FLY, 'grab', 'drop', ...GO], hint: 'Fly up first. The hedge is 22 cm high and the house is higher.', check: end },
  plant: { robot: 'dog', label: 'In a power plant', site: projectPlant, zones: ['control room'], blocks: [...WALK, ...GO], hint: 'Climb for the step, crouch for the pipe. Height ahead tells you which is which.', check: end },
  street: { robot: 'courier', label: 'On a street', site: projectStreet, zones: ['front door'], blocks: DRIVE, hint: 'Stop at the line. Wait until distance is more than 60, then cross.', check: end },
  factory: { robot: 'arm', label: 'In a factory', site: projectFactory, zones: ['tray'], blocks: ARM, hint: 'Turn to the feeder, down, grab, up. Lift high enough to pass the barrier.', check: (zone) => ({ k: 'placed', zone }) },
  warehouse: rover('In a warehouse', { ...whTwoBays, id: 'project-wh' }, ['bay 2', 'bay 4']),
  home: rover('On the test track', { ...trackMark, id: 'project-tr', start: { x: 16, y: 84, h: 0 }, zones: [spot('kitchen', 18, 16), spot('person', 82, 18), spot('door', 82, 82)] }, ['kitchen', 'person', 'door']),
  garden: rover('In a garden', { ...mower3, id: 'project-ga', zones: [...mower3.zones, spot('gate', 80, 84), spot('shed', 16, 84)] }, ['gate', 'shed']),
  rescue: rover('In a damaged building', junction('left', 'project-re'), ['survivor']),
}
export const PROJECT_BLOCKS = (p: ProjectSite): BlockId[] => [...new Set([...p.blocks, ...DATA, 'show' as const])]

import type { Drive } from './drive.ts'
import type { Stick } from './sim.ts'
import type { RobotKind } from './types.ts'

// The co-pilot: rules a student writes that run while they drive. "When distance is less than 30, stop."
// It is the same idea as a car that brakes by itself, and as `if` inside a loop that never ends: the robot
// looks fifty times a second, and a rule that is true takes hold of one control.

export type Sense = 'distance' | 'speed' | 'ahead' | 'ring' | 'charge' | 'turning'
export type Act = 'stop' | 'slow' | 'boost' | 'slide' | 'climb' | 'crouch' | 'up' | 'down' | 'bell'
export type Rule = { when: Sense; op: '<' | '>'; n: number; then: Act }
export const MAX_RULES = 3

type SenseInfo = { name: string; unit: string; min: number; max: number; step: number; py: string }
export const SENSES: Record<Sense, SenseInfo> = {
  distance: { name: 'distance ahead', unit: 'cm', min: 10, max: 120, step: 5, py: 'robot.distance()' },
  speed: { name: 'speed', unit: 'cm/s', min: 10, max: 90, step: 5, py: 'speed' },
  ahead: { name: 'height ahead', unit: 'cm', min: 0, max: 40, step: 5, py: 'robot.height_ahead()' },
  ring: { name: 'ring above me', unit: 'cm', min: -60, max: 60, step: 5, py: 'ring_height - robot.height()' },
  charge: { name: 'battery', unit: '%', min: 10, max: 100, step: 10, py: 'battery' },
  turning: { name: 'turning speed', unit: '°/s', min: 10, max: 160, step: 10, py: 'turning' },
}
export const ACTS: Record<Act, { name: string; py: string }> = {
  stop: { name: 'stop', py: 'robot.stop()' }, slow: { name: 'slow down', py: 'robot.speed(20)' }, boost: { name: 'use the battery', py: 'robot.speed(90)' }, slide: { name: 'pull the handbrake', py: 'handbrake()' },
  climb: { name: 'climb', py: 'robot.stance("climb")' }, crouch: { name: 'crouch', py: 'robot.stance("crouch")' }, up: { name: 'fly up', py: 'robot.up(2)' }, down: { name: 'come down', py: 'robot.down(2)' }, bell: { name: 'ring the bell', py: 'robot.beep()' },
}
/** What each robot can sense and do by rule. The arm has nothing useful to react to, so it has none. */
export const COPILOT: Partial<Record<RobotKind, { senses: Sense[]; acts: Act[]; try: Rule[]; why: string }>> = {
  rover: { senses: ['distance', 'speed', 'turning', 'charge'], acts: ['slow', 'stop', 'boost', 'slide'], try: [{ when: 'distance', op: '<', n: 35, then: 'slow' }], why: 'You run wide when you reach a container too fast. A rule can lift off for you.' },
  mower: { senses: ['distance', 'speed', 'charge'], acts: ['slow', 'stop', 'boost', 'slide'], try: [{ when: 'charge', op: '>', n: 90, then: 'boost' }], why: 'A full battery is wasted charge. A rule can spend it for you.' },
  cleaner: { senses: ['distance', 'charge'], acts: ['slow', 'stop', 'boost'], try: [{ when: 'distance', op: '<', n: 15, then: 'slow' }], why: 'Every touch costs two seconds. A rule can slow it before the wall.' },
  courier: { senses: ['distance', 'speed', 'charge'], acts: ['stop', 'slow', 'bell', 'boost'], try: [{ when: 'distance', op: '<', n: 45, then: 'bell' }, { when: 'distance', op: '<', n: 30, then: 'slow' }], why: 'People step out without looking, and hitting one costs five seconds. One rule can ring the bell so they wait. Another can ease off in case they do not.' },
  dog: { senses: ['ahead', 'distance', 'speed', 'charge'], acts: ['climb', 'crouch', 'slow', 'stop', 'boost'], try: [{ when: 'ahead', op: '>', n: 0, then: 'climb' }, { when: 'ahead', op: '>', n: 25, then: 'crouch' }], why: 'The dog can measure what is in front of it. Two rules can choose its legs, and your thumb is free.' },
  drone: { senses: ['ring', 'distance', 'speed', 'charge'], acts: ['up', 'down', 'slow', 'stop', 'boost'], try: [{ when: 'ring', op: '>', n: 5, then: 'up' }, { when: 'ring', op: '<', n: -5, then: 'down' }], why: 'Height is the hard part. Two rules can hold it, so you only have to steer.' },
  worker: { senses: ['distance', 'charge'], acts: ['slow', 'stop', 'boost'], try: [{ when: 'distance', op: '<', n: 25, then: 'slow' }], why: 'Arriving too fast means backing up again. A rule can bring it in gently.' },
  humanoid: { senses: ['distance', 'charge'], acts: ['slow', 'stop', 'boost'], try: [{ when: 'distance', op: '<', n: 25, then: 'slow' }], why: 'Arriving too fast means backing up again. A rule can bring it in gently.' },
}

export function reading(d: Drive, s: Sense): number {
  const m = d.sim
  if (s === 'distance') return m.distance
  if (s === 'speed') return Math.abs(m.v)
  if (s === 'ahead') return m.ahead
  if (s === 'charge') return m.charge * 100
  if (s === 'turning') return Math.abs(m.w)
  const g = d.track.gates[d.next]
  return g?.z === undefined ? 0 : g.z - 5 - m.z
}
export const holds = (r: Rule, d: Drive) => { const v = reading(d, r.when); return r.op === '<' ? v < r.n : v > r.n }

/** The person's stick with the rules applied, and which rules took hold. A later rule wins over an earlier one. */
export function assist(rules: Rule[], d: Drive, s: Stick): { stick: Stick; on: boolean[] } {
  let k = s
  const on = rules.map((r) => {
    if (!holds(r, d)) return false
    // Reversing is how a person gets out of trouble, so no rule takes that away
    if (r.then === 'stop') { if (s.go <= 0) return false; k = { ...k, go: 0 } }
    else if (r.then === 'slow') { if (s.go <= 0) return false; k = { ...k, go: Math.min(k.go, 0.45), boost: false } }
    else if (r.then === 'boost') k = { ...k, boost: true }
    else if (r.then === 'slide') k = { ...k, slide: true }
    else if (r.then === 'climb' || r.then === 'crouch') k = { ...k, stance: r.then }
    else if (r.then === 'up' || r.then === 'down') { if (s.lift) return false; const far = Math.min(1, Math.abs(reading(d, 'ring')) / 14); k = { ...k, lift: (r.then === 'up' ? 1 : -1) * (r.when === 'ring' ? Math.max(0.25, far) : 1) } }
    else k = { ...k, bell: true }
    return true
  })
  return { stick: k, on }
}
/** The rules as the loop they really are. */
export const asPython = (rules: Rule[]) => ['while True:', ...rules.flatMap((r) => [`    if ${SENSES[r.when].py} ${r.op} ${r.n}:`, `        ${ACTS[r.then].py}`])].join('\n')
/** Only rules this robot can use, whatever was in storage. */
export function cleanRules(raw: unknown, kind: RobotKind): Rule[] {
  const c = COPILOT[kind]
  if (!c || !Array.isArray(raw)) return []
  return raw.filter((r): r is Rule => !!r && c.senses.includes(r.when) && c.acts.includes(r.then) && (r.op === '<' || r.op === '>') && Number.isFinite(r.n)).slice(0, MAX_RULES).map((r) => ({ when: r.when, op: r.op, n: Math.max(SENSES[r.when].min, Math.min(SENSES[r.when].max, r.n)), then: r.then }))
}

import { rng } from '../engine/maths.ts'
import { Sim } from '../engine/sim.ts'
import type { Site } from '../engine/types.ts'
import { programOf } from './levels.ts'
import { ob } from './sites.ts'

// The Inquiry. A made-up incident with a made-up hospital, but real behaviour: every distance in the evidence
// comes from running the program below, and tests/inquiry.test.ts fails if the story and the simulator disagree.
// The point: two changes that were each safe alone were never tried together. Nobody was careless.

export const DRY = 0.3, WET = 0.13
/** A corridor, one tenth of full size. `y` is where the person is standing. */
export const corridor = (y = 34): Site => ({ id: `inq-${y}`, name: 'The corridor, one tenth size', kind: 'hospital', robot: 'courier', w: 120, h: 220, floor: 'white', walled: true, start: { x: 60, y: 200, h: 0 }, zones: [], obstacles: [ob('person', 53, y, 14, 14, 'person'), ob('cabinet', 6, 60, 16, 40, 'linen store'), ob('bed', 92, 120, 22, 44, 'spare bed')] })
export type Setup = { speed: number; cut: number; slow: boolean }
export const OLD: Setup = { speed: 30, cut: 16, slow: false }, NIGHT: Setup = { ...OLD, speed: 45 }
export const codeFor = (s: Setup) => `robot.speed(${s.speed})\nrobot.forward()\n${s.slow ? `while robot.distance() > 60:\n    pass\nrobot.speed(15)\nrobot.forward()\n` : ''}while robot.distance() > ${s.cut}:\n    pass\nrobot.stop()\nrobot.beep()`
export type Run = { sim: Sim; gap: number; time: number; hit: boolean }
export function runOf(s: Setup, floor: number, y = 34, seed = 3): Run {
  const sim = new Sim(corridor(y), programOf(codeFor(s)), { maxTime: 40, hold: floor, real: true, seed: 1 + Math.floor(rng(seed * 97)() * 1e6) })
  let last = 0, t = 0
  while (sim.status === 'running') { sim.step(); if (Math.abs(sim.v) > 0.01) { last = sim.t } else if (!t && last) t = last }
  const gap = Math.max(0, Math.round((sim.y - 8 - (y + 14)) * 10) / 10), hit = sim.events.some((e) => e.type === 'bump')
  return { sim, gap: hit ? 0 : gap, time: Math.round(last * 10) / 10, hit }
}

/** What the new settings have to survive. */
export const CONDITIONS = [
  { name: 'Dry floor', note: 'Person at the far door', floor: DRY, y: 34 }, { name: 'Dry floor', note: 'Person closer', floor: DRY, y: 74 },
  { name: 'Washed floor', note: 'Person at the far door', floor: WET, y: 34 }, { name: 'Washed floor', note: 'Person closer', floor: WET, y: 74 },
] as const
export const RULES = { min: 10, max: 35, time: 4.2 }
export const tryAll = (s: Setup) => CONDITIONS.map((c, i) => { const r = runOf(s, c.floor, c.y, 11 + i); return { c, r, near: r.gap < RULES.min, far: r.gap > RULES.max, late: c.y === 34 && r.time > RULES.time } })
export const passes = (l: ReturnType<typeof tryAll>) => l.every((x) => !x.near && !x.far && !x.late)

export const CASE = {
  id: 'corridor', title: 'The corridor, 21:42', line: 'A delivery robot hit somebody in a hospital corridor. It was doing what it was told.',
  what: ['At 21:42 a delivery robot was bringing medicine to a ward. A visitor was standing at the door at the end of the corridor. The robot saw them, braked, and still ran into them.', 'The visitor has a bruised shin and got a fright. It could have been worse. The hospital has taken the robot out of use until your inquiry reports.'],
  job: 'Find out why it happened, and what has to change before it runs again. You are not looking for somebody to blame.',
}
export type Role = { id: string; name: string; who: string; know: string[]; want: string; ask: string; only: string }
export const ROLES: Role[] = [
  { id: 'engineer', name: 'The engineer', who: 'You wrote the program and tested it.', know: ['The robot brakes when something is 16 cm away. You chose 16 after testing.', 'You tested a washed floor at the usual speed, 30. It stopped with room to spare.', 'Last month you tested speed 45, because the hospital wanted a faster setting. It passed.'], want: 'The robot fixed and back in use. You think it is a good robot.', ask: 'What speed was it set to that night?', only: 'You tested speed 45 on a dry floor only. Say so if somebody asks you exactly how it was tested.' },
  { id: 'operator', name: 'The shift coordinator', who: 'You run the robots at night.', know: ['Deliveries were 40 minutes behind. A ward was waiting for medicine.', 'At 20:55 you changed the speed from 30 to 45. The screen lets you, with no warning.', 'It made nine deliveries at 45 without a problem.'], want: 'Medicine on time. Patients wait when robots are slow.', ask: 'Did anybody tell us not to use 45?', only: 'You didn\'t know the floor was being washed. Nobody on your team is told when it happens.' },
  { id: 'cleaner', name: 'The cleaning supervisor', who: 'Your team washes the corridor.', know: ['The corridor was washed at 21:30, as it is every night.', 'The yellow sign was out. People walked round it.', 'You have washed that floor every night since the robots came. Nothing like this happened before.'], want: 'Your team not to be blamed for doing the job properly.', ask: 'How would the robot know that a floor is wet?', only: 'Nobody has ever told you that a wet floor makes the robot take longer to stop.' },
  { id: 'visitor', name: 'The visitor', who: 'You were standing at the door.', know: ['You heard the robot behind you and thought it would stop. They always do.', 'It was already slowing down when it hit you. It slid.', 'The beep came after it hit you, not before.'], want: 'To know that it won\'t happen to somebody who is slower or more frail.', ask: 'Who decides that a robot is safe to be near people?', only: 'You saw the yellow sign. You didn\'t think it had anything to do with the robot.' },
  { id: 'chair', name: 'The chair', who: 'You run the inquiry and write the finding.', know: ['Everybody gets to speak before anybody argues.', 'Your finding has to say what happened, how you know, and what must change.', 'If your answer is one person\'s name, keep asking. What let that happen?'], want: 'A finding that would stop the next one.', ask: 'What was different that night from every other night?', only: 'You can call anybody back a second time.' },
]
export const HEARING: [string, string][] = [['Chair', 'Reads out what happened, then asks each person: what did you see or do?'], ['Everybody', 'Answers from their card, in their own words. Nobody reads the card out.'], ['Everybody', 'Asks the question on their card. A straight question gets a straight answer.'], ['Chair', 'Asks: what was different that night from every other night?'], ['Team', 'Opens the evidence together and checks what they were told.']]

export const LOG: [string, string][] = [['20:55', 'Speed changed from 30 to 45 on the control screen'], ['21:02', 'Delivery finished. Stopped in time'], ['21:18', 'Delivery finished. Stopped in time'], ['21:30', 'Corridor washed. Sign put out'], ['21:42:06', 'Delivery started. Speed 45'], ['21:42:09', 'Distance under 16. Brakes on'], ['21:42:10', 'Bumper pressed'], ['21:42:10', 'Stopped. Beep']]
export type Test = { floor: string; speed: number; f: number; ran: boolean }
export const TESTS: Test[] = [{ floor: 'Dry', speed: 30, f: DRY, ran: true }, { floor: 'Washed', speed: 30, f: WET, ran: true }, { floor: 'Dry', speed: 45, f: DRY, ran: true }, { floor: 'Washed', speed: 45, f: WET, ran: false }]

export const CAUSES: { text: string; reply: string }[] = [
  { text: 'The distance sensor failed', reply: 'Look at the log. The brakes came on when the distance fell under 16, so the sensor worked.' },
  { text: 'The shift coordinator set it too fast', reply: 'It ran at 45 for the first deliveries that evening and stopped each time. Speed is part of it. What else had changed?' },
  { text: 'The floor was wet', reply: 'It had stopped on a washed floor every night before this one. The floor is part of it. What else had changed?' },
  { text: 'Two changes, each safe alone, were never tested together', reply: 'That fits all of the evidence. Speed 45 was fine on a dry floor. A washed floor was fine at 30. Nobody had tried both, and the test sheet shows the gap.' },
  { text: 'The program has a bug', reply: 'The program did exactly what it says. The number 16 was right for the conditions it was chosen in.' },
]
export const CAUSE = 3
export const CHANGES: { id: string; text: string; good: string; cost: string }[] = [
  { id: 'both', text: 'Test every setting on every floor before it can be used', good: 'This would have found it. One more test, about a minute long.', cost: 'The number of tests multiplies each time you add a condition.' },
  { id: 'lock', text: 'Lock the fast setting until it has passed', good: 'Nobody could have chosen 45 by accident.', cost: 'On a bad night the coordinator can\'t speed things up, and medicine arrives later.' },
  { id: 'tell', text: 'Tell the robots when a floor is washed', good: 'The robot could slow down or go another way.', cost: 'It depends on somebody remembering, every night.' },
  { id: 'beep', text: 'Sound the beep before braking, not after stopping', good: 'The visitor would have had a second to move.', cost: 'Some people can\'t hear it or can\'t move quickly, and a ward needs quiet at night.' },
  { id: 'blame', text: 'Retrain the shift coordinator', good: 'They would know more.', cost: 'The screen would still let the next person do the same thing.' },
  { id: 'ban', text: 'Stop using robots in corridors', good: 'It can\'t happen again.', cost: 'Staff walk those deliveries instead and have less time with patients.' },
]
/** For the teacher. */
export const TIMING: [string, string, string][] = [
  ['5 min', 'Set the scene', 'Read out what happened and play the replay once. Say: "Nobody here is the bad guy. Find out what let it happen."'],
  ['4 min', 'Roles', 'Teams of five, one card each. In a team of four, the chair also plays the visitor. Give them two minutes to read in silence.'],
  ['10 min', 'The hearing', 'The chair runs it. Walk round and listen. If a team settles on a person, ask: "Would it have happened on a dry floor?"'],
  ['8 min', 'The evidence', 'Teams open the evidence and check what they were told. The gap in the test sheet is the moment to watch for.'],
  ['8 min', 'The fix', 'They change the settings until all four tests pass. There is more than one right answer, so ask what each team gave up.'],
  ['5 min', 'Findings', 'Each chair reads out one sentence. Take a vote on the one change that matters most.'],
]
export const LISTEN = ['Speed 45 was fine on a dry floor and a washed floor was fine at 30. They were never tried together.', 'Everybody did something sensible with what they knew. What was missing was anyone who knew all of it.', 'A cut-off is only right for the conditions it was chosen in.', 'Making it safer cost something: time, noise or work for somebody.']

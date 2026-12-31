import type { RobotKind } from '../engine/types.ts'

// The words behind the class steps that are not coding tasks. The pages are in src/student/ClassSteps.tsx.

/** Lesson 2: one part has to go to save money. What can the robot no longer do? */
export type Strip = { kind: RobotKind; name: string; job: string; parts: { name: string; lost: string }[] }
export const STRIPS: Strip[] = [
  { kind: 'courier', name: 'Delivery robot', job: 'Bring lunch down a busy street.', parts: [
    { name: 'Distance sensor', lost: 'It cannot tell that somebody has stepped out in front of it.' },
    { name: 'Colour sensor', lost: 'It cannot see the painted line at the edge of the road.' },
    { name: 'Suspension', lost: 'One wheel hangs in the air at every kerb, so it loses grip.' },
    { name: 'Lights', lost: 'People cannot see it at night, or tell what it is about to do.' },
  ] },
  { kind: 'dog', name: 'Robot dog', job: 'Check a power plant every night.', parts: [
    { name: 'Camera and sensor head', lost: 'It cannot tell a step from a pipe, so it does not know which way to move its legs.' },
    { name: 'Knee motors', lost: 'It can swing its legs, but it cannot lift its feet over anything.' },
    { name: 'Second battery', lost: 'It turns back before it has seen half the plant.' },
    { name: 'Foot pads', lost: 'It slips on a wet metal floor.' },
  ] },
  { kind: 'mower', name: 'Robot mower', job: 'Keep a school lawn short.', parts: [
    { name: 'Edge sensor', lost: 'It drives off the grass and into the flower beds.' },
    { name: 'Bumper', lost: 'It pushes against a football instead of stopping.' },
    { name: 'Wheel tread', lost: 'It spins on the spot when the grass is wet.' },
    { name: 'Lift switch', lost: 'The blades keep turning if somebody picks it up.' },
  ] },
]

/** Lesson 7: which decisions belong to the robot? */
export const VOTES = ['Climb a step or crawl under a pipe', 'Turn back when the battery is low', 'Go into a room where the roof may fall', 'Which of two people to reach first', 'Stop the search and leave the building']
export const WHO = ['The robot', 'The robot, then a person checks', 'A person'] as const

/** Lesson 8: working programs to hide a fault in. */
export const PLANTS: { level: string; title: string }[] = [{ level: 'm3-repeat', title: 'Mow a square' }, { level: 'm2-fix', title: 'Around the crate' }, { level: 'm5-stop', title: 'Stop before the crate' }, { level: 'm2-stretch', title: 'Through the gate' }]

/** Lesson 9: what does it show? The answer is typed, so there is nothing to guess from. */
export const PRINTS: { code: string; ask: string; answer: string; why: string }[] = [
  { code: 'steps = 4\nsteps += 3\nrobot.show(steps)', ask: 'What does the robot show?', answer: '7', why: 'steps starts at 4. The second line adds 3 to it.' },
  { code: 'side = 10\nfor i in range(3):\n    side += 5\nrobot.show(side)', ask: 'And now?', answer: '25', why: 'The loop adds 5 three times: 15, 20, 25. The last line is outside the loop, so it shows once, at the end.' },
  { code: 'a = 2\nb = 8\na = b\nb = 1\nrobot.show(a)', ask: 'Slowly. What does it show?', answer: '8', why: 'a takes the value b has at that moment, which is 8. Changing b afterwards does nothing to a.' },
]

/** Lesson 11: questions for somebody real. */
export const REAL_ASKS = ['Tell me about the last time that happened.', 'What do you do about it now?', 'What is the hardest part?', 'Which part would you never want a machine to do?', 'Who else does it affect?']

/** The four look-backs that count for the folder. The others are for anyone who likes to write. */
export const BIG_REFLECT = ['m3', 'm6', 'm10', 'm11']

/** Three jobs to choose from once a lesson is finished, starting with lesson 4. All begin with an empty program. */
export const NEXT_JOBS: Record<string, [string, string][]> = {
  m3: [['j-trk-hex', 'Six sides'], ['j-gar-stripes', 'Match-day stripes'], ['f-clean-rows', 'Up and down']],
  m4: [['f-dog-patrol', 'Gauge patrol'], ['j-port-lap', 'Night patrol'], ['f-arm-guard', 'Mind the guard']],
  m5: [['j-farm-gate', 'Closed gate'], ['j-port-barrier', 'Full speed, full stop'], ['f-drone-tower', 'Inspect the turbine']],
  m6: [['j-ward-trolley', 'Give way'], ['f-drone-pads', 'Find the right pad'], ['j-farm-dry', 'Find the dry patch']],
  m7: [['j-wh-return', 'There and back'], ['j-ward-round', 'The morning round'], ['j-res-map', 'We have the plans']],
  m8: [['j-wh-counter', 'How many steps?'], ['j-trk-star', 'Five-point star'], ['f-drone-wall', 'How high is high enough?']],
  m9: [['f-street-busy', 'Busy afternoon'], ['j-farm-scout', 'Scout the whole field'], ['j-farm-gate', 'Closed gate']],
  m10: [['f-home-fetch', 'Tea is ready'], ['f-home-tidy', 'Clear the floor'], ['f-worker-line', 'Feed the line']],
  m11: [['j-res-deep', 'Three floors down'], ['f-dog-patrol', 'Gauge patrol'], ['f-drone-tower', 'Inspect the turbine']],
}

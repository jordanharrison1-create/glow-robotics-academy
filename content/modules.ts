import type { Site, SiteKind } from '../engine/types.ts'
import { IDEAS } from './ideas.ts'
import * as S from './sites.ts'

// The course. Every module follows the same path: predict, run, investigate, change, make, reflect.

export type Question = { q: string; options: string[]; answer: number; why: string }
/** When a step is done: in the class itself, if there is time left, or at home. A lesson is finished once its class steps are. */
export type When = 'class' | 'time' | 'home'
export type Stage = Step & { /** What its progress is saved under. */ key?: string; when?: When }
type Step =
  | { k: 'strip' }
  | { k: 'vote' }
  | { k: 'plant' }
  | { k: 'print' }
  | { k: 'real' }
  | { k: 'after' }
  | { k: 'level'; id: string; role: 'Change' | 'Make' | 'Yours' }
  | { k: 'predict'; site: Site; code: string; ask: string; learn: string }
  | { k: 'watch'; site: Site; code: string; ask: string; questions: Question[]; python?: boolean; maxTime?: number; speed?: number }
  | { k: 'recall' }
  | { k: 'trace' }
  | { k: 'exit' }
  | { k: 'idea' }
  | { k: 'world' }
  | { k: 'build' }
  | { k: 'passport' }
  | { k: 'case'; id: string }
  | { k: 'meet' }
  | { k: 'plan' }
  | { k: 'openrun' }
  | { k: 'present' }
  | { k: 'boss' }
  | { k: 'reflect'; prompt: string; starters: string[] }

export type Module = {
  n: number
  id: string
  title: string
  site: SiteKind
  idea: string
  hook: string
  minutes: number
  stages: Stage[]
  /** Which steps are for the class, in order, and which for afterwards. A step is named by its kind (predict#2 is the second one) or its key. */
  path: Record<When, string[]>
  /** How many classes it takes. */
  classes?: number
  stretch?: string
  badge: { id: string; name: string; line: string }
}

const reflect = (prompt: string, ...starters: string[]): Stage => ({ k: 'reflect', prompt, starters })

const COURSE: Module[] = [
  {
    n: 0, id: 'm0', title: 'Switch On', site: 'warehouse', idea: 'Code makes things move', minutes: 40,
    hook: 'You have a robot, a warehouse and one parcel. Get it moving in the next minute.',
    stages: [
      { k: 'level', id: 'm0-first', role: 'Change' },
      { k: 'predict', site: S.whFirst, code: 'robot.drive(50)\nrobot.turn(90)\nrobot.drive(40)', ask: 'Read the program. Tap where the robot will stop.', learn: 'Drive is measured from where the robot is now, and turning changes which way "forward" points.' },
      { k: 'level', id: 'm0-bay4', role: 'Make' },
      { k: 'passport' },
      reflect('What did the robot do that surprised you? What did you change because of it?', 'I expected the robot to', 'It surprised me when', 'I changed the'),
    ],
    path: { class: ['l:m0-first', 'predict', 'l:m0-bay4', 'exit'], time: ['idea'], home: ['passport', 'world', 'reflect'] },
    stretch: 'm0-stretch', badge: { id: 'first-run', name: 'First Run', line: 'Made a robot move with code' },
  },
  {
    n: 1, id: 'm1', title: 'Build the Robot', site: 'track', idea: 'Hub, motors, sensors, wheels', minutes: 40,
    hook: 'Every robot has the same three jobs: sense, think, act. Fit the part that does each one.',
    stages: [
      { k: 'strip', key: 'm1:strip' },
      { k: 'build' },
      {
        k: 'watch', site: S.trackCheck, code: 'robot.drive(50)\nrobot.wait(1)\nrobot.drive(20)', ask: 'Run the test and watch the live readings.',
        questions: [
          { q: 'What did the colour reading say when the robot stopped the first time?', options: ['Grey', 'Blue', 'Yellow'], answer: 1, why: 'The colour sensor points down at the floor just ahead of the wheels, so it reads the square the robot is on.' },
          { q: 'What happened to the distance reading as the robot drove forward?', options: ['It went up', 'It stayed the same', 'It went down'], answer: 2, why: 'The distance sensor measures the gap to whatever is ahead. Drive closer and the gap shrinks.' },
          { q: 'The last drive said 20 cm. Why did the robot stop sooner?', options: ['It reached the crate', 'The battery ran out', 'The code was wrong'], answer: 0, why: 'The crate was in the way, so the bumper pressed and the wheels spun. The code ran exactly as written. The world was the problem.' },
        ],
      },
      { k: 'level', id: 'm1-check', role: 'Make' },
      reflect('Pick one part of the robot. Which part of your own body does the same job, and where does the comparison break down?', 'The distance sensor is like', 'It is different because', 'Without the hub, the robot'),
    ],
    path: { class: ['recall', 'strip', 'l:m1-check', 'exit'], time: ['build', 'watch'], home: ['idea', 'world', 'reflect'] },
    stretch: 'm1-stretch', badge: { id: 'engineer', name: 'Engineer', line: 'Built and tested every part' },
  },
  {
    n: 2, id: 'm2', title: 'First Code', site: 'track', idea: 'Order matters', minutes: 40,
    hook: 'The same three blocks in a different order can take the robot somewhere else entirely.',
    stages: [
      { k: 'predict', site: S.trackOpen, code: 'robot.drive(50)\nrobot.turn(90)\nrobot.drive(30)', ask: 'Tap where the robot will stop.', learn: 'The robot does one thing at a time, in order, from the top.' },
      { k: 'predict', site: S.trackOpen, code: 'robot.turn(90)\nrobot.drive(50)\nrobot.drive(30)', ask: 'The same distances in a different order. Where now?', learn: 'Turning first sends both drives the same way. Same blocks, new place.' },
      { k: 'level', id: 'm2-fix', role: 'Change' },
      { k: 'level', id: 'm2-fly', role: 'Make' },
      reflect('Explain to someone who missed the class why the order of the blocks matters. Use your own example.', 'If you turn before you drive', 'An everyday example is', 'The computer does not'),
    ],
    path: { class: ['predict', 'l:m2-fix', 'l:m2-fly', 'exit'], time: ['recall', 'idea'], home: ['predict#2', 'world', 'reflect'] },
    stretch: 'm2-stretch', badge: { id: 'on-the-mark', name: 'On the Mark', line: 'Took off, flew over and landed on the pad' },
  },
  {
    n: 3, id: 'm3', title: 'Robot Mower 1: The Square', site: 'garden', idea: 'Loops', minutes: 40,
    hook: 'A robot mower does the same thing hundreds of times. Nobody writes that out by hand.',
    stages: [
      { k: 'trace' },
      { k: 'level', id: 'm3-long', role: 'Change' },
      { k: 'level', id: 'm3-repeat', role: 'Make' },
      { k: 'level', id: 'm3-own', role: 'Yours', key: 'l:m3-own' },
      reflect('You wrote the same square twice: once the long way and once with a loop. Which would you rather fix if the lawn got bigger, and why?', 'With the long version I would have to', 'The loop means', 'A loop is not worth it when'),
    ],
    path: { class: ['recall', 'l:m3-long', 'l:m3-repeat', 'exit'], time: ['l:m3-own', 'trace'], home: ['idea', 'world', 'reflect'] },
    stretch: 'm3-stretch', badge: { id: 'loop', name: 'Loop Runner', line: 'Replaced eight blocks with three' },
  },
  {
    n: 4, id: 'm4', title: 'Robot Mower 2: Around the Pool', site: 'garden', idea: 'Break big problems up', minutes: 40,
    hook: 'The garden now has a pool in it. Electronics and water: plan first, drive second.',
    stages: [
      {
        k: 'watch', site: S.mower2, code: 'robot.drive(40)\nrobot.turn(90)\nrobot.drive(40)', ask: 'This plan goes wrong. Run it and find out why.',
        questions: [
          { q: 'Why did the run end?', options: ['It hit a plant', 'A wheel touched the pool', 'It ran out of code'], answer: 1, why: 'It turned too early, before it had passed the pool.' },
          { q: 'What is the smallest change that would keep it dry?', options: ['Turn left instead', 'Drive further before the turn', 'Go faster'], answer: 1, why: 'The pool ends about half way down the garden. Driving 60 cm or more before the turn clears it.' },
        ],
      },
      { k: 'level', id: 'm4-first', role: 'Change' },
      { k: 'level', id: 'm4-block', role: 'Make' },
      reflect('How did you break the route into smaller pieces? What would have happened if you had tried to write it all in one go?', 'First I worked out', 'My own block does', 'If I had not split it up'),
    ],
    path: { class: ['recall', 'watch', 'l:m4-block', 'exit'], time: ['l:m4-first'], home: ['idea', 'world', 'reflect'] },
    stretch: 'm4-stretch', badge: { id: 'planner', name: 'Route Planner', line: 'Rounded the pool and stayed dry' },
  },
  {
    n: 5, id: 'm5', title: 'Sense', site: 'warehouse', idea: 'Sensors give numbers', minutes: 40,
    hook: 'So far the robot has been driving blind. Time to let it look where it is going.',
    stages: [
      {
        k: 'watch', site: S.whStop(40), code: 'robot.forward()\nwhile robot.distance() >= 30:\n    pass\nrobot.stop()', ask: 'Nobody told this robot how far to drive. Watch the distance reading as it goes.',
        questions: [
          { q: 'How did the robot know when to stop?', options: ['The program gave it a distance to drive', 'It waited for a sensor reading to change', 'It hit something'], answer: 1, why: 'The program says: keep going until the distance is less than 30, then stop.' },
          { q: 'If someone moves the crate 20 cm closer, what happens?', options: ['It crashes', 'It stops 20 cm sooner, at the same gap', 'It stops at the same place as before'], answer: 1, why: 'It reacts to the crate, not to a number you guessed. That is the point of a sensor.' },
        ],
      },
      { k: 'level', id: 'm5-stop', role: 'Change' },
      { k: 'level', id: 'm5-street', role: 'Make' },
      reflect('Name something at home, in school or in town that uses a sensor. What does it measure, and what does it do with the number?', 'It measures', 'When the reading', 'If the sensor was wrong'),
    ],
    path: { class: ['idea', 'l:m5-stop', 'l:m5-street', 'exit'], time: ['recall'], home: ['watch', 'world', 'reflect'] },
    stretch: 'm5-stretch', badge: { id: 'sensor', name: 'Sensor Tech', line: 'Crossed a street by watching, not guessing' },
  },
  {
    n: 6, id: 'm6', title: 'Decide', site: 'rescue', idea: 'If, else', minutes: 40,
    hook: 'A building has partly collapsed. The map is wrong. The robot has to work it out for itself.',
    stages: [
      { k: 'trace' },
      { k: 'level', id: 'm6-look', role: 'Change' },
      { k: 'vote', key: 'm6:vote' },
      { k: 'level', id: 'm6-dog', role: 'Make' },
      reflect('Rescue teams really do use robots like this. What decision would you never leave to the robot alone?', 'I would let the robot decide', 'A person should decide', 'The risk is'),
    ],
    path: { class: ['l:m6-look', 'vote', 'l:m6-dog', 'exit'], time: ['recall', 'trace'], home: ['idea', 'world', 'reflect'] },
    stretch: 'm6-stretch', badge: { id: 'decider', name: 'Decision Maker', line: 'One program, any order of obstacles' },
  },
  {
    n: 7, id: 'm7', title: 'Debugging Detective', site: 'rescue', idea: 'Fixing is a method', minutes: 40,
    hook: 'Professional programmers spend a large part of their time finding faults. Today you do it the way they do.',
    stages: [
      { k: 'case', id: 'c1' }, { k: 'case', id: 'c9' }, { k: 'case', id: 'c12' },
      { k: 'plant', key: 'm7:plant' },
      { k: 'level', id: 'm7-two', role: 'Make' },
      reflect('Describe one bug you found: what you saw, what you guessed, what you changed and how you proved it was fixed.', 'What I saw was', 'I guessed that', 'I changed', 'I knew it was fixed when'),
    ],
    path: { class: ['case:c1', 'case:c9', 'plant', 'exit'], time: ['recall', 'case:c12'], home: ['l:m7-two', 'idea', 'world', 'reflect'] },
    badge: { id: 'detective', name: 'Detective', line: 'Closed two cases and hid a fault for somebody else' },
  },
  {
    n: 8, id: 'm8', title: 'A New Language', site: 'warehouse', idea: 'Variables and Python', minutes: 40,
    hook: 'You have been writing Python all along. You just could not see it yet.',
    stages: [
      { k: 'trace' },
      { k: 'level', id: 'm8-edit', role: 'Change' },
      { k: 'print', key: 'm8:print' },
      { k: 'level', id: 'm8-stack', role: 'Make' },
      reflect('Blocks or Python: which did you prefer today, and what is the other one better at?', 'Blocks are better for', 'Python is better for', 'The hardest part of Python was'),
    ],
    path: { class: ['trace', 'print', 'l:m8-edit', 'exit'], time: ['l:m8-stack', 'recall'], home: ['idea', 'world', 'reflect'] },
    stretch: 'm8-stretch', badge: { id: 'python', name: 'Python Pilot', line: 'Read, predicted and changed Python' },
  },
  {
    n: 9, id: 'm9', title: 'Robot Mower 3: On Its Own', site: 'garden', idea: 'Autonomy', minutes: 40,
    hook: 'No route, no map, no help. Mow the lawn and stay out of the pool.',
    stages: [
      {
        k: 'watch', key: 'm9:pattern', python: true, maxTime: 40, speed: 4, site: S.mower3, code: 'while True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(90)', ask: 'This mower turns exactly 90 at every edge. Guess the pattern, then run it and keep an eye on Mowed.',
        questions: [
          { q: 'What does "while True" do here?', options: ['Runs the lines inside it once', 'Runs the lines inside it again and again, for ever', 'Checks whether the grass is wet'], answer: 1, why: 'In blocks it is called forever. A mower has no last step, so its program has no end.' },
          { q: 'What happened to the Mowed figure?', options: ['It kept climbing', 'It got stuck at about 62%', 'It went back down'], answer: 1, why: 'It reached 62% in about 20 seconds and never got any further. Neat turns of 90 lead it round the same few lines, even if you leave it for an hour.' },
          { q: 'What would help it reach the parts it missed?', options: ['A different turn', 'A faster motor', 'A longer reverse'], answer: 0, why: 'At 90 it settles into a loop. Another turn may escape it, or may find a loop of its own. You cannot tell from the number. Next you will test some.' },
        ],
      },
      { k: 'idea' },
      { k: 'level', id: 'm9-edge', role: 'Change' },
      { k: 'level', id: 'm9-auto', role: 'Make' },
      reflect('Your mower works without you. When is it fair to call a machine "smart"?', 'My mower decides', 'It does not know', 'I would call it smart if'),
    ],
    path: { class: ['watch', 'idea', 'l:m9-auto', 'exit'], time: ['l:m9-edge', 'recall'], home: ['world', 'reflect'] },
    stretch: 'm9-stretch', badge: { id: 'autonomy', name: 'Autonomy', line: 'Mowed 80% with nobody driving' },
  },
  {
    n: 10, id: 'm10', title: 'Robots for People', site: 'warehouse', idea: 'Design for a real need', minutes: 40,
    hook: 'The best robots start with a person who has a problem, not with a cool gadget.',
    stages: [
      { k: 'meet' }, { k: 'real', key: 'm10:real' }, { k: 'plan' }, { k: 'openrun' }, { k: 'after', key: 'm10:after' },
      reflect('Who did you design for, and what did you change once you thought about what they really need?', 'We designed for', 'At first we thought', 'We changed it because'),
    ],
    path: { class: ['meet', 'real', 'plan', 'openrun', 'after', 'exit'], time: ['recall'], home: ['world', 'reflect'] }, classes: 3,
    stretch: 'm10-help', badge: { id: 'designer', name: 'Designer', line: 'Planned a robot, tested it and changed it' },
  },
  {
    n: 11, id: 'm11', title: 'Showcase', site: 'rescue', idea: 'Explain your thinking', minutes: 40,
    hook: 'Two minutes a team, one real question each. Then, if you dare, the power goes out.',
    stages: [
      { k: 'present' }, { k: 'level', id: 'm11-train', role: 'Change' }, { k: 'boss' },
      reflect('Look back at your first program. What can you do now that you could not do then?', 'In week one I', 'Now I can', 'Next I would like to'),
    ],
    path: { class: ['present', 'reflect', 'exit'], time: ['l:boss', 'l:m11-train'], home: ['recall', 'world'] },
    badge: { id: 'showcase', name: 'Showcase', line: 'Presented a robot project' },
  },
]
// Named, not numbered, so adding one never moves the saved progress of the others
const EXTRA = new Set<Stage['k']>(['recall', 'idea', 'world', 'meet', 'exit'])
const named = (s: Stage) => EXTRA.has(s.k) || !!s.key
/** Every module has a warm-up, a hands-on idea, the world outside, a quick check and a look back. Keys come from the order the
 *  course was first written in, so work saved before the lessons were shortened still counts. */
export const MODULES: Module[] = COURSE.map((m) => {
  const main = m.stages.slice(0, -1), last = m.stages[m.stages.length - 1]
  const all: Stage[] = [...(m.n ? [{ k: 'recall' } as const] : main.splice(0, 1)), ...(IDEAS[m.id] && !main.some((s) => s.k === 'idea') ? [{ k: 'idea' } as const] : []), ...main, { k: 'world' } as const, { k: 'exit' } as const, last]
  const keyed = all.map((s, i): Stage => ({ ...s, key: s.key ?? (s.k === 'level' ? `l:${s.id}` : s.k === 'case' ? `case:${s.id}` : s.k === 'boss' ? 'l:boss' : s.k === 'trace' ? `${m.id}:trace` : EXTRA.has(s.k) ? `${m.id}:${s.k}` : `${m.id}:${all.slice(0, i).filter((x) => !named(x)).length}`) }))
  const find = (q: string) => { const [k, n] = q.split('#'); return keyed.find((s) => s.key === q) ?? keyed.filter((s) => s.k === k)[n ? +n - 1 : 0] }
  const stages = (['class', 'time', 'home'] as const).flatMap((when) => m.path[when].flatMap((q) => { const s = find(q); return s ? [{ ...s, when }] : [] }))
  return { ...m, stages }
})
export const moduleById = (id: string) => MODULES.find((m) => m.id === id)
export const stageKey = (m: Module, i: number) => m.stages[i].key!
/** The steps that make a finished lesson. The rest is for those with time or at home. */
export const coreOf = (m: Module) => m.stages.filter((s) => s.when === 'class')
/** The first class step not done yet, or the finish page when there is none. */
export const nextStep = (done: Record<string, unknown>, m: Module) => { const i = m.stages.findIndex((s) => s.when === 'class' && !done[s.key!]); return i < 0 ? m.stages.length : i }
export const WHEN: Record<When, string> = { class: 'In class', time: 'If you have time', home: 'At home' }
export const STAGE_NAME: Record<Stage['k'], string> = { strip: 'Take it apart', vote: 'Talk and vote', plant: 'Plant a fault', print: 'Read it aloud', real: 'A real person', after: 'What we changed', recall: 'Warm-up', trace: 'Step through', exit: 'Quick check', idea: 'Explore', world: 'Real world', level: 'Code', predict: 'Predict', watch: 'Investigate', build: 'Build', passport: 'Passport', case: 'Case', meet: 'Interview', plan: 'Plan', openrun: 'Test', present: 'Present', boss: 'Boss', reflect: 'Reflect' }

export const PARTS = [
  { id: 'hub', name: 'Hub', job: 'Runs your program and tells every other part what to do.', ask: 'The robot needs something to run the program. Which part?' },
  { id: 'motors', name: 'Two motors', job: 'Turn electricity into movement. One for each side.', ask: 'Now it needs to be able to move. Which part turns power into movement?' },
  { id: 'wheels', name: 'Drive wheels', job: 'Grip the floor. When one side turns faster, the robot steers.', ask: 'The motors are spinning, but the robot sits still. What is missing?' },
  { id: 'caster', name: 'Back wheels', job: 'Roll freely, with no motor, so the robot stays level and can still turn.', ask: 'The back of the robot is dragging on the floor. What would hold it up?' },
  { id: 'distance', name: 'Distance sensor', job: 'Measures the gap to whatever is ahead, in centimetres.', ask: 'It has to stop before it hits a wall. Which part measures the gap?' },
  { id: 'colour', name: 'Colour sensor', job: 'Looks down and reads the colour of the floor.', ask: 'It has to stop on a blue line. Which part looks down at the floor?' },
  { id: 'bumper', name: 'Bumper', job: 'Presses in when the front touches something.', ask: 'Last one. How will it know it has touched something?' },
] as const
export type PartId = (typeof PARTS)[number]['id']

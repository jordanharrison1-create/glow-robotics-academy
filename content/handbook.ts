import type { Site } from '../engine/types.ts'
import type { TraceSet } from './traces.ts'
import * as S from './sites.ts'

// The page to open when somebody is stuck or was out that day. One idea each, in the same order every time:
// what it is, what it is like, a worked example in named steps, the mix-up nearly everyone has, when to use it.
// Every program here is run by tests/handbook.test.ts.

export type Page = {
  id: string; name: string; line: string; like: string
  /** The worked example. Each step says what its lines are for, not what they say. */
  site?: Site; steps?: [string, string][]; maxTime?: number
  /** The same job done two ways: the mix-up, and what they meant. */
  trap: { think: string; bad?: string; good?: string; badSite?: Site; why: string }
  use: string[]; avoid: string
  trace?: TraceSet
  see: string[]
}
const t = (title: string, site: Site, code: string, learn: string, python = false): TraceSet => ({ title, ask: 'Go through it one command at a time. Tap what runs next.', learn, python, rounds: [{ site, code }] })

export const HANDBOOK: Page[] = [
  {
    id: 'm0', name: 'Driving and turning', line: 'Drive changes where the robot is. Turn changes which way it faces.',
    like: 'Giving directions over the phone. The person can only go straight on, or turn on the spot, and always from where they are now.',
    site: S.trackCorner, steps: [['Get level with the mark', 'robot.drive(60)'], ['Face it', 'robot.turn(90)'], ['Close the gap', 'robot.drive(60)']],
    trap: { think: 'Right means the right of the screen', bad: 'robot.drive(60)\nrobot.turn(90)\nrobot.drive(10)', good: 'robot.drive(60)\nrobot.turn(-90)\nrobot.drive(60)', badSite: { ...S.trackCorner, id: 'handbook-facing', start: { x: 20, y: 18, h: 180 }, zones: [S.zone('mark', 72, 70, 16, 16, { colour: 'yellow', role: 'goal', label: 'Mark' })] }, why: 'The robot starts at the top, facing you. Left and right belong to the robot. When it faces you, its right is on your left. If you are unsure, stand up, face the way it faces and turn.' },
    use: ['You know the exact distance', 'Nothing in the site moves'], avoid: 'when something could be in a different place next time. Use a sensor.', see: ['m2', 'm5'],
  },
  {
    id: 'm1', name: 'Hub, motors and sensors', line: 'Sensors tell the hub what is there. The hub runs your program. Motors do what it says.',
    like: 'Catching a ball. Your eyes see it, your brain works out where it will be, your hand moves. Take away any one and you drop it.',
    site: S.trackCheck, steps: [['Act: start moving', 'robot.forward()'], ['Sense: watch the floor', 'while robot.colour() != "blue":\n    pass'], ['Think, then act: that is blue, so stop', 'robot.stop()\nrobot.light("green")']],
    trap: { think: 'The robot will stop by itself when it senses something', bad: 'robot.forward()\nrobot.wait(5)', good: 'robot.forward()\nwhile robot.distance() >= 12:\n    pass\nrobot.stop()', why: 'The sensor was reading the whole time in both. Only the second program did anything about it.' },
    use: ['Colour: a line or a patch on the floor', 'Distance: a gap ahead', 'Bumper: something already touched'], avoid: 'trusting one sensor for something that matters. Check a second way.', see: ['m5'],
  },
  {
    id: 'm2', name: 'Order', line: 'Commands run one at a time, from the top. Each starts where the last one finished.',
    like: 'A recipe. Ice the cake and then bake it, and every step was right but the cake was not.',
    site: { ...S.trackOrders }, steps: [['Up to the row', 'robot.drive(20)'], ['Face along it', 'robot.turn(90)'], ['Along to the square', 'robot.drive(45)']],
    trap: { think: 'The same commands in any order do the same job', bad: 'robot.turn(90)\nrobot.drive(20)\nrobot.drive(45)', good: 'robot.drive(20)\nrobot.turn(90)\nrobot.drive(45)', why: 'Move the turn and every drive below it points somewhere new.' },
    use: ['Read your program aloud, top to bottom, while your finger follows the robot'], avoid: 'changing numbers before you have checked the order.', see: ['m0', 'm3'],
  },
  {
    id: 'm3', name: 'Loops', line: 'A loop runs the commands inside it again and again, a set number of times.',
    like: 'A chorus. You write it once and mark where it repeats. You don\'t print it four times.',
    site: S.mower1, steps: [['Say how many rounds', 'for i in range(4):'], ['One side of the square', '    robot.drive(70)'], ['Get ready for the next side', '    robot.turn(90)']],
    trap: { think: 'Anything under the repeat is in the repeat', bad: 'for i in range(4):\n    robot.drive(15)\nrobot.turn(90)', good: 'for i in range(4):\n    robot.drive(70)\n    robot.turn(90)', why: 'Only what is set in belongs to the loop. In the first one the turn waits until all the driving is over, so there are no corners.' },
    use: ['The same steps come up more than once', 'You can say "do this so many times"'], avoid: 'when each round is a little different, unless a variable changes with it.', trace: t('A loop and what comes after it', S.trackOpen, 'robot.drive(10)\nfor i in range(3):\n    robot.drive(20)\n    robot.beep()\nrobot.turn(90)', 'The first command runs once, the two inside run three times each, and the turn runs once.'), see: ['m2', 'm8'],
  },
  {
    id: 'm4', name: 'Your own blocks', line: 'Give a few commands a name. From then on the name does all of them.',
    like: 'A set piece in a match. The team learned it once. Now the captain calls one word and everybody knows what to do.',
    site: S.mower1, steps: [['Teach it the word', 'def corner():\n    robot.beep()\n    robot.turn(90)'], ['Use it at each corner', 'robot.drive(70)\ncorner()\nrobot.drive(70)\ncorner()\nrobot.drive(70)']],
    trap: { think: 'Making the block makes it happen', bad: 'def corner():\n    robot.beep()\n    robot.turn(90)\n\nrobot.drive(40)\nrobot.drive(40)', good: 'def corner():\n    robot.beep()\n    robot.turn(90)\n\nrobot.drive(40)\ncorner()\nrobot.drive(40)', why: 'The first program describes a corner and never asks for one. Call it by name wherever you want it.' },
    use: ['The same few commands turn up in different places', 'A part of the program does one clear job'], avoid: 'names like thing1. Say what it does: beep_and_turn.', see: ['m3'],
  },
  {
    id: 'm5', name: 'Sensors in a program', line: 'Start moving, wait for the reading you want, then stop.',
    like: 'Filling a glass. You don\'t count the seconds. You watch the level and turn off the tap.',
    site: S.whStop(40), steps: [['Set off, with no distance', 'robot.forward()'], ['Keep going while there is room', 'while robot.distance() >= 12:\n    pass'], ['Now act on it', 'robot.stop()']],
    trap: { think: 'Measure it once and use that number', bad: 'robot.drive(74)', good: 'robot.forward()\nwhile robot.distance() >= 12:\n    pass\nrobot.stop()', badSite: S.whStop(64), why: 'The crate was moved closer. The first program still drives the old distance. The second one stops at the same gap, wherever the crate is.' },
    use: ['Things move between runs', 'Wheels slip and distances drift'], avoid: 'a cut-off of 0. By then it has already hit.', trace: t('What the reading is for', S.whStop(40), 'robot.forward()\nwhile robot.distance() >= 12:\n    pass\nrobot.stop()\nif robot.distance() < 20:\n    robot.light("red")\nelse:\n    robot.light("green")', 'It waits at the while until the reading drops, then stops, then makes one decision.'), see: ['m1', 'm6'],
  },
  {
    id: 'm6', name: 'Decisions', line: 'An if asks a question with a yes or no answer. One side runs. The other is skipped.',
    like: 'A fork in a path. You can only walk down one side, and both sides meet again further on.',
    site: S.junction('left', 'handbook-if'), steps: [['Get to the junction and look left', 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)'], ['Blocked? Turn round', 'if robot.distance() < 40:\n    robot.turn(180)'], ['Whichever way it faces now is clear', 'robot.drive(58)']],
    trap: { think: 'Put the last step inside the if, because it comes after it', bad: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < 40:\n    robot.turn(180)\n    robot.drive(58)', good: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < 40:\n    robot.turn(180)\nrobot.drive(58)', badSite: S.junction('right', 'handbook-if-2'), why: 'Inside the if, the drive only happens when the way is blocked. Both cases need it, so it goes below.' },
    use: ['The right thing to do depends on what the robot finds'], avoid: 'an if on its own when the answer keeps changing. It checks once. Put it in a loop.', see: ['m5', 'm9'],
  },
  {
    id: 'm7', name: 'Finding a fault', line: 'See it, find where it starts, guess why, change one thing, test again.',
    like: 'A light that won\'t come on. You try the switch, then the bulb, then the fuse, one at a time, so you know which one it was.',
    site: S.mower1, steps: [['Four equal sides. These were fine', 'for i in range(4):\n    robot.drive(70)'], ['The first corner was off, so look here. It said 80', '    robot.turn(90)']],
    trap: { think: 'Start with the last command, because that is where it stopped', bad: 'robot.drive(70)\nrobot.turn(80)\nrobot.drive(70)\nrobot.turn(90)\nrobot.drive(70)', good: 'robot.drive(70)\nrobot.turn(90)\nrobot.drive(70)\nrobot.turn(90)\nrobot.drive(70)', why: 'It finished in the wrong place, but it went wrong at the first corner. Rewind to the first moment that is not what you meant.' },
    use: ['Rewind: drag back to the first wrong moment', 'Step: run one block at a time', 'Say what you expected before you look'], avoid: 'changing three things at once. You won\'t know which one worked.', see: ['m2'],
  },
  {
    id: 'm8', name: 'Variables', line: 'A variable is a name for one number that can change while the program runs.',
    like: 'A scoreboard. There is one number on it. When it changes, the old one is gone, but the word "score" still means whatever is showing.',
    site: S.mowerCentre, steps: [['Set the first side', 'side = 10'], ['Go round, using the name', 'for i in range(8):\n    robot.drive(side)\n    robot.turn(90)'], ['Make the next side longer', '    side += 6']],
    trap: { think: '= and += do the same thing', bad: 'side = 10\nfor i in range(8):\n    robot.drive(side)\n    robot.turn(90)\n    side = 6', good: 'side = 10\nfor i in range(8):\n    robot.drive(side)\n    robot.turn(90)\n    side += 6', why: '= throws the old number away. += adds to it. With = the side is 6 for ever after the first round.' },
    use: ['The same number is used in several places', 'A number grows, shrinks or counts'], avoid: 'names like x when side says more.', trace: t('Two names at once', S.trackOpen, 'side = 10\nturns = 0\nfor i in range(3):\n    robot.drive(side)\n    side += 10\n    turns += 1\nrobot.show(turns)', 'Each name keeps its own number. Changing one leaves the other alone.', true), see: ['m3', 'm9'],
  },
  {
    id: 'm9', name: 'Robots that run themselves', line: 'Give it a rule and a sensor in place of a route. It keeps going for ever.',
    like: 'A river finding the sea. Nobody drew it a map. It follows one rule at every point: go downhill.',
    site: S.mower3, maxTime: 60, steps: [['Bring in random numbers', 'from random import randint'], ['Never stop doing this', 'while True:'], ['Drive until the grass ends', '    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()'], ['Back up, then face somewhere new', '    robot.drive(-5)\n    robot.turn(randint(95, 160))']],
    trap: { think: 'A neat rule works better than a random one', bad: 'while True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(90)', good: 'from random import randint\nwhile True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(randint(95, 160))', why: 'Turns of exactly 90 lead back onto the same lines. A turn it can\'t repeat is never stuck in one loop for long. Another fixed angle might work on this lawn, but its neighbours may not, so you would have to test it.' },
    use: ['The place is different every time', 'Nobody will be there to steer'], avoid: 'leaving out the way to stop. Somebody always needs an off switch.', see: ['m5', 'm6'],
  },
  {
    id: 'm10', name: 'Designing for a person', line: 'Name a person, name what they need, and say how you will know it worked. Then pick the robot.',
    like: 'Buying a present. "Something nice" is hard. "Something for a runner whose hands get cold" is easy.',
    trap: { think: 'Start with the best robot and find it something to do', why: 'A humanoid can do almost anything, slowly and at great cost. Most needs are met by something with wheels. Let the need choose.' },
    use: ['Ask about the last time it happened, not what they want', 'Watch before you suggest'], avoid: '"everyone" as your user. Pick one person you can picture.', see: ['m11'],
  },
  {
    id: 'm11', name: 'Programs that work anywhere', line: 'Use only what is true in every place, and the program will work in places you have never seen.',
    like: 'Finding the way out of a strange building. You don\'t need its map. You follow the exit signs, and that works in all of them.',
    site: S.rescueMaze, maxTime: 90, steps: [['Until you are out', 'while not robot.at("exit"):'], ['Go as far as you can', '    robot.forward()\n    while not (robot.distance() < 10 or robot.at("exit")):\n        pass\n    robot.stop()'], ['Look right. If that is blocked, it must be left', '    if not robot.at("exit"):\n        robot.turn(90)\n        if robot.distance() < 20:\n            robot.turn(180)']],
    trap: { think: 'It passed, so it works', bad: 'robot.drive(72)\nrobot.turn(90)\nrobot.drive(72)\nrobot.turn(90)\nrobot.drive(36)\nrobot.turn(-90)\nrobot.drive(72)', good: 'while not robot.at("exit"):\n    robot.forward()\n    while not (robot.distance() < 10 or robot.at("exit")):\n        pass\n    robot.stop()\n    if not robot.at("exit"):\n        robot.turn(90)\n        if robot.distance() < 20:\n            robot.turn(180)', badSite: S.rescueMaze2, why: 'The first program gets out of one building perfectly. This is a different one. It holds the answer to a question nobody is asking any more.' },
    use: ['You can\'t see the place first', 'Somebody else will use it somewhere new'], avoid: 'numbers that came from measuring one site. And ask whether a wall is the only thing that should stop it.', see: ['m5', 'm6', 'm9'],
  },
]
export const pageFor = (id: string) => HANDBOOK.find((p) => p.id === id)
export const codeOf = (p: Page) => (p.steps ?? []).map((s) => s[1]).join('\n')

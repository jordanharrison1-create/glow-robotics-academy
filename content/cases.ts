import type { Site } from '../engine/types.ts'
import type { Goal } from '../engine/judge.ts'
import * as F from './fleet-sites.ts'
import * as S from './sites.ts'

// Broken programs, handled the way an engineer would: watch it, read the data, find the line,
// change one thing, prove the fix.

export type Case = Goal & {
  id: string
  no: string
  title: string
  site: Site
  report: string
  code: string
  graph: 'distance' | 'heading' | 'speed' | 'height'
  /** Dashed line on the graph, if a number in the code matters. */
  mark?: number
  /** Python line number, counting from 1, where the fault is. */
  line: number
  /** A fault that only shows up on some days. The run can be looked at on each one, and the fix has to work on all of them. */
  days?: { name: string; site: Site }[]
  /** What was asked for, when the wording of the request is part of the trouble. */
  asked?: string
  causes: { label: string; reply: string }[]
  cause: number
  fix: string
  explain: string
}
const c = (o: Case) => o

export const CASES: Case[] = [
  c({
    id: 'c1', no: '01', title: 'It hit the crate. Why?', site: S.whStop(60), graph: 'distance', mark: 2,
    report: 'Night shift says the robot was meant to stop short of the crate. It did not.',
    code: 'robot.speed(45)\nrobot.forward()\nwhile robot.distance() >= 2:\n    pass\nrobot.stop()\nrobot.light("red")', line: 3,
    causes: [
      { label: 'Stopping distance', reply: 'Yes. At 45 cm a second the robot needs a few centimetres to brake. It only started braking at 2.' },
      { label: 'The light', reply: 'The light comes on after the robot has stopped, so it cannot cause the bump.' },
      { label: 'It never stops', reply: 'Look at the end of the graph. It did stop, just too late.' },
    ],
    cause: 0, fix: 'robot.speed(45)\nrobot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()\nrobot.light("red")',
    explain: 'The robot reacted too late. Anything that moves needs room to stop, and the faster it goes, the more room it needs.', checks: [{ k: 'gap', min: 4, max: 25 }, { k: 'nobump' }],
  }),
  c({
    id: 'c2', no: '02', title: 'The square that never closes', site: S.mower1, graph: 'heading', mark: 90,
    report: 'The mower should finish where it started. It wanders off the lawn instead.',
    code: 'for i in range(4):\n    robot.drive(60)\n    robot.turn(80)', line: 3,
    causes: [
      { label: 'Too few sides', reply: 'It repeats four times, and a square has four sides. That part is right.' },
      { label: 'Turn angle', reply: 'Yes. Read the first step on the graph: it turns 80 degrees, not 90. The error adds up at every corner.' },
      { label: 'Drive distance', reply: 'All four sides are the same length, so the shape could still close.' },
    ],
    cause: 1, fix: 'for i in range(4):\n    robot.drive(60)\n    robot.turn(90)',
    explain: 'Ten degrees looks small, but the loop repeats it four times. Small errors grow inside loops.', checks: [{ k: 'home', within: 5 }],
  }),
  c({
    id: 'c3', no: '03', title: 'Stuck at the door', site: S.junction('left'), graph: 'distance', mark: 40,
    report: 'The rescue robot reaches the junction, looks left at a pile of rubble, and drives straight into it.',
    code: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() > 40:\n    robot.turn(180)\nrobot.drive(58)', line: 6,
    causes: [
      { label: 'It stops too late', reply: 'It stops cleanly before the first wall. Look at what happens after the turn.' },
      { label: 'The sensor is broken', reply: 'The reading was right: about 22 cm. The robot measured it and then made the wrong choice.' },
      { label: 'The decision is backwards', reply: 'Yes. It turns round when the way is clear, and carries on when it is blocked.' },
    ],
    cause: 2, fix: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < 40:\n    robot.turn(180)\nrobot.drive(58)',
    explain: 'One character, the wrong way round. When a robot does the exact opposite of what you want, check your less than and greater than signs.', checks: [{ k: 'end', zone: 'survivor' }],
  }),
  c({
    id: 'c4', no: '04', title: 'The silent scanner', site: S.whLine(80), graph: 'distance', maxTime: 20,
    report: 'It should stop on the blue line and beep. It drives over the line and keeps going.',
    code: 'robot.forward()\nwhile robot.colour() != "red":\n    pass\nrobot.stop()\nrobot.beep()', line: 2,
    causes: [
      { label: 'Wrong colour', reply: 'Yes. It is waiting for red, and there is no red on this floor, so the wait never ends.' },
      { label: 'Too fast', reply: 'The sensor checks 50 times a second. At this speed it cannot miss a 5 cm line.' },
      { label: 'The beep is broken', reply: 'The program never got as far as the beep.' },
    ],
    cause: 0, fix: 'robot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.stop()\nrobot.beep()',
    explain: 'If a program gets stuck, look at what it is waiting for, and ask whether that can ever happen.', checks: [{ k: 'end', zone: 'scan area' }, { k: 'did', what: 'beep', zone: 'blue line' }],
  }),
  c({
    id: 'c5', no: '05', title: 'One corner short', site: S.mower1, graph: 'heading', mark: 90,
    report: 'The mower does three sides of the lawn and stops, every single time.',
    code: 'for i in range(3):\n    robot.drive(70)\n    robot.turn(90)\nrobot.light("green")', line: 1,
    causes: [
      { label: 'Turn angle', reply: 'Each step on the graph is exactly 90. The turns are fine.' },
      { label: 'Number of repeats', reply: 'Yes. Count the steps on the graph: three. A square needs four.' },
      { label: 'The light', reply: 'The light shows that the program finished. It is a clue, not the cause.' },
    ],
    cause: 1, fix: 'for i in range(4):\n    robot.drive(70)\n    robot.turn(90)\nrobot.light("green")',
    explain: 'Off by one: the most common loop bug there is. Always count what happens on the last time round.', checks: [{ k: 'home', within: 5 }, { k: 'visit', zones: ['corner 1', 'corner 2', 'corner 3'] }],
  }),
  c({
    id: 'c6', no: '06', title: 'Wet wheels', site: { ...S.mower3, id: 'mower-west', start: { x: 80, y: 32, h: 270 } }, graph: 'distance', maxTime: 60,
    report: 'The mower ended up in the pool on its first evening out. The distance sensor never saw it coming.',
    code: 'for i in range(6):\n    robot.forward()\n    while robot.distance() >= 20:\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(120)', line: 3,
    causes: [
      { label: 'Wrong sensor', reply: 'Yes. A pool is flat, so the distance sensor looks straight over it. The colour sensor looks down.' },
      { label: 'Turn angle', reply: 'It never got as far as a turn. Look at which line was running.' },
      { label: 'It reverses too far', reply: 'It never reversed. The run ended first.' },
    ],
    cause: 0, fix: 'for i in range(6):\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(120)',
    explain: 'The code did what it said. It asked the wrong sensor. Choose the sensor that can actually notice the problem.', checks: [{ k: 'cover', min: 15 }],
  }),
  c({
    id: 'c7', no: '07', title: 'The delivery that drifts', site: S.whDeliver, graph: 'speed',
    report: 'The parcel should go to the pick-up point, then to bay 2. It never gets back across the aisle.',
    code: 'side = 62\nrobot.drive(48)\nrobot.turn(90)\nrobot.drive(side)\nside = 0\nrobot.drive(-side - 82)', line: 5,
    causes: [
      { label: 'The first drive', reply: 'It reaches the pick-up point perfectly, so the first drives are fine.' },
      { label: 'A changed variable', reply: 'Yes. Line 5 wipes the stored distance just before it is needed.' },
      { label: 'Reversing is not allowed', reply: 'It did reverse. Check how far.' },
    ],
    cause: 1, fix: 'side = 62\nrobot.drive(48)\nrobot.turn(90)\nrobot.drive(side)\nrobot.drive(-side - 82)',
    explain: 'A variable holds the last thing you put in it. When a number looks wrong, trace every line that changes it.', checks: [{ k: 'visit', zones: ['pickup', 'bay 2'] }, { k: 'end', zone: 'bay 2' }],
  }),
  c({
    id: 'c8', no: '08', title: 'Round and round', site: S.rescueMaze, graph: 'heading', maxTime: 60, early: true,
    report: 'The robot finds the first corner, then spends the rest of its battery bumping about in the corridor.',
    code: 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)\n    if robot.distance() < 20:\n        robot.turn(90)', line: 8,
    causes: [
      { label: 'It stops too close', reply: 'It stops in the middle of each square, which is right.' },
      { label: 'The loop ends early', reply: 'The loop never ends. That is why the battery ran out.' },
      { label: 'The second turn', reply: 'Yes. After looking right, turning 90 more points it back the way it came. It needs 180 to look left.' },
    ],
    cause: 2, fix: 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)\n    if robot.distance() < 20:\n        robot.turn(180)',
    explain: 'Turns add up. Stand up, act it out, and count which way you are facing.', checks: [{ k: 'end', zone: 'exit' }],
  }),
  c({
    id: 'c9', no: '09', title: 'Clipped the hedge', site: F.windFirst, graph: 'height', mark: 22,
    report: 'The drone takes off without trouble. Half way to the landing pad there are leaves everywhere.',
    code: 'robot.up(18)\nrobot.drive(74)\nrobot.turn(90)\nrobot.drive(72)\nrobot.down(40)', line: 1,
    causes: [
      { label: 'It flew too far', reply: 'The distance is right. It would have reached the pad if nothing had been in the way.' },
      { label: 'It was too low', reply: 'Yes. The graph levels off at 18 cm and the dashed line is the top of the hedge, 22 cm up.' },
      { label: 'It turned too late', reply: 'It never got as far as the turn. The hedge came first.' },
    ],
    cause: 1, fix: 'robot.up(40)\nrobot.drive(74)\nrobot.turn(90)\nrobot.drive(72)\nrobot.down(40)',
    explain: 'A fault can start long before anything goes wrong. The first block set the height, and the crash came later.', checks: [{ k: 'end', zone: 'landing pad' }, { k: 'did', what: 'land', zone: 'landing pad' }],
  }),
  c({
    id: 'c10', no: '10', title: 'The step it could not see', site: F.plantLane(['step']), graph: 'distance', mark: 10,
    report: 'The robot dog walks up to a small step, crouches in front of it and pushes.',
    code: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nif robot.height_ahead() < 10:\n    robot.stance("climb")\nelse:\n    robot.stance("crouch")\nrobot.drive(34)\nrobot.stance("walk")\nrobot.drive(14)', line: 5,
    causes: [
      { label: 'It stopped too early', reply: 'Ten centimetres is enough room to lift a foot. Look at what it chose to do next.' },
      { label: 'The number in the decision', reply: 'Yes. The step is 14 cm high. 14 is not less than 10, so the dog took it for a pipe and crouched.' },
      { label: 'It cannot climb', reply: 'It can climb steps up to 22 cm. It was never told to.' },
    ],
    cause: 1, fix: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nif robot.height_ahead() < 20:\n    robot.stance("climb")\nelse:\n    robot.stance("crouch")\nrobot.drive(34)\nrobot.stance("walk")\nrobot.drive(14)',
    explain: 'The sensor told the truth and the program was logical. The number in the middle was wrong. Pick a threshold between the two things you want to tell apart: a 14 cm step and a 30 cm pipe.', checks: [{ k: 'end', zone: 'control room' }, { k: 'nobump' }],
  }),
  c({
    id: 'c11', no: '11', title: 'The box it missed', site: F.armStack(3), graph: 'height', maxTime: 60,
    report: 'The factory arm stacks two boxes and then closes its gripper on thin air.',
    code: 'pick = 21\nplace = 37\nrobot.turn(-90)\nfor i in range(3):\n    robot.down(pick)\n    robot.grab()\n    robot.up(pick)\n    robot.turn(180)\n    robot.down(place)\n    robot.release()\n    robot.up(place)\n    robot.turn(-180)\n    pick += 5\n    place -= 8', line: 13,
    causes: [
      { label: 'The gripper is worn out', reply: 'It gripped the first box perfectly. A worn gripper would fail at random.' },
      { label: 'It does not go down far enough', reply: 'Yes. Each box is 8 cm tall, so the pile drops by 8 every time. The arm only goes 5 cm lower, and the gap grows with every trip.' },
      { label: 'The pile was too tall', reply: 'The pile gets shorter each time. Compare the dips on the graph.' },
    ],
    cause: 1, fix: 'pick = 21\nplace = 37\nrobot.turn(-90)\nfor i in range(3):\n    robot.down(pick)\n    robot.grab()\n    robot.up(pick)\n    robot.turn(180)\n    robot.down(place)\n    robot.release()\n    robot.up(place)\n    robot.turn(-180)\n    pick += 8\n    place -= 8',
    explain: 'A small error in a variable builds up each time round the loop. If something works once and fails later, look at what changes between trips.', checks: [{ k: 'placed', zone: 'pallet', n: 3 }],
  }),
  c({
    id: 'c12', no: '12', title: 'The wrong medicine', site: F.homeMeds(['blue', 'green', 'red']), graph: 'distance', maxTime: 60,
    report: 'The person in the armchair needs the red box. The helper brings the blue one, straight away and without hesitating.',
    code: 'while robot.colour() == "red":\n    robot.turn(90)\n    robot.drive(36)\n    robot.turn(-90)\nrobot.grab()\nrobot.turn(180)\nrobot.drive(46)\nrobot.release()', line: 1,
    causes: [
      { label: 'It cannot see red', reply: 'It reads the first box as blue, which is right. Think about what the loop does with that.' },
      { label: 'It walks too far', reply: 'It never walked along the counter at all.' },
      { label: 'The test is back to front', reply: 'Yes. It keeps looking while the box is red. The first box is blue, so it stops looking at once and picks that one up.' },
    ],
    cause: 2, fix: 'while robot.colour() != "red":\n    robot.turn(90)\n    robot.drive(36)\n    robot.turn(-90)\nrobot.grab()\nrobot.turn(180)\nrobot.drive(46)\nrobot.release()',
    explain: 'One symbol changed who got which medicine. That is why software for care is tested on the cases that must never go wrong, by people who did not write it.', checks: [{ k: 'placed', zone: 'armchair', colour: 'red' }],
  }),
  c({
    id: 'c13', no: '13', title: 'It looked, then went anyway', site: F.streetCross(94, 3), graph: 'distance', mark: 15,
    report: 'The delivery robot stops at the yellow line, checks the road and rolls straight at someone crossing.',
    code: 'robot.forward()\nwhile robot.colour() != "yellow":\n    pass\nrobot.stop()\nwhile robot.distance() <= 15:\n    pass\nrobot.drive(80)', line: 5,
    causes: [
      { label: 'It missed the line', reply: 'It stopped at the line. Look at the reading at that moment.' },
      { label: 'The sensor did not see them', reply: 'It did. The reading drops as soon as someone is in front.' },
      { label: 'It only waits for very close things', reply: 'Yes. The person was further away than 15 cm, so the robot decided the road was clear.' },
    ],
    cause: 2, fix: 'robot.forward()\nwhile robot.colour() != "yellow":\n    pass\nrobot.stop()\nwhile robot.distance() <= 60:\n    pass\nrobot.drive(80)',
    explain: 'Seeing something and reacting to it are two different jobs. A safe distance has to cover everything you are about to drive through.', checks: [{ k: 'end', zone: 'front door' }, { k: 'nobump' }],
  }),
  c({
    id: 'c14', no: '14', title: 'Stripes on the floor', site: F.homeClean, graph: 'heading', maxTime: 90,
    report: 'The cleaner says it has finished. The floor has dusty stripes all the way across.',
    code: 'gap = 27\nfor i in range(3):\n    robot.drive(80)\n    robot.turn(90)\n    robot.drive(gap)\n    robot.turn(90)\n    robot.drive(80)\n    robot.turn(-90)\n    robot.drive(gap)\n    robot.turn(-90)', line: 1,
    causes: [
      { label: 'The rows are too far apart', reply: 'Yes. The brush is 14 cm wide. Moving over 27 cm leaves a strip that nothing touches.' },
      { label: 'It turns the wrong way', reply: 'Right, right, left, left is the correct pattern for going up and down.' },
      { label: 'Not enough rows', reply: 'It ran out of room, not rows. Look at the spaces between them.' },
    ],
    cause: 0, fix: 'gap = 13\nfor i in range(3):\n    robot.drive(80)\n    robot.turn(90)\n    robot.drive(gap)\n    robot.turn(90)\n    robot.drive(80)\n    robot.turn(-90)\n    robot.drive(gap)\n    robot.turn(-90)',
    explain: 'Both sideways moves use the same variable, so one change fixed them both. That is the reason to give a number a name.', checks: [{ k: 'cover', min: 70, verb: 'Clean' }],
  }),
  c({
    id: 'c15', no: '15', title: 'It works most mornings', site: S.whStop(92), graph: 'distance', mark: 15,
    days: [['Monday', 56], ['Tuesday', 44], ['Wednesday', 92], ['Thursday', 60], ['Friday', 48]].map(([name, y]) => ({ name: String(name), site: S.whStop(+y) })),
    report: 'Four mornings out of five the robot stops in front of the crate. On the other one it hits it. Nobody has touched the program.',
    code: 'robot.speed(30)\nrobot.drive(50)\nrobot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()', line: 2,
    causes: [
      { label: 'The sensor fails now and then', reply: 'Look at the graph for Wednesday. The reading falls smoothly all the way in, so the sensor saw the crate. Was anything using the reading at that moment?' },
      { label: 'It starts with a blind drive', reply: 'Yes. For the first 50 cm the program never looks. That is fine until the morning somebody leaves the crate closer.' },
      { label: 'It is going too fast', reply: 'The speed is the same on the four good mornings. Compare what was different on the bad one.' },
    ],
    cause: 1, fix: 'robot.speed(30)\nrobot.drive(10)\nrobot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()',
    explain: 'A fault that comes and goes is still caused by something. Find what is different on the bad day, then test the fix on every day, not only the one that failed.', checks: [{ k: 'gap', min: 4, max: 25 }, { k: 'nobump' }],
  }),
  c({
    id: 'c16', no: '16', title: 'It stops for nothing', site: { ...S.whStop(40), id: 'wh-dirt', dirt: { every: 1.4, lasts: 0.08, reads: 7 } }, graph: 'distance', mark: 15, maxTime: 30,
    report: 'The robot stops in the middle of an empty aisle, says it has found the crate and waits. The lens on its distance sensor has a scratch, and the new part is two weeks away.',
    code: 'seen = 0\nrobot.forward()\nwhile seen < 1:\n    if robot.distance() < 15:\n        seen += 1\n    else:\n        seen = 0\n    robot.wait(0.1)\nrobot.stop()\nrobot.beep()', line: 3,
    causes: [
      { label: 'It believes a single reading', reply: 'Yes. The scratch gives one false reading for a moment. The program needs only one low number to be sure, so one bad number fools it.' },
      { label: 'The cut-off is too high', reply: 'The false reading is 7. A cut-off low enough to ignore that would let the robot hit the real crate.' },
      { label: 'There is something in the aisle', reply: 'Watch the run again. The aisle is empty, and the number jumps down and straight back up. Real things do not appear and vanish.' },
    ],
    cause: 0, fix: 'seen = 0\nrobot.forward()\nwhile seen < 3:\n    if robot.distance() < 15:\n        seen += 1\n    else:\n        seen = 0\n    robot.wait(0.1)\nrobot.stop()\nrobot.beep()',
    explain: 'Real sensors lie now and then. Asking for the same answer several times in a row is a common way to stay safe with a part you can\'t replace yet. It costs a little time, so the robot stops a little later.', checks: [{ k: 'gap', min: 2, max: 25 }, { k: 'nobump' }],
  }),
  c({
    id: 'c17', no: '17', title: 'It did exactly what they asked', site: S.whScan, graph: 'distance', maxTime: 20,
    asked: '"Get it to drive up to the blue line and stop there so the parcel can be scanned. The scanner reads the space just past the line."',
    report: 'The customer says the robot is broken. The programmer says it does what the message says. They are both looking at the same run.',
    code: 'robot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.stop()\nrobot.drive(1)\nrobot.beep()', line: 5,
    causes: [
      { label: 'The program does not follow the message', reply: 'Read the first sentence again. Up to the blue line, then stop. That is what it does.' },
      { label: 'The message says two different things', reply: 'Yes. The first sentence says stop at the line. The second says the scanner reads past it. The programmer built the first and nobody asked about the second.' },
      { label: 'The colour sensor is slow', reply: 'It stops within a couple of centimetres of the line. That is as good as this robot gets.' },
    ],
    cause: 1, fix: 'robot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.stop()\nrobot.drive(16)\nrobot.beep()',
    explain: 'Nothing was wrong with the code. Plenty of real faults start in the request. One question, "where exactly should the robot be when it stops?", would have saved a day.', checks: [{ k: 'end', zone: 'scan spot' }, { k: 'did', what: 'beep' }],
  }),
]

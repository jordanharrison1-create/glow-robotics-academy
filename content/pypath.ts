import type { Level } from './levels.ts'
import * as S from './sites.ts'

// The Python path: twelve short steps from the first typed command to a program that finds its own
// way out. Some steps give the lines in the wrong order, so nobody has to type on a phone.
// Tested in the same way as every other challenge.

export type PyStep = { level: Level; idea: string; tell: string; show: string }
type J = Omit<Level, 'module' | 'blocks' | 'python'> & Pick<PyStep, 'idea' | 'tell' | 'show'>
const step = ({ idea, tell, show, ...l }: J): PyStep => ({ idea, tell, show, level: { module: 8, blocks: [], python: true, ...l } })

const JUNCTION = 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < 40:\n    robot.turn(180)\nrobot.drive(58)'
const MAZE = 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)\n    if robot.distance() < 20:\n        robot.turn(180)'
const FOR = 'for i in range(3):\n    robot.drive(20)\n    robot.turn(90)\n    robot.drive(20)\n    robot.turn(-90)'
const STRIPES = 'for i in range(7):\n    robot.drive(78)\n    if i % 2 == 0:\n        robot.turn(90)\n        robot.drive(12)\n        robot.turn(90)\n    else:\n        robot.turn(-90)\n        robot.drive(12)\n        robot.turn(-90)'
const stairs = (n: number) => `step = ${n}\nrobot.drive(step)\nrobot.turn(90)\nrobot.drive(step)\nrobot.turn(-90)\nrobot.drive(step)\nrobot.turn(90)\nrobot.drive(step)\nrobot.turn(-90)\nrobot.drive(step)\nrobot.turn(90)\nrobot.drive(step)`
const leg = (body: string, a = 70, b = 60, c = 40) => `def leg(cm):\n    robot.drive(${body})\n    robot.turn(90)\n\nleg(${a})\nleg(${b})\nleg(${c})`

export const PY_PATH: PyStep[] = [
  step({
    id: 'p-call', title: 'Commands', idea: 'Commands and brackets', sites: [S.trackCorner], arrange: ['robot.turn(-90)'],
    tell: 'A command starts with robot, then a dot, then what to do. The number in the brackets says how much. A minus number turns left.', show: 'robot.turn(90)',
    brief: 'Put the lines in order so the robot stops on the mark. One line is not needed.',
    checks: [{ k: 'end', zone: 'mark' }], stars: [{ k: 'maxBlocks', n: 3 }, { k: 'maxTime', s: 9 }],
    hints: ['Python runs the top line first, then the next.', 'Which way is the mark once the robot has driven up?', 'Drive 60, turn 90, drive 60.'],
    model: 'robot.drive(60)\nrobot.turn(90)\nrobot.drive(60)', wrong: ['robot.drive(60)\nrobot.turn(-90)\nrobot.drive(60)', 'robot.drive(60)\nrobot.drive(60)\nrobot.turn(90)', 'robot.turn(90)\nrobot.drive(60)\nrobot.drive(60)'],
  }),
  step({
    id: 'p-var', title: 'Give a number a name', idea: 'Variables', sites: [S.trackStairs], start: stairs(15).split('\n').slice(0, -1).join('\n'),
    tell: 'A variable is a name for a value. Use the name as often as you like, and change the value in one place.', show: 'step = 15\nrobot.drive(step)',
    brief: 'The robot falls short of every step, and the last line is missing. Write it, then change one number to fix all six drives.',
    checks: [{ k: 'visit', zones: ['step 1', 'step 2', 'step 3'] }, { k: 'end', zone: 'step 3' }, { k: 'uses', what: 'var' }], stars: [{ k: 'maxBlocks', n: 12 }, { k: 'maxTime', s: 20 }],
    hints: ['Where is the value of step set?', 'The dots are two grid squares apart. Each square is 10 cm.', 'The last line is robot.drive(step), and line 1 should be step = 20.'],
    model: stairs(20), wrong: [stairs(10), stairs(30), 'robot.drive(20)\nrobot.turn(90)\nrobot.drive(20)'],
  }),
  step({
    id: 'p-for', title: 'Count with for', idea: 'for loops', sites: [S.trackStairs], start: 'for i in range(3):\n    robot.drive(20)',
    tell: 'The line ends with a colon. Every line with four spaces under it belongs to the loop and runs again.', show: 'for i in range(3):\n    robot.beep()',
    brief: 'Same stairs, far fewer lines. The loop has its first move. Write the three lines that finish one step.',
    checks: [{ k: 'visit', zones: ['step 1', 'step 2', 'step 3'] }, { k: 'end', zone: 'step 3' }], stars: [{ k: 'uses', what: 'repeat' }, { k: 'maxBlocks', n: 5 }],
    hints: ['How many steps are there on the track?', 'One time round the loop climbs one step: up, turn, across, turn back.', 'Start with for i in range(3):, then drive, turn 90, drive, turn -90.'],
    model: FOR, wrong: [FOR.replace('3', '2'), 'for i in range(3):\n    robot.drive(20)\n    robot.turn(90)', 'for i in range(3):\n    robot.drive(20)\n    robot.turn(-90)\n    robot.drive(20)\n    robot.turn(90)'],
  }),
  step({
    id: 'p-i', title: 'No robot in this one', idea: 'Adding up with i', sites: [S.trackOpen], start: 'total = 0\nfor i in range(1, 11):\n    robot.show(i)\nrobot.show(total)',
    tell: 'The i in the loop is a variable. range(1, 11) makes it 1, then 2, and so on up to 10. It stops before 11. You can do sums with it.', show: 'for i in range(1, 4):\n    robot.show(i * 10)',
    brief: 'Most Python never touches a robot. This is how a shop till works: start at nothing and add each number on. Add up every number from 1 to 10 and show the total.',
    checks: [{ k: 'shows', value: '55' }, { k: 'uses', what: 'repeat' }], stars: [{ k: 'maxTime', s: 1 }, { k: 'maxBlocks', n: 4 }],
    hints: ['The last line shows the total. Which line should make it grow?', 'Change the line inside the loop so that it adds i to total.', 'Inside the loop, write total += i.'],
    model: 'total = 0\nfor i in range(1, 11):\n    total += i\nrobot.show(total)', wrong: ['total = 0\nfor i in range(1, 11):\n    robot.show(i)\nrobot.show(total)', 'total = 0\nfor i in range(1, 10):\n    total += i\nrobot.show(total)', 'robot.show(55)'],
  }),
  step({
    id: 'p-while', title: 'Wait for it', idea: 'while and pass', sites: [S.whStop(30), S.whStop(62)], start: 'robot.forward()',
    tell: 'while repeats for as long as something is true. pass means do nothing, so this waits while the way is clear.', show: 'while robot.distance() > 50:\n    pass',
    brief: 'The crate moves between runs. Stop 5 to 15 cm from it every time. The first line is there. Write the rest.',
    checks: [{ k: 'gap', min: 5, max: 15 }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 3 }],
    hints: ['Start the motors, wait, then stop them.', 'While the crate is still far away, keep waiting.', 'forward, while distance is 12 or more, pass, stop.'],
    model: 'robot.forward()\nwhile robot.distance() >= 12:\n    pass\nrobot.stop()', wrong: ['robot.drive(80)', 'robot.forward()\nwhile robot.distance() < 12:\n    pass\nrobot.stop()', 'robot.forward()\nrobot.stop()'],
  }),
  step({
    id: 'p-store', title: 'Remember a reading', idea: 'Sensor values in variables', sites: [S.whStop(30), S.whStop(62)], start: 'gap = robot.distance()\nprint(gap)\nrobot.drive(50)',
    tell: 'You can store what a sensor reads, then do a sum with it. print shows the value on the robot\'s screen.', show: 'gap = robot.distance()\nrobot.drive(gap / 2)',
    brief: 'No waiting this time. Measure once, then drive the right distance in one go. Stop 5 to 15 cm from the crate.',
    checks: [{ k: 'gap', min: 5, max: 15 }, { k: 'uses', what: 'var' }], stars: [{ k: 'nobump' }, { k: 'maxTime', s: 9 }],
    hints: ['The robot knows the gap. How much of it should it drive?', 'Drive the gap, take away a bit.', 'robot.drive(gap - 10)'],
    model: 'gap = robot.distance()\nprint(gap)\nrobot.drive(gap - 10)', wrong: ['gap = robot.distance()\nprint(gap)\nrobot.drive(gap)', 'gap = robot.distance()\nrobot.drive(gap / 2)', 'robot.drive(80)'],
  }),
  step({
    id: 'p-if', title: 'Two buildings, in Python', idea: 'if and comparing', sites: [S.junction('right'), S.junction('left')], arrange: ['if robot.distance() > 40:', '    robot.turn(90)'],
    tell: 'The lines under if only run when the comparison is true. Otherwise Python skips them.', show: 'if robot.distance() < 40:\n    robot.light("red")',
    brief: 'The way out is on the left in one building and on the right in the other. Look left first, then choose.',
    checks: [{ k: 'end', zone: 'survivor' }], stars: [{ k: 'nobump' }, { k: 'uses', what: 'sensor:distance', n: 2 }],
    hints: ['Drive to the wall, stop, turn left and look.', 'If the reading is small, the way is blocked. What should the robot do then?', 'if the distance is less than 40, turn 180. Then drive 58.'],
    model: JUNCTION, wrong: [JUNCTION.replace('< 40', '> 40'), JUNCTION.replace('180', '90'), JUNCTION.replace('if robot.distance() < 40:\n    robot.turn(180)\n', '')],
  }),
  step({
    id: 'p-def', title: 'Teach it a new word', idea: 'Functions with a number', sites: [S.trackLegs], start: leg('60'),
    tell: 'def makes your own command. The name in brackets stands for whatever number you give it when you use it.', show: 'def hop(cm):\n    robot.drive(cm)\n    robot.beep()\n\nhop(20)',
    brief: 'Each leg should be a different length, but the robot drives 60 every time. Fix the function so it uses its number.',
    checks: [{ k: 'visit', zones: ['corner 1', 'corner 2', 'mark'] }, { k: 'end', zone: 'mark' }, { k: 'uses', what: 'def' }], stars: [{ k: 'uses', what: 'var' }, { k: 'maxTime', s: 14 }],
    hints: ['leg(70) hands over the number 70. Where does it go?', 'Inside the function, that number is called cm.', 'Line 2 should be robot.drive(cm).'],
    model: leg('cm'), wrong: [leg('70'), leg('cm', 70, 40), leg('cm', 30)],
  }),
  step({
    id: 'p-mod', title: 'Every second time', idea: 'Remainders and else', sites: [S.mowerOpen], start: STRIPES.replace(/\n {4}else:[\s\S]*/, ''),
    tell: '% gives the remainder after dividing. i % 2 is 0 for even numbers and 1 for odd ones, so it can take turns.', show: 'for i in range(4):\n    if i % 2 == 0:\n        robot.light("red")\n    else:\n        robot.light("blue")',
    brief: 'To mow in stripes, turn right at one end and left at the other. Add an else for the odd rows. Mow at least 75%.',
    checks: [{ k: 'cover', min: 75 }], stars: [{ k: 'uses', what: 'if' }, { k: 'maxTime', s: 60 }],
    hints: ['What happens on the second row at the moment?', 'else lines up with if. Under it, do the same three things, but turning left.', 'else: turn(-90), drive(12), turn(-90).'],
    model: STRIPES, wrong: ['for i in range(7):\n    robot.drive(78)', STRIPES.replaceAll('-90', '90'), STRIPES.replace('range(7)', 'range(3)')],
  }),
  step({
    id: 'p-count', title: 'The loop that never ends', idea: 'Counting in a while loop', sites: [S.mower1], start: 'n = 0\nwhile n < 4:\n    robot.drive(70)\n    robot.turn(90)', maxTime: 40,
    tell: 'A while loop only stops when its comparison becomes false, so something inside the loop has to change it. n += 1 adds one.', show: 'n = 0\nwhile n < 3:\n    robot.beep()\n    n += 1',
    brief: 'This mower should do one lap and finish. It never stops. Find what is missing.',
    checks: [{ k: 'visit', zones: ['corner 1', 'corner 2', 'corner 3'] }, { k: 'home', within: 6 }], stars: [{ k: 'uses', what: 'var' }, { k: 'maxTime', s: 25 }],
    hints: ['Use Step and watch n. Does it ever change?', 'Add one line inside the loop that makes n bigger.', 'Put n += 1 at the end of the loop, with four spaces.'],
    model: 'n = 0\nwhile n < 4:\n    robot.drive(70)\n    robot.turn(90)\n    n += 1', wrong: ['n = 0\nwhile n < 4:\n    robot.drive(70)\n    robot.turn(90)\nn += 1', 'n = 0\nwhile n < 3:\n    robot.drive(70)\n    robot.turn(90)\n    n += 1', 'n = 4\nwhile n < 4:\n    robot.drive(70)\n    robot.turn(90)\n    n += 1'],
  }),
  step({
    id: 'p-maze', title: 'Find the way out', idea: 'Loops inside loops', sites: [S.rescueMaze, S.rescueMaze2], maxTime: 150, arrange: ['        robot.turn(90)', 'while robot.at("exit"):'],
    tell: 'not turns true into false. Lines with eight spaces belong to the inner part, and lines with four belong to the outer loop.', show: 'while not robot.touching():\n    pass',
    brief: 'One program, two mazes, and no fixed distances. Put the lines in order. Two are not needed.',
    checks: [{ k: 'end', zone: 'exit' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 7 }],
    hints: ['The outside loop keeps going until the robot is at the exit.', 'At each corner it looks right first. If that is blocked, it turns all the way round.', 'while not at exit: forward, wait for the wall, stop, turn 90, and if it is blocked turn 180.'],
    model: MAZE, wrong: [MAZE.replace('not ', ''), MAZE.replace('180', '90'), MAZE.replace('\n    if robot.distance() < 20:\n        robot.turn(180)', '')],
  }),
  step({
    id: 'p-own', title: 'A blank page', idea: 'All of it', sites: [S.portLap], start: '',
    tell: 'Nobody gives a programmer the lines. Say the plan in words first, then write it one line at a time and run it often.', show: '# side, end, side, end',
    brief: 'Do a full lap of the port through N, E and S and finish where you started. Write it yourself, with a function and a loop.',
    checks: [{ k: 'visit', zones: ['north', 'east', 'south'] }, { k: 'home', within: 8 }, { k: 'uses', what: 'def' }, { k: 'uses', what: 'repeat' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 6 }],
    hints: ['The yard is a rectangle. What happens twice?', 'Write a function that drives a distance and turns right.', 'The short side is 134 cm and the long side is 188 cm.'],
    model: 'def leg(cm):\n    robot.drive(cm)\n    robot.turn(90)\n\nfor i in range(2):\n    leg(134)\n    leg(188)',
    wrong: ['robot.drive(134)\nrobot.turn(90)\nrobot.drive(188)\nrobot.turn(90)\nrobot.drive(134)\nrobot.turn(90)\nrobot.drive(188)', 'def leg(cm):\n    robot.drive(cm)\n    robot.turn(90)\n\nleg(134)\nleg(188)', 'def leg(cm):\n    robot.drive(cm)\n    robot.turn(90)\n\nfor i in range(2):\n    leg(134)\n    leg(100)'],
  }),
]
export const PY_LEVELS = PY_PATH.map((s) => s.level)

/** The lines to put in order, mixed up the same way every time, with the ones that are not needed. */
export function mixedLines(l: Level): string[] {
  const all = [...l.model.split('\n').filter((x) => x.trim()), ...(l.arrange ?? [])]
  let h = [...l.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
  for (let i = all.length - 1; i > 0; i--) { h = (h * 1103515245 + 12345) >>> 0; const j = (h >>> 8) % (i + 1); [all[i], all[j]] = [all[j], all[i]] }
  return all
}

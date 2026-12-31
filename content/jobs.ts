import type { Check, Site } from '../engine/types.ts'
import type { BlockId, Level } from './levels.ts'
import { FLEET_JOBS } from './fleet.ts'
import * as S from './sites.ts'

// The job board: extra missions students choose for themselves, in every place the robot works.
// Grade 1 needs only drives and turns, grade 2 needs loops or one sensor, grade 3 needs decisions.
// Tested in exactly the same way as the course levels.

const MOVE: BlockId[] = ['drive', 'back', 'right', 'left', 'light', 'beep']
const LOOP: BlockId[] = [...MOVE, 'repeat', 'def']
const SENSE: BlockId[] = [...MOVE, 'go', 'stop', 'waitUntil', 'speed', 'wait', 'repeat']
const ALL: BlockId[] = [...SENSE, 'show', 'forever', 'until', 'if', 'ifelse', 'set', 'change', 'def']
const until = (c: string) => `robot.forward()\nwhile ${c}:\n    pass\nrobot.stop()`
const beepAt = (...z: string[]): Check[] => z.map((zone) => ({ k: 'did', what: 'beep', zone }))

type J = { id: string; title: string; client: string; skill: string; grade: 1 | 2 | 3; sites: Site[]; brief: string; blocks?: BlockId[]; checks: Check[]; stars: [Check, Check]; hints: [string, string, string]; model: string; wrong: [string, string, string]; start?: string; maxTime?: number; early?: boolean }
const job = ({ client, skill, grade, ...j }: J): Level => ({ module: grade === 1 ? 2 : grade === 2 ? 5 : 8, blocks: grade === 1 ? MOVE : grade === 2 ? SENSE : ALL, ...j, job: { grade, client, skill } })

const FIND = 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)\n    if robot.distance() < 20:\n        robot.turn(180)'

export const JOBS: Level[] = [
  // ---------- Farm ----------
  job({
    id: 'j-farm-lane', grade: 1, title: 'Walk the rows', client: 'Vegetable grower', skill: 'Drives and turns', sites: [S.farmLane],
    brief: 'Take a soil sample at point 1, go round the top of the lettuce bed and park in the yard. Every crushed plant costs the grower money.',
    checks: [{ k: 'visit', zones: ['sample 1', 'yard'] }, { k: 'end', zone: 'yard' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 5 }],
    hints: ['How many straight lines does the route have?', 'Drive past the end of the bed before you turn, or the wheels will clip it.', 'Drive 121, turn right, drive 51, turn right, then drive about 119.'],
    model: 'robot.drive(121)\nrobot.turn(90)\nrobot.drive(51)\nrobot.turn(90)\nrobot.drive(119)', wrong: ['robot.drive(94)\nrobot.turn(90)\nrobot.drive(51)', 'robot.drive(121)\nrobot.turn(90)\nrobot.drive(51)', 'robot.drive(121)\nrobot.turn(-90)\nrobot.drive(51)'],
  }),
  job({
    id: 'j-farm-feed', grade: 1, title: 'Feeding time', client: 'Dairy farmer', skill: 'Planning a route', sites: [S.farmBales],
    brief: 'Pick up at the feed store, then get to the cattle trough. One of the bales is right in the obvious path.',
    checks: [{ k: 'visit', zones: ['feed store', 'trough'] }, { k: 'end', zone: 'trough' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 3 }],
    hints: ['What happens if you turn right in the middle of the feed store?', 'Drive a little past the middle of the store, so you turn above the bale.', 'Drive 82, turn right, drive 107.'],
    model: 'robot.drive(82)\nrobot.turn(90)\nrobot.drive(107)', wrong: ['robot.drive(66)\nrobot.turn(90)\nrobot.drive(107)', 'robot.drive(82)\nrobot.turn(90)\nrobot.drive(60)', 'robot.drive(82)\nrobot.turn(-90)\nrobot.drive(107)'],
  }),
  job({
    id: 'j-farm-dry', grade: 2, title: 'Find the dry patch', client: 'Vegetable grower', skill: 'Colour sensor', sites: [S.farmDry(40), S.farmDry(78)],
    brief: 'The dry patch is marked red, but it is in a different place each day. Stop on it and turn the light blue to call for water.',
    checks: [{ k: 'did', what: 'light', colour: 'blue', zone: 'dry patch' }, { k: 'uses', what: 'sensor:colour' }], stars: [{ k: 'nobump' }, { k: 'real' }],
    hints: ['Would a fixed distance work on both days?', 'The colour sensor reads the ground just ahead of the wheels.', 'Start driving, wait until colour is red, stop, light blue.'],
    model: `${until('robot.colour() != "red"')}\nrobot.light("blue")`, wrong: ['robot.drive(88)\nrobot.light("blue")', `${until('robot.colour() != "red"')}\nrobot.light("red")`, 'robot.light("blue")\nrobot.drive(80)'],
  }),
  job({
    id: 'j-farm-gate', grade: 2, title: 'Closed gate', client: 'Dairy farmer', skill: 'Distance sensor', sites: [S.farmFence(90), S.farmFence(128)],
    brief: 'One gate along the lane is shut, and nobody remembers which. Stop 5 to 14 cm from it and beep for someone to open it.',
    checks: [{ k: 'gap', min: 5, max: 14 }, { k: 'did', what: 'beep' }, { k: 'uses', what: 'sensor:distance' }], stars: [{ k: 'nobump' }, { k: 'real' }],
    hints: ['Which reading tells you how near the gate is?', 'The robot needs a moment to brake, so it ends up slightly closer than the number you choose.', 'Start driving, wait until distance is less than 11, stop, beep.'],
    model: `${until('robot.distance() >= 11')}\nrobot.beep()`, wrong: ['robot.drive(52)\nrobot.beep()', `${until('robot.distance() >= 40')}\nrobot.beep()`, until('robot.distance() >= 11')],
  }),
  job({
    id: 'j-farm-scout', grade: 3, title: 'Scout the whole field', client: 'Agronomist', skill: 'Your own blocks', sites: [S.farmScout],
    brief: 'Collect samples 1, 2 and 3 in order, then park in the yard. The lanes are all the same length, so write that part once.',
    checks: [{ k: 'visit', zones: ['sample 1', 'sample 2', 'sample 3', 'yard'] }, { k: 'end', zone: 'yard' }, { k: 'uses', what: 'def' }], stars: [{ k: 'nobump' }, { k: 'maxTime', s: 36 }],
    hints: ['Look at the shape of the route. Which part happens again and again?', 'Make a block called lane that drives about 119. The turns between lanes swap from right to left.', 'Lane, right, drive 50, right, lane, left, drive 50, left, lane, right, drive 50, right, lane.'],
    model: 'def lane():\n    robot.drive(119)\n\ndef across(way):\n    robot.turn(way)\n    robot.drive(50)\n    robot.turn(way)\n\nlane()\nacross(90)\nlane()\nacross(-90)\nlane()\nacross(90)\nlane()',
    wrong: ['robot.drive(119)\nrobot.turn(90)\nrobot.drive(50)\nrobot.turn(90)\nrobot.drive(119)', 'def lane():\n    robot.drive(119)\nlane()\nrobot.turn(90)\nrobot.drive(50)\nrobot.turn(90)\nlane()', 'def lane():\n    robot.drive(80)\nlane()\nrobot.turn(90)\nlane()'],
  }),
  // ---------- Hospital ----------
  job({
    id: 'j-ward-bed', grade: 1, title: 'Medicine for bed 3', client: 'Ward sister', skill: 'Drives and turns', sites: [S.wardOne],
    brief: 'Deliver to bed 3 and beep, so the nurse knows you have arrived.',
    checks: [{ k: 'end', zone: 'bed 3' }, ...beepAt('bed 3')], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 4 }],
    hints: ['The robot faces right. Which way does it turn to face the beds?', 'Drive along the corridor until bed 3 is on your left.', 'Drive 102, turn left, drive 25, beep.'],
    model: 'robot.drive(102)\nrobot.turn(-90)\nrobot.drive(25)\nrobot.beep()', wrong: ['robot.drive(102)\nrobot.turn(90)\nrobot.drive(25)\nrobot.beep()', 'robot.drive(60)\nrobot.turn(-90)\nrobot.drive(25)\nrobot.beep()', 'robot.drive(102)\nrobot.turn(-90)\nrobot.drive(25)'],
  }),
  job({
    id: 'j-ward-round', grade: 2, title: 'The morning round', client: 'Ward sister', skill: 'Loops', sites: [S.wardRound], blocks: [...LOOP, 'speed'],
    brief: 'Visit all four beds in order and beep once at each. The beds are 42 cm apart. The tray holds open cups of medicine, so a smooth, slow ride earns the third star.',
    checks: [...beepAt('bed 1', 'bed 2', 'bed 3', 'bed 4'), { k: 'end', zone: 'bed 4' }], stars: [{ k: 'uses', what: 'repeat' }, { k: 'limit', max: 30 }],
    hints: ['What do you do at every bed? That belongs inside a loop.', 'Get to bed 1 first. After that, each bed is the same: drive, beep.', 'Turn left, drive 22, turn right, drive 18, beep. Then repeat 3 times: drive 42, beep.'],
    model: 'robot.speed(30)\nrobot.turn(-90)\nrobot.drive(22)\nrobot.turn(90)\nrobot.drive(18)\nrobot.beep()\nfor i in range(3):\n    robot.drive(42)\n    robot.beep()', wrong: ['robot.turn(-90)\nrobot.drive(22)\nrobot.turn(90)\nrobot.drive(18)\nfor i in range(3):\n    robot.drive(42)\n    robot.beep()', 'robot.turn(-90)\nrobot.drive(22)\nrobot.turn(90)\nrobot.drive(144)\nrobot.beep()', 'for i in range(4):\n    robot.drive(42)\n    robot.beep()'],
  }),
  job({
    id: 'j-ward-trolley', grade: 2, title: 'Give way', client: 'Hospital porter', skill: 'Distance sensor', sites: [S.wardPerson(100), S.wardPerson(140)],
    brief: 'Someone has left a trolley in the corridor. Stop 10 to 20 cm short of it, wherever it is, and turn the light red.',
    checks: [{ k: 'gap', min: 10, max: 20 }, { k: 'did', what: 'light', colour: 'red' }, { k: 'uses', what: 'sensor:distance' }], stars: [{ k: 'nobump' }, { k: 'real' }],
    hints: ['Is a fixed distance safe when people move things?', 'Wait for a distance reading, then stop, then the light.', 'Start driving, wait until distance is less than 17, stop, light red.'],
    model: `${until('robot.distance() >= 17')}\nrobot.light("red")`, wrong: ['robot.drive(62)\nrobot.light("red")', `${until('robot.distance() >= 8')}\nrobot.light("red")`, until('robot.distance() >= 17')],
  }),
  job({
    id: 'j-ward-colour', grade: 3, title: 'Follow the colour code', client: 'Infection control', skill: 'Decisions', sites: [S.wardLines(1), S.wardLines(2)],
    brief: 'A line on the floor tells the robot what to do. Green: carry on to the room. Red: stop and go back to Home. One program for both. Use the grid on the map to work out how far each stop is.',
    start: until('robot.colour() == "white"'), checks: [{ k: 'end', zone: 'right stop' }, { k: 'uses', what: 'if' }], stars: [{ k: 'nobump' }, { k: 'real' }],
    hints: ['The robot must stop on the line before it can decide.', 'Use if and else. One branch drives on, the other reverses.', 'Wait until colour is not white, stop. If colour is green, drive 98. Else drive back 69.'],
    model: `${until('robot.colour() == "white"')}\nif robot.colour() == "green":\n    robot.drive(98)\nelse:\n    robot.drive(-69)`, wrong: [`${until('robot.colour() == "white"')}\nrobot.drive(98)`, `${until('robot.colour() == "white"')}\nif robot.colour() == "red":\n    robot.drive(98)\nelse:\n    robot.drive(-69)`, 'robot.drive(166)'],
  }),
  // ---------- Port ----------
  job({
    id: 'j-port-berth', grade: 1, title: 'Papers to berth 2', client: 'Harbour office', skill: 'Drives and turns', sites: [S.portBerth],
    brief: 'The ship at berth 2 is waiting for its papers. Take the gap between the container stacks.',
    checks: [{ k: 'end', zone: 'berth 2' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 3 }],
    hints: ['Which gap between the stacks lines up with B2?', 'Drive up the lane past two stacks, then turn right.', 'Drive 94, turn right, drive 98.'],
    model: 'robot.drive(94)\nrobot.turn(90)\nrobot.drive(98)', wrong: ['robot.drive(72)\nrobot.turn(90)\nrobot.drive(98)', 'robot.drive(94)\nrobot.turn(90)\nrobot.drive(60)', 'robot.drive(94)\nrobot.turn(-90)\nrobot.drive(98)'],
  }),
  job({
    id: 'j-port-scan', grade: 1, title: 'Container check', client: 'Customs officer', skill: 'Order matters', sites: [S.portScan],
    brief: 'Drive round one container stack through scan points 1, 2 and 3, then stop at the gate.',
    checks: [{ k: 'visit', zones: ['scan 1', 'scan 2', 'scan 3', 'gate'] }, { k: 'end', zone: 'gate' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 7 }],
    hints: ['Trace the route with your finger. Is the first turn left or right?', 'Left at scan 1, then right, then right again.', 'Drive 52, left, drive 92, right, drive 42, right, drive 92.'],
    model: 'robot.drive(52)\nrobot.turn(-90)\nrobot.drive(92)\nrobot.turn(90)\nrobot.drive(42)\nrobot.turn(90)\nrobot.drive(92)', wrong: ['robot.drive(94)', 'robot.drive(52)\nrobot.turn(90)\nrobot.drive(90)', 'robot.drive(52)\nrobot.turn(-90)\nrobot.drive(92)\nrobot.turn(90)\nrobot.drive(42)'],
  }),
  job({
    id: 'j-port-lap', grade: 2, title: 'Night patrol', client: 'Port security', skill: 'Loops', sites: [S.portLap], blocks: LOOP,
    brief: 'Do one full lap of the container yard through N, E and S and finish back where you started. Use as few blocks as you can.',
    checks: [{ k: 'visit', zones: ['north', 'east', 'south'] }, { k: 'home', within: 8 }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 5 }],
    hints: ['A rectangle has two long sides and two short ones. What repeats?', 'Put one short side and one long side inside a loop.', 'Repeat twice: drive 134, turn right, drive 188, turn right.'],
    model: 'for i in range(2):\n    robot.drive(134)\n    robot.turn(90)\n    robot.drive(188)\n    robot.turn(90)', wrong: ['for i in range(4):\n    robot.drive(134)\n    robot.turn(90)', 'robot.drive(134)\nrobot.turn(90)\nrobot.drive(188)\nrobot.turn(90)', 'for i in range(2):\n    robot.drive(134)\n    robot.turn(90)\n    robot.drive(100)\n    robot.turn(90)'],
  }),
  job({
    id: 'j-port-barrier', grade: 2, title: 'Full speed, full stop', client: 'Harbour office', skill: 'Speed and braking', sites: [S.portGate(40), S.portGate(70)],
    brief: 'The ship leaves soon. Set the speed to at least 40, but still stop 4 to 16 cm from the barrier. Faster robots need more room to brake.',
    checks: [{ k: 'gap', min: 4, max: 16 }, { k: 'uses', what: 'sensor:distance' }, { k: 'uses', what: 'speed' }], stars: [{ k: 'nobump' }, { k: 'maxTime', s: 3.2 }],
    hints: ['What happens to the braking distance when the speed goes up?', 'Tell the robot to stop earlier than you would at normal speed.', 'Speed 50, start driving, wait until distance is less than 18, stop.'],
    model: `robot.speed(50)\n${until('robot.distance() >= 18')}`, wrong: [until('robot.distance() >= 12'), `robot.speed(50)\n${until('robot.distance() >= 5')}`, 'robot.speed(50)\nrobot.drive(80)'],
  }),
  // ---------- Warehouse ----------
  job({
    id: 'j-wh-patrol', grade: 1, title: 'Stock check', client: 'Warehouse manager', skill: 'Order matters', sites: [S.whPatrol],
    brief: 'Stop at each of the three checkpoints and beep to scan the shelf.',
    checks: beepAt('checkpoint 1', 'checkpoint 2', 'checkpoint 3'), stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 6 }],
    hints: ['Where does the beep go: before or after each drive?', 'The checkpoints are not evenly spaced. Measure each gap.', 'Drive 48, beep, drive 44, beep, drive 36, beep.'],
    model: 'robot.drive(48)\nrobot.beep()\nrobot.drive(44)\nrobot.beep()\nrobot.drive(36)\nrobot.beep()', wrong: ['robot.drive(128)\nrobot.beep()', 'robot.beep()\nrobot.drive(48)\nrobot.beep()\nrobot.drive(44)', 'robot.drive(48)\nrobot.beep()\nrobot.drive(44)\nrobot.beep()'],
  }),
  job({
    id: 'j-wh-return', grade: 2, title: 'There and back', client: 'Online shop', skill: 'Reversing', sites: [S.whDeliver], blocks: LOOP,
    brief: 'Collect from pick up, drop off in bay 2, then get back to the charging spot where you started.',
    checks: [{ k: 'visit', zones: ['pickup', 'bay 2'] }, { k: 'home', within: 9 }], stars: [{ k: 'nobump' }, { k: 'maxTime', s: 26 }],
    hints: ['You can undo a drive by reversing the same distance.', 'After bay 2, get back to the main aisle first.', 'Drive 48, right, drive 62, back 144, drive 82, left, back 48.'],
    model: 'robot.drive(48)\nrobot.turn(90)\nrobot.drive(62)\nrobot.drive(-144)\nrobot.drive(82)\nrobot.turn(-90)\nrobot.drive(-48)', wrong: ['robot.drive(48)\nrobot.turn(90)\nrobot.drive(62)\nrobot.drive(-62)\nrobot.turn(-90)\nrobot.drive(-48)', 'robot.drive(48)\nrobot.turn(90)\nrobot.drive(62)\nrobot.drive(-144)', 'robot.drive(48)\nrobot.turn(90)\nrobot.drive(62)\nrobot.drive(-144)\nrobot.drive(40)\nrobot.turn(-90)\nrobot.drive(-48)'],
  }),
  job({
    id: 'j-wh-counter', grade: 3, title: 'How many steps?', client: 'Data team', skill: 'Variables', sites: [S.whStop(30), S.whStop(62)],
    brief: 'Drive in 10 cm steps until the crate is less than 20 cm away. Count the steps in a variable and show the count on the robot.',
    checks: [{ k: 'uses', what: 'var' }, { k: 'gap', min: 5, max: 20 }, { k: 'tally', cm: 10 }], stars: [{ k: 'nobump' }, { k: 'real' }],
    hints: ['The count starts at 0. When should it go up?', 'Inside the loop, do two things: drive 10, then add 1 to the count.', 'Set steps to 0. Repeat until distance is less than 20: drive 10, change steps by 1. Then show steps.'],
    model: 'steps = 0\nwhile robot.distance() >= 20:\n    robot.drive(10)\n    steps += 1\nrobot.show(steps)', wrong: ['robot.drive(80)\nrobot.show(8)', 'steps = 0\nwhile robot.distance() >= 60:\n    robot.drive(10)\n    steps += 1\nrobot.show(steps)', 'steps = 0\nwhile robot.distance() >= 20:\n    robot.drive(10)\n    steps += 1'],
  }),
  // ---------- Rescue ----------
  job({
    id: 'j-res-signal', grade: 1, title: 'Tell them help is coming', client: 'Fire service', skill: 'Order matters', sites: [S.junction('right', 'rescue-signal')],
    brief: 'The survivor is on the left. Get there, turn the light green, then come back out the way you went in.',
    checks: [{ k: 'did', what: 'light', colour: 'green', zone: 'survivor' }, { k: 'home', within: 9 }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 7 }],
    hints: ['How do you undo a turn to the left?', 'Reversing saves turning round in a tight space.', 'Drive 102, left, drive 56, light green, back 56, right, back 102.'],
    model: 'robot.drive(102)\nrobot.turn(-90)\nrobot.drive(56)\nrobot.light("green")\nrobot.drive(-56)\nrobot.turn(90)\nrobot.drive(-102)', wrong: ['robot.drive(102)\nrobot.turn(-90)\nrobot.drive(56)\nrobot.light("green")', 'robot.drive(102)\nrobot.light("green")\nrobot.drive(-102)', 'robot.drive(102)\nrobot.turn(-90)\nrobot.drive(56)\nrobot.light("red")\nrobot.drive(-56)\nrobot.turn(90)\nrobot.drive(-102)'],
  }),
  job({
    id: 'j-res-map', grade: 2, title: 'We have the plans', client: 'Building engineer', skill: 'Breaking problems up', sites: [S.rescueMaze], blocks: LOOP,
    brief: 'This time you have the floor plan. Every square is 36 cm. Drive the whole route to the exit without touching a wall.',
    checks: [{ k: 'end', zone: 'exit' }], stars: [{ k: 'nobump' }, { k: 'maxTime', s: 18 }],
    hints: ['Count squares, not centimetres. How many squares is the first leg?', 'Two squares is 72 cm.', 'Drive 72, right, drive 72, right, drive 36, left, drive 72.'],
    model: 'robot.drive(72)\nrobot.turn(90)\nrobot.drive(72)\nrobot.turn(90)\nrobot.drive(36)\nrobot.turn(-90)\nrobot.drive(72)', wrong: ['robot.drive(72)\nrobot.turn(90)\nrobot.drive(72)', 'robot.drive(36)\nrobot.turn(90)\nrobot.drive(72)\nrobot.turn(90)\nrobot.drive(36)\nrobot.turn(-90)\nrobot.drive(72)', 'robot.drive(72)\nrobot.turn(90)\nrobot.drive(72)\nrobot.turn(90)\nrobot.drive(36)\nrobot.turn(90)\nrobot.drive(72)'],
  }),
  job({
    id: 'j-res-deep', grade: 3, title: 'Three floors down', client: 'Fire service', skill: 'Loops and decisions', maxTime: 180, early: true,
    sites: [41, 77, 105].map((seed) => S.maze(`deep-${seed}`, 'rescue', S.mazePath(seed, 5, 4, 11), 0, 'Underground car park')),
    brief: 'Three floors, three layouts, no map and one program. The exit is somewhere on each.',
    checks: [{ k: 'end', zone: 'exit' }], stars: [{ k: 'nobump' }, { k: 'real' }],
    hints: ['You cannot know the distances. What can you know at every corner?', 'At a wall, look right. If that is blocked, the way on must be left.', 'Repeat until at exit: drive to the wall, turn right, and if distance is less than 20 turn right 180.'],
    model: FIND, wrong: ['robot.drive(72)\nrobot.turn(90)\nrobot.drive(72)', FIND.replace('\n    if robot.distance() < 20:\n        robot.turn(180)', ''), FIND.replace('< 20', '> 20')],
  }),
  // ---------- Garden ----------
  job({
    id: 'j-gar-stripes', grade: 2, title: 'Match-day stripes', client: 'Groundskeeper', skill: 'Loops', sites: [S.mowerOpen], blocks: LOOP,
    brief: 'The pitch needs neat stripes. Mow at least 60% of the grass by going up and down in straight lines.',
    checks: [{ k: 'cover', min: 60 }], stars: [{ k: 'uses', what: 'repeat' }, { k: 'maxBlocks', n: 9 }],
    hints: ['One stripe there and one stripe back makes a pattern. What are the steps?', 'At each end: turn, move one stripe across, turn again the same way.', 'Repeat 3 times: drive 72, right, drive 12, right, drive 72, left, drive 12, left.'],
    model: 'for i in range(3):\n    robot.drive(72)\n    robot.turn(90)\n    robot.drive(12)\n    robot.turn(90)\n    robot.drive(72)\n    robot.turn(-90)\n    robot.drive(12)\n    robot.turn(-90)', wrong: ['for i in range(4):\n    robot.drive(72)\n    robot.turn(90)', 'for i in range(3):\n    robot.drive(72)\n    robot.turn(90)\n    robot.drive(12)\n    robot.turn(90)', 'for i in range(3):\n    robot.drive(30)\n    robot.turn(90)\n    robot.drive(12)\n    robot.turn(90)\n    robot.drive(30)\n    robot.turn(-90)\n    robot.drive(12)\n    robot.turn(-90)'],
  }),
  // ---------- Test track ----------
  job({
    id: 'j-trk-hex', grade: 2, title: 'Six sides', client: 'Robot lab', skill: 'Loops and angles', sites: [S.trackHex], blocks: LOOP,
    brief: 'Drive a perfect hexagon through both points and finish where you started. How far must you turn at each corner?',
    checks: [{ k: 'visit', zones: ['point 1', 'point 2'] }, { k: 'home', within: 5 }], stars: [{ k: 'uses', what: 'repeat' }, { k: 'maxBlocks', n: 3 }],
    hints: ['A full turn is 360 degrees, shared between six corners.', '360 divided by 6 is 60. Each side is 30 cm.', 'Repeat 6 times: drive 30, turn right 60.'],
    model: 'for i in range(6):\n    robot.drive(30)\n    robot.turn(60)', wrong: ['for i in range(6):\n    robot.drive(30)\n    robot.turn(120)', 'for i in range(5):\n    robot.drive(30)\n    robot.turn(60)', 'for i in range(6):\n    robot.drive(20)\n    robot.turn(60)'],
  }),
  job({
    id: 'j-trk-stairs', grade: 2, title: 'Staircase', client: 'Robot lab', skill: 'Loops', sites: [S.trackStairs], blocks: LOOP,
    brief: 'Climb the staircase through steps 1, 2 and 3. Find the part that repeats.',
    checks: [{ k: 'visit', zones: ['step 1', 'step 2', 'step 3'] }, { k: 'end', zone: 'step 3' }], stars: [{ k: 'uses', what: 'repeat' }, { k: 'maxBlocks', n: 5 }],
    hints: ['One stair is: up, turn, across, turn back.', 'The two turns go opposite ways.', 'Repeat 3 times: drive 20, right, drive 20, left.'],
    model: 'for i in range(3):\n    robot.drive(20)\n    robot.turn(90)\n    robot.drive(20)\n    robot.turn(-90)', wrong: ['for i in range(3):\n    robot.drive(20)\n    robot.turn(90)\n    robot.drive(20)\n    robot.turn(90)', 'robot.drive(60)\nrobot.turn(90)\nrobot.drive(60)', 'for i in range(2):\n    robot.drive(20)\n    robot.turn(90)\n    robot.drive(20)\n    robot.turn(-90)'],
  }),
  job({
    id: 'j-trk-star', grade: 3, title: 'Five-point star', client: 'Robot lab', skill: 'Loops and angles', sites: [S.trackStar],
    brief: 'Draw a five-point star through points 1, 2 and 3 and finish at the start. The turn is bigger than you think.',
    checks: [{ k: 'visit', zones: ['point 1', 'point 3'] }, { k: 'visit', zones: ['point 2'] }, { k: 'home', within: 5 }], stars: [{ k: 'uses', what: 'repeat' }, { k: 'maxBlocks', n: 3 }],
    hints: ['By the time the star is finished, the robot has turned all the way round twice.', 'Two full turns is 720 degrees, shared between five points.', 'Repeat 5 times: drive 70, turn right 144.'],
    model: 'for i in range(5):\n    robot.drive(70)\n    robot.turn(144)', wrong: ['for i in range(5):\n    robot.drive(70)\n    robot.turn(72)', 'for i in range(5):\n    robot.drive(40)\n    robot.turn(144)', 'for i in range(4):\n    robot.drive(70)\n    robot.turn(144)'],
  }),
  // ---------- Practice for the course ----------
  {
    id: 'm2-corner', module: 2, title: 'Up and across', sites: [S.trackCorner], blocks: ['drive', 'right', 'left'],
    brief: 'The mark has moved to the top right. Get there with drives and turns.',
    easier: 'robot.drive(60)\nrobot.turn(90)', checks: [{ k: 'end', zone: 'mark' }], stars: [{ k: 'maxBlocks', n: 3 }, { k: 'maxTime', s: 8 }],
    hints: ['What are the two directions the robot has to travel?', 'Drive up, turn right, drive across. Each drive is about 60 cm.', 'Drive 60, turn right 90, drive 60.'],
    model: 'robot.drive(60)\nrobot.turn(90)\nrobot.drive(60)', wrong: ['robot.turn(90)\nrobot.drive(60)\nrobot.drive(60)', 'robot.drive(60)\nrobot.turn(-90)\nrobot.drive(60)', 'robot.drive(60)\nrobot.turn(45)\nrobot.drive(60)'],
    job: { grade: 1, client: 'Test lab', skill: 'Drives and turns' },
  },
  {
    id: 'm5-dock', module: 5, title: 'Three sensors, one delivery', sites: [S.whSense(0), S.whSense(6)], blocks: SENSE,
    brief: 'Four steps. Stop near the crate and turn the light on. Turn right. Beep when you cross the blue line. Stop when the bumper touches the dock. The first stop is written for you.',
    start: 'robot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()', easier: 'robot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()\nrobot.light("red")\nrobot.turn(90)\nrobot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.beep()',
    checks: [{ k: 'did', what: 'light' }, { k: 'did', what: 'beep', zone: 'blue line' }, { k: 'did', what: 'touch' }, { k: 'uses', what: 'sensor:distance' }, { k: 'uses', what: 'sensor:colour' }, { k: 'uses', what: 'sensor:touch' }], stars: [{ k: 'end', zone: 'dock' }, { k: 'real' }],
    hints: ['Which sensor answers each question: how near, what colour, have I arrived?', 'Three times you need the same shape: start driving, wait until a sensor says something, then act.', 'After the turn: start driving, wait until colour is blue, beep, wait until touching, stop.'],
    model: 'robot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()\nrobot.light("red")\nrobot.turn(90)\nrobot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.beep()\nwhile not robot.touching():\n    pass\nrobot.stop()',
    wrong: ['robot.drive(50)\nrobot.light("red")\nrobot.turn(90)\nrobot.drive(50)\nrobot.beep()\nrobot.drive(50)', 'robot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()\nrobot.light("red")\nrobot.turn(90)\nrobot.forward()\nwhile robot.colour() != "yellow":\n    pass\nrobot.beep()\nwhile not robot.touching():\n    pass\nrobot.stop()', 'robot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()\nrobot.light("red")\nrobot.turn(-90)\nrobot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.beep()\nwhile not robot.touching():\n    pass\nrobot.stop()'],
    job: { grade: 2, client: 'Parcel depot', skill: 'Three sensors' },
  },
  {
    id: 'm6-both', module: 6, title: 'Two buildings, one program', sites: [S.junction('right'), S.junction('left')], blocks: [...SENSE, 'if', 'ifelse'],
    brief: 'One building is blocked on the right, the other on the left. The same program must find the survivor in both.',
    start: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)', easier: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < 40:\n    robot.beep()\nrobot.drive(58)',
    checks: [{ k: 'end', zone: 'survivor' }, { k: 'uses', what: 'if' }], stars: [{ k: 'nobump' }, { k: 'real' }],
    hints: ['If the left is blocked, where must the survivor be?', 'If distance is small after looking left, turn all the way round.', 'If distance is less than 40, turn right 180. After the if block, drive 58.'],
    model: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < 40:\n    robot.turn(180)\nrobot.drive(58)', wrong: ['robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nrobot.drive(58)', 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() > 40:\n    robot.turn(180)\nrobot.drive(58)', 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < 40:\n    robot.turn(90)\nrobot.drive(58)'],
    job: { grade: 2, client: 'Fire service', skill: 'One decision, two places' },
  },
  {
    id: 'm8-deliver', module: 8, title: 'Warehouse delivery', sites: [S.whDeliver], blocks: ALL, python: true,
    brief: 'Collect from the pick-up point on the right, then deliver to bay 2 on the left. Store the aisle distance in a variable and use it.',
    start: 'aisle = 48\n\nrobot.drive(aisle)\nrobot.turn(90)', easier: 'aisle = 48\nside = 62\n\nrobot.drive(aisle)\nrobot.turn(90)\nrobot.drive(side)\nrobot.beep()',
    checks: [{ k: 'visit', zones: ['pickup', 'bay 2'] }, { k: 'end', zone: 'bay 2' }, { k: 'uses', what: 'var' }], stars: [{ k: 'nobump' }, { k: 'maxTime', s: 12 }],
    hints: ['From pick-up, bay 2 is directly behind the robot.', 'Reverse, or turn 180 and drive. It is about 144 cm from one to the other.', 'Add robot.drive(62), then robot.drive(-144).'],
    model: 'aisle = 48\nside = 62\n\nrobot.drive(aisle)\nrobot.turn(90)\nrobot.drive(side)\nrobot.beep()\nrobot.drive(-side - 82)', wrong: ['robot.drive(48)\nrobot.turn(90)\nrobot.drive(62)\nrobot.drive(-144)', 'aisle = 48\nrobot.drive(aisle)\nrobot.turn(-90)\nrobot.drive(82)', 'aisle = 48\nrobot.drive(aisle)\nrobot.turn(90)\nrobot.drive(62)\nrobot.turn(90)\nrobot.drive(144)'],
    job: { grade: 3, client: 'Parcel depot', skill: 'Variables' },
  },
  ...FLEET_JOBS,
]
export const GRADES = ['', 'Starter', 'Skilled', 'Expert']

/** Three jobs for one client. The last one is quicker for anyone who kept the first two programs. */
export type Contract = { id: string; client: string; title: string; line: string; jobs: [string, string, string] }
export const CONTRACTS: Contract[] = [
  { id: 'bakery', client: 'Local bakery', title: 'The bread round', line: 'Three doors, then a street where only one house ordered, then the whole round with a road in the way.', jobs: ['f-street-doors', 'f-street-mats', 'f-street-round'] },
  { id: 'bay', client: 'Loading bay', title: 'A shift in the loading bay', line: 'Feed the line, pull out the damaged crate, then stack what is left.', jobs: ['f-worker-line', 'f-worker-check', 'f-worker-stack'] },
  { id: 'family', client: 'Family home', title: 'Visitors at six', line: 'One cup, then the floor, then a table for three.', jobs: ['f-home-fetch', 'f-home-tidy', 'f-home-table'] },
  { id: 'flat', client: 'Student flat', title: 'Getting the deposit back', line: 'Clean in rows, deal with the spill, then do it all on one battery.', jobs: ['f-clean-rows', 'f-clean-spill', 'f-clean-dock'] },
  { id: 'power', client: 'Power station', title: 'Shutdown inspection', line: 'Over the steps, under the pipe, then a lane where nobody knows which comes next.', jobs: ['f-dog-stairs', 'f-dog-pipe', 'f-dog-lane'] },
  { id: 'cell', client: 'Factory', title: 'Commission the arm', line: 'Move one part, move it past a guard, then sort parts nobody has told you about.', jobs: ['f-arm-first', 'f-arm-guard', 'f-arm-sort'] },
  { id: 'survey', client: 'Wind farm', title: 'A week on the wind farm', line: 'Three directions, a loop round the tower, then a wall nobody measured.', jobs: ['f-drone-roof', 'f-drone-tower', 'f-drone-wall'] },
  { id: 'grower', client: 'Vegetable grower', title: 'One season', line: 'Walk the rows, find the dry patch, then scout the whole field.', jobs: ['j-farm-lane', 'j-farm-dry', 'j-farm-scout'] },
]
export const contractOf = (job: string) => CONTRACTS.find((c) => c.jobs.includes(job))

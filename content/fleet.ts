import type { Check } from '../engine/types.ts'
import type { BlockId, Level } from './levels.ts'
import * as F from './fleet-sites.ts'

// Missions for the robot family. Each robot gets blocks for the things only it can do; everything
// else (loops, sensors, decisions, variables) is exactly what students already know.

export const FLY: BlockId[] = ['up', 'down', 'drive', 'back', 'right', 'left']
export const WALK: BlockId[] = ['stance', 'drive', 'back', 'right', 'left']
export const ARM: BlockId[] = ['down', 'up', 'grab', 'drop', 'right', 'left', 'reach', 'pull']
export const HANDS: BlockId[] = ['grab', 'drop', 'drive', 'back', 'right', 'left']
export const GO: BlockId[] = ['go', 'stop', 'waitUntil', 'wait', 'speed']
export const DATA: BlockId[] = ['repeat', 'until', 'forever', 'if', 'ifelse', 'set', 'change', 'def', 'light', 'beep']
const nobump: Check = { k: 'nobump' }

// ---------- In the modules ----------
const FALL = 'for i in range(3):\n    robot.down(37)\n    robot.grab()\n    robot.up(37)\n    robot.turn(180)\n    robot.down(37)\n    robot.release()\n    robot.up(37)\n    robot.turn(-180)'
const DOG_GO = 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()'
export const dogLane = (n: number, a: string, b: string, test = 'robot.height_ahead() < 20', walk = 34) => `for i in range(${n}):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    if ${test}:\n        robot.stance("${a}")\n    else:\n        robot.stance("${b}")\n    robot.drive(${walk})\n    robot.stance("walk")\nrobot.drive(14)`
const KERB = 'robot.forward()\nwhile robot.colour() != "yellow":\n    pass\nrobot.stop()'

export const flyFirst: Level = {
  id: 'm2-fly', module: 2, title: 'First flight', sites: [F.windFirst], blocks: ['up', 'drive', 'right', 'left', 'down'],
  brief: 'New robot: a quadcopter. Fly it over the hedge and land on the yellow pad. Think about what has to happen first, and what has to happen last.',
  start: 'robot.drive(74)\nrobot.turn(90)\nrobot.drive(72)', easier: 'robot.up(40)\nrobot.drive(74)\nrobot.turn(90)', checks: [{ k: 'end', zone: 'landing pad' }, { k: 'did', what: 'land', zone: 'landing pad' }], stars: [nobump, { k: 'maxBlocks', n: 5 }],
  hints: ['What does a drone have to do before it can go anywhere?', 'Put a fly up block at the very top. The hedge is 22 cm high, so fly higher than that.', 'Up 40, fly 74, turn right, fly 72, down 40.'],
  model: 'robot.up(40)\nrobot.drive(74)\nrobot.turn(90)\nrobot.drive(72)\nrobot.down(40)', wrong: ['robot.drive(74)\nrobot.turn(90)\nrobot.drive(72)\nrobot.up(40)', 'robot.up(15)\nrobot.drive(74)\nrobot.turn(90)\nrobot.drive(72)\nrobot.down(15)', 'robot.up(40)\nrobot.drive(74)\nrobot.turn(90)\nrobot.drive(72)'],
}
export const streetCross: Level = {
  id: 'm5-street', module: 5, title: 'Cross when it is clear', sites: [F.streetCross(94, 3), F.streetCross(100, 6)], blocks: [...GO, 'drive', 'light', 'beep'],
  brief: 'New robot: a delivery robot on a real street. Stop at the yellow line, wait until the way ahead is clear, then cross to the door. The line and the person are different in each street.',
  start: KERB, easier: `${KERB}\nwhile robot.distance() < 20:\n    pass\nrobot.drive(80)`, checks: [{ k: 'end', zone: 'front door' }, nobump, { k: 'uses', what: 'sensor:colour' }, { k: 'uses', what: 'sensor:distance' }], stars: [{ k: 'real' }, { k: 'maxTime', s: 14 }],
  hints: ['Two questions, two sensors. Which one sees the yellow line, and which one sees a person?', 'After it stops, it needs a second wait until block. What is the distance when nobody is there?', 'Wait until distance is more than 60, then drive 80.'],
  model: `${KERB}\nwhile robot.distance() <= 60:\n    pass\nrobot.drive(80)`,
  wrong: ['robot.drive(106)', `${KERB}\nrobot.drive(80)`, `${KERB}\nwhile robot.distance() > 60:\n    pass\nrobot.drive(80)`],
}
export const dogDecide: Level = {
  id: 'm6-dog', module: 6, title: 'Over or under', sites: [F.plantLane(['step', 'pipe']), F.plantLane(['pipe', 'step'])], blocks: ['stance', ...GO, 'drive', 'right', 'left', 'light', 'beep', 'repeat', 'if', 'ifelse'],
  brief: 'New robot: a robot dog in a power plant. It meets a step and a low pipe, but the order changes. It already walks up to each one and stops. Write the decision it is missing: climb over the low one, crouch under the high one, then stand up again.',
  start: 'for i in range(2):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.drive(34)\nrobot.drive(14)', easier: dogLane(2, 'climb', 'climb'), checks: [{ k: 'end', zone: 'control room' }, { k: 'uses', what: 'if' }, { k: 'uses', what: 'sensor:ahead' }], stars: [nobump, { k: 'real' }],
  hints: ['Run it and watch the "Height ahead" reading at each obstacle. What is different about them?', 'The step is 14 cm high. The pipe is 30 cm high with a gap under it. Put an if, else block after stop, and test the height ahead against a number between them.', 'If height ahead is less than 20, legs to climb. If not, legs to crouch. After the drive inside the loop, set the legs back to walk.'],
  model: dogLane(2, 'climb', 'crouch'), wrong: [dogLane(2, 'climb', 'climb'), dogLane(2, 'crouch', 'climb'), 'robot.stance("climb")\nrobot.drive(112)'],
}
export const armStack: Level = {
  id: 'm8-stack', module: 8, title: 'Stack the pallet', sites: [F.armStack(3)], blocks: [...ARM, 'repeat', 'set', 'change', 'light', 'beep'], python: true,
  brief: 'New robot: a factory arm. Move three boxes from one pile to another. The first pile gets lower each time and the new one gets higher, so fixed numbers fail. Use variables.',
  start: 'pick = 21\nplace = 37\n\nrobot.turn(-90)\nfor i in range(3):\n    robot.down(pick)\n    robot.grab()\n    robot.up(pick)\n    robot.turn(180)\n    robot.down(place)\n    robot.release()\n    robot.up(place)\n    robot.turn(-180)',
  easier: 'pick = 21\nplace = 37\n\nrobot.turn(-90)\nfor i in range(3):\n    robot.down(pick)\n    robot.grab()\n    robot.up(pick)\n    robot.turn(180)\n    robot.down(place)\n    robot.release()\n    robot.up(place)\n    robot.turn(-180)\n    pick += 8',
  checks: [{ k: 'placed', zone: 'pallet', n: 3 }, nobump, { k: 'uses', what: 'var' }], stars: [{ k: 'maxTime', s: 28 }, { k: 'maxBlocks', n: 14 }],
  hints: ['The first box works. What is different about the second one? Each box is 8 cm tall.', 'After each trip, pick has to grow by 8 because the pile is lower. What has to happen to place?', 'Add pick += 8 and place -= 8 as the last two lines inside the loop.'],
  model: 'pick = 21\nplace = 37\n\nrobot.turn(-90)\nfor i in range(3):\n    robot.down(pick)\n    robot.grab()\n    robot.up(pick)\n    robot.turn(180)\n    robot.down(place)\n    robot.release()\n    robot.up(place)\n    robot.turn(-180)\n    pick += 8\n    place -= 8',
  wrong: [FALL, 'pick = 21\nplace = 37\n\nrobot.turn(-90)\nfor i in range(3):\n    robot.down(pick)\n    robot.grab()\n    robot.up(pick)\n    robot.turn(180)\n    robot.down(place)\n    robot.release()\n    robot.up(place)\n    robot.turn(-180)\n    pick += 8', 'pick = 21\nplace = 37\n\nrobot.turn(-90)\nfor i in range(3):\n    robot.down(pick)\n    robot.grab()\n    robot.up(pick)\n    robot.turn(180)\n    robot.down(place)\n    robot.release()\n    robot.up(place)\n    robot.turn(-180)\npick += 8\nplace -= 8'],
}
export const homeMeds: Level = {
  id: 'm10-help', module: 10, title: 'The right box', sites: [F.homeMeds(['blue', 'green', 'red']), F.homeMeds(['green', 'red', 'blue'])], blocks: [...HANDS, ...DATA], stretch: true,
  brief: 'New robot: a humanoid helper. Someone with sore knees needs the red box from the counter, and it is not always in the same place. Find it, pick it up and bring it to the armchair.',
  easier: 'while robot.colour() != "red":\n    robot.turn(90)\n    robot.drive(36)\n    robot.turn(-90)', checks: [{ k: 'placed', zone: 'armchair', colour: 'red' }], stars: [nobump, { k: 'real' }],
  hints: ['How can the robot tell which box is in front of it?', 'Repeat until colour is red: turn right, walk to the next box, turn left. The boxes are 36 cm apart.', 'After the loop: pick up, turn right 180, walk 46, let go.'],
  model: 'while robot.colour() != "red":\n    robot.turn(90)\n    robot.drive(36)\n    robot.turn(-90)\nrobot.grab()\nrobot.turn(180)\nrobot.drive(46)\nrobot.release()',
  wrong: ['robot.grab()\nrobot.turn(180)\nrobot.drive(46)\nrobot.release()', 'for i in range(2):\n    robot.turn(90)\n    robot.drive(36)\n    robot.turn(-90)\nrobot.grab()\nrobot.turn(180)\nrobot.drive(46)\nrobot.release()', 'while robot.colour() != "red":\n    robot.turn(90)\n    robot.drive(36)\n    robot.turn(-90)\nrobot.grab()\nrobot.turn(180)\nrobot.drive(46)'],
}

// ---------- On the job board ----------
type J = Omit<Level, 'module' | 'job'> & { client: string; skill: string; grade: 1 | 2 | 3 }
const job = ({ client, skill, grade, ...j }: J): Level => ({ module: grade === 1 ? 2 : grade === 2 ? 5 : 8, ...j, job: { grade, client, skill } })
export const CLEAN = 'from random import randint\n\nwhile True:\n    robot.forward()\n    while not robot.touching():\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(randint(95, 160))'

export const FLEET_JOBS: Level[] = [
  // Quadcopter
  job({
    id: 'f-drone-tower', grade: 2, title: 'Inspect the turbine', client: 'Wind farm engineer', skill: 'Loops in the air', sites: [F.windTower], blocks: [...FLY, 'beep', 'repeat'],
    brief: 'Check all four sides of the tower without anyone climbing it. Fly up to between 90 and 110 cm, take a photo (beep) at each corner of a square, then land where you started.',
    checks: [{ k: 'did', what: 'beep', n: 4, high: [90, 110], apart: 40 }, { k: 'did', what: 'land', zone: 'landing pad' }, { k: 'uses', what: 'repeat' }], stars: [nobump, { k: 'maxBlocks', n: 6 }],
    hints: ['A square is one side and one turn, four times. What goes before the loop, and what goes after it?', 'Up 100, then repeat 4: beep, fly along one side, turn right. Then come down.', 'Each side is 60 cm. That leaves the drone back over the pad, ready to go down 100.'],
    model: 'robot.up(100)\nfor i in range(4):\n    robot.beep()\n    robot.drive(60)\n    robot.turn(90)\nrobot.down(100)', wrong: ['robot.up(50)\nfor i in range(4):\n    robot.beep()\n    robot.drive(60)\n    robot.turn(90)\nrobot.down(50)', 'for i in range(4):\n    robot.up(100)\n    robot.beep()\n    robot.drive(60)\n    robot.turn(90)\nrobot.down(100)', 'robot.up(100)\nfor i in range(4):\n    robot.beep()\n    robot.drive(60)\n    robot.turn(90)'],
  }),
  job({
    id: 'f-drone-roof', grade: 1, title: 'Medicine to the roof', client: 'Island pharmacy', skill: 'Three directions', sites: [F.windRoof], blocks: [...FLY, 'grab', 'drop'],
    brief: 'Pick up the medicine at the pharmacy square and set it down on the clinic roof. The roof is 40 cm up, and the parcel hangs below the drone.',
    checks: [{ k: 'placed', zone: 'roof', high: 40 }], stars: [nobump, { k: 'maxBlocks', n: 9 }],
    hints: ['How low does the drone need to be to reach the parcel, and how high to clear the roof?', 'Go up a little, fly 40 to the pharmacy, come down to about 15 cm and pick up. Then climb to at least 55.', 'Up 30, fly 40, down 15, pick up, up 45, fly 40, right, fly 92, let go.'],
    model: 'robot.up(30)\nrobot.drive(40)\nrobot.down(15)\nrobot.grab()\nrobot.up(45)\nrobot.drive(40)\nrobot.turn(90)\nrobot.drive(92)\nrobot.release()', wrong: ['robot.up(30)\nrobot.drive(40)\nrobot.grab()\nrobot.up(45)\nrobot.drive(40)\nrobot.turn(90)\nrobot.drive(92)\nrobot.release()', 'robot.up(30)\nrobot.drive(40)\nrobot.down(15)\nrobot.grab()\nrobot.up(15)\nrobot.drive(40)\nrobot.turn(90)\nrobot.drive(92)\nrobot.release()', 'robot.up(30)\nrobot.drive(40)\nrobot.down(15)\nrobot.grab()\nrobot.up(45)\nrobot.drive(40)\nrobot.turn(90)\nrobot.drive(92)'],
  }),
  job({
    id: 'f-drone-wall', grade: 3, title: 'How high is high enough?', client: 'Survey team', skill: 'Loops with a sensor', sites: [F.windWall(30), F.windWall(62), F.windWall(94)], blocks: [...FLY, ...DATA, ...GO],
    brief: 'Nobody measured the wall, and it is different at every site. Rise a little at a time until the distance sensor can see over it, then cross and land.',
    checks: [{ k: 'did', what: 'land', zone: 'landing pad' }, { k: 'uses', what: 'sensor:distance' }], stars: [nobump, { k: 'real' }],
    hints: ['What does the distance sensor say when the wall is in front? What does it say once the drone is above it?', 'Repeat until distance is more than 100: fly up 10.', 'Up 10, repeat until distance is more than 100 (up 10), fly 92, down 150. Down stops by itself when it lands.'],
    model: 'robot.up(10)\nwhile robot.distance() <= 100:\n    robot.up(10)\nrobot.drive(92)\nrobot.down(150)', wrong: ['robot.up(40)\nrobot.drive(92)\nrobot.down(150)', 'robot.up(120)\nrobot.drive(92)\nrobot.down(150)', 'robot.up(10)\nwhile robot.distance() > 100:\n    robot.up(10)\nrobot.drive(92)\nrobot.down(150)'],
  }),
  job({
    id: 'f-drone-pads', grade: 3, title: 'Find the right pad', client: 'Farm co-op', skill: 'Repeat until', sites: [F.windPads(['blue', 'blue', 'red']), F.windPads(['blue', 'red', 'blue'])], blocks: [...FLY, ...DATA, ...GO],
    brief: 'One of three pads is red today. The colour sensor on a drone looks straight down. Fly along the row until it sees red, then land there.',
    checks: [{ k: 'did', what: 'land', zone: 'red pad' }, { k: 'uses', what: 'sensor:colour' }], stars: [nobump, { k: 'real' }],
    hints: ['How far apart are the pads? What should the drone check at each one?', 'Fly to pad 1 first. Then repeat until colour is red: fly to the next one.', 'Up 30, fly 36, repeat until colour is red (fly 34), down 30.'],
    model: 'robot.up(30)\nrobot.drive(36)\nwhile robot.colour() != "red":\n    robot.drive(34)\nrobot.down(30)', wrong: ['robot.up(30)\nrobot.drive(70)', 'robot.up(30)\nrobot.drive(36)\nwhile robot.colour() == "red":\n    robot.drive(34)', 'robot.drive(36)\nwhile robot.colour() != "red":\n    robot.drive(34)\nrobot.down(30)'],
  }),
  // Robot dog
  job({
    id: 'f-dog-stairs', grade: 1, title: 'Up and over', client: 'Power station', skill: 'Changing mode', sites: [F.plantStairs], blocks: [...WALK, 'beep', 'light'],
    brief: 'The gauge is on the far side of a set of steps that stops anything on wheels. Climb over them, then walk to the gauge.',
    checks: [{ k: 'end', zone: 'gauge' }], stars: [nobump, { k: 'maxTime', s: 9 }],
    hints: ['What happens if the dog just walks into the first step?', 'Set the legs to climb before the first step. Climbing is slow, so go back to walk after the last one.', 'Walk 14, legs climb, walk 74, legs walk, walk 14.'],
    model: 'robot.drive(14)\nrobot.stance("climb")\nrobot.drive(74)\nrobot.stance("walk")\nrobot.drive(14)', wrong: ['robot.drive(102)', 'robot.stance("crouch")\nrobot.drive(102)', 'robot.drive(14)\nrobot.stance("climb")\nrobot.drive(40)\nrobot.stance("walk")\nrobot.drive(48)'],
  }),
  job({
    id: 'f-dog-pipe', grade: 1, title: 'Under the pipe', client: 'Power station', skill: 'Changing mode', sites: [F.plantPipe], blocks: [...WALK, 'beep', 'light'],
    brief: 'A hot pipe crosses the path 17 cm above the floor. Get under it, then round the corner to the valve and beep.',
    checks: [{ k: 'end', zone: 'valve' }, { k: 'did', what: 'beep', zone: 'valve' }], stars: [nobump, { k: 'maxTime', s: 11.5 }],
    hints: ['The dog is 26 cm tall when it walks. What has to change?', 'Crouch before the pipe and stand up after it. Crouching is slow.', 'Walk 22, legs crouch, walk 30, legs walk, walk 45, turn right, walk 47, beep.'],
    model: 'robot.drive(22)\nrobot.stance("crouch")\nrobot.drive(30)\nrobot.stance("walk")\nrobot.drive(45)\nrobot.turn(90)\nrobot.drive(47)\nrobot.beep()', wrong: ['robot.drive(97)\nrobot.turn(90)\nrobot.drive(47)\nrobot.beep()', 'robot.stance("climb")\nrobot.drive(97)\nrobot.turn(90)\nrobot.drive(47)\nrobot.beep()', 'robot.drive(22)\nrobot.stance("crouch")\nrobot.drive(75)\nrobot.turn(-90)\nrobot.drive(40)\nrobot.beep()'],
  }),
  job({
    id: 'f-dog-patrol', grade: 2, title: 'Gauge patrol', client: 'Safety officer', skill: 'Loops and if', sites: [F.plantPatrol(['green', 'red', 'green']), F.plantPatrol(['green', 'green', 'red'])], blocks: [...WALK, 'beep', 'light', 'repeat', 'if', 'ifelse'],
    brief: 'Walk past three gauges. A red one means trouble, and it is a different gauge each day. Beep at the red one and stay quiet at the others.',
    checks: [{ k: 'did', what: 'beep' }, { k: 'uses', what: 'if' }, { k: 'visit', zones: ['gauge 1', 'gauge 2', 'gauge 3'] }], stars: [{ k: 'real' }, { k: 'maxTime', s: 9 }],
    hints: ['The gauges are the same distance apart. Which block does the same thing three times?', 'Inside the loop: walk to the next gauge, then check the colour.', 'Repeat 3: walk 40, if colour is red, beep.'],
    model: 'for i in range(3):\n    robot.drive(40)\n    if robot.colour() == "red":\n        robot.beep()', wrong: ['robot.drive(120)\nrobot.beep()', 'for i in range(3):\n    robot.drive(40)\nif robot.colour() == "red":\n    robot.beep()', 'for i in range(3):\n    robot.drive(20)\n    if robot.colour() == "red":\n        robot.beep()'],
  }),
  job({
    id: 'f-dog-lane', grade: 3, title: 'Three in a row', client: 'Rescue service', skill: 'Decisions in a loop', sites: [F.plantLane(['pipe', 'step', 'pipe']), F.plantLane(['step', 'step', 'pipe'])], blocks: [...WALK, ...GO, ...DATA],
    brief: 'Three obstacles, and nobody can tell you what order they come in. One program has to handle every order.',
    start: DOG_GO, checks: [{ k: 'end', zone: 'control room' }, { k: 'uses', what: 'if' }], stars: [nobump, { k: 'real' }],
    hints: ['At each obstacle the dog needs to look, decide, cross and stand up again. How many times?', 'If height ahead is less than 20, climb. If not, crouch. Then walk 34 to clear it.', 'Repeat 3: start walking, wait until distance is less than 10, stop, if height ahead is less than 20 climb, else crouch, walk 34, legs walk. After the loop, walk 14.'],
    model: dogLane(3, 'climb', 'crouch'), wrong: [dogLane(2, 'climb', 'crouch'), dogLane(3, 'crouch', 'climb'), 'robot.stance("crouch")\nrobot.drive(150)'],
  }),
  // Factory arm
  job({
    id: 'f-arm-first', grade: 1, title: 'Pick and place', client: 'Gearbox maker', skill: 'Order and height', sites: [F.armFirst], blocks: ARM,
    brief: 'Move one gearbox from the feeder on the left to the tray on the right. The gripper starts 45 cm up and the part is 8 cm tall.',
    checks: [{ k: 'placed', zone: 'tray' }], stars: [nobump, { k: 'maxBlocks', n: 7 }],
    hints: ['Watch the "Gap below" reading once the arm is over the part. What does it tell you?', 'Down to the part, pick up, back up, swing round, down, let go.', 'Turn left 90, down 37, pick up, up 37, turn right 180, down 37, let go.'],
    model: 'robot.turn(-90)\nrobot.down(37)\nrobot.grab()\nrobot.up(37)\nrobot.turn(180)\nrobot.down(37)\nrobot.release()', wrong: ['robot.turn(-90)\nrobot.down(20)\nrobot.grab()\nrobot.up(20)\nrobot.turn(180)\nrobot.down(37)\nrobot.release()', 'robot.turn(-90)\nrobot.down(37)\nrobot.grab()\nrobot.up(37)\nrobot.turn(90)\nrobot.down(37)\nrobot.release()', 'robot.turn(-90)\nrobot.down(37)\nrobot.grab()\nrobot.up(37)\nrobot.turn(180)\nrobot.down(37)'],
  }),
  job({
    id: 'f-arm-guard', grade: 2, title: 'Mind the guard', client: 'Gearbox maker', skill: 'Safe routes', sites: [F.armGuard], blocks: [...ARM, 'repeat', 'wait', 'light'],
    brief: 'The tray has moved to the far side and it is further away. A safety guard, 26 cm tall, stands between it and the feeder.',
    checks: [{ k: 'placed', zone: 'tray' }, nobump], stars: [{ k: 'maxBlocks', n: 8 }, { k: 'maxTime', s: 9 }],
    hints: ['The part hangs 8 cm below the gripper. How high must the gripper be to carry it over?', 'Lift the part well above 34 cm before you swing. Then reach out to the tray.', 'Turn left 90, down 37, pick up, up 37, turn right 90, reach out 25, down 37, let go.'],
    model: 'robot.turn(-90)\nrobot.down(37)\nrobot.grab()\nrobot.up(37)\nrobot.turn(90)\nrobot.reach(25)\nrobot.down(37)\nrobot.release()', wrong: ['robot.turn(-90)\nrobot.down(37)\nrobot.grab()\nrobot.up(15)\nrobot.turn(90)\nrobot.reach(25)\nrobot.down(15)\nrobot.release()', 'robot.turn(-90)\nrobot.down(37)\nrobot.grab()\nrobot.up(37)\nrobot.turn(90)\nrobot.down(37)\nrobot.release()', 'robot.turn(-90)\nrobot.grab()\nrobot.turn(90)\nrobot.reach(25)\nrobot.release()'],
  }),
  job({
    id: 'f-arm-sort', grade: 3, title: 'Sort by colour', client: 'Recycling plant', skill: 'Decisions and variables', sites: [F.armSort(['red', 'blue', 'blue', 'red']), F.armSort(['blue', 'red', 'red', 'red'])], blocks: [...ARM, ...DATA], maxTime: 120,
    brief: 'Four parts arrive in a pile, in any order. Red goes in the left tray, blue goes in the right. Nobody will tell you the order.',
    start: 'for i in range(4):\n    robot.down(robot.distance())\n    robot.grab()\n    robot.up(60)', checks: [{ k: 'placed', zone: 'red tray', colour: 'red', n: 2 }, { k: 'uses', what: 'if' }, { k: 'placed', zone: 'blue tray', colour: 'blue' }], stars: [nobump, { k: 'real' }],
    hints: ['The start of the program uses the gap below as the distance to go down, so it always reaches the top part. What comes after the grab?', 'Put the turn in a variable: 90 for blue, and -90 if the colour is red. Then you can undo it with 0 - side.', 'side = 90, if colour is red: side = -90. Turn side, down distance, release, up 60, turn 0 - side.'],
    model: 'for i in range(4):\n    robot.down(robot.distance())\n    robot.grab()\n    robot.up(60)\n    side = 90\n    if robot.colour() == "red":\n        side = -90\n    robot.turn(side)\n    robot.down(robot.distance())\n    robot.release()\n    robot.up(60)\n    robot.turn(0 - side)', wrong: ['for i in range(4):\n    robot.down(robot.distance())\n    robot.grab()\n    robot.up(60)\n    robot.turn(90)\n    robot.down(robot.distance())\n    robot.release()\n    robot.up(60)\n    robot.turn(-90)', 'for i in range(4):\n    robot.down(robot.distance())\n    robot.grab()\n    robot.up(60)\n    side = 90\n    if robot.colour() == "blue":\n        side = -90\n    robot.turn(side)\n    robot.down(robot.distance())\n    robot.release()\n    robot.up(60)\n    robot.turn(0 - side)', 'side = 90\nif robot.colour() == "red":\n    side = -90\nrobot.down(robot.distance())\nrobot.grab()\nrobot.up(60)\nrobot.turn(side)\nrobot.release()'],
  }),
  // Humanoid
  job({
    id: 'f-home-fetch', grade: 1, title: 'Tea is ready', client: 'Family home', skill: 'Carry and place', sites: [F.homeFetch], blocks: HANDS,
    brief: 'Carry the blue cup from one table to the other. The humanoid walks up to a table, picks up what is in front of it, and puts it down in front of it.',
    checks: [{ k: 'placed', zone: 'side table', high: 18 }], stars: [nobump, { k: 'maxBlocks', n: 6 }],
    hints: ['The robot reaches about 14 cm ahead. How close does it need to walk?', 'It has to face the second table before it lets go.', 'Walk 42, pick up, turn right, walk 90, turn left, let go.'],
    model: 'robot.drive(42)\nrobot.grab()\nrobot.turn(90)\nrobot.drive(90)\nrobot.turn(-90)\nrobot.release()', wrong: ['robot.drive(20)\nrobot.grab()\nrobot.turn(90)\nrobot.drive(90)\nrobot.turn(-90)\nrobot.release()', 'robot.drive(42)\nrobot.grab()\nrobot.turn(90)\nrobot.drive(90)\nrobot.release()', 'robot.drive(42)\nrobot.grab()\nrobot.turn(90)\nrobot.drive(50)\nrobot.turn(-90)\nrobot.release()'],
  }),
  job({
    id: 'f-home-tidy', grade: 2, title: 'Clear the floor', client: 'Busy parent', skill: 'Loops', sites: [F.homeTidy], blocks: [...HANDS, 'repeat', 'def'],
    brief: 'Three toys in a row, and one long toy box behind the robot. Work out the moves for one toy, including getting ready for the next, then repeat them.',
    checks: [{ k: 'placed', zone: 'toy box', n: 3 }, { k: 'uses', what: 'repeat' }], stars: [nobump, { k: 'maxBlocks', n: 10 }],
    hints: ['For the loop to work, the robot must end each round facing the next toy, just as it started.', 'Walk 40, pick up, turn round, walk 40, let go. Then move 40 to the side and face the sofa again.', 'Repeat 3: walk 40, pick up, right 180, walk 40, let go, left 90, walk 40, left 90.'],
    model: 'for i in range(3):\n    robot.drive(40)\n    robot.grab()\n    robot.turn(180)\n    robot.drive(40)\n    robot.release()\n    robot.turn(-90)\n    robot.drive(40)\n    robot.turn(-90)', wrong: ['for i in range(3):\n    robot.drive(40)\n    robot.grab()\n    robot.turn(180)\n    robot.drive(40)\n    robot.release()', 'for i in range(2):\n    robot.drive(40)\n    robot.grab()\n    robot.turn(180)\n    robot.drive(40)\n    robot.release()\n    robot.turn(-90)\n    robot.drive(40)\n    robot.turn(-90)', 'for i in range(3):\n    robot.drive(40)\n    robot.grab()\n    robot.turn(180)\n    robot.drive(40)\n    robot.release()\n    robot.turn(90)\n    robot.drive(40)\n    robot.turn(90)'],
  }),
  // The factory humanoid
  job({
    id: 'f-worker-line', grade: 1, title: 'Feed the line', client: 'Machine builder', skill: 'Carry and place', sites: [F.bayLine], blocks: HANDS,
    brief: 'New robot: the factory humanoid. The conveyor is waiting for a steel casing. Lift it from the bench and set it down on the belt.',
    checks: [{ k: 'placed', zone: 'conveyor', high: 10 }], stars: [nobump, { k: 'maxBlocks', n: 6 }],
    hints: ['Its hands reach about 14 cm ahead. The casing is 64 cm away.', 'Turn towards the belt, walk along, then face it again before letting go.', 'Walk 50, pick up, turn right, walk 90, turn left, let go.'],
    model: 'robot.drive(50)\nrobot.grab()\nrobot.turn(90)\nrobot.drive(90)\nrobot.turn(-90)\nrobot.release()', wrong: ['robot.drive(30)\nrobot.grab()\nrobot.turn(90)\nrobot.drive(90)\nrobot.turn(-90)\nrobot.release()', 'robot.drive(50)\nrobot.grab()\nrobot.turn(90)\nrobot.drive(90)\nrobot.release()', 'robot.drive(50)\nrobot.grab()\nrobot.turn(90)\nrobot.drive(40)\nrobot.turn(-90)\nrobot.release()'],
  }),
  job({
    id: 'f-worker-stack', grade: 3, title: 'Build the stack', client: 'Loading bay', skill: 'Variables in a loop', sites: [F.bayStack], blocks: [...HANDS, 'repeat', 'set', 'change', 'def'], maxTime: 90,
    brief: 'Three crates in a row, one pallet. Stack all three. Each crate is further away than the last, so the distance has to change every time round the loop.',
    start: 'far = 36\nfor i in range(3):\n    robot.turn(90)\n    robot.drive(far)\n    robot.turn(-90)\n    robot.grab()\n    robot.turn(-90)\n    robot.drive(far)\n    robot.turn(90)\n    robot.release()',
    checks: [{ k: 'placed', zone: 'pallet', n: 3 }, { k: 'uses', what: 'var' }], stars: [nobump, { k: 'maxBlocks', n: 11 }],
    hints: ['The first crate works. How much further away is the second one?', 'The crates are 36 cm apart. What must happen to the variable at the end of each round?', 'Add a change block as the last line inside the loop: change far by 36.'],
    model: 'far = 36\nfor i in range(3):\n    robot.turn(90)\n    robot.drive(far)\n    robot.turn(-90)\n    robot.grab()\n    robot.turn(-90)\n    robot.drive(far)\n    robot.turn(90)\n    robot.release()\n    far += 36',
    wrong: ['far = 36\nfor i in range(3):\n    robot.turn(90)\n    robot.drive(far)\n    robot.turn(-90)\n    robot.grab()\n    robot.turn(-90)\n    robot.drive(far)\n    robot.turn(90)\n    robot.release()', 'far = 36\nfor i in range(3):\n    robot.turn(90)\n    robot.drive(far)\n    robot.turn(-90)\n    robot.grab()\n    robot.turn(-90)\n    robot.drive(far)\n    robot.turn(90)\n    robot.release()\n    far += 30', 'far = 36\nfor i in range(2):\n    robot.turn(90)\n    robot.drive(far)\n    robot.turn(-90)\n    robot.grab()\n    robot.turn(-90)\n    robot.drive(far)\n    robot.turn(90)\n    robot.release()\n    far += 36'],
  }),
  // Everyday robots
  job({
    id: 'f-street-doors', grade: 1, title: 'Three doors', client: 'Local bakery', skill: 'Drives and loops', sites: [F.streetDoors], blocks: ['drive', 'back', 'right', 'left', 'beep', 'light', 'repeat'],
    brief: 'Bread for three neighbours. Stop at each door in turn and beep so they know you are there.',
    checks: [{ k: 'did', what: 'beep', zone: 'door 1' }, { k: 'did', what: 'beep', zone: 'door 2' }, { k: 'did', what: 'beep', zone: 'door 3' }], stars: [nobump, { k: 'maxBlocks', n: 5 }],
    hints: ['Get to the right row first. How far up are the doors?', 'The doors are 40 cm apart, and so is the first one from the start.', 'Drive 51, turn right, repeat 3: drive 40, beep.'],
    model: 'robot.drive(51)\nrobot.turn(90)\nfor i in range(3):\n    robot.drive(40)\n    robot.beep()', wrong: ['robot.drive(51)\nrobot.turn(90)\nrobot.drive(120)\nrobot.beep()', 'robot.drive(51)\nrobot.turn(90)\nfor i in range(2):\n    robot.drive(40)\n    robot.beep()', 'robot.drive(20)\nrobot.turn(90)\nfor i in range(3):\n    robot.drive(40)\n    robot.beep()'],
  }),
  job({
    id: 'f-street-busy', grade: 3, title: 'Busy afternoon', client: 'Grocery shop', skill: 'Waiting for the world', sites: [F.streetBusy(3, 5), F.streetBusy(5, 3)], blocks: ['drive', 'back', 'right', 'left', ...GO, ...DATA],
    brief: 'A person and a cyclist both cross your path, and their timing changes. Get to the door without anyone having to jump out of the way.',
    checks: [{ k: 'end', zone: 'front door' }, nobump, { k: 'uses', what: 'sensor:distance' }], stars: [{ k: 'real' }, { k: 'maxTime', s: 20 }],
    hints: ['Where is it safe to wait? How do you know the way is clear?', 'Drive up near the first crossing, wait until distance is more than 40, then cross. The second crossing is the same.', 'Drive 22. Repeat 2: wait until distance is more than 40, drive 52.'],
    model: 'robot.drive(22)\nfor i in range(2):\n    while robot.distance() <= 40:\n        pass\n    robot.drive(52)', wrong: ['robot.drive(126)', 'robot.drive(22)\nrobot.wait(3)\nrobot.drive(104)', 'robot.drive(22)\nfor i in range(2):\n    while robot.distance() > 40:\n        pass\n    robot.drive(52)'],
  }),
  job({
    id: 'f-clean-rows', grade: 2, title: 'Up and down', client: 'Student flat', skill: 'Loops', sites: [F.homeClean], blocks: ['drive', 'back', 'right', 'left', 'repeat', 'def', 'beep'],
    brief: 'An empty room and a cleaner 14 cm wide. Clean at least 70% of the floor in neat rows.',
    checks: [{ k: 'cover', min: 70, verb: 'Clean' }], stars: [nobump, { k: 'maxTime', s: 40 }],
    hints: ['Two rows make a pattern: up, across, down, across. What turns do you need?', 'Turn right twice at the top and left twice at the bottom. Move 13 across each time.', 'Repeat 3: drive 80, right, drive 13, right, drive 80, left, drive 13, left.'],
    model: 'for i in range(3):\n    robot.drive(80)\n    robot.turn(90)\n    robot.drive(13)\n    robot.turn(90)\n    robot.drive(80)\n    robot.turn(-90)\n    robot.drive(13)\n    robot.turn(-90)', wrong: ['for i in range(4):\n    robot.drive(80)\n    robot.turn(90)', 'for i in range(3):\n    robot.drive(80)\n    robot.turn(90)\n    robot.drive(30)\n    robot.turn(90)\n    robot.drive(80)\n    robot.turn(-90)\n    robot.drive(30)\n    robot.turn(-90)', 'robot.drive(80)'],
  }),
  job({
    id: 'f-clean-room', grade: 3, title: 'Around the furniture', client: 'Family home', skill: 'Autonomy', sites: [F.homeRoom], blocks: ['drive', 'back', 'right', 'left', ...GO, ...DATA], early: true, maxTime: 180,
    brief: 'A lived-in room with a sofa and a table, and no map. Clean 60% of the floor within 3 minutes. The run ends as soon as you get there.',
    start: 'while True:\n    robot.forward()\n    while not robot.touching():\n        pass\n    robot.stop()', checks: [{ k: 'cover', min: 60, verb: 'Clean' }], stars: [{ k: 'maxTime', s: 130 }, { k: 'maxBlocks', n: 6 }],
    hints: ['What should the cleaner do after it touches something?', 'Back up a little so it has room, then turn. If the turn is always the same, it goes round in circles.', 'After stop: drive back 5, turn right by a random amount from 95 to 160.'],
    model: CLEAN, wrong: ['while True:\n    robot.forward()\n    while not robot.touching():\n        pass\n    robot.stop()', 'while True:\n    robot.forward()\n    while not robot.touching():\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(180)', 'for i in range(4):\n    robot.drive(80)\n    robot.turn(90)'],
  }),
  // Second and third jobs for the same clients
  job({
    id: 'f-street-mats', grade: 2, title: 'Who ordered?', client: 'Local bakery', skill: 'Colour sensor', sites: [F.streetMats([52, 100, 170], 1), F.streetMats([60, 126, 176], 2), F.streetMats([46, 92, 150], 0)], blocks: ['drive', 'back', 'right', 'left', 'beep', 'light', ...GO],
    brief: 'The house that ordered has put out a red mat. It is a different house each morning, and the houses are not evenly spaced. Find the red mat, go up to that doorstep and beep.',
    checks: [{ k: 'end', zone: 'doorstep' }, { k: 'did', what: 'beep', zone: 'doorstep' }, { k: 'uses', what: 'sensor:colour' }], stars: [nobump, { k: 'real' }],
    hints: ['Can you use a fixed distance if the house changes?', 'Start driving, then wait until the colour is red. Where is the door from there?', 'Start driving, wait until colour is red, stop, drive 8, turn left, drive 36, beep.'],
    model: 'robot.forward()\nwhile robot.colour() != "red":\n    pass\nrobot.stop()\nrobot.drive(8)\nrobot.turn(-90)\nrobot.drive(36)\nrobot.beep()', wrong: ['robot.drive(84)\nrobot.turn(-90)\nrobot.drive(36)\nrobot.beep()', 'robot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.stop()\nrobot.drive(8)\nrobot.turn(-90)\nrobot.drive(36)\nrobot.beep()', 'robot.forward()\nwhile robot.colour() != "red":\n    pass\nrobot.stop()\nrobot.beep()'],
  }),
  job({
    id: 'f-street-round', grade: 3, title: 'The whole round', client: 'Local bakery', skill: 'Joining programs together', sites: [F.streetRound(124, 3), F.streetRound(130, 6)], blocks: ['drive', 'back', 'right', 'left', ...GO, ...DATA],
    brief: 'The bakery has moved across the road. Stop at the yellow line, wait for a gap, cross, then beep at all three doors. You have written both halves of this before.',
    checks: [{ k: 'did', what: 'beep', zone: 'door 1' }, { k: 'did', what: 'beep', zone: 'door 2' }, { k: 'did', what: 'beep', zone: 'door 3' }, nobump, { k: 'uses', what: 'sensor:distance' }], stars: [{ k: 'real' }, { k: 'maxTime', s: 26 }],
    hints: ['Which of your old programs gets you over the road? Which one does the doors?', 'Make two blocks of your own, cross and doors. Test each one by itself first.', 'Start driving, wait until colour is yellow, stop, wait until distance is more than 60, drive 80, turn right, repeat 3: drive 40, beep.'],
    model: 'def cross():\n    robot.forward()\n    while robot.colour() != "yellow":\n        pass\n    robot.stop()\n    while robot.distance() <= 60:\n        pass\n    robot.drive(80)\n\ndef doors():\n    for i in range(3):\n        robot.drive(40)\n        robot.beep()\n\ncross()\nrobot.turn(90)\ndoors()',
    wrong: ['robot.drive(100)\nrobot.turn(90)\nfor i in range(3):\n    robot.drive(40)\n    robot.beep()', 'robot.forward()\nwhile robot.colour() != "yellow":\n    pass\nrobot.stop()\nrobot.drive(80)\nrobot.turn(90)\nfor i in range(3):\n    robot.drive(40)\n    robot.beep()', 'robot.forward()\nwhile robot.colour() != "yellow":\n    pass\nrobot.stop()\nwhile robot.distance() <= 60:\n    pass\nrobot.drive(80)'],
  }),
  job({
    id: 'f-worker-check', grade: 2, title: 'Quality check', client: 'Loading bay', skill: 'Loops and if', sites: [F.bayCheck(['blue', 'red', 'blue']), F.bayCheck(['red', 'blue', 'blue']), F.bayCheck(['blue', 'blue', 'red'])], blocks: [...HANDS, 'repeat', 'if', 'ifelse', 'def'], maxTime: 90,
    brief: 'Three crates on the line, and one was damaged on the way in. It has a red label. Carry that one back to repairs and leave the good ones where they are.',
    checks: [{ k: 'placed', zone: 'repair bay', colour: 'red' }, { k: 'placed', zone: 'line', colour: 'blue' }, { k: 'uses', what: 'if' }], stars: [nobump, { k: 'real' }],
    hints: ['What is the same at every crate, and what only happens at one of them?', 'Walk up to a crate, and if the colour is red, carry it to repairs and come back. Then move along to the next crate whatever happened.', 'Repeat 3: walk 18, if colour is red (pick up, right 180, walk 28, let go, right 180, walk 28), back 18, turn right, walk 40, turn left.'],
    model: 'for i in range(3):\n    robot.drive(18)\n    if robot.colour() == "red":\n        robot.grab()\n        robot.turn(180)\n        robot.drive(28)\n        robot.release()\n        robot.turn(180)\n        robot.drive(28)\n    robot.drive(-18)\n    robot.turn(90)\n    robot.drive(40)\n    robot.turn(-90)',
    wrong: ['for i in range(3):\n    robot.drive(18)\n    robot.grab()\n    robot.turn(180)\n    robot.drive(28)\n    robot.release()\n    robot.turn(180)\n    robot.drive(10)\n    robot.turn(90)\n    robot.drive(40)\n    robot.turn(-90)', 'robot.turn(90)\nrobot.drive(40)\nrobot.turn(-90)\nrobot.drive(18)\nrobot.grab()\nrobot.turn(180)\nrobot.drive(28)\nrobot.release()', 'for i in range(3):\n    robot.drive(18)\n    if robot.colour() == "blue":\n        robot.grab()\n        robot.turn(180)\n        robot.drive(28)\n        robot.release()\n        robot.turn(180)\n        robot.drive(28)\n    robot.drive(-18)\n    robot.turn(90)\n    robot.drive(40)\n    robot.turn(-90)'],
  }),
  job({
    id: 'f-home-table', grade: 3, title: 'Set the table', client: 'Family home', skill: 'Your own blocks', sites: [F.homeTable], blocks: [...HANDS, 'repeat', 'set', 'change', 'def'], maxTime: 90,
    brief: 'Three cups on the counter, all wanted on the table. They are not the same distance apart, so a plain loop will miss one. Write the part that never changes once, as your own block.',
    checks: [{ k: 'placed', zone: 'table', n: 3, high: 18 }, { k: 'uses', what: 'def' }], stars: [nobump, { k: 'maxTime', s: 45 }],
    hints: ['Which moves are exactly the same for every cup?', 'Make a block called serve: pick up, turn round, walk 38, let go, turn round, walk 38. Then only the steps sideways are different.', 'serve, turn right, walk 36, turn left, serve, turn right, walk 58, turn left, serve.'],
    model: 'def serve():\n    robot.grab()\n    robot.turn(180)\n    robot.drive(38)\n    robot.release()\n    robot.turn(180)\n    robot.drive(38)\n\ndef along(cm):\n    robot.turn(90)\n    robot.drive(cm)\n    robot.turn(-90)\n\nserve()\nalong(36)\nserve()\nalong(58)\nserve()',
    wrong: ['def serve():\n    robot.grab()\n    robot.turn(180)\n    robot.drive(38)\n    robot.release()\n    robot.turn(180)\n    robot.drive(38)\n\nfor i in range(3):\n    serve()\n    robot.turn(90)\n    robot.drive(36)\n    robot.turn(-90)', 'def serve():\n    robot.grab()\n    robot.turn(180)\n    robot.drive(20)\n    robot.release()\n    robot.turn(180)\n    robot.drive(20)\n\nserve()\nrobot.turn(90)\nrobot.drive(36)\nrobot.turn(-90)\nserve()\nrobot.turn(90)\nrobot.drive(58)\nrobot.turn(-90)\nserve()', 'robot.grab()\nrobot.turn(180)\nrobot.drive(38)\nrobot.release()'],
  }),
  job({
    id: 'f-clean-spill', grade: 2, title: 'Something on the floor', client: 'Student flat', skill: 'Colour sensor and loops', sites: [F.homeSpill(48), F.homeSpill(84), F.homeSpill(104)], blocks: ['drive', 'back', 'right', 'left', 'repeat', 'light', 'beep', ...GO],
    brief: 'Somebody dropped their pasta sauce in the hall and said nothing. Find the red patch, wherever it is, go over it three times, then turn the light green while you are still on it.',
    checks: [{ k: 'did', what: 'light', colour: 'green', zone: 'spill' }, { k: 'uses', what: 'sensor:colour' }, { k: 'uses', what: 'repeat' }], stars: [nobump, { k: 'real' }],
    hints: ['How will the cleaner know it has reached the spill?', 'Once it has found the red, a loop can do the scrubbing: forward over it, then back.', 'Start driving, wait until colour is red, stop, repeat 3: drive 24, back 24. Then drive 14 and light green.'],
    model: 'robot.forward()\nwhile robot.colour() != "red":\n    pass\nrobot.stop()\nfor i in range(3):\n    robot.drive(24)\n    robot.drive(-24)\nrobot.drive(14)\nrobot.light("green")', wrong: ['robot.drive(48)\nfor i in range(3):\n    robot.drive(24)\n    robot.drive(-24)\nrobot.drive(14)\nrobot.light("green")', 'robot.forward()\nwhile robot.colour() != "red":\n    pass\nrobot.stop()\nrobot.drive(14)\nrobot.light("green")', 'robot.forward()\nwhile robot.colour() != "green":\n    pass\nrobot.stop()\nfor i in range(3):\n    robot.drive(24)\n    robot.drive(-24)\nrobot.light("green")'],
  }),
  job({
    id: 'f-clean-dock', grade: 3, title: 'Home before it goes flat', client: 'Student flat', skill: 'Planning the way back', sites: [F.homeDock], blocks: ['drive', 'back', 'right', 'left', 'repeat', 'def', 'beep', ...GO, ...DATA],
    brief: 'A cleaner that stops in the middle of the floor with an empty battery is no use to anyone. Clean at least 70% of the floor and finish back on the dock.',
    checks: [{ k: 'cover', min: 70, verb: 'Clean' }, { k: 'end', zone: 'dock' }], stars: [nobump, { k: 'maxTime', s: 44 }],
    hints: ['Where does your row program leave the cleaner, and which way is it facing?', 'Do the rows exactly as before. Then work out one turn and one drive that take it back along the bottom wall.', 'Repeat 3: drive 80, right, drive 13, right, drive 80, left, drive 13, left. Then turn left and drive 78.'],
    model: 'for i in range(3):\n    robot.drive(80)\n    robot.turn(90)\n    robot.drive(13)\n    robot.turn(90)\n    robot.drive(80)\n    robot.turn(-90)\n    robot.drive(13)\n    robot.turn(-90)\nrobot.turn(-90)\nrobot.drive(78)', wrong: ['for i in range(3):\n    robot.drive(80)\n    robot.turn(90)\n    robot.drive(13)\n    robot.turn(90)\n    robot.drive(80)\n    robot.turn(-90)\n    robot.drive(13)\n    robot.turn(-90)', 'robot.drive(80)\nrobot.drive(-80)', 'for i in range(3):\n    robot.drive(80)\n    robot.turn(90)\n    robot.drive(13)\n    robot.turn(90)\n    robot.drive(80)\n    robot.turn(-90)\n    robot.drive(13)\n    robot.turn(-90)\nrobot.turn(90)\nrobot.drive(78)'],
  }),
]

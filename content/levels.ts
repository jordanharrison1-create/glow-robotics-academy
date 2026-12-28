import type { Check, Program, Site } from '../engine/types.ts'
import { parsePython } from '../engine/python.ts'
import type { Goal } from '../engine/judge.ts'
import * as S from './sites.ts'

// Every challenge, with its model answer and three common wrong answers. tests/levels.test.ts runs
// all of them: if our own answer can't pass, or a wrong one does, the test fails.
// Programs are written as Python here because it is compact; the editor shows them as blocks.

export type BlockId =
  | 'drive' | 'back' | 'right' | 'left' | 'go' | 'stop' | 'speed' | 'wait' | 'repeat' | 'forever' | 'until' | 'waitUntil' | 'if' | 'ifelse' | 'set' | 'change' | 'light' | 'beep' | 'show' | 'def' | 'call'
export type Level = Goal & {
  id: string
  module: number
  title: string
  brief: string
  /** One program must pass every site in the list. */
  sites: Site[]
  blocks: BlockId[]
  python?: boolean
  start?: string
  /** A partly built program for students who want an easier way in. */
  easier?: string
  stars: [Check, Check]
  hints: [string, string, string]
  model: string
  wrong: [string, string, string]
  stretch?: boolean
  /** The lines of the answer are given out of order, with these extra ones that don't belong. */
  arrange?: string[]
  /** Set on job board missions. */
  job?: { grade: 1 | 2 | 3; client: string; skill: string }
}

const MOVE: BlockId[] = ['drive', 'back', 'right', 'left']
const LOOP: BlockId[] = [...MOVE, 'repeat']
const OUT: BlockId[] = ['light', 'beep']
const SENSE: BlockId[] = [...MOVE, 'go', 'stop', 'waitUntil', 'speed', 'wait', ...OUT]
const ALL: BlockId[] = [...SENSE, 'show', 'repeat', 'forever', 'until', 'if', 'ifelse', 'set', 'change', 'def']
const FINDWAY = `while not robot.at("exit"):
    robot.forward()
    while not (robot.distance() < 10 or robot.at("exit")):
        pass
    robot.stop()
    if not robot.at("exit"):
        robot.turn(90)
        if robot.distance() < 20:
            robot.turn(180)`

export const LEVELS: Level[] = [
  // ---------- 0 Switch On ----------
  {
    id: 'm0-first', module: 0, title: 'First delivery', sites: [S.whFirst], blocks: ['drive'],
    brief: 'The loading bay is straight ahead. Change the number so the robot stops inside it.',
    start: 'robot.drive(40)', checks: [{ k: 'end', zone: 'loading bay' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 1 }],
    hints: ['How far did the robot get, and how much further is the bay?', 'Tap the 40 in the drive block. The middle of the bay is a bit over twice as far.', 'Try drive forward 90 cm.'],
    model: 'robot.drive(90)', wrong: ['robot.drive(40)', 'robot.drive(130)', 'robot.drive(9)'],
  },
  {
    id: 'm0-bay4', module: 0, title: 'The route is blocked', sites: [S.whBlocked], blocks: ['drive', 'right', 'left'],
    brief: 'Crates have fallen across the main aisle. Reach bay 4 by the side aisle on the right.',
    start: 'robot.drive(50)', easier: 'robot.drive(50)\nrobot.turn(90)', checks: [{ k: 'end', zone: 'bay 4' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 3 }],
    hints: ['Which way must the robot face to see bay 4?', 'You need three blocks: drive, turn right, drive.', 'Drive 50, turn right 90, then drive about 85.'],
    model: 'robot.drive(50)\nrobot.turn(90)\nrobot.drive(85)', wrong: ['robot.drive(90)\nrobot.turn(90)\nrobot.drive(85)', 'robot.drive(50)\nrobot.turn(-90)\nrobot.drive(85)', 'robot.drive(50)\nrobot.drive(85)'],
  },
  {
    id: 'm0-stretch', module: 0, title: 'Two bays, one shift', sites: [S.whTwoBays], blocks: MOVE, stretch: true,
    brief: 'Visit bay 4 on the right, then finish in bay 2 on the far left.',
    checks: [{ k: 'visit', zones: ['bay 4', 'bay 2'] }, { k: 'end', zone: 'bay 2' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 4 }],
    hints: ['Once you are in bay 4, where is bay 2?', 'The robot can reverse. It does not have to turn round.', 'Drive 50, turn right 90, drive 84, then drive back about 168.'],
    model: 'robot.drive(50)\nrobot.turn(90)\nrobot.drive(84)\nrobot.drive(-168)', wrong: ['robot.drive(50)\nrobot.turn(-90)\nrobot.drive(84)', 'robot.drive(50)\nrobot.turn(90)\nrobot.drive(84)', 'robot.drive(50)\nrobot.turn(90)\nrobot.drive(84)\nrobot.drive(168)'],
  },
  // ---------- 1 Build the Robot ----------
  {
    id: 'm1-check', module: 1, title: 'System check', sites: [S.trackCheck], blocks: ['drive', 'light', 'beep'],
    brief: 'Test the parts you fitted. Drive onto the blue square, then turn the light on and beep.',
    start: 'robot.drive(30)', easier: 'robot.drive(50)\nrobot.light("teal")', checks: [{ k: 'end', zone: 'blue square' }, { k: 'did', what: 'light', zone: 'blue square' }, { k: 'did', what: 'beep', zone: 'blue square' }],
    stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 3 }],
    hints: ['Watch the colour reading. What does it say when the robot is over the square?', 'Order matters. Drive first, then the light, then the beep.', 'Drive about 52, light on, beep.'],
    model: 'robot.drive(52)\nrobot.light("teal")\nrobot.beep()', wrong: ['robot.light("teal")\nrobot.beep()\nrobot.drive(52)', 'robot.drive(30)\nrobot.light("teal")\nrobot.beep()', 'robot.drive(52)\nrobot.beep()'],
  },
  {
    id: 'm1-stretch', module: 1, title: 'Parking sensor', sites: [S.trackCheck], blocks: ['drive', 'back', 'light', 'beep'], stretch: true,
    brief: 'Stop between 4 and 8 cm from the crate without touching it, then beep. Run it once, read the distance, and work out how much further to go.',
    checks: [{ k: 'gap', min: 4, max: 8 }, { k: 'did', what: 'beep' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 2 }],
    hints: ['Run it once. What does distance say when it stops?', 'If distance says 20 and you want 6, how much further can it go?', 'Drive 58, then beep.'],
    model: 'robot.drive(58)\nrobot.beep()', wrong: ['robot.drive(72)\nrobot.beep()', 'robot.drive(40)\nrobot.beep()', 'robot.drive(58)'],
  },
  // ---------- 2 First Code ----------
  {
    id: 'm2-fix', module: 2, title: 'One block out of place', sites: [S.trackSwap], blocks: MOVE,
    brief: 'All five blocks are right and so are the numbers, but one block is in the wrong place. Move it so the robot misses the crate and stops on the mark.',
    start: 'robot.turn(90)\nrobot.drive(40)\nrobot.drive(60)\nrobot.turn(-90)\nrobot.drive(20)', checks: [{ k: 'end', zone: 'mark' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 5 }],
    hints: ['Run it. Which block sends the robot towards the crate, and when should that happen?', 'The robot has to drive up past the crate before it turns.', 'Tap turn right 90, then use the arrow to move it below drive 40.'],
    model: 'robot.drive(40)\nrobot.turn(90)\nrobot.drive(60)\nrobot.turn(-90)\nrobot.drive(20)', wrong: ['robot.turn(90)\nrobot.drive(40)\nrobot.drive(60)\nrobot.turn(-90)\nrobot.drive(20)', 'robot.drive(40)\nrobot.drive(60)\nrobot.turn(90)\nrobot.turn(-90)\nrobot.drive(20)', 'robot.drive(40)\nrobot.turn(-90)\nrobot.drive(60)\nrobot.turn(90)\nrobot.drive(20)'],
  },
  {
    id: 'm2-corner', module: 2, title: 'Up and across', sites: [S.trackCorner], blocks: ['drive', 'right', 'left'],
    brief: 'The mark has moved to the top right. Get there with drives and turns.',
    easier: 'robot.drive(60)\nrobot.turn(90)', checks: [{ k: 'end', zone: 'mark' }], stars: [{ k: 'maxBlocks', n: 3 }, { k: 'maxTime', s: 8 }],
    hints: ['What are the two directions the robot has to travel?', 'Drive up, turn right, drive across. Each drive is about 60 cm.', 'Drive 60, turn right 90, drive 60.'],
    model: 'robot.drive(60)\nrobot.turn(90)\nrobot.drive(60)', wrong: ['robot.turn(90)\nrobot.drive(60)\nrobot.drive(60)', 'robot.drive(60)\nrobot.turn(-90)\nrobot.drive(60)', 'robot.drive(60)\nrobot.turn(45)\nrobot.drive(60)'],
  },
  {
    id: 'm2-stretch', module: 2, title: 'Through the gate', sites: [S.trackGate], blocks: MOVE, stretch: true,
    brief: 'Go through the blue gate first, then stop on the mark. Miss the crate.',
    checks: [{ k: 'visit', zones: ['gate', 'mark'] }, { k: 'end', zone: 'mark' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 5 }],
    hints: ['Sketch the route on paper first. How many turns does it have?', 'Up, across through the gate, then down to the mark.', 'Drive 64, right 90, drive 68, right 90, drive 56.'],
    model: 'robot.drive(64)\nrobot.turn(90)\nrobot.drive(68)\nrobot.turn(90)\nrobot.drive(56)', wrong: ['robot.drive(64)\nrobot.turn(90)\nrobot.drive(68)', 'robot.turn(90)\nrobot.drive(68)', 'robot.drive(30)\nrobot.turn(90)\nrobot.drive(68)\nrobot.turn(90)\nrobot.drive(22)'],
  },
  // ---------- 3 Mower 1 ----------
  {
    id: 'm3-long', module: 3, title: 'A square, the long way', sites: [S.mower1], blocks: MOVE,
    brief: 'Mow the edge of the lawn: visit corners 1, 2 and 3, then get back to the start. This program is half done.',
    start: 'robot.drive(70)\nrobot.turn(90)\nrobot.drive(70)\nrobot.turn(90)', checks: [{ k: 'visit', zones: ['corner 1', 'corner 2', 'corner 3'] }, { k: 'home', within: 5 }], stars: [{ k: 'cover', min: 25 }, { k: 'maxBlocks', n: 8 }],
    hints: ['How many sides has a square? How many are here already?', 'Add the same two blocks again, twice.', 'You need drive 70, turn right 90, four times in all.'],
    model: 'robot.drive(70)\nrobot.turn(90)\nrobot.drive(70)\nrobot.turn(90)\nrobot.drive(70)\nrobot.turn(90)\nrobot.drive(70)\nrobot.turn(90)',
    wrong: ['robot.drive(70)\nrobot.turn(90)\nrobot.drive(70)\nrobot.turn(90)', 'robot.drive(70)\nrobot.turn(90)\nrobot.drive(70)\nrobot.turn(90)\nrobot.drive(70)\nrobot.turn(90)\nrobot.drive(40)', 'robot.drive(100)\nrobot.turn(90)\nrobot.drive(100)'],
  },
  {
    id: 'm3-repeat', module: 3, title: 'A square, the short way', sites: [S.mower1], blocks: LOOP,
    brief: 'Same square, far less code. Use one repeat block, and finish within 5 cm of the start.',
    easier: 'for i in range(2):\n    robot.drive(70)\n    robot.turn(90)', checks: [{ k: 'visit', zones: ['corner 1', 'corner 2', 'corner 3'] }, { k: 'home', within: 5 }, { k: 'uses', what: 'repeat' }], stars: [{ k: 'maxBlocks', n: 3 }, { k: 'maxTime', s: 18 }],
    hints: ['Which two blocks did you copy again and again?', 'Put drive and turn inside a repeat. How many times should it run?', 'Repeat 4 times: drive 70, turn right 90.'],
    model: 'for i in range(4):\n    robot.drive(70)\n    robot.turn(90)', wrong: ['for i in range(3):\n    robot.drive(70)\n    robot.turn(90)', 'for i in range(4):\n    robot.drive(70)\nrobot.turn(90)', 'for i in range(4):\n    robot.drive(70)\n    robot.turn(80)'],
  },
  {
    id: 'm3-stretch', module: 3, title: 'Stripes', sites: [S.mowerOpen], blocks: LOOP, stretch: true,
    brief: 'Mow at least 65% of the lawn by going up and down in stripes.',
    checks: [{ k: 'cover', min: 65 }], stars: [{ k: 'cover', min: 75 }, { k: 'maxBlocks', n: 10 }],
    hints: ['After one stripe, how does the robot line up for the next?', 'The robot mows 14 cm wide. Move across about 12 cm, turn back, and repeat.', 'Repeat 3 times: drive 78, right 90, drive 12, right 90, drive 78, left 90, drive 12, left 90. Then add one last drive 78 after the loop.'],
    model: 'for i in range(3):\n    robot.drive(78)\n    robot.turn(90)\n    robot.drive(12)\n    robot.turn(90)\n    robot.drive(78)\n    robot.turn(-90)\n    robot.drive(12)\n    robot.turn(-90)\nrobot.drive(78)',
    wrong: ['for i in range(4):\n    robot.drive(72)\n    robot.turn(90)', 'for i in range(6):\n    robot.drive(72)\n    robot.turn(90)\n    robot.drive(12)', 'for i in range(2):\n    robot.drive(72)\n    robot.turn(90)\n    robot.drive(12)\n    robot.turn(90)\n    robot.drive(72)\n    robot.turn(-90)\n    robot.drive(12)\n    robot.turn(-90)'],
  },
  // ---------- 4 Mower 2 ----------
  {
    id: 'm4-first', module: 4, title: 'Past the pool', sites: [S.mower2b], blocks: ['drive', 'right', 'left', 'back'],
    brief: 'Plan before you code. Visit checkpoints 1, 2 and 3 on the grass. If a wheel touches the pool, the run ends.',
    start: 'robot.drive(66)', easier: 'robot.drive(66)\nrobot.drive(-22)\nrobot.turn(90)', checks: [{ k: 'visit', zones: ['checkpoint 1', 'checkpoint 2', 'checkpoint 3'] }, { k: 'end', zone: 'checkpoint 3' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 4 }],
    hints: ['The robot starts facing down the garden. Which way is its right?', 'Checkpoint 2 is behind checkpoint 1. You could reverse to it.', 'Drive 66, drive back 22, turn right 90, drive 64.'],
    model: 'robot.drive(66)\nrobot.drive(-22)\nrobot.turn(90)\nrobot.drive(64)', wrong: ['robot.drive(20)\nrobot.turn(90)\nrobot.drive(64)', 'robot.drive(66)\nrobot.drive(-22)\nrobot.turn(-90)\nrobot.drive(64)', 'robot.drive(66)\nrobot.turn(90)\nrobot.drive(64)'],
  },
  {
    id: 'm4-block', module: 4, title: 'Around the pool', sites: [S.mower2], blocks: [...LOOP, 'beep', 'def'],
    brief: 'Visit all four checkpoints in order. At each one the robot beeps, then turns right. Make your own block for that, so you write it once and use it four times.',
    easier: 'def corner():\n    robot.beep()\n    robot.turn(90)\n\nrobot.drive(68)\ncorner()', checks: [{ k: 'visit', zones: ['checkpoint 1', 'checkpoint 2', 'checkpoint 3', 'checkpoint 4'] }, { k: 'end', zone: 'checkpoint 4' }, { k: 'did', what: 'beep', n: 4 }, { k: 'uses', what: 'def' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 11 }],
    hints: ['Which two things happen at every checkpoint?', 'Make a block called corner with beep and turn right 90 inside it. Then add corner after each drive.', 'Drive 68, corner, drive 64, corner, drive 24, corner, drive 38, corner.'],
    model: 'def corner():\n    robot.beep()\n    robot.turn(90)\n\nrobot.drive(68)\ncorner()\nrobot.drive(64)\ncorner()\nrobot.drive(24)\ncorner()\nrobot.drive(38)\ncorner()',
    wrong: ['robot.drive(68)\nrobot.beep()\nrobot.turn(90)\nrobot.drive(64)\nrobot.beep()\nrobot.turn(90)\nrobot.drive(24)\nrobot.beep()\nrobot.turn(90)\nrobot.drive(38)\nrobot.beep()', 'def corner():\n    robot.turn(90)\n\nrobot.drive(68)\ncorner()\nrobot.drive(64)\ncorner()\nrobot.drive(24)\ncorner()\nrobot.drive(38)', 'def corner():\n    robot.beep()\n    robot.turn(90)\n\nrobot.drive(68)\ncorner()\nrobot.drive(64)\ncorner()\nrobot.drive(60)\ncorner()\nrobot.drive(38)\ncorner()'],
  },
  {
    id: 'm4-stretch', module: 4, title: 'Finish the job', sites: [S.mower3], blocks: [...LOOP, 'def'], stretch: true,
    brief: 'No checkpoints this time. Mow at least 60% of the grass and stay out of the pool.',
    checks: [{ k: 'cover', min: 60 }], stars: [{ k: 'nobump' }, { k: 'cover', min: 75 }],
    hints: ['The lawn is an L shape. Which part would you mow first?', 'Do the tall strip on the right, then stripe the area under the pool.', 'Go down the right side and back up 12 cm across. Come down again, then stripe left and right.'],
    model: 'robot.drive(68)\nrobot.drive(-68)\nrobot.turn(90)\nrobot.drive(4)\nrobot.turn(-90)\nrobot.drive(68)\nrobot.turn(90)\nrobot.drive(62)\nrobot.turn(90)\nrobot.drive(12)\nrobot.turn(90)\nrobot.drive(70)\nrobot.turn(-90)\nrobot.drive(13)\nrobot.turn(-90)\nrobot.drive(72)',
    wrong: ['robot.drive(68)\nrobot.turn(90)\nrobot.drive(64)', 'robot.drive(20)\nrobot.turn(90)\nrobot.drive(60)', 'for i in range(4):\n    robot.drive(68)\n    robot.turn(90)'],
  },
  // ---------- 5 Sense ----------
  {
    id: 'm5-stop', module: 5, title: 'Stop in time', sites: [S.whStop(30), S.whStop(62)], blocks: ['go', 'stop', 'waitUntil', 'drive', 'light', 'speed'],
    brief: 'The crate moves between runs, so a fixed distance will not work. Stop 5 to 15 cm from it, every time.',
    start: 'robot.forward()\nwhile robot.distance() >= 60:\n    pass\nrobot.stop()', checks: [{ k: 'gap', min: 5, max: 15 }, { k: 'uses', what: 'sensor:distance' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 3 }],
    hints: ['When should the robot stop? Say it as a sentence that starts with "when the distance is".', 'The program already waits for the sensor. Which number is wrong?', 'Wait until distance is less than 12, then stop.'],
    model: 'robot.forward()\nwhile robot.distance() >= 12:\n    pass\nrobot.stop()', wrong: ['robot.drive(78)', 'robot.forward()\nwhile robot.distance() >= 60:\n    pass\nrobot.stop()', 'robot.forward()\nwhile robot.distance() <= 12:\n    pass\nrobot.stop()'],
  },
  {
    id: 'm5-dock', module: 5, title: 'Three sensors, one delivery', sites: [S.whSense(0), S.whSense(6)], blocks: SENSE,
    brief: 'Four steps. Stop near the crate and turn the light on. Turn right. Beep when you cross the blue line. Stop when the bumper touches the dock. The first stop is written for you.',
    start: 'robot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()', easier: 'robot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()\nrobot.light("red")\nrobot.turn(90)\nrobot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.beep()',
    checks: [{ k: 'did', what: 'light' }, { k: 'did', what: 'beep', zone: 'blue line' }, { k: 'did', what: 'touch' }, { k: 'uses', what: 'sensor:distance' }, { k: 'uses', what: 'sensor:colour' }, { k: 'uses', what: 'sensor:touch' }], stars: [{ k: 'end', zone: 'dock' }, { k: 'maxBlocks', n: 11 }],
    hints: ['Which sensor answers each question: how near, what colour, have I arrived?', 'Three times you need the same shape: start driving, wait until a sensor says something, then act.', 'After the turn: start driving, wait until colour is blue, beep, wait until touching, stop.'],
    model: 'robot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()\nrobot.light("red")\nrobot.turn(90)\nrobot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.beep()\nwhile not robot.touching():\n    pass\nrobot.stop()',
    wrong: ['robot.drive(50)\nrobot.light("red")\nrobot.turn(90)\nrobot.drive(50)\nrobot.beep()\nrobot.drive(50)', 'robot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()\nrobot.light("red")\nrobot.turn(90)\nrobot.forward()\nwhile robot.colour() != "yellow":\n    pass\nrobot.beep()\nwhile not robot.touching():\n    pass\nrobot.stop()', 'robot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()\nrobot.light("red")\nrobot.turn(-90)\nrobot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.beep()\nwhile not robot.touching():\n    pass\nrobot.stop()'],
  },
  {
    id: 'm5-stretch', module: 5, title: 'Line scanner', sites: [S.whLine(50), S.whLine(86)], blocks: SENSE, stretch: true,
    brief: 'The blue scan line moves between runs. Stop on it, turn the light blue and beep, then stay there.',
    checks: [{ k: 'end', zone: 'scan area' }, { k: 'did', what: 'light', colour: 'blue', zone: 'blue line' }, { k: 'did', what: 'beep', zone: 'blue line' }], stars: [{ k: 'maxBlocks', n: 5 }, { k: 'maxTime', s: 5.5 }],
    hints: ['Which sensor looks down at the floor?', 'Start driving, wait until colour is blue, then stop.', 'To beat the time star, set the speed to 40 first. The robot will use one more block.'],
    model: 'robot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.stop()\nrobot.light("blue")\nrobot.beep()', wrong: ['robot.drive(90)\nrobot.light("blue")\nrobot.beep()', 'robot.forward()\nwhile robot.colour() != "blue":\n    pass\nrobot.light("red")\nrobot.stop()\nrobot.beep()', 'robot.forward()\nwhile robot.distance() >= 20:\n    pass\nrobot.stop()\nrobot.light("blue")\nrobot.beep()'],
  },
  // ---------- 6 Decide ----------
  {
    id: 'm6-look', module: 6, title: 'Look left first', sites: [S.junction('right')], blocks: [...SENSE, 'if', 'ifelse'],
    brief: 'The robot stops at the junction and looks left. If the way is clear, drive to the survivor.',
    start: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)', checks: [{ k: 'end', zone: 'survivor' }, { k: 'uses', what: 'if' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 6 }],
    hints: ['After it turns left, what does the distance reading say?', 'A big distance means a clear path. Put a drive inside an if block.', 'If distance is more than 40, drive 58.'],
    model: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() > 40:\n    robot.drive(58)', wrong: ['robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < 40:\n    robot.drive(58)', 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)', 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nif robot.distance() > 40:\n    robot.drive(58)'],
  },
  {
    id: 'm6-both', module: 6, title: 'Two buildings, one program', sites: [S.junction('right'), S.junction('left')], blocks: [...SENSE, 'if', 'ifelse'],
    brief: 'One building is blocked on the right, the other on the left. The same program must find the survivor in both.',
    start: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)', easier: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < 40:\n    robot.beep()\nrobot.drive(58)',
    checks: [{ k: 'end', zone: 'survivor' }, { k: 'uses', what: 'if' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 7 }],
    hints: ['If the left is blocked, where must the survivor be?', 'If distance is small after looking left, turn all the way round.', 'If distance is less than 40, turn right 180. After the if block, drive 58.'],
    model: 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < 40:\n    robot.turn(180)\nrobot.drive(58)', wrong: ['robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nrobot.drive(58)', 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() > 40:\n    robot.turn(180)\nrobot.drive(58)', 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < 40:\n    robot.turn(90)\nrobot.drive(58)'],
  },
  {
    id: 'm6-stretch', module: 6, title: 'No map', sites: [S.rescueMaze, S.rescueMaze2], blocks: [...SENSE, 'if', 'ifelse', 'repeat', 'until'], stretch: true, maxTime: 150,
    brief: 'Two buildings full of corners and no map. Repeat the same decision until the robot reaches the exit.',
    easier: 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)', early: true,
    checks: [{ k: 'end', zone: 'exit' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 9 }],
    hints: ['At every corner, only one side is open. How can the robot find out which?', 'Drive to the wall, turn right, and check the distance. If it is blocked, turn all the way round.', 'Repeat until at exit: start driving, wait until distance is less than 10, stop, turn right 90, if distance is less than 20 turn right 180.'],
    model: 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)\n    if robot.distance() < 20:\n        robot.turn(180)', wrong: ['while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)', 'robot.drive(72)\nrobot.turn(90)\nrobot.drive(72)\nrobot.turn(90)\nrobot.drive(36)\nrobot.turn(-90)\nrobot.drive(72)', 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)\n    if robot.distance() > 20:\n        robot.turn(180)'],
  },
  // ---------- 7 Debugging Detective ----------
  {
    id: 'm7-two', module: 7, title: 'Two faults, one robot', sites: [S.wardOne], blocks: [...LOOP, ...OUT],
    brief: 'Bed 3 is waiting for clean linen. This program has two faults, so fixing one will not look like success. Find them one at a time, then beep at bed 3.',
    start: 'robot.light("blue")\nfor i in range(2):\n    robot.drive(34)\nrobot.turn(90)\nrobot.drive(25)\nrobot.beep()', checks: [{ k: 'end', zone: 'bed 3' }, { k: 'did', what: 'beep', zone: 'bed 3' }], stars: [{ k: 'nobump' }, { k: 'maxBlocks', n: 6 }],
    hints: ['Forget the end of the run. Where does the robot turn, and is that beside bed 3?', 'First fault: it turns too soon, so check how many times the loop runs. Then watch which way it turns.', 'Change repeat 2 to repeat 3. Then change turn right 90 to turn left 90.'],
    model: 'robot.light("blue")\nfor i in range(3):\n    robot.drive(34)\nrobot.turn(-90)\nrobot.drive(25)\nrobot.beep()', wrong: ['robot.light("blue")\nfor i in range(3):\n    robot.drive(34)\nrobot.turn(90)\nrobot.drive(25)\nrobot.beep()', 'robot.light("blue")\nfor i in range(2):\n    robot.drive(34)\nrobot.turn(-90)\nrobot.drive(25)\nrobot.beep()', 'robot.light("blue")\nfor i in range(4):\n    robot.drive(34)\nrobot.turn(-90)\nrobot.drive(25)\nrobot.beep()'],
  },
  // ---------- 8 Python ----------
  {
    id: 'm8-edit', module: 8, title: 'Read it, change it', sites: [S.whFirst], blocks: ALL, python: true,
    brief: 'The same loading bay as day one, now in Python. The loop drives a few short steps. Change one number so the robot stops in the bay.',
    start: 'steps = 3\n\nfor i in range(steps):\n    robot.drive(20)', checks: [{ k: 'end', zone: 'loading bay' }], stars: [{ k: 'uses', what: 'var' }, { k: 'maxTime', s: 6 }],
    hints: ['How far does the robot drive now? Multiply it out.', 'The bay is about 90 cm away. Three steps have to add up to that.', 'Change the 20 to 30. Three steps of 30 make 90.'],
    model: 'steps = 3\n\nfor i in range(steps):\n    robot.drive(30)', wrong: ['steps = 3\n\nfor i in range(steps):\n    robot.drive(20)', 'steps = 9\n\nfor i in range(steps):\n    robot.drive(20)', 'steps = 3\n\nfor i in range(step):\n    robot.drive(30)'],
  },
  {
    id: 'm8-deliver', module: 8, title: 'Warehouse delivery', sites: [S.whDeliver], blocks: ALL, python: true,
    brief: 'Collect from the pick-up point on the right, then deliver to bay 2 on the left. Store the aisle distance in a variable and use it.',
    start: 'aisle = 48\n\nrobot.drive(aisle)\nrobot.turn(90)', easier: 'aisle = 48\nside = 62\n\nrobot.drive(aisle)\nrobot.turn(90)\nrobot.drive(side)\nrobot.beep()',
    checks: [{ k: 'visit', zones: ['pickup', 'bay 2'] }, { k: 'end', zone: 'bay 2' }, { k: 'uses', what: 'var' }], stars: [{ k: 'nobump' }, { k: 'maxTime', s: 12 }],
    hints: ['From pick-up, bay 2 is directly behind the robot.', 'Reverse, or turn 180 and drive. It is about 144 cm from one to the other.', 'Add robot.drive(62), then robot.drive(-144).'],
    model: 'aisle = 48\nside = 62\n\nrobot.drive(aisle)\nrobot.turn(90)\nrobot.drive(side)\nrobot.beep()\nrobot.drive(-side - 82)', wrong: ['robot.drive(48)\nrobot.turn(90)\nrobot.drive(62)\nrobot.drive(-144)', 'aisle = 48\nrobot.drive(aisle)\nrobot.turn(-90)\nrobot.drive(82)', 'aisle = 48\nrobot.drive(aisle)\nrobot.turn(90)\nrobot.drive(62)\nrobot.turn(90)\nrobot.drive(144)'],
  },
  {
    id: 'm8-stretch', module: 8, title: 'Spiral mower', sites: [S.mowerCentre], blocks: ALL, python: true, stretch: true,
    brief: 'Start in the middle and mow outwards in a spiral. The side gets longer every turn, so it needs a variable that changes.',
    start: 'side = 10\n\nfor i in range(4):\n    robot.drive(side)\n    robot.turn(90)', checks: [{ k: 'cover', min: 50 }, { k: 'uses', what: 'var' }], stars: [{ k: 'cover', min: 60 }, { k: 'maxBlocks', n: 5 }],
    hints: ['What has to change after each turn?', 'Add side += 6 inside the loop, and repeat more times.', 'Change range(4) to range(12), and add side += 6 as the last line inside the loop.'],
    model: 'side = 10\n\nfor i in range(12):\n    robot.drive(side)\n    robot.turn(90)\n    side += 6', wrong: ['side = 10\n\nfor i in range(12):\n    robot.drive(side)\n    robot.turn(90)', 'side = 10\n\nfor i in range(30):\n    robot.drive(side)\n    robot.turn(90)\n    side += 6', 'side = 10\n\nfor i in range(12):\n    robot.drive(side)\n    robot.turn(90)\nside += 6'],
  },
  // ---------- 9 Mower 3 ----------
  {
    id: 'm9-edge', module: 9, title: 'Know your edges', sites: [S.mower3], blocks: ALL, python: true,
    brief: 'Mow without a route. When the colour sensor stops seeing green, stop, reverse a little and turn. Do that six times and see how much lawn you cover.',
    start: 'robot.forward()\nwhile robot.colour() == "green":\n    pass\nrobot.stop()', checks: [{ k: 'cover', min: 25 }, { k: 'uses', what: 'sensor:colour' }], stars: [{ k: 'cover', min: 35 }, { k: 'nobump' }],
    hints: ['What colour does the sensor see at the edge of the grass?', 'Wrap the program in a repeat, and add reverse 5 and a turn at the end.', 'Repeat 6 times: start driving, wait until colour is not green, stop, reverse 5, turn right 100.'],
    model: 'for i in range(6):\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(100)', wrong: ['robot.forward()\nwhile robot.colour() == "green":\n    pass\nrobot.stop()', 'for i in range(6):\n    robot.drive(60)\n    robot.turn(100)', 'for i in range(6):\n    robot.forward()\n    while robot.colour() != "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(100)'],
  },
  {
    id: 'm9-auto', module: 9, title: 'On its own', sites: [S.mower3], blocks: ALL, python: true, early: true, maxTime: 180,
    brief: 'Mow 80% of the grass within 3 minutes and never touch the pool. The run ends as soon as you reach 80%.',
    start: 'while True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()', easier: 'while True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(90)',
    checks: [{ k: 'cover', min: 80 }], stars: [{ k: 'maxTime', s: 120 }, { k: 'real' }],
    hints: ['Turning exactly 90 keeps the robot on the same few lines. Watch the pattern it makes.', 'Try an angle that is not a factor of 360, or let the robot pick a random one.', 'Forever: start driving, wait until colour is not green, stop, reverse 5, turn right a random number from 95 to 160.'],
    model: 'while True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(randint(95, 160))', wrong: ['while True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()', 'while True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(180)', 'while True:\n    robot.drive(70)\n    robot.turn(100)'],
  },
  {
    id: 'm9-stretch', module: 9, title: 'The quiet mower', sites: [S.mower3], blocks: ALL, python: true, early: true, maxTime: 180, stretch: true,
    brief: 'Mow 88% in 3 minutes. Coverage gets harder as less grass is left, so tune your turn, your reverse and your speed.',
    checks: [{ k: 'cover', min: 88 }], stars: [{ k: 'maxTime', s: 120 }, { k: 'maxBlocks', n: 9 }],
    hints: ['Which patches are always missed? What would send the robot there?', 'A faster speed gives more passes in 3 minutes.', 'Set speed to 45 first, then use a wide random turn, such as 80 to 200.'],
    model: 'robot.speed(45)\nwhile True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(randint(80, 200))', wrong: ['while True:\n    robot.forward()\n    while robot.colour() == "green":\n        pass\n    robot.stop()\n    robot.drive(-5)\n    robot.turn(90)', 'robot.speed(50)\nwhile True:\n    robot.drive(60)\n    robot.turn(100)', 'while True:\n    robot.forward()'],
  },
  // ---------- 11 Boss ----------
  {
    id: 'm11-train', module: 11, title: 'Which way is open?', blocks: ALL, python: true, early: true, maxTime: 25,
    sites: [S.maze('train-right', 'rescue', [[0, 3], [0, 2], [0, 1], [1, 1], [2, 1]], 0, 'Training corridor 1'), S.maze('train-left', 'rescue', [[2, 3], [2, 2], [2, 1], [1, 1], [0, 1]], 0, 'Training corridor 2')],
    brief: 'Warm up for the boss. One corridor bends right and the other bends left. The loop is written and it always turns right. Add the decision: if the way ahead is blocked after that turn, turn all the way round.',
    start: 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)', checks: [{ k: 'end', zone: 'exit' }], stars: [{ k: 'maxTime', s: 10 }, { k: 'maxBlocks', n: 7 }],
    hints: ['Run it as it is. Which corridor works, and what does the distance say in the other one?', 'After the turn, a small distance means a wall. Put an if block at the end, inside the loop.', 'If distance is less than 20, turn right 180. It goes last, inside the repeat until.'],
    model: 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)\n    if robot.distance() < 20:\n        robot.turn(180)',
    wrong: ['while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)', 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)\n    if robot.distance() > 20:\n        robot.turn(180)', 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)\n    if robot.distance() < 20:\n        robot.turn(90)'],
  },
  {
    id: 'boss', module: 11, title: 'Blackout', blocks: ALL, python: true, early: true, maxTime: 150,
    sites: [
      S.maze('dark-warehouse', 'warehouse', [[2, 3], [2, 2], [3, 2], [4, 2], [4, 1], [4, 0], [3, 0], [2, 0]], 0, 'Dark warehouse'),
      S.maze('dark-building', 'rescue', [[1, 4], [1, 3], [0, 3], [0, 2], [0, 1], [1, 1], [2, 1], [2, 2], [3, 2]], 0, 'Damaged building'),
      S.maze('dark-garden', 'garden', [[0, 2], [0, 1], [0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [3, 2], [4, 2]], 0, 'Garden at night'),
    ],
    brief: 'The power is out and the robot is on its own. Write one program that finds the exit in three sites you have not seen.',
    easier: 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)', checks: [{ k: 'end', zone: 'exit' }], stars: [{ k: 'nobump' }, { k: 'real' }],
    hints: ['You did this in the warm-up. What was the rule at each corner?', 'Keep looping until the robot is at the exit. Never write a fixed distance.', 'Repeat until at exit: start driving, wait until distance is less than 10, stop, turn right 90, and if distance is less than 20 turn right 180.'],
    model: FINDWAY, wrong: ['robot.drive(36)\nrobot.turn(90)\nrobot.drive(72)', 'while not robot.at("exit"):\n    robot.forward()\n    while robot.distance() >= 10:\n        pass\n    robot.stop()\n    robot.turn(90)', 'while not robot.at("exit"):\n    robot.forward()'],
  },
]

export const level = (id: string) => LEVELS.find((l) => l.id === id)
const cache = new Map<string, Program>()
export function programOf(src: string): Program {
  if (!cache.has(src)) cache.set(src, parsePython(src))
  return structuredClone(cache.get(src)!)
}

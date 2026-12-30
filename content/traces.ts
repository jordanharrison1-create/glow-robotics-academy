import type { Site } from '../engine/types.ts'
import * as S from './sites.ts'

// Programs to step through by eye. Reading what a program really does, one command at a time, comes before
// writing one: engine/trace.ts turns each into questions, and tests/trace.test.ts checks the answers.

export type TraceSet = { title: string; ask: string; learn: string; python?: boolean; rounds: { site: Site; code: string; name?: string }[] }
const LOOK = 'robot.forward()\nwhile robot.distance() >= 10:\n    pass\nrobot.stop()\nrobot.turn(-90)\nif robot.distance() < 40:\n    robot.turn(180)\nelse:\n    robot.light("green")\nrobot.drive(40)'
export const TRACES: Record<string, TraceSet> = {
  m3: {
    title: 'You are the robot', ask: 'Go through this one command at a time. When it stops, tap the command that runs next.',
    learn: 'At the end of the last command in a loop, the robot goes back to the top of the loop. Only when every round is done does it carry on below.',
    rounds: [{ site: S.mower1, code: 'for i in range(2):\n    robot.drive(60)\n    robot.turn(90)\nrobot.drive(30)' }],
  },
  m6: {
    title: 'Which way will it go?', ask: 'The same program in two buildings. Read the distance, then tap the command that runs next.',
    learn: 'One side of the if runs and the other is skipped. Then both paths meet again at the command below.',
    rounds: [{ site: S.junction('right'), code: LOOK, name: 'Building 1' }, { site: S.junction('left'), code: LOOK, name: 'Building 2' }],
  },
  m8: {
    title: 'Keep track of step', ask: 'This is Python. Follow it line by line, and keep an eye on what step holds.', python: true,
    learn: 'A variable holds one number at a time. Each change replaces the old number, and the next line that uses the name gets the new one.',
    rounds: [{ site: S.whFirst, code: 'step = 10\n\nfor i in range(4):\n    robot.drive(step)\n    step += 5\n\nrobot.show(step)' }],
  },
}

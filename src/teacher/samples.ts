import { findLevel } from '../../content/find.ts'

// Programs for the made-up class, so the demo shows what a real class looks like. Several ways to
// pass each challenge, and some that don't. tests/samples.test.ts runs them.
const d = (...a: (number | 'R' | 'L')[]) => a.map((x) => (typeof x === 'number' ? `robot.drive(${x})` : x === 'R' ? 'robot.turn(90)' : 'robot.turn(-90)')).join('\n')
const sq = (n: number) => d(n, 'R', n, 'R', n, 'R', n, 'R')
const until = (n: number, before = '') => `${before}robot.forward()\nwhile robot.distance() >= ${n}:\n    pass\nrobot.stop()`
export const GOOD: Record<string, string[]> = {
  'm2-corner': [d(60, 'R', 60), d('R', 60, 'L', 60), d(30, 30, 'R', 30, 30), d(62, 'R', 58), d(20, 'R', 60, 'L', 40), d(40, 'R', 60, 'L', 20), d(58, 'R', 62), d(60, 'L', 'L', 'L', 60), d(30, 'R', 30, 'L', 30, 'R', 30)],
  'm3-long': [sq(70), sq(70), sq(72), d(35, 35, 'R', 70, 'R', 70, 'R', 70), sq(68), d(70, 'R', 70, 'R', 70, 'R', 70)],
  'm5-stop': [until(12), until(14, 'robot.speed(40)\n'), until(9), until(13), until(10, 'robot.speed(15)\n'), until(8)],
}
export const BAD: Record<string, string[]> = {
  'm5-stop': ['robot.drive(40)', until(16), until(40)],
  'm5-dock': [`${until(12)}\nrobot.light("green")`, 'robot.forward()\nwhile robot.colour() != "red":\n    pass\nrobot.stop()', until(12)],
}
export const sample = (id: string, i: number) => GOOD[id]?.[i % GOOD[id].length] ?? findLevel(id)?.model ?? ''
export const sampleFail = (id: string, i: number) => BAD[id]?.[i % BAD[id].length] ?? ''

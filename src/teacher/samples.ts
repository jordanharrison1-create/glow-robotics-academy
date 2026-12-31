import { findLevel } from '../../content/find.ts'

// Programs for the made-up class, so the demo shows what a real class looks like. Several ways to
// pass each challenge, and some that don't. tests/samples.test.ts runs them.
const d = (...a: (number | 'R' | 'L')[]) => a.map((x) => (typeof x === 'number' ? `robot.drive(${x})` : x === 'R' ? 'robot.turn(90)' : 'robot.turn(-90)')).join('\n')
const fly = (up: number, ...a: (number | 'R' | 'L')[]) => `robot.up(${up})\n${d(...a)}\nrobot.down(${up})`
const LINE = 'robot.forward()\nwhile robot.colour() != "yellow":\n    pass\nrobot.stop()\n'
const sq = (n: number) => d(n, 'R', n, 'R', n, 'R', n, 'R')
const until = (n: number, before = '') => `${before}robot.forward()\nwhile robot.distance() >= ${n}:\n    pass\nrobot.stop()`
export const GOOD: Record<string, string[]> = {
  'm2-fly': [fly(40, 74, 'R', 72), fly(50, 74, 'R', 72), fly(40, 'R', 72, 'L', 74), fly(35, 37, 37, 'R', 72), fly(60, 76, 'R', 70), fly(45, 40, 'R', 72, 'L', 34), fly(30, 72, 'R', 74), fly(40, 74, 'L', 'L', 'L', 72), fly(80, 37, 'R', 36, 'L', 37, 'R', 36)],
  'm5-street': [`${LINE}while robot.distance() <= 60:\n    pass\nrobot.drive(80)`, `${LINE}while robot.distance() < 70:\n    pass\nrobot.drive(84)`, `${LINE}robot.beep()\nwhile robot.distance() <= 60:\n    pass\nrobot.drive(78)`],
  'm3-long': [sq(70), sq(70), sq(72), d(35, 35, 'R', 70, 'R', 70, 'R', 70), sq(68), d(70, 'R', 70, 'R', 70, 'R', 70)],
  'm5-stop': [until(9, 'robot.speed(45)\n'), until(10, 'robot.speed(45)\n'), until(8), until(7), until(8, 'robot.speed(15)\n'), until(8, 'robot.speed(45)\n')],
}
export const BAD: Record<string, string[]> = {
  'm5-stop': ['robot.drive(40)', until(14, 'robot.speed(45)\n'), until(30, 'robot.speed(45)\n')],
  'm5-street': [`${LINE}robot.drive(80)`, LINE, 'robot.drive(106)'],
}
export const sample = (id: string, i: number) => GOOD[id]?.[i % GOOD[id].length] ?? findLevel(id)?.model ?? ''
export const sampleFail = (id: string, i: number) => BAD[id]?.[i % BAD[id].length] ?? ''

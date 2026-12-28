import type { Progress } from '../engine/progress.ts'
import { modulesDone } from './game.ts'

// The same ten skills, asked before the course and again at the end with different questions.
// Nobody sees the answers the first time, and "I don't know yet" is always there, so guessing does not hide a gap.

export type Item = { q: string; code?: string; options: string[]; answer: number; why: string }
export type Skill = { id: string; name: string; start: Item; end: Item }
const it = (q: string, options: string[], answer: number, why: string, code?: string): Item => ({ q, options, answer, why, code })
export const UNSURE = 'I don\'t know yet'

export const CHECK: Skill[] = [
  { id: 'order', name: 'Putting steps in order',
    start: it('A robot faces north. It drives 2 m, turns right, then drives 1 m. Where is it now?', ['2 m north and 1 m east', '1 m north and 2 m east', '3 m north'], 0, 'It goes north first, then turns right to face east.'),
    end: it('A robot faces east. It drives 3 m, turns left, then drives 1 m. Where is it now?', ['4 m east', '1 m east and 3 m north', '3 m east and 1 m north'], 2, 'East first. A left turn from east faces north.') },
  { id: 'turn', name: 'Angles and turns',
    start: it('A robot turns right 90 degrees, four times. Which way does it face?', ['Backwards', 'The way it started', 'Left'], 1, 'Four quarter turns make one full turn.'),
    end: it('A robot turns right 60 degrees. How many times must it do that to face the way it started?', ['6', '4', '3'], 0, '360 divided by 60 is 6.') },
  { id: 'loop', name: 'Repeating with loops',
    start: it('A loop runs 3 times. Inside it are two drives and one beep. How many beeps do you hear?', ['1', '6', '3'], 2, 'There is one beep each time round.'),
    end: it('A loop runs 5 times. Inside it are two beeps. After the loop there is one more beep. How many do you hear?', ['10', '11', '15'], 1, 'Two beeps, five times, then one after the loop.') },
  { id: 'sense', name: 'Using a sensor',
    start: it('Crates are left in a different spot each day. How can a robot always stop just before one?', ['Drive a set distance', 'Measure the gap while it drives', 'Drive more slowly'], 1, 'A set distance only works when nothing moves.'),
    end: it('A floor is freshly polished, so wheels slip. Which program still stops at the red line?', ['Drive for 4 seconds', 'Drive 200 cm', 'Drive until the floor is red'], 2, 'Only that one checks where the robot really is.') },
  { id: 'number', name: 'Choosing a threshold',
    start: it('A robot stops when the gap ahead is under 5 cm, but it needs 10 cm to brake. What happens?', ['It hits the wall', 'It stops 5 cm away', 'It never moves'], 0, 'It starts braking too late.'),
    end: it('A robot needs 8 cm to brake and must stop at least 4 cm away. When should it start braking?', ['Under 4 cm', 'Under 12 cm', 'Under 8 cm'], 1, 'Eight to brake, plus four to spare.') },
  { id: 'decide', name: 'Making a decision',
    start: it('If it is raining, take a coat. Otherwise, take sunglasses. It is not raining. What do you take?', ['A coat', 'Both', 'Sunglasses'], 2, 'The first part is not true, so the other part runs.'),
    end: it('If the path is clear, go straight. Otherwise, if the left is clear, go left. Otherwise, stop. Only the right is clear. What happens?', ['It stops', 'It goes right', 'It goes left'], 0, 'Nobody told it to check the right.') },
  { id: 'split', name: 'Breaking a problem up',
    start: it('A robot must mow round a pond. What is the best first step?', ['Write the whole program', 'Copy a friend\'s program', 'Split the route into short parts'], 2, 'Small parts are easier to write and to test.'),
    end: it('Your program picks up five parcels with nearly the same steps each time. What is the best change?', ['Copy the steps five times', 'Put the steps in one named block and use it five times', 'Write longer comments'], 1, 'Then there is one place to fix a mistake.') },
  { id: 'fix', name: 'Finding a fault',
    start: it('A robot stops in the wrong place. What do you do first?', ['Watch the run and find where it goes wrong', 'Start again', 'Change several numbers at once'], 0, 'Find the step that goes wrong before you change anything.'),
    end: it('You changed one number and the robot still fails, but in a new place. What does that tell you?', ['The change did nothing', 'You must start again', 'The change had an effect. Look at the new place next'], 2, 'A different result is information.') },
  { id: 'read', name: 'Reading code',
    start: it('What does this do?', ['Drives 40 cm', 'Drives 20 cm', 'Drives 60 cm'], 0, 'It drives 20 cm, two times.', 'for i in range(2):\n    robot.drive(20)'),
    end: it('What does this do?', ['Drives 10, then 10, then 10', 'Drives 10, then 20, then 30', 'Drives 30 once'], 1, 'The number grows by 10 each time round.', 'step = 10\nfor i in range(3):\n    robot.drive(step)\n    step = step + 10') },
  { id: 'test', name: 'Testing fairly',
    start: it('Your robot reached the bay once. Is it ready for work?', ['Yes, it works', 'Only if it was fast', 'Not yet. Test it again and with things moved'], 2, 'One good run could be luck.'),
    end: it('Two programs both finish. How do you choose between them for a hospital?', ['Pick the shorter one', 'Test both many times, with people and beds in different places', 'Pick the faster one'], 1, 'In a hospital, working every time matters most.') },
]

export type Part = 'start' | 'end'
export const checkKey = (part: Part, id: string) => `${part}:${id}`
export const isCheck = (k: string) => k.startsWith('start:') || k.startsWith('end:')
export const checkCount = (p: Progress, part: Part) => CHECK.filter((s) => p.quiz[checkKey(part, s.id)]).length
export const checkScore = (p: Progress, part: Part) => CHECK.filter((s) => p.quiz[checkKey(part, s.id)]?.ok).length
/** The second check opens once ten modules are done, which is also the shortest version of the course. */
export const endOpen = (p: Progress) => modulesDone(p) >= 10

/** Class results. Growth only counts students who finished both checks, so a changing class cannot fake it. */
export function growth(list: Progress[]) {
  const began = list.filter((p) => checkCount(p, 'start') === CHECK.length), both = began.filter((p) => checkCount(p, 'end') === CHECK.length)
  const use = both.length ? both : began
  const share = (s: Skill, part: Part) => (use.length ? use.filter((p) => p.quiz[checkKey(part, s.id)]?.ok).length / use.length : 0)
  const mean = (part: Part) => (use.length ? use.reduce((a, p) => a + checkScore(p, part), 0) / use.length : 0)
  return { began: began.length, both: both.length, start: mean('start'), end: both.length ? mean('end') : null, skills: CHECK.map((s) => ({ s, start: share(s, 'start'), end: both.length ? share(s, 'end') : null })) }
}

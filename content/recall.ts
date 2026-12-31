import { hashText } from '../engine/maths.ts'
import type { Progress } from '../engine/progress.ts'

// Short questions on earlier modules, asked again later. Remembering something after a gap is what
// makes it stick. Only the first answer to each question is kept, so teachers see what was really known.

export type Q = { id: string; m: number; q: string; code?: string; options: string[]; answer: number; why: string }
const q = (id: string, m: number, ask: string, options: string[], answer: number, why: string, code?: string): Q => ({ id, m, q: ask, options, answer, why, code })
export const BANK: Q[] = [
  q('a1', 0, 'The robot stops 10 cm short of the bay. What do you change?', ['The drive number', 'The turn number', 'The site'], 0, 'The distance was too small, so make the drive bigger.'),
  q('a2', 0, 'You turn right, then right again. Which way does the robot face now?', ['The way it started', 'Straight back', 'Left'], 1, 'Two quarter turns make a half turn.'),
  q('a3', 0, 'What does a robot do when an instruction is a bad idea?', ['Skips it', 'Asks you', 'Does it anyway'], 2, 'It follows the program. It cannot tell a good plan from a bad one.'),
  q('b1', 1, 'Which part reads the colour of the floor?', ['Hub', 'Colour sensor', 'Bumper'], 1, 'It points down, just ahead of the wheels.'),
  q('b2', 1, 'Sense, think, act. Which part does the thinking?', ['Hub', 'Motors', 'Distance sensor'], 0, 'The hub runs your program and tells the motors what to do.'),
  q('b3', 1, 'The distance reading is getting smaller. What is happening?', ['It is moving away', 'It is getting closer to something', 'The battery is low'], 1, 'The sensor measures the gap ahead.'),
  q('c1', 2, 'Which program ends in a different place from the other two?', ['Drive 20, drive 30, turn', 'Drive 30, drive 20, turn', 'Turn, drive 20, drive 30'], 2, 'Turning first sends both drives a different way.'),
  q('c2', 2, 'How far is the robot from where it started?', ['50 cm', '10 cm', '30 cm'], 1, 'Forward 30, then back 20, leaves it 10 cm ahead.', 'robot.drive(30)\nrobot.drive(-20)'),
  q('c3', 2, 'A program has 6 blocks. When does the last block run?', ['At the same time as the first', 'After the other five finish', 'Only if you press Run twice'], 1, 'Blocks run one after another, from the top.'),
  q('d1', 3, 'How many times does the robot turn?', ['1', '4', '5'], 1, 'The turn is inside the loop, so it runs every time round.', 'for i in range(4):\n    robot.drive(20)\n    robot.turn(90)'),
  q('d2', 3, 'You want a six-sided shape. How far should each turn be?', ['60°', '90°', '120°'], 0, '360 shared between 6 corners is 60.'),
  q('d3', 3, 'How far does it drive altogether?', ['30 cm', '40 cm', '60 cm'], 1, 'Three lots of 10 is 30. Then the last drive is outside the loop, so it adds 10 once.', 'for i in range(3):\n    robot.drive(10)\nrobot.drive(10)'),
  q('e1', 4, 'What is the best first step with a long, tricky route?', ['Write it all, then run', 'Split it into legs and test the first', 'Copy a friend'], 1, 'Small pieces are easier to test and to fix.'),
  q('e2', 4, 'Why make your own block for a corner?', ['It makes the robot faster', 'You can fix it in one place', 'You have to'], 1, 'Change the block once and every corner changes with it.'),
  q('e3', 4, 'How many beeps will you hear?', ['1', '2', '3'], 1, 'Making the block does nothing by itself. It runs each time it is called, which is twice.', 'def hello():\n    robot.beep()\n\nhello()\nhello()'),
  q('f1', 5, 'The crate moves every day. Which program still works?', ['Drive 60', 'Drive until distance is under 12', 'Drive 60 at half speed'], 1, 'The sensor finds the crate. The fixed number cannot.'),
  q('f2', 5, 'When does this robot stop?', ['After 20 cm', 'When something is less than 20 cm ahead', 'After 20 seconds'], 1, 'It keeps going while the gap is 20 or more.', 'robot.forward()\nwhile robot.distance() >= 20:\n    pass\nrobot.stop()'),
  q('f3', 5, 'The robot goes faster now and hits the crate. Why?', ['The sensor broke', 'It needs more room to brake', 'The crate moved'], 1, 'Faster means a longer stopping distance, so it must react sooner.'),
  q('g1', 6, 'The distance is 25. What colour is the light?', ['Red', 'Green', 'Both'], 0, '25 is less than 40, so the first part runs and the else part is skipped.', 'if robot.distance() < 40:\n    robot.light("red")\nelse:\n    robot.light("green")'),
  q('g2', 6, 'What is the job of "else"?', ['Runs every time', 'Runs when the test is false', 'Stops the program'], 1, 'Exactly one of the two parts runs.'),
  q('g3', 6, 'How many times does an if block check its test?', ['Once, when it gets there', 'All the time', 'Never'], 0, 'To check again and again, put it inside a loop.'),
  q('h1', 7, 'You found a likely bug. What next?', ['Change one thing and test', 'Rewrite it all', 'Change five things at once'], 0, 'One change at a time tells you what fixed it.'),
  q('h2', 7, 'What is the most useful clue after a crash?', ['The colour of the robot', 'What it was doing just before', 'The number of blocks'], 1, 'The line that was running just before is the best place to look.'),
  q('i1', 8, 'What does the robot show?', ['5', '8', 'steps'], 1, 'It starts at 5 and 3 is added.', 'steps = 5\nsteps += 3\nrobot.show(steps)'),
  q('i2', 8, 'In Python, what do the spaces at the start of a line mean?', ['Nothing', 'This line belongs to the line above with the colon', 'It is a comment'], 1, 'Blocks show it with a gap. Python shows it with four spaces.'),
  q('i3', 8, 'What is wrong with this line?', ['Nothing', 'The colon is missing', 'range is spelled wrong'], 1, 'A line that starts a loop needs a colon at the end.', 'for i in range(4)'),
  q('j1', 9, 'A mower turns 110 at every edge and does well. What about 115?', ['It will do well too', 'You have to test it', 'It will do badly'], 1, 'Close angles can behave very differently. One escapes and the next finds a loop.'),
  q('j2', 9, 'What makes a robot autonomous?', ['It is fast', 'It decides using sensors, with nobody steering', 'It is connected to Wi-Fi'], 1, 'It has rules and sensors in place of a route.'),
  q('j3', 9, 'What does "while True" do?', ['Runs once if something is true', 'Runs for ever', 'Waits for a sensor'], 1, 'In blocks it is called forever.'),
  q('k1', 10, 'Which is the best start to a project?', ['A robot nobody has built', 'A person and what they find hard', 'The most sensors'], 1, 'Start with the need. The robot comes after it.'),
  q('k2', 10, 'Which test could fail?', ['It works well', 'It brings the cup without a spill, 4 times out of 5', 'People like it'], 1, 'A test you can fail is the only kind that tells you anything.'),
  q('k3', 10, 'Your own test failed. What goes in the folder?', ['Nothing', 'What failed and what you changed', 'A run that worked'], 1, 'What you changed because of it is the best evidence there is.'),
]
/** Two questions from earlier modules: one never seen or got wrong, if there is one, and one other. */
export function recallFor(m: number, p: Progress): Q[] {
  const pool = BANK.filter((x) => x.m < m)
  const score = (x: Q) => (p.quiz[x.id] === undefined ? 1 : p.quiz[x.id].ok ? 3 : 0) + (m - x.m) * 0.05 + (hashText(`${x.id}${m}`) % 100) / 80
  return [...pool].sort((a, b) => score(a) - score(b)).slice(0, 2)
}

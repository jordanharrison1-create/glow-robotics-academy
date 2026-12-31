import type { Progress } from '../engine/progress.ts'

// One question at the end of every lesson. Each wrong answer is a way of thinking that students really
// have, so it gets its own reply, a second go, and three minutes of teaching for the start of the next class.

export type Wrong = { /** What someone who picks this believes, for the teacher. */ think: string; /** What the student reads. */ reply: string }
export type Exit = {
  q: string; code?: string; options: string[]; answer: number; why: string
  /** One for each option, in order. The right one is null. */
  wrong: (Wrong | null)[]
  /** A second go at the same idea, for anyone who missed it. */
  again: { q: string; code?: string; options: string[]; answer: number; why: string }
  /** Three minutes at the start of the next class. */
  fix: { say: string; do: string; ask: string }
}

export const EXITS: Record<string, Exit> = {
  m0: {
    q: 'This robot faces up the map. Where does it finish?', code: 'robot.drive(30)\nrobot.turn(90)', options: ['30 cm up, facing right', '30 cm up, then a bit to the right', '30 cm to the right'], answer: 0, why: 'Turning happens on the spot. It changes which way the robot faces, not where it is.',
    wrong: [null, { think: 'A turn also moves the robot sideways', reply: 'A turn does not move the robot anywhere. It spins on the spot, like you turning round in a lift.' }, { think: 'The turn applies to the drive before it', reply: 'The drive had finished before the turn began. A turn only affects what comes after it.' }],
    again: { q: 'And here? The robot starts facing up.', code: 'robot.turn(90)\nrobot.drive(30)', options: ['30 cm up', '30 cm to the right', 'Where it started'], answer: 1, why: 'It turned first, so "forward" now points right.' },
    fix: { say: 'A turn changes where you are looking. A drive changes where you are standing.', do: 'One student stands and follows: forward two, turn right. Ask the class to point to where they are, then to where they face. Then: turn right, forward two.', ask: 'Did the turn move them?' },
  },
  m1: {
    q: 'The distance sensor reads 12. What happens next?', options: ['The robot stops by itself', 'Nothing, unless the program says so', 'The robot turns away'], answer: 1, why: 'A sensor only reports. The program decides what to do with the number.',
    wrong: [{ think: 'Sensors make the robot act by themselves', reply: 'A sensor is like a thermometer. It gives you a number and does nothing about it. The program has to act.' }, null, { think: 'The robot avoids things without being told', reply: 'It would drive straight into the wall while reading 5, 4, 3. Avoiding things has to be written.' }],
    again: { q: 'A robot reads "red" from the floor but keeps driving. What is the likely reason?', options: ['The motors are broken', 'The program never uses the colour', 'Red is not a real reading'], answer: 1, why: 'The reading arrived. No line in the program did anything with it.' },
    fix: { say: 'Sense, think, act. The sensor does the first one only.', do: 'One student is the sensor and calls out distances to a wall. Another is the motor and walks. With no "hub" between them the walker never stops. Add a third student with one rule on paper.', ask: 'Who decided to stop?' },
  },
  m2: {
    q: 'You swap the first two commands. Does the robot end in the same place?', code: 'robot.drive(40)\nrobot.turn(90)\nrobot.drive(20)', options: ['Yes, it is the same three commands', 'No, because the turn comes before both drives', 'No, it will not run at all'], answer: 1, why: 'With the turn first, both drives go to the right. Before, only the second one did.',
    wrong: [{ think: 'The same commands always give the same result', reply: 'The commands match but the order does not. Socks then shoes is not the same as shoes then socks.' }, null, { think: 'Only one order is allowed', reply: 'Any order runs. The computer cannot tell that you meant something else. It simply goes somewhere new.' }],
    again: { q: 'Which two commands could swap places here without changing where the robot ends?', code: 'robot.drive(40)\nrobot.drive(20)\nrobot.turn(90)', options: ['The two drives', 'The second drive and the turn', 'None of them'], answer: 0, why: '40 then 20 is the same as 20 then 40. Nothing turned in between.' },
    fix: { say: 'Same blocks, different order, different place.', do: 'Draw the path of drive 40, turn, drive 20 on squared paper. Swap the first two and draw it again in a second colour from the same start.', ask: 'Which drive changed direction, and why?' },
  },
  m3: {
    q: 'How many times does the light come on?', code: 'for i in range(4):\n    robot.drive(20)\n    robot.turn(90)\nrobot.light("green")', options: ['4 times', 'Once', 'Never'], answer: 1, why: 'The light sits below the loop, not inside it. It runs once, when all four rounds are done.',
    wrong: [{ think: 'Everything below "repeat" is part of the loop', reply: 'Only what is set in under the repeat belongs to it. The light starts at the left edge, so it waits until the loop is over.' }, null, { think: 'A loop never lets the program move on', reply: 'This loop runs 4 times and then lets go. The robot carries on with whatever is below.' }],
    again: { q: 'How far does this robot drive altogether?', code: 'robot.drive(10)\nfor i in range(3):\n    robot.drive(20)', options: ['30 cm', '70 cm', '90 cm'], answer: 1, why: '10 once, then three lots of 20 is 60. Together that is 70.' },
    fix: { say: 'Set in means again. Not set in means once.', do: 'Write "4 times: clap" on the board, then "stamp" underneath, not set in. The class does it. Now move "stamp" in and do it again.', ask: 'What changed on the board, and what changed in the room?' },
  },
  m4: {
    q: 'What does the robot do when this program runs?', code: 'def corner():\n    robot.beep()\n    robot.turn(90)\n\nrobot.drive(30)', options: ['Beeps, turns, then drives', 'Drives only', 'Shows a mistake'], answer: 1, why: 'Making a block only describes it. Nobody called corner, so it never ran.',
    wrong: [{ think: 'Making a block also runs it', reply: 'Writing a recipe does not cook the dinner. The block runs only when its name appears in the main program.' }, null, { think: 'An unused block is an error', reply: 'It is allowed, and common. The robot simply never does it.' }],
    again: { q: 'How many times will it beep?', code: 'def corner():\n    robot.beep()\n    robot.turn(90)\n\ncorner()\nrobot.drive(20)\ncorner()', options: ['1', '2', '3'], answer: 1, why: 'corner is called twice. The first three lines only describe it.' },
    fix: { say: 'Making it teaches the robot a word. Calling it makes the robot do it.', do: 'Teach the class a word: "zap" means clap twice. Pause. Nobody claps. Then say "zap", wait, and say it again.', ask: 'When did you learn it, and when did you do it?' },
  },
  m5: {
    q: 'The crate is moved 20 cm closer. What does this robot do?', code: 'robot.forward()\nwhile robot.distance() >= 15:\n    pass\nrobot.stop()', options: ['Hits the crate', 'Stops 20 cm sooner', 'Stops in the same place as before'], answer: 1, why: 'It watches the gap, not the distance it has driven. The gap reaches 15 earlier, so it stops earlier.',
    wrong: [{ think: 'The 15 is how far the robot drives', reply: '15 is not a distance to drive. It is the gap to wait for, and the robot checks it all the way along.' }, null, { think: 'A program does the same thing every time', reply: 'The program is the same, but what it senses is different. That is why sensors are worth having.' }],
    again: { q: 'You change 15 to 40. What happens?', options: ['It stops further from the crate', 'It drives 40 cm', 'It stops closer to the crate'], answer: 0, why: 'It reacts when the gap falls below 40, so it leaves a bigger gap.' },
    fix: { say: 'The number is a gap, not a journey.', do: 'A student walks towards you and stops when they are one arm\'s length away. Move two steps closer and run it again. They walked less, but the gap is the same.', ask: 'What stayed the same both times?' },
  },
  m6: {
    q: 'The distance is 60. What happens?', code: 'if robot.distance() < 40:\n    robot.light("red")\nelse:\n    robot.light("green")\nrobot.drive(10)', options: ['Red, then green, then drive', 'Green, then drive', 'Green, and it does not drive'], answer: 1, why: '60 is not less than 40, so only the else part runs. The drive is below the whole if, so it always runs.',
    wrong: [{ think: 'Both parts of an if run, one after the other', reply: 'It is a fork in the road. The robot takes one side or the other, never both.' }, null, { think: 'After an else, the program ends', reply: 'The else is only one side of the fork. Both sides join up again at the drive.' }],
    again: { q: 'Same program, but the distance is 15. What happens?', options: ['Red, then drive', 'Red only', 'Green, then drive'], answer: 0, why: '15 is less than 40, so the if part runs, the else is skipped and the drive still happens.' },
    fix: { say: 'One fork, one side, then the paths meet again.', do: 'Draw a fork on the board that joins up again. Put the two lights on the two sides and the drive after the join. Trace it with a finger for 60, then for 15.', ask: 'Which part of the drawing did your finger touch both times?' },
  },
  m7: {
    q: 'You changed two things and now the robot works. What do you know?', options: ['Both changes were needed', 'At least one of them helped', 'The first change fixed it'], answer: 1, why: 'You can\'t tell which. One of them may even be a new fault waiting to happen.',
    wrong: [{ think: 'If it works, every change was right', reply: 'Perhaps only one mattered and the other did nothing, or did harm you have not seen yet. Undo one to find out.' }, null, { think: 'The order of the changes proves the cause', reply: 'Being first is not evidence. Undo it and run again. If it still works, it was not that one.' }],
    again: { q: 'The fix works on the first try. What is the best next step?', options: ['Move on', 'Run it again with something moved', 'Rewrite it more neatly'], answer: 1, why: 'One pass could be luck. A second test in a new situation tells you more.' },
    fix: { say: 'Change one, run, look. Then change the next.', do: 'Turn off a lamp at the wall and loosen the bulb, or describe it. Ask for a plan that finds out which one mattered.', ask: 'How would you prove it, and not just fix it?' },
  },
  m8: {
    q: 'What does the screen show?', code: 'step = 10\nstep += 5\nstep += 5\nrobot.show(step)', options: ['5', '20', '10, 15, 20'], answer: 1, why: 'It starts at 10 and 5 is added twice. The name holds only the newest number.',
    wrong: [{ think: '+= replaces the number and does not add to it', reply: '+= means "add to what is there". Plain = is the one that replaces it.' }, null, { think: 'A variable keeps all its old numbers', reply: 'A variable is a box with room for one number. Each time it changes, the old number is gone.' }],
    again: { q: 'And here?', code: 'step = 10\nstep = 5\nstep += 1\nrobot.show(step)', options: ['16', '6', '11'], answer: 1, why: '= 5 threw away the 10. Then 1 was added.' },
    fix: { say: 'One name, one number, always the newest.', do: 'Write "step" on the board with a box beside it. Go through the program and rub out the old number each time you write a new one.', ask: 'Can we still see the first number? Can the robot?' },
  },
  m9: {
    q: 'A mower turns exactly 90 at every edge and misses part of the lawn. You let it run for an hour more. What happens?', options: ['It covers the rest in the end', 'It keeps missing the same part', 'It finds a new path when it gets stuck'], answer: 1, why: 'Same rule, same lawn, same lines. More time does not help. A turn it cannot repeat does.',
    wrong: [{ think: 'More time always means more coverage', reply: 'It is going round the same loop. An hour of the same lines is still the same lines.' }, null, { think: 'The robot notices when a plan is not working', reply: 'It has no idea it is missing grass. Nothing in the program looks at what has been cut.' }],
    again: { q: 'Which change is most likely to help?', options: ['A faster motor', 'A random turn between 95 and 160', 'A turn of exactly 180'], answer: 1, why: 'Speed repeats the pattern sooner. 180 goes back over the same strip. A random turn keeps starting new lines.' },
    fix: { say: 'A robot doesn\'t get bored and doesn\'t notice. It repeats the rule.', do: 'On squared paper draw a path that turns 90 at each edge until it repeats. Then roll a die to choose each new direction and compare the shading.', ask: 'Which one could still surprise you after ten turns?' },
  },
  m10: {
    q: 'Which is the best starting point for a design?', options: ['A robot that brings things to anyone', 'Someone with a sore back can\'t lift the post off the floor', 'A humanoid, because it can do the most'], answer: 1, why: 'It names a person and a need. Now you can choose a robot and test whether it helps.',
    wrong: [{ think: 'A design for everyone is the most useful', reply: '"Anyone" is hard to test. Who would you ask whether it worked? Start with one person and widen it later.' }, null, { think: 'Choose the technology first, then find a use', reply: 'That is a robot looking for a job. Start with the need. A simpler robot often turns out to be better.' }],
    again: { q: 'How will you know that the post robot works?', options: ['It looks good', 'The post is on the table by 9 without anyone bending', 'It has five sensors'], answer: 1, why: 'You could stand there and check it. That makes it a test.' },
    fix: { say: 'Person, need, test. The robot comes last.', do: 'Put a gadget on the board, such as "a robot that follows you". The class works backwards: who might need that, and for what? Drop it if nobody can say.', ask: 'Would they miss it if it broke?' },
  },
  m11: {
    q: 'A program passes in one building and fails in the next. What does that most likely mean?', options: ['The second building is too hard', 'The program was written for the first building', 'It needs to run again'], answer: 1, why: 'It used something that was only true in the first one, like a fixed distance. A general program uses what is true in both.',
    wrong: [{ think: 'Failing in a new place is the place\'s fault', reply: 'The robot will meet buildings you have never seen. Look for a rule that is true in all of them.' }, null, { think: 'Results change by luck', reply: 'Here, the same program in the same place gives the same result. A real robot varies a little from run to run, but not by a whole building. Something in the program has to change.' }],
    again: { q: 'Which line will work in the most buildings?', options: ['robot.drive(64)', 'Drive until the distance is under 10', 'Drive for 3 seconds'], answer: 1, why: 'The other two are numbers from one building. This one asks the building.' },
    fix: { say: 'Ask what is true everywhere.', do: 'List three classrooms. For each, how many steps from the door to the board? Now write one instruction that works in all three.', ask: 'What did you stop using?' },
  },
}
/** The order to show the options in, so the right one isn't always in the same place. Numbers stay in order. */
export const shuffled = (options: string[], n: number) => { const k = options.map((_, i) => i); return options.every((o) => /^\d/.test(o)) ? k : k.map((i) => (i + n) % k.length) }
/** How sure they said they were, before finding out. */
export const SURE = ['Guessing', 'Fairly sure', 'Certain'] as const

export type ExitResult = { n: number; right: number; /** Who picked each option. */ who: string[][]; /** Certain, and wrong: the ones worth a word first. */ sureWrong: string[]; /** Right, but guessing. */ lucky: string[]; fixed: number }
/** What a class said to one question. */
export function exitResult(list: { name: string; p: Progress }[], m: string): ExitResult | null {
  const e = EXITS[m], got = list.flatMap((s) => (s.p.quiz[`exit:${m}`] ? [{ s, r: s.p.quiz[`exit:${m}`] }] : []))
  if (!e || !got.length) return null
  const ok = got.filter((x) => x.r.ok)
  return { n: got.length, right: ok.length, who: e.options.map((_, i) => got.filter((x) => x.r.a === i).map((x) => x.s.name)), sureWrong: got.filter((x) => !x.r.ok && x.r.c === 2).map((x) => x.s.name), lucky: ok.filter((x) => x.r.c === 0).map((x) => x.s.name), fixed: got.filter((x) => !x.r.ok && x.s.p.quiz[`exit2:${m}`]?.ok).length }
}
/** The wrong answer most of them chose, if enough did to be worth class time. */
export function commonWrong(r: ExitResult, m: string) {
  const e = EXITS[m], i = r.who.map((w, k) => (k === e.answer ? -1 : w.length)).reduce((best, n, k, all) => (n > all[best] ? k : best), e.answer === 0 ? 1 : 0)
  return r.who[i].length ? { i, n: r.who[i].length, share: r.who[i].length / r.n, ...e.wrong[i]! } : null
}

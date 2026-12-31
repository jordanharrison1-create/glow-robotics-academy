// The teacher's side of each module: 30 minutes of teaching inside a 40-minute class, written for someone who has never coded.
// "say" is read aloud, "see" is what should be on students' screens.

import { IDEAS } from './ideas.ts'
import { WORLD } from './world.ts'
import { CASES } from './cases.ts'
import { level } from './levels.ts'
import { MODULES, STAGE_NAME, type Module } from './modules.ts'

export type Lesson = {
  id: string
  goal: string
  /** The one thing to hold on to, for someone who picked this up a minute ago. */
  brief: string
  /** What to leave out when the class is cut short. */
  short: string
  /** Who sits with whom. */
  group: string
  words: [string, string][]
  hook: { say: string; do: string }
  predict: { say: string; see: string }
  main: { say: string; see: string; steps: string[] }
  share: { say: string; ask: string[]; /** What a good answer to each question sounds like. */ listen: string[] }
  reflect: { say: string }
  problems: { what: string; fix: string }[]
  /** Challenges the "Show me the answer" button can run. */
  answers: string[]
  offline: { title: string; need: string; steps: string[] }
  kit: { title: string; steps: string[] }
  sheet: { task: string; lines: number }[]
  sheetAnswers: string[]
  ty: string[]
  jc: string[]
  lc: string
}

export const LESSONS: Lesson[] = [
  {
    id: 'm0', goal: 'Everyone makes the robot move and changes a program to get a better result.',
    brief: "Get every robot moving. If a student changes a number and sees a different result, the lesson worked.", short: 'Leave out Predict. Everyone should still make the robot turn on the way to bay 4.',
    group: 'Pairs on one screen. Swap who taps after every run.',
    words: [['Program', 'A list of instructions a machine follows in order.'], ['Block', 'One instruction in the program.'], ['Run', 'Tell the robot to carry out the program.']],
    hook: { say: 'You each have a robot in a warehouse. You have one minute to get it to the loading bay. It will miss the first time. That is the plan.', do: 'Put the join poster on the board. Students open the site, enter the class code and their first name, then tap the first mission.' },
    predict: { say: 'Before you press Run on this one, read it. Tap the map where you think the robot will stop. Then check.', see: 'A map, three blocks and a yellow marker where the student tapped.' },
    main: { say: 'The main aisle is blocked. Get to bay 4 by the side aisle. Change one thing, press Run, look at what happened, change the next thing.', see: 'Two or three blocks: drive, turn right, drive. The robot stops on the square marked Bay 4.', steps: ['Everyone reaches the loading bay first. One number, two or three goes.', 'Then bay 4 by the side aisle: drive, turn, drive.', 'If someone is stuck, ask: which way is the robot facing now?'] },
    share: { say: 'Compare programs with the person beside you. Did you use the same numbers?', ask: ['Two programs can both be right. What makes one better?', 'What did the robot do that you did not expect?', 'Whose mistake was it, yours or the robot\'s? How do you know?'], listen: ["Fewer blocks, or numbers you can explain. Shorter is only better if someone else can still read it.", "Any honest surprise. Push for the reason: “it turned before it drove, because I put turn first”.", "Ours. The robot did exactly what the program said. We can tell because running it again gives the same result."] },
    reflect: { say: 'One question, on your own. At home, if you like, write about something that surprised you.' },
    problems: [
      { what: 'The robot turns the wrong way', fix: 'Right and left are the robot\'s, not yours. Have the student stand up, face the way the robot faces, and turn.' },
      { what: '"It won\'t change"', fix: 'They are tapping the block name. Tap the number itself to change it.' },
      { what: 'The class code is refused', fix: 'After GLOW-, codes never contain the letter O or the number 0. Check it against the poster.' },
    ],
    answers: ['m0-first', 'm0-bay4'],
    offline: { title: 'Human robot', need: 'Floor space and a chair', steps: ['One student is the robot and may only do exactly what is said.', 'The class gives instructions to get them from the door to the chair: forward so many steps, turn right, turn left, stop.', 'Write the instructions on the board. Run them a second time from a different starting place.', 'Discuss why the same program failed.'] },
    kit: { title: 'First drive', steps: ['Build any simple two-wheeled driving base.', 'Put a sheet of paper on the floor one metre away.', 'Program the base to stop on the paper. Record every number you try.', 'Compare: how many tries did the real robot need, and why more?'] },
    sheet: [{ task: 'Draw the path for this program: drive 50, turn right 90, drive 40.', lines: 0 }, { task: 'Write the instructions for walking from your seat to the door.', lines: 4 }, { task: 'What does a computer do when an instruction is wrong?', lines: 2 }],
    sheetAnswers: ['Up five squares, then right four squares.', 'Any sequence that works when followed exactly.', 'It follows it anyway. It does not know what you meant.'],
    ty: ['Being a Learner', 'Personal Growth'], jc: ['1.6', '1.8'], lc: 'Practices and principles: thinking in steps',
  },
  {
    id: 'm1', goal: 'Students can name the main parts of a robot and say what each one does.',
    brief: 'Every student should be able to say what a robot loses when one part goes. The code this week is only three blocks.', short: 'Leave out System check. Taking a part away and saying what is lost is the lesson.',
    group: 'Teams of three or four, one screen a team. Give each team a different robot.',
    words: [['Hub', 'The computer inside the robot.'], ['Motor', 'Turns electricity into movement.'], ['Sensor', 'Measures something and gives the hub a number or a name.']],
    hook: { say: 'What are the three things every robot has to do? Sense, think, act. Which part of you does each?', do: 'Take answers for a minute. Write sense, think, act on the board.' },
    predict: { say: 'The price is too high. Your team has to leave out one part. Which one, and what can the robot no longer do?', see: 'Three robots with four parts each. Teams choose a part to leave out, match it to what is lost and write one reason.' },
    main: { say: 'Two minutes to hear which part each team left out. Then back to our own robot: blue square, light, beep. Watch the readings under the picture as it moves.', see: 'A robot on a test track. The colour reading changes to blue as it reaches the square.', steps: ['Hear one team for each robot. Ask the others: what would go wrong first?', 'System check, in pairs: drive to the blue square, light on, beep.', 'If the robot stops short, ask how far short, and add that on.'] },
    share: { say: 'Think of a machine you have used this week.', ask: ['What does it sense? What does it do about it?', 'What would our robot lose first if you took away the hub?', 'Is a washing machine a robot? Defend your answer.'], listen: ["For example, a phone screen senses a finger, the phone decides what was tapped, and the screen changes.", "Everything. The motors and sensors would still be there, with nothing telling them what to do.", "Both answers can be defended. It senses water level and heat, decides when to move on, and turns a drum. Some will say a robot has to move around."] },
    reflect: { say: 'Pick one part. What part of your body does the same job, and where does the comparison stop working?' },
    problems: [
      { what: 'Students guess parts at random', fix: 'Ask them to read the question aloud first. The wrong answer also tells them what that part does.' },
      { what: 'The robot stops early on the system check', fix: 'It needs about 52 cm. Ask how far short it was and add that on.' },
      { what: '"The distance says --"', fix: 'Nothing is close enough to measure. That is a real answer from a real sensor.' },
    ],
    answers: ['m1-check', 'm1-stretch'],
    offline: { title: 'Sense, think, act cards', need: 'Paper', steps: ['In groups, list ten machines from home, school and town.', 'For each, write what it senses, what it decides and what it does.', 'Cross out any that do not decide anything. Are they robots?', 'Each group defends its hardest case.'] },
    kit: { title: 'Test every part', steps: ['Connect one motor and one sensor to the hub.', 'Show the live sensor reading on the screen of the app you use.', 'Find the furthest distance the sensor can measure in your room.', 'Try a dark jumper and a window. Do the readings change?'] },
    sheet: [{ task: 'Match each part to its job: hub, motor, wheels, distance sensor, colour sensor, bumper.', lines: 6 }, { task: 'Name a machine that senses, thinks and acts. Explain how.', lines: 4 }],
    sheetAnswers: ['Hub runs the program. Motors turn power into movement. Wheels grip the floor. Distance sensor measures the gap ahead. Colour sensor reads the floor. Bumper detects touch.', 'For example, automatic doors: they sense movement, decide to open and move the door.'],
    ty: ['Being a Learner', 'Career Exploration'], jc: ['1.8', '1.9'], lc: 'Core concepts: computer systems. Computer science in practice: embedded systems',
  },
  {
    id: 'm2', goal: 'Students can explain why the order of instructions matters.',
    brief: "Same blocks, different order, different place. Say that sentence often.", short: 'Leave out Predict and open One block out of place straight away.',
    group: 'Pairs on one screen. The person without the screen gives the instructions.',
    words: [['Sequence', 'Instructions carried out one after another.'], ['Heading', 'The direction the robot faces, in degrees.'], ['Bug', 'A mistake in a program.']],
    hook: { say: 'Put on your shoes, then your socks. What went wrong? Every step was correct.', do: 'Ask for two more everyday examples where order matters.' },
    predict: { say: 'Read it, then tap where the robot will stop. Say your answer to your partner before you check.', see: 'A map, three blocks and a marker where the student tapped.' },
    main: { say: 'One block is in the wrong place. Move it, and change nothing else. When that works, fly a drone over a hedge and land it on the pad.', see: 'The first robot stops on the yellow mark. Then the drone takes off, clears the hedge and lands.', steps: ['One block out of place: move a single block. The numbers are already right. Five minutes.', 'First flight: the flying is written, but the drone never takes off or lands. What goes first, and what goes last?'] },
    share: { say: 'Find someone whose program is different from yours but still works.', ask: ['Is there more than one right answer?', 'What happens if the fly up block goes in second?', 'How did you work out the distance without guessing?'], listen: ["Yes. You can go across first and then up, or use shorter drives. If it lands on the pad, it is right.", "It tries to fly forward while it is still on the ground, so it gets nowhere. The same blocks in the wrong order do a different job.", "Count the squares. Each one is 10 cm."] },
    reflect: { say: 'Explain to someone who missed today why order matters. Use an example of your own.' },
    problems: [
      { what: 'Cannot see how to move a block', fix: 'Tap the block, then use the up and down arrows that appear.' },
      { what: 'The robot goes off the wrong side', fix: 'They turned before driving. Read the blocks aloud, one at a time, while pointing at the map.' },
      { what: 'The drone hits the hedge', fix: 'The hedge is 22 cm high. Read the height on the screen as it goes over, then fly up more than that.' },
      { what: 'Endless small changes to the number', fix: 'Each grid square is 10 cm. Count the squares first.' },
      { what: 'The new block goes in the wrong place', fix: 'The teal line shows where the next block will land. Tap a block to move the line, or use the arrows to move the block.' },
    ],
    answers: ['m2-fix', 'm2-fly', 'm2-stretch'],
    offline: { title: 'Scrambled recipe', need: 'Paper and scissors', steps: ['In pairs, write six instructions for making a cup of tea, one on each slip.', 'Shuffle and swap with another pair.', 'Put them in order. Then find two steps that can be swapped safely and two that cannot.', 'Discuss how you know.'] },
    kit: { title: 'Order test', steps: ['Program drive, turn, drive. Mark where the robot stops with tape.', 'Move the turn to the start. Mark it again.', 'Measure the gap between the two marks.', 'Predict a third order before you try it.'] },
    sheet: [{ task: 'On squared paper, draw: drive 50, turn right, drive 30. Then draw: turn right, drive 50, drive 30.', lines: 0 }, { task: 'Why do they finish in different places?', lines: 3 }, { task: 'Write a program that finishes back where it started.', lines: 4 }],
    sheetAnswers: ['The first ends 5 up and 3 across. The second ends 8 across.', 'The turn changes which way "forward" points for everything after it.', 'For example: drive 30, turn right 180, drive 30.'],
    ty: ['Being a Learner', 'Personal Growth'], jc: ['1.5', '1.6', '1.8'], lc: 'Practices and principles: algorithms and sequence',
  },
  {
    id: 'm3', goal: 'Students replace repeated code with a loop and can say why that helps.',
    brief: "The loop holds one side and one turn, and runs four times. Everything else today follows from that.", short: 'Show the long way on the board and go straight to the short way.',
    group: 'Pairs for the short way. The long way is quicker on your own.',
    words: [['Loop', 'Code that runs more than once.'], ['Repeat', 'The block that makes a loop.'], ['Pattern', 'The part that is the same each time.']],
    hook: { say: 'I want you to clap, then tap the desk, four times. How short can you make that instruction?', do: 'Write "clap, tap" out four times on the board, then write "4 times: clap, tap".' },
    predict: { say: 'Mow a square the long way. Yes, it is tedious. That is why the second version exists.', see: 'A program that is half written. Students add the same two blocks twice more, and the robot gets back to the start.' },
    main: { say: 'Same square, one repeat block. What went inside it, and how many times does it run?', see: 'Three blocks that do what eight did. The robot finishes within 5 cm of the start.', steps: ['The program starts empty. Ask which two blocks they kept copying.', 'If the robot stops early, read it as a count: three times round is three sides.', 'Anyone finished opens A pattern of your own and shows it at the end.'] },
    share: { say: 'Imagine the lawn is now twice as big.', ask: ['How many numbers do you change in the long version? In the loop?', 'What shape do you get if you repeat 3 times and turn 120?', 'When would a loop be a bad idea?'], listen: ["Four numbers in the long version, one in the loop.", "A triangle. Three turns of 120 make 360.", "When nothing repeats, or when each step is slightly different."] },
    reflect: { say: 'Which version would you rather fix if the lawn got bigger, and why?' },
    problems: [
      { what: 'The turn is outside the repeat', fix: 'The robot drives in a straight line off the lawn. The turn has to sit inside the repeat, indented under it.' },
      { what: 'Repeats 3 times instead of 4', fix: 'A square has four sides, and the last turn points the robot the way it started.' },
      { what: 'Misses the 5 cm finish', fix: 'Every side has to be the same length. Check for one odd number.' },
    ],
    answers: ['m3-long', 'm3-repeat', 'm3-own', 'm3-stretch'],
    offline: { title: 'Loop the drawing', need: 'Squared paper', steps: ['Draw a square using only "draw 5, turn right". Write it with a repeat.', 'Do the same for a staircase with six steps.', 'Swap instructions with a partner and draw theirs exactly.', 'Who described the biggest drawing with the fewest words?'] },
    kit: { title: 'Drive a square', steps: ['Mark a 60 cm square with tape.', 'Program one side and one turn, then put them in a repeat of 4.', 'Measure how far the robot finishes from its start.', 'Real robots drift. Adjust the turn, not the distance, and test again.'] },
    sheet: [{ task: 'Rewrite using repeat: drive 20, turn right 90, drive 20, turn right 90, drive 20, turn right 90, drive 20, turn right 90.', lines: 3 }, { task: 'What shape is this? Repeat 6 times: drive 20, turn right 60.', lines: 1 }, { task: 'Write a loop for a triangle. (The turn is not 60.)', lines: 3 }],
    sheetAnswers: ['Repeat 4 times: drive 20, turn right 90.', 'A hexagon.', 'Repeat 3 times: drive 20, turn right 120.'],
    ty: ['Being a Learner', 'Personal Growth'], jc: ['1.7', '3.1', '3.4'], lc: 'Practices and principles: loops and patterns',
  },
  {
    id: 'm4', goal: 'Students split a route into small parts and give a repeated part its own name.',
    brief: "Plan on paper first, then test one leg at a time. Stop anyone who has written the whole route without running it.", short: 'Leave out Investigate. Draw the first two legs on the board together instead.',
    group: 'Pairs. One plans on squared paper, one builds, and you swap at checkpoint 2.',
    words: [['Decompose', 'Break a big problem into smaller ones.'], ['Function', 'A named piece of code you can use again. We call it "my own block".'], ['Waypoint', 'A point the robot has to pass through.']],
    hook: { say: 'The garden now has a pool. One wheel in the water and the robot is finished. Would you start by driving?', do: 'Show the map on the board. Ask for the first three moves only.' },
    predict: { say: 'This plan goes wrong. Work out why before you change anything.', see: 'The robot turns too early and its wheel reaches the pool. Two questions follow.' },
    main: { say: 'Plan on paper first: number the corners and write a distance beside each leg. At every checkpoint the robot reports in, so make your own block for that. Test one leg at a time.', see: 'The robot rounds the pool through each numbered checkpoint. The program has a block the student named.', steps: ['The report is four things: light on, beep, light off, turn. Make one block that does all four.', 'Drive to checkpoint 1, report, and run it. Only then add the next leg.', 'Stop anyone who has written the whole route without running it.'] },
    share: { say: 'Show your plan, not your code.', ask: ['Which leg did you get wrong first?', 'What did you call your block? Would a stranger understand the name?', 'What jobs at home do you break into smaller ones without noticing?'], listen: ["Usually the first turn or the leg beside the pool. Ask what they checked to find out.", "Good names say what the block does: corner, beep_and_turn. Names like thing or block1 do not.", "Cooking a dinner, packing for a trip, writing an essay. Ask which piece they would do first."] },
    reflect: { say: 'How did you break the route up? What would have happened if you had written it all in one go?' },
    problems: [
      { what: 'Wheel touches the pool', fix: 'The middle of the robot missed it but the wheel did not. The robot is 14 cm wide, so leave 7 cm each side.' },
      { what: 'Whole program written, nothing works', fix: 'Delete back to the first leg. Run it. Add one leg at a time.' },
      { what: 'Own block does nothing', fix: 'Making a block only describes it. It has to be added to the main program too.' },
    ],
    answers: ['m4-first', 'm4-block'],
    offline: { title: 'Classroom course', need: 'Desks and paper', steps: ['Choose a route around the room with at least four turns.', 'In groups, split it into legs and write each on its own sheet.', 'Different groups write different legs without talking.', 'Join them together and walk it. Where did the legs not meet?'] },
    kit: { title: 'Around the tray', steps: ['Put a tray on the floor as the pool.', 'Plan a route around it on paper, with distances.', 'Code and test one leg at a time.', 'Make a "corner" block and use it each time.'] },
    sheet: [{ task: 'Sketch the pool and your route. Number each corner and write the distances.', lines: 0 }, { task: 'Which part repeats? What would you name it?', lines: 2 }, { task: 'Break "organise a school table quiz" into five smaller jobs.', lines: 5 }],
    sheetAnswers: ['Any route that stays at least 7 cm from the pool.', 'The beep and the turn at each checkpoint, for example "corner".', 'For example: book the room, write questions, collect teams, find prizes, choose a scorer.'],
    ty: ['Being a Learner', 'Civic and Community Engagement'], jc: ['1.5', '1.7', '3.3'], lc: 'Practices and principles: abstraction and breaking problems down',
  },
  {
    id: 'm5', goal: 'Students use a sensor reading, not a fixed distance, to control the robot.',
    brief: "Start driving, wait until the sensor says so, stop. Those three blocks are the whole lesson.", short: 'Do Stop in time only. The street can wait for next week or go home.',
    group: 'Pairs on one screen. One watches the distance number and calls it out.',
    words: [['Reading', 'The number or name a sensor gives.'], ['Threshold', 'The value where the robot changes what it does.'], ['Wait until', 'Keep going until something becomes true.']],
    hook: { say: 'Close your eyes and walk to the door. How many steps? Now what if someone moved the chair?', do: 'Do not actually let anyone walk into a chair. Take guesses, then ask what eyes give you that counting steps does not.' },
    predict: { say: 'Find a number that makes the robot stop 6 to 14 cm away. Now move the crate. Does the gap change?', see: 'Two sliders and a robot that runs at once. The gap stays the same wherever the crate is.' },
    main: { say: 'Will the number you just found still work when the robot is in a hurry? Find out. After that, a delivery robot has to cross a street, and the people move too.', see: 'The faster robot rolls further, so the old number just misses. Then the delivery robot stops at the line, waits for someone to pass and crosses.', steps: ['Stop in time: the number from Explore leaves too big a gap. Compare the number with the gap, and correct it.', 'Cross when it is clear: colour finds the line, distance says whether anyone is in the way. Two waits, not one.'] },
    share: { say: 'Compare thresholds.', ask: ['Why not wait until the distance is exactly 0?', 'What if the sensor is dirty, or the crate is glass?', 'Which sensors are in your phone?'], listen: ["At 0 it has already hit something. It also needs a few centimetres to brake.", "The reading could be wrong or missing. Real robots check with a second sensor, or slow down when unsure.", "Light, movement, fingerprint, GPS, microphone and camera, among others."] },
    reflect: { say: 'Name something in your life with a sensor. What does it measure, and what does it do with the number?' },
    problems: [
      { what: 'The robot never stops', fix: 'There has to be a stop after the wait until. "Start driving" keeps going until told otherwise.' },
      { what: 'It crashes even with the sensor', fix: 'The threshold is too small. The robot needs room to brake. Try 12.' },
      { what: 'The delivery robot bumps into the person', fix: 'It needs a second wait until, after the stop: distance is more than 60. The number is small while somebody is in front.' },
      { what: 'It works once, then fails', fix: 'They used a fixed distance. The crate moves on purpose. Ask what stays the same between runs.' },
    ],
    answers: ['m5-stop', 'm5-street', 'm5-stretch'],
    offline: { title: 'Human sensor', need: 'A partner and some space', steps: ['One student walks slowly with eyes closed. Their partner reads out the distance to a wall in steps: five, four, three.', 'The walker chooses a number to stop at before starting.', 'Try 1, 2 and 3. Which is safest at a normal walk? At a fast walk?', 'Link it to speed and stopping distance on the road.'] },
    kit: { title: 'Stop at the wall', steps: ['Point the distance sensor forward.', 'Start moving, wait until closer than 15 cm, stop.', 'Test from three different starting places.', 'Double the speed. What threshold do you need now?'] },
    sheet: [{ task: 'Put in order: stop, wait until distance is less than 15, start driving.', lines: 3 }, { task: 'Why is "wait until distance = 0" a bad idea?', lines: 2 }, { task: 'List three sensors in a car and what each one is for.', lines: 3 }],
    sheetAnswers: ['Start driving, wait until distance is less than 15, stop.', 'By then it has already hit something, and it needs room to brake.', 'For example: parking sensor, rain sensor, seat belt sensor.'],
    ty: ['Being a Learner', 'Career Exploration'], jc: ['1.7', '3.4'], lc: 'Computer science in practice: embedded systems',
  },
  {
    id: 'm6', goal: 'Students write one program that makes the right choice in two different places.',
    brief: "The program must work in both places without being changed in between. A pass in one is only half way.", short: 'Leave out Look left first and start with the vote. Over or under gives a half-built program under “Give me a start”.',
    group: 'Groups of four for the vote. Pairs for the code.',
    words: [['Condition', 'Something that is either true or false.'], ['If, else', 'Do one thing when the condition is true and another when it is not.'], ['Test case', 'A situation you use to check a program.']],
    hook: { say: 'If it is raining, take a coat. Else, leave it. What did you need to know before you could decide?', do: 'Ask for three if-else rules students follow every morning.' },
    predict: { say: 'Five decisions in a damaged building. Which would you leave to the robot, which should a person check, and which should only a person make? Agree, then vote.', see: 'Five decisions with three choices each. Then each group says which one it argued about most, and why.' },
    main: { say: 'You said climbing or crouching could be left to the robot. So it has to be right every time. Write that decision for a robot dog.', see: 'The same program runs twice, with the step and the pipe swapped. The dog climbs one, crouches under the other and reaches the control room.', steps: ['Over or under: the robot already walks up and stops. The if, else is missing, and students write all of it.', 'Ask: what number tells a step from a pipe?', 'A pass in one place is only half way.'] },
    share: { say: 'Real rescue teams use robots like this one.', ask: ['What should a robot decide alone, and what needs a person?', 'What if the sensor is wrong once in every hundred readings?', 'Who is responsible if the robot chooses badly?'], listen: ["Look for a reason. Steering round rubble is fine for a robot. Choosing who is rescued first needs a person.", "In a hundred corridors it would choose badly once. Check twice, or use two sensors.", "Expect disagreement: the maker, the person who sent it, the person who tested it. The robot is not an answer."] },
    reflect: { say: 'What decision would you never leave to the robot alone?' },
    problems: [
      { what: 'Passes in one place only', fix: 'Good. That is the lesson. Ask what is different the second time and what the sensor reads there.' },
      { what: 'The dog bumps into the pipe', fix: 'It tried to climb it. Ask what "height ahead" said at the pipe and at the step: 30 and 14. Which side of the if should crouch?' },
      { what: 'The test is the wrong way round', fix: 'Say it aloud: "if the distance is less than 40, something is in the way". Then check which blocks sit inside the if.' },
      { what: 'The final drive is inside the if', fix: 'Then it only happens sometimes. If both cases need it, it goes after the if block.' },
    ],
    answers: ['m6-look', 'm6-dog', 'm6-stretch'],
    offline: { title: 'Decision tree', need: 'Paper', steps: ['Think of an animal. Your partner may only ask yes or no questions.', 'Draw the questions as a tree with two branches at each step.', 'Swap trees and use them with a new animal. Where does the tree fail?', 'Add one question to fix it.'] },
    kit: { title: 'Pick a path', steps: ['Build a T-junction from books and block one side.', 'Drive to the junction, look left, and choose.', 'Swap the blocked side without changing the program.', 'Run it five times. Did it ever get it wrong?'] },
    sheet: [{ task: 'Distance is 25. What does this do? If distance is less than 40, turn right. Else, drive 58.', lines: 1 }, { task: 'Write an if-else rule for a pedestrian crossing.', lines: 4 }, { task: 'Name one decision a hospital robot should not make alone. Why?', lines: 3 }],
    sheetAnswers: ['Turns right, because 25 is less than 40.', 'For example: if the button is pressed and traffic has stopped, show green. Else, show red.', 'Open answer. Look for a reason linked to harm, fairness or responsibility.'],
    ty: ['Civic and Community Engagement', 'Being a Learner'], jc: ['1.7', '3.4', '3.8'], lc: 'Practices and principles: computers and society',
  },
  {
    id: 'm7', goal: 'Students find a fault using evidence and prove that their fix works.',
    brief: "One change at a time. If you see someone change two things, ask them to undo one.", short: 'Do one case together on the board, then plant a fault.',
    group: 'Pairs, and each pair needs one screen to pass across.',
    words: [['Debug', 'Find and fix the cause of a problem.'], ['Evidence', 'What the data shows, not what you suspect.'], ['Regression', 'A fix that breaks something else.']],
    hook: { say: 'Your phone will not charge. What do you check first? Why that and not the battery?', do: 'Collect the order people check things in. They are already debugging.' },
    predict: { say: 'Before you touch the code, watch the replay and say what you think happened. Then find the block, and prove it.', see: 'A replay on the left. A graph and the program on the right. The block that was running is highlighted.' },
    main: { say: 'Now you are the fault. Take a program that works and break it with one change. Hand it over. Your partner says what they see before they look at the code, and has three runs to fix it.', see: 'One screen passed between two people. The partner writes what they saw, then changes one thing at a time.', steps: ['The fault must be one change, and it must still run. The page checks both.', 'Nobody touches the code until they have written what they saw.', 'Swap over and plant another.'] },
    share: { say: 'Explain a case to someone who solved a different one.', ask: ['What did the graph tell you that the replay did not?', 'Did you guess wrong first? What changed your mind?', 'Where else is "change one thing at a time" good advice?'], listen: ["When it went wrong, to the second, and what the sensor was reading at that moment.", "Changing your mind because of evidence is the skill. Praise it.", "Cooking, sound desks, bikes, study habits. Anywhere more than one thing could be the cause."] },
    reflect: { say: 'Describe one bug: what you saw, what you guessed, what you changed and how you proved it.' },
    problems: [
      { what: 'Tapping blocks until one works', fix: 'Ask them to tell you the time on the slider when it goes wrong before they tap anything.' },
      { what: 'Cannot read the graph', fix: 'Across is time, up is the reading. Follow it with a finger. Where does it stop behaving?' },
      { what: '"I fixed it and it still fails"', fix: 'In the last task there are two faults. Ask what changed after the first fix. If the robot got further, keep that fix and look for the second one.' },
      { what: 'Fixed it but changed several things', fix: 'The screen counts changed lines. Undo back and find the one that mattered.' },
    ],
    answers: ['m7-two'],
    offline: { title: 'Spot the bug', need: 'Paper', steps: ['Write clear instructions for drawing a house, then add one mistake.', 'Swap. Your partner follows them exactly and stops when something looks wrong.', 'They name the line and the cause, then change one word.', 'Run it again to prove it.'] },
    kit: { title: 'Break it on purpose', steps: ['One team changes a single thing on a working robot or in its code.', 'The other team may run it twice and take notes, then must name the fault.', 'Swap over.', 'Keep a log: saw, guessed, changed, result.'] },
    sheet: [{ task: 'A robot should drive a square but makes a triangle shape that never closes. It repeats 4 times and turns 120. What is the bug?', lines: 2 }, { task: 'Fill in for a problem of your own: I saw... I guessed... I changed... The result was...', lines: 6 }],
    sheetAnswers: ['The turn. A square needs 90. 120 is for a triangle.', 'Look for one change at a time, and a test afterwards.'],
    ty: ['Personal Growth', 'Being a Learner'], jc: ['1.8', '3.8', '3.9'], lc: 'Practices and principles: testing and evaluation',
  },
  {
    id: 'm8', goal: 'Students read and edit a short Python program and use a variable.',
    brief: 'Nobody has to type a program from nothing today. Reading five lines and saying what they will do is a real result.', short: 'Leave out Step through and start with Read it aloud.',
    group: 'Pairs. One reads aloud, one keeps track of the numbers on paper.',
    words: [['Python', 'A programming language used in science, business and web services.'], ['Variable', 'A name for a value that can change.'], ['Indent', 'The spaces at the start of a line that show what is inside a loop or an if.']],
    hook: { say: 'You have been writing Python for weeks. Nobody told you. Tap the Python button and look.', do: 'Open any earlier program in the lab and switch from Blocks to Python on the board.' },
    predict: { say: 'Follow this one line at a time. What does "step" hold now? And which line runs next?', see: 'Python that stops at each line, with what step holds shown in a box. Students tap the next line or choose the number.' },
    main: { say: 'One person reads the program aloud, the other keeps track of the numbers. Agree before you type. Then change one number in a real program so the robot stops in the bay.', see: 'Three short programs with an answer to type. Then Python with line numbers. Mistakes are explained in plain English under the code.', steps: ['Read it aloud: three programs. Ask a pair to act out the third one with two sheets of paper named a and b.', 'Read it, change it: one edit.', 'Anyone finished opens Stack the pallet, or starts the Python path.'] },
    share: { say: 'Hands up for blocks. Hands up for Python.', ask: ['What does Python show that blocks hide?', 'Why give a number a name instead of typing it each time?', 'Which mistake did Python complain about most?'], listen: ["Exact spelling, spaces and the names of things. It is also quicker to type once you know it.", "Change it once at the top and it changes everywhere. It also says what the number is for.", "Usually a missing colon or missing spaces. The message under the code names the line."] },
    reflect: { say: 'Which did you prefer today, and what is the other one better at?' },
    problems: [
      { what: 'The arm grabs at nothing on the second trip', fix: 'The first pile is now one box lower. Each box is 8 cm, so pick has to grow by 8 inside the loop, and place has to shrink by 8.' },
      { what: 'Red message about a colon', fix: 'Lines starting with for, while, if, else and def end with a colon.' },
      { what: 'Red message about spaces', fix: 'Lines inside a loop start with four spaces. Use the indent button under the code.' },
      { what: 'Capital letters', fix: 'Python treats Robot and robot as different names. Everything here is lower case except True and False.' },
    ],
    answers: ['m8-edit', 'm8-stack', 'm8-stretch'],
    offline: { title: 'Variable boxes', need: 'Three cups and slips of paper', steps: ['Label the cups a, b and total. Each holds one slip with a number.', 'Read out: a = 5. b = 3. total = a + b. a = 10. Students update the slips.', 'Ask: what is in total now? Was it changed when a changed?', 'Write a new five-line program for another group.'] },
    kit: { title: 'Real Python', steps: ['If your kit\'s app has a Python mode, open a blank Python project.', 'Its commands are named differently from ours. Find the ones for drive and turn.', 'Store the side length in a variable and drive a square.', 'Change one number to make the square bigger.'] },
    sheet: [{ task: 'What is x at the end? x = 5, then x += 3, then x += 3.', lines: 1 }, { task: 'Find two mistakes: for i in range(4) / robot.Drive(20)', lines: 2 }, { task: 'Write Python to drive a square with 30 cm sides.', lines: 4 }],
    sheetAnswers: ['11', 'The colon is missing after range(4), and Drive should be drive. (The second line should also be indented.)', 'for i in range(4): then, indented, robot.drive(30) and robot.turn(90).'],
    ty: ['Being a Learner', 'Career Exploration'], jc: ['1.6', '3.1', '3.6'], lc: 'Computer science in practice: writing and reading Python',
  },
  {
    id: 'm9', goal: 'Students combine loops, sensors and decisions so the robot works by itself.',
    brief: 'No rule tells you which angle works. Students test, write down what each one mows and compare. That is the lesson.', short: 'Leave out Investigate and show the 90 pattern on the board.',
    group: 'Pairs. Give each pair three angles to test, and put the results on the board.',
    words: [['Autonomous', 'Works without someone controlling it.'], ['Random', 'Not predictable, on purpose.'], ['Coverage', 'How much of the area has been done.']],
    hook: { say: 'A robot vacuum looks lost, but the floor ends up clean. Is it being stupid or clever?', do: 'Take a vote. Come back to it at the end.' },
    predict: { say: 'This robot stops at the edge and turns exactly 90 every time. What pattern will it make? Will it ever mow the whole lawn?', see: 'Students guess, then run it at four times speed. The Mowed figure climbs to 62% and stays there.' },
    main: { say: 'Each pair tests three angles and writes what each one mowed. Then make the mower do 80% in three minutes and stay out of the water.', see: 'A slider and a mowed figure. Then a program that turns at each edge until the lawn is done.', steps: ['Explore, The best bounce: put every result on the board, angle beside percent.', 'Look at the board together. Some angles work and their neighbours fail.', 'On its own: use an angle you have tested, or let the robot pick one each time. Use the 4 or 8 times speed button.'] },
    share: { say: 'Put up the best coverage and the fastest time.', ask: ['Why does a random turn beat a perfect 90?', 'What would you add if you had one more sensor?', 'Go back to the vote: stupid or clever?'], listen: ['A perfect 90 leads back to the same lines. A random turn is never caught in one loop for long. A tested angle can work just as well, on this lawn.', "For example, one that knows which grass is already cut, or one that can tell where it is.", "Its rule is simple and it understands nothing, yet the lawn gets done. Both sides can win this one."] },
    reflect: { say: 'Your mower works without you. When is it fair to call a machine smart?' },
    problems: [
      { what: 'The robot shuffles at the edge', fix: 'It turns while still off the grass. Reverse about 5 cm before turning.' },
      { what: 'Coverage sticks at around half', fix: 'The turn makes it repeat the same lines. Try 100, or a random number.' },
      { what: 'Runs out of time', fix: 'Check for a wait or a slow speed. Then widen the turn.' },
    ],
    answers: ['m9-edge', 'm9-auto', 'm9-stretch'],
    offline: { title: 'Random walk', need: 'Squared paper and a die', steps: ['Draw an 8 by 8 grid. Start in the middle.', 'Move in a straight line to the edge. Roll the die to choose a new direction.', 'Shade every square you cross. How many turns to shade half? Three quarters?', 'Plot it. Why does the last part take so long?'] },
    kit: { title: 'Stay on the mat', steps: ['Tape a dark border around a light sheet of paper or a table top on the floor.', 'Drive until the colour sensor sees the border, reverse, turn.', 'Loop it forever and time how long before it escapes.', 'Improve it, one change at a time.'] },
    sheet: [{ task: 'Write the steps for "stay on the grass" in plain English.', lines: 4 }, { task: 'Coverage after each minute was 40%, 65%, 78%. Predict the fourth and explain.', lines: 3 }],
    sheetAnswers: ['Repeat forever: drive, wait until the ground is not green, stop, reverse, turn.', 'About 85%. Less uncut grass is left, so more of each pass goes over ground already cut.'],
    ty: ['Being a Learner', 'Civic and Community Engagement'], jc: ['1.7', '3.4', '3.8'], lc: 'Computer science in practice: modelling and simulation',
  },
  {
    id: 'm10', goal: 'Teams design a robot for a real person and test it against a clear goal.',
    brief: 'A person, a need and a test. A team that has those three has done the work, even if the code is unfinished.', short: 'Do not squeeze it. Stop after any class and carry on next week.',
    group: 'Teams of two to four around one device, for all three classes.',
    words: [['User', 'The person the design is for.'], ['Need', 'What that person is trying to do, not the gadget they want.'], ['Prototype', 'A first version built to learn from.']],
    hook: { say: 'Finish this sentence: "It is annoying when..." Now, for whom is it more than annoying?', do: 'Collect six answers. Circle any that a robot could help with. This lesson takes three classes: in the second and third, skip ahead to Main task.' },
    predict: { say: 'Everybody asks for a gadget. You have three questions to find out what this person needs. Choose them well.', see: 'Teams of two to four around one device. They pick a made-up person, choose three questions and read the answers.' },
    main: { say: 'Class 1 ends with a job for the week: talk to somebody real. Class 2 is the plan and the build. Class 3 is showing it to somebody and changing it.', see: 'A finished plan, then a robot that reaches the place the team chose, then the team’s own test ticked: passed, partly or not.', steps: ['Class 1: the practice interview, then choose who to talk to this week and which three questions to bring.', 'Class 2: put in what the person said, write the plan and the test, then build. The program starts empty.', 'Class 3: show it to somebody outside the team. Tick your own test honestly and write what you changed.', 'Go around and ask each team one question: how do you know they need that?'] },
    share: { say: 'Pair up with another team. Two minutes each.', ask: ['Who is it for? What do they do now without it?', 'What did you leave out, and why?', 'Could it make anything worse for anyone?'], listen: ["One type of person, and what they do today. If the answer is “everyone”, ask them to pick one.", "Leaving something out on purpose is good design. Ask what it would have cost to keep.", "Good answers name a risk: privacy, a job lost, someone tripping over it."] },
    reflect: { say: 'Who did you design for, and what changed when you thought about what they really need?' },
    problems: [
      { what: 'Picks the wrong need in the interview', fix: 'They can interview the person again and ask different questions. Questions about the last time something happened work best.' },
      { what: 'Picks a robot because it looks good', fix: 'Ask what the job needs: height, steps, hands or wheels. If a rover would do it, the rover is the better answer.' },
      { what: 'Starts with a gadget', fix: 'Ask who would miss it if it broke. If nobody, go back to the person.' },
      { what: 'The user is "everyone"', fix: 'Pick one person you can picture. Use a description, never a real name.' },
      { what: 'One person does all the work', fix: 'Swap who holds the device every five minutes. Pair mode in Options has a timer.' },
    ],
    answers: ['m10-help'],
    offline: { title: 'Interview first', need: 'Paper and a partner', steps: ['Ask your partner about the most awkward part of getting to school. Ask "why?" three times.', 'Write one sentence: they need a way to ... because ...', 'Sketch three different ideas in five minutes. They can be bad.', 'Show them. Ask which they would use and listen without defending it.'] },
    kit: { title: 'Build the idea', steps: ['Choose one job from the plan the real robot could do.', 'Build the simplest version that tests it.', 'Try it with someone outside the team. Say nothing while they use it.', 'Change one thing because of what you saw.'] },
    sheet: [{ task: 'Our user is...', lines: 2 }, { task: 'They need a way to... because...', lines: 3 }, { task: 'It works if...', lines: 2 }, { task: 'Storyboard: draw the robot doing the job in four boxes.', lines: 0 }],
    sheetAnswers: ['Look for one type of person, described, not named.', 'Look for a need, not a gadget.', 'Look for something you could measure or see.', ''],
    ty: ['Civic and Community Engagement', 'Career Exploration'], jc: ['1.9', '3.7', '3.8'], lc: 'Computer science in practice: designing for a user',
  },
  {
    id: 'm11', goal: 'Every team presents its project and answers a real question about it.',
    brief: 'Every team gets two minutes, one question and one kind, specific comment. Nothing else has to fit today.', short: 'Presentations only. The look back can go home.',
    group: 'Teams present. Everyone else writes one question.',
    words: [['Demo', 'Showing something working, live.'], ['General solution', 'A program that works in places it has never seen.'], ['Feedback', 'Something specific the other person can use.']],
    hook: { say: 'Two minutes each. Who it is for, what they need, what went wrong and what you changed.', do: 'Have the first team ready to go. Put the timer on the board.' },
    predict: { say: 'As you listen, write one thing that works well and one question for each team.', see: 'The project page on the projector: plan on one side, prompts on the other.' },
    main: { say: 'Two minutes, then one question from the class. Answer it honestly. “We did not think of that” is a good answer.', see: 'A team at the front, and the question they were asked written into their page.', steps: ['Keep to the timer, so the last team gets as long as the first.', 'Each team writes down the question it was asked and what it answered.', 'Blackout, the boss mission, is for any time left or for home. Everyone should at least see it.'] },
    share: { say: 'Give the feedback you wrote down.', ask: ['Which project would you use yourself?', 'What was the hardest bug anyone fixed this term?', 'What do people who do this for a living study?'], listen: ["Ask for the reason, not only the name.", "Look for how it was found, not how long it took.", "Computer science, engineering, design, and trades such as electrical and automation apprenticeships. Point to the Real world pages."] },
    reflect: { say: 'Look back at your first program. What can you do now that you could not do then?' },
    problems: [
      { what: 'Not enough time for every team', fix: 'Run two presentations at once in different corners, or carry the boss into the next class.' },
      { what: 'Boss passes one building, fails the next', fix: 'It is written for that building. Ask what is true in every building: drive until blocked, then find the open side.' },
      { what: 'Nervous presenters', fix: 'Let them play the run and talk over it. The robot does the performing.' },
    ],
    answers: ['m11-train', 'boss'],
    offline: { title: 'Poster fair', need: 'Large paper', steps: ['Each team makes a poster with the user, the need, the test and one bug.', 'Half the class stands at posters while the other half visits. Swap.', 'Visitors leave one strength and one question on each.', 'Teams choose the most useful question they got.'] },
    kit: { title: 'Show day', steps: ['Set up a table with the real robot and the virtual one side by side.', 'Run the same program on both.', 'Ask visitors to spot the differences and explain them.', 'Write down the best explanation.'] },
    sheet: [{ task: 'Notes for my two minutes: who, need, what went wrong, what we changed.', lines: 6 }, { task: 'Feedback for each team: one strength, one question.', lines: 8 }],
    sheetAnswers: ['', ''],
    ty: ['Personal Growth', 'Career Exploration', 'Being a Learner'], jc: ['1.9', '3.7', '3.10'], lc: 'Practices and principles: evaluating and communicating',
  },
]
export const lessonById = (id: string) => LESSONS.find((l) => l.id === id)
/** Five parts, 30 minutes in all. A real class of 40 loses five at the start and needs five in hand. */
export const TIMES = [['hook', 'Hook', 3], ['predict', 'Predict', 6], ['main', 'Main task', 14], ['share', 'Share', 4], ['reflect', 'Quick check', 3]] as const
export type Part = (typeof TIMES)[number][0]
/** The same lesson over two classes back to back: more making, more talking. */
const DOUBLE: Record<Part, number> = { hook: 5, predict: 12, main: 38, share: 10, reflect: 5 }
export const minutesFor = (part: Part, double?: boolean) => (double ? DOUBLE[part] : TIMES.find((t) => t[0] === part)![2])
/** Before the first part: everyone signed in, and three minutes on what last week's quick check showed. */
export const SETTLE = { min: 5, say: 'While people sign in, go over the one thing last week’s quick check showed.' }
export const SPARE = { min: 5, say: 'Keep this in hand. If you do not need it, finishers open “If you have time” on the Finish page.' }
/** What to open on screens in each part of the class, beyond the main task. */
export function openNext(id: string, part: Part): string {
  const m = MODULES.find((x) => x.id === id)!, s = m.stages[stepFor(m, part)], idea = IDEAS[id]
  if (part === 'main') return ''
  if (part === 'share') return `One question for the room: ${WORLD[id].ask}`
  switch (s.k) {
    case 'recall': return 'Open Warm-up. Two quick questions from earlier lessons, on your own.'
    case 'idea': return `Open Explore, ${idea.title}. ${idea.ask}`
    case 'level': return `Open ${s.role}, ${level(s.id)!.title}.`
    case 'trace': return 'Open Step through. Tap the line that runs next.'
    case 'predict': return 'Open Predict. Tap where the robot will stop before you press Run.'
    case 'watch': return id === 'm9' ? 'Open Investigate. Guess the pattern before you press Run.' : 'Open Investigate. Run it once, then answer from what you saw.'
    case 'case': return `Open Case, ${CASES.find((c) => c.id === s.id)!.title}.`
    case 'strip': return 'Open Take it apart, one screen a team.'
    case 'vote': return 'Open Talk and vote, one screen a group.'
    case 'print': return 'Open Read it aloud, one screen a pair.'
    case 'meet': return 'Open Interview and pick a person. Agree on each question as a team before you tap it.'
    case 'real': return 'Open A real person. Choose who you will talk to this week, and three questions to bring.'
    case 'present': return 'Open Present. Have your own project on screen, ready to go up.'
    case 'exit': return m.stages.some((x) => x.k === 'reflect' && x.when === 'class') ? 'Open Reflect, then Quick check.' : 'Open Quick check. One question, on your own.'
    default: return `Open ${STAGE_NAME[s.k]}.`
  }
}
/** The step of the module that goes with each part of the class. While people share, screens stay on the main step. */
export function stepFor(m: Module, part: Part): number {
  const core = m.stages.filter((s) => s.when === 'class'), work = core.filter((s) => s.k !== 'exit' && s.k !== 'reflect')
  const main = m.id === 'm10' ? core.find((s) => s.k === 'openrun')! : work[work.length - 1]
  const s = part === 'hook' ? work[0] : part === 'predict' ? work[Math.min(1, work.length - 1)] : part === 'reflect' ? core.find((x) => x.k === (m.id === 'm11' ? 'reflect' : 'exit'))! : main
  return m.stages.indexOf(s)
}

export const LEGO_LINE = 'LEGO® is a trademark of the LEGO Group, which does not sponsor, authorise or endorse this site.'

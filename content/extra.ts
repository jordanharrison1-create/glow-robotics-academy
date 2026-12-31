import type { Role } from './inquiry.ts'

// Classes that are not one of the twelve modules: people, arguments, making and presenting. Each has a page for
// students, a plan for the teacher and something to print. None of these has been tried with a class yet.

export type RouteId = 'coder' | 'investigator' | 'designer'
export type Ask = { k: string; label: string; hint?: string; need: number; starters?: string[]; opts?: string[] }
export type SheetPage = { title: string; line?: string; boxes: [label: string, lines: number][]; foot?: string }
export type Extra = {
  id: string; title: string; line: string
  /** How long, in the teacher's words, and how many classes it takes on the plan. */
  time: string; classes: number
  /** The lesson number it needs, counting from 1. 0 is any time. */
  after: number
  pic: string; goal: string; need: string[]
  brief: string[]; steps: string[]; asks: Ask[]
  links?: [string, string][]
  plan: [string, string, string][]
  listen: string[]; warn?: string
  roles?: Role[]; sheets?: SheetPage[]
  /** What the TY folder says about it. */
  record: string; dims: ('growth' | 'learner' | 'civic' | 'career')[]
}

/** Our rule on chatbots, in one place, because students, teachers and parents all see it. */
export const AI_RULE = {
  title: 'Using a chatbot in this course',
  lines: ['Ask it to explain, not to do it. If it wrote it, you have not practised it.', 'If one helped, say so in a line: what you asked, and what you changed.', 'Be ready to explain every line you hand up. If you can\'t, it is not finished.', 'Never paste in anybody\'s name or anything private.'],
  note: 'Your school\'s own policy comes first. Nothing in the Academy sends your work to an AI service.',
}

export const EXTRAS: Extra[] = [
  {
    id: 'ai', title: 'Rules or learning?', line: 'Two ways to sort fruit. One you write yourself. The other works it out from examples.', time: 'One class', classes: 1, after: 7, pic: 'art/factory.webp',
    goal: 'Students can say how a system that learned from examples differs from one that follows written rules, and who answers for each when it is wrong.',
    need: ['The page on screen, one device for every two students', 'Or the printed cards, with no devices at all'],
    brief: ['Every robot so far has followed rules that somebody wrote. If the mower does something silly, you can point to the line.', 'A lot of what people call AI works another way. Nobody writes the rule. It is shown examples and copies the pattern. Try both on the same job.'],
    steps: ['Write rules that sort bananas from apples.', 'Then teach a machine the same job, only by choosing examples.', 'Give both of them fruit they have never met.', 'Decide which one you would trust, and who would answer for it.'],
    asks: [
      { k: 'fail', label: 'Which fruit fooled each one, and could you say why?', need: 12, starters: ['My rules got', 'The learner got'] },
      { k: 'who', label: 'A mower learned its rules from a million gardens, and it runs over a hedgehog. Who should answer for it?', need: 15, starters: ['I think the', 'It depends on'] },
      { k: 'bot', label: 'Have you used a chatbot for school work? What did it help with, and what did it stop you from learning?', hint: 'Nobody is marking this. “Never” is an answer too.', need: 8 },
    ],
    links: [['How the mower decides', '#m9-2'], ['Handbook: Decide', '#handbook-m6']],
    plan: [['5', 'Hands up', 'Who has used something this week that learned from examples? Face unlock, music picks, spam filters, a chatbot. Who wrote its rules?'], ['8', 'Write rules', 'Half the class (or everybody) writes rules on the page. With cards: sort by rules only, spoken aloud, no “you just know”.'], ['8', 'Teach it', 'The other half teaches by picking examples. With cards: a student who left the room sorts new cards using only the labelled pile.'], ['7', 'Strangers', 'Both meet the yellow apple, the green banana and the lemon. Write the scores on the board.'], ['7', 'Who answers for it?', 'The mower question. Push for a name or a job, not “the AI”.'], ['5', 'Our rule', 'Read the chatbot rule together. Does the class agree? Write one line each.']],
    listen: ['The rules fail in a way you can point to. You can find the line and fix it.', 'The learner fails without a reason it can give. All it can say is which examples it looked most like.', 'It never says “that is not a fruit I know”. The lemon still gets a confident answer.', 'It is only as good as what it was shown. No green bananas in the examples means green bananas are a problem.'],
    record: 'Compared written rules with a system that learns from examples, and argued who answers for its mistakes.', dims: ['learner', 'civic'],
  },
  {
    id: 'hearing', title: 'The robot hearing', line: 'Should delivery robots be allowed on the footpath? The council has to decide today.', time: 'A double class, or two', classes: 2, after: 6, pic: 'art/street.webp',
    goal: 'Students argue a public decision from evidence, reach a rule most people can live with, and program it.',
    need: ['Role cards, one set for each group of six', 'A board for the vote', 'Devices for the second half'],
    brief: ['A company wants to run delivery robots on the footpaths of a town in the west of Ireland. Residents have written in, for and against. The council meets today.', 'You will each speak for somebody. You don\'t have to agree with them. At the end the council votes, and then you program the rule it agreed.'],
    steps: ['Vote before anybody speaks. Write it down.', 'Take a role card. Speak for that person, in your own words.', 'Look at the evidence: how far the robot needs to stop.', 'Agree a rule, vote again, then make the robot keep it.'],
    asks: [
      { k: 'before', label: 'Before the hearing: should they be allowed?', need: 0, opts: ['Yes', 'Yes, with rules', 'No'] },
      { k: 'after', label: 'After the hearing: should they be allowed?', need: 0, opts: ['Yes', 'Yes, with rules', 'No'] },
      { k: 'why', label: 'What did somebody say that you had not thought of?', need: 12, starters: ['I had not thought about', 'The best point came from'] },
    ],
    links: [['The crossing from Sense', '#level-j-street-cross'], ['The delivery robot', '#robots-courier']],
    plan: [['5', 'First vote', 'Hands up: yes, yes with rules, or no. Write the three numbers where everybody can see them.'], ['5', 'Cards', 'Groups of six. Two minutes to read, and nobody reads a card aloud.'], ['15', 'The hearing', 'The councillor in the chair calls each person for one minute, then opens it to questions.'], ['7', 'The evidence', 'Try the stopping test together. A lower speed limit makes it safer and makes it late.'], ['8', 'The rule', 'Each group writes one rule with numbers in it, then votes again. Count the change.'], ['5', 'Break', 'Devices out.'], ['20', 'Program it', 'Pairs program the rule their group agreed, and prove it on three footpaths.'], ['10', 'Report', 'One minute a group: the rule, who gains, and who still isn\'t happy.'], ['5', 'Close', 'Everybody writes one point they had not thought of.']],
    listen: ['A rule with numbers in it. “Be careful” can\'t be programmed.', 'Somebody naming who pays for the rule, not only who is safer.', 'A person arguing well for a view they don\'t hold.', 'That the slowest rule is not free: the robot blocks the path for longer and the delivery is late.'],
    record: 'Argued a public decision from evidence, voted, and programmed the rule the group agreed.', dims: ['civic', 'learner'],
    roles: [
      { id: 'chair', name: 'The councillor in the chair', who: 'You run the hearing. You vote last.', know: ['Three streets in the trial have footpaths under two metres wide.', 'The company will pay the council a yearly fee.'], want: 'A decision the town will accept, with your name on it.', ask: 'What rule would let you live with this?', only: 'Your own brother works as a courier. You are supposed to tell people that.' },
      { id: 'wheels', name: 'The wheelchair user', who: 'You use the main street every day.', know: ['If two of you meet on a narrow path, one has to reverse. A robot can\'t see that you can\'t.', 'Bins and parked cars already push you onto the road.'], want: 'A path you can always get along without asking.', ask: 'Who moves when we meet?', only: 'You order your own shopping. A cheap delivery would make your week easier.' },
      { id: 'shop', name: 'The shop owner', who: 'You run a small pharmacy.', know: ['You lose sales to the big shops that deliver.', 'A van and a driver cost more than the deliveries earn.'], want: 'To deliver to older customers who can\'t come in.', ask: 'What happens to my customers if you say no?', only: 'You haven\'t asked any customer whether they would want a robot at the door.' },
      { id: 'company', name: 'The company', who: 'You speak for the people who make the robots.', know: ['They travel at walking pace and stop when something is close.', 'People can watch through the cameras and take over.'], want: 'Permission to start, with as few limits as possible.', ask: 'Would you ban bicycles for the same reason?', only: 'Your robots have not been tested in heavy rain on a steep path.' },
      { id: 'courier', name: 'The courier', who: 'You deliver by bike. It pays your college fees.', know: ['You help people. You carry things up the stairs and notice if somebody is unwell.', 'You are paid by the drop.'], want: 'To keep earning.', ask: 'What job do I do instead?', only: 'You hate the late shift, and you would gladly let a robot have it.' },
      { id: 'resident', name: 'The resident', who: 'You have two small children and a dog.', know: ['Children run up to robots. They think it\'s a game.', 'The street is quieter than it was, and you like it.'], want: 'A street where your children can be outside.', ask: 'What will it do when my child stands in front of it?', only: 'You drive to the shop most days. Your car is a bigger danger than the robot.' },
    ],
    sheets: [{ title: 'The rule we agreed', line: 'Write it so that a robot could follow it. It needs at least one number.', boxes: [['Delivery robots may use the footpath if', 3], ['Top speed, and how much room it leaves for a person', 2], ['Who gains from this rule', 2], ['Who still isn\'t happy, and what we would say to them', 3], ['First vote: yes, with rules, no. Second vote: yes, with rules, no', 1]] }],
  },
  {
    id: 'client', title: 'A robot for a real client', line: 'Find somebody with a job that is tiring, dull or unsafe. Work for them.', time: 'Three or four classes, and one conversation', classes: 4, after: 7, pic: 'art/farm.webp',
    goal: 'A team understands a real person\'s job well enough to model it, and changes the design after that person sees it.',
    need: ['A signed note from each client (printed here)', 'Question sheets and feedback cards', 'Your school\'s rules on visitors and leaving the grounds'],
    brief: ['Not an invented person. Somebody you can talk to: the caretaker, a parent on a farm, a shop, a nursing home, a sports club.', 'You are not building the robot. You are finding out what they need, showing how a robot could do it, and hearing what you got wrong.'],
    steps: ['Find a client and ask permission. Tell them what you will write down.', 'Watch or hear about the job. Ask what goes wrong on a bad day.', 'Model the job in Mission Studio, then program it.', 'Show them. Ask what is wrong with it. Change it.'],
    asks: [
      { k: 'who', label: 'Who is your client, and what is the job?', hint: 'Their role, not their name.', need: 6 },
      { k: 'bad', label: 'What goes wrong on a bad day?', need: 12, starters: ['On a bad day', 'The worst part is'] },
      { k: 'said', label: 'What did they say was wrong with your design?', hint: 'If they said “it\'s lovely”, ask again.', need: 10 },
      { k: 'change', label: 'What did you change because of it?', need: 12, starters: ['We changed', 'We decided not to'] },
    ],
    links: [['Mission Studio', '#studio-new'], ['Practise on Maeve first', '#m10-1']],
    plan: [['Class 1', 'Find and ask', 'Teams choose a client and write five questions. Practise on another team. Notes go home to be signed.'], ['Between', 'The conversation', 'Fifteen minutes, in person or by phone. Two students, one asking and one writing.'], ['Class 2', 'Model it', 'Draw the place in Mission Studio, to scale. Decide what counts as done. Prove it can be solved.'], ['Class 3', 'Show the client', 'In the room, or a video call the school allows. They fill in the feedback card.'], ['Class 4', 'Change and present', 'Each team shows what changed and why. That matters more than how good the robot is.']],
    listen: ['A need, not a gadget. “She has to lift it forty times a day”, not “she needs a robot arm”.', 'Something the client said that surprised them.', 'A change they can point to, before and after.', 'A team that decided a robot is the wrong answer, and can say why. That is a good result.'],
    warn: 'Follow your school\'s rules for visits and visitors. Students write down the client\'s role, never a name, address or health details.',
    record: 'Worked for a real client: found out what they needed, designed for it and changed it after feedback.', dims: ['civic', 'career', 'learner'],
    sheets: [
      { title: 'A note for our client', line: 'We are Transition Year students. We are learning how robots are designed, and we would like to learn about a job you do.', boxes: [['What we would like to ask about', 2], ['What we will write down: what the job is and what makes it hard. Not your name, address or anything private.', 0], ['Who will see it: our class and our teacher.', 0], ['You can stop at any time, and ask us to cross anything out.', 0], ['Signed, and date', 1], ['Teacher', 1]] },
      { title: 'Questions for our client', line: 'Ask, then wait. The useful part often comes after the silence.', boxes: [['Talk us through the last time you did it.', 4], ['What takes the longest? What is the hardest on you?', 3], ['What goes wrong on a bad day?', 3], ['What would you never let a machine do?', 2], ['Our own question', 3]] },
      { title: 'Feedback from our client', line: 'Please be honest. They will learn more from what is wrong than from what is right.', boxes: [['What did they understand about your job?', 2], ['What have they missed?', 3], ['One thing you would change', 2], ['Would you use it? Yes, no, or only if', 2]] },
    ],
  },
  {
    id: 'night', title: 'Rescue night', line: 'A hospital with no power. Twelve dark rooms, thirty minutes, and the whole class on the same side.', time: 'One class', classes: 1, after: 6, pic: 'art/rescue.webp',
    goal: 'Students divide a big job between them, use everything they have learned so far and finish it together.',
    need: ['A device for each student or pair', 'The board, for the building and the clock'],
    brief: ['A storm has cut the power to a hospital. Each room needs a different robot and a different program, and its lights come back when anybody in the class solves it.', 'Nobody can do twelve rooms in half an hour. A class can.'],
    steps: ['Look at the building together. Which rooms look quick? Which will need two people?', 'Agree who takes which room, and write it down.', 'Solve yours. When its lights come on, look for the room that needs help, not the easiest one left.', 'When it is over, say what you would share out differently.'],
    asks: [
      { k: 'room', label: 'Which room did you take, and why you?', need: 6, starters: ['I took', 'We thought'] },
      { k: 'help', label: 'When did somebody help you, or you help them?', need: 8 },
      { k: 'next', label: 'How would you share out the rooms next time?', need: 8, starters: ['Next time'] },
    ],
    links: [['Open the building', '#night']],
    plan: [['5', 'Share it out', 'Put the building up with the lights on. Students choose rooms and you write a name beside each one, on paper.'], ['25', 'Cut the power', 'Start the clock. Rooms light up on the board as they are solved. Walk to the dark ones.'], ['5', 'The last rooms', 'Call out what is still dark and ask who will move. This is the best five minutes of the class.'], ['5', 'Talk', 'What did we share out badly? Who moved, and what made them?']],
    listen: ['“That one is done. Who needs a hand?”', 'Somebody explaining their room to the person taking it over.', 'A room given up on in good time, instead of too late.'],
    record: 'Worked with the whole class to bring twelve rooms back, and took responsibility for one of them.', dims: ['civic', 'learner'],
    sheets: [{ title: 'Who takes which room', boxes: [['Top floor: roof, radio mast, ward 3, family room', 2], ['First floor: east corridor, stores, kitchen, laboratory', 2], ['Ground floor: front door, generator room, pipe tunnel, old wing', 2], ['Who is free to help, and when', 2], ['What we would do differently', 2]] }],
  },
  {
    id: 'arena', title: 'Arena league day', line: 'Your brain against every other brain in the class. You can change one thing between rounds.', time: 'One class', classes: 1, after: 7, pic: 'art/arena-football.webp',
    goal: 'Students predict how a set of rules will behave, change one rule at a time and explain why.',
    need: ['A class set of devices, one for each team', 'The board, for the knockout'],
    brief: ['Everybody writes a brain for the same game. The class cup plays them all against each other and draws a table.', 'You can\'t steer. All you can do is watch, work out what your rules did, and change one.'],
    steps: ['Write your brain and enter it in the class cup.', 'Say how it will play before it plays.', 'Watch. Which line was in charge when it lost?', 'Change one line. Write down why. Enter again.'],
    asks: [
      { k: 'plan', label: 'How will your robot play?', need: 8, starters: ['It will', 'When the ball is'] },
      { k: 'rival', label: 'What is a rival\'s robot bad at?', need: 6 },
      { k: 'one', label: 'The one change you made, and what it did', need: 12, starters: ['I changed', 'It made'] },
    ],
    links: [['Robot football', '#arena-football'], ['Robot sumo', '#arena-sumo']],
    plan: [['5', 'Pick the game', 'Football or sumo for everybody. Show the starter brain and read it aloud from the top.'], ['10', 'Write', 'Teams of two. Four lines is plenty. Enter in the cup.'], ['5', 'Round one', 'Run the cup from your screen. Put the table up, team names only.'], ['8', 'Scout', 'Each team watches a rival, writes one weakness, then changes one line of their own.'], ['4', 'Round two', 'Run it again. Who climbed? What did they change?'], ['5', 'The final', 'Semi-finals and final on the board, in 3D. Ask for a prediction first.'], ['3', 'Close', 'One line: what you changed and what it did.']],
    listen: ['A prediction that could turn out wrong.', '“The second line never ran, because the first was always true.”', 'One change, not five.', 'Somebody who lost and knows exactly why.'],
    record: 'Wrote the rules for a robot player, scouted a rival and improved it one change at a time.', dims: ['learner', 'growth'],
    sheets: [{ title: 'Strategy card', boxes: [['Team', 1], ['How our robot will play', 2], ['Our prediction for round one', 1], ['A rival we watched. What is it bad at?', 2], ['The one line we changed, before and after', 2], ['What it did', 2]] }],
  },
  {
    id: 'sabotage', title: 'Sabotage', line: 'Plant one fault in a working program. The other pair has to find it and write it up.', time: '20 minutes', classes: 1, after: 8, pic: 'art/debug.webp',
    goal: 'Students read somebody else\'s program closely enough to find a fault, and write it up so that a stranger could fix it.',
    need: ['Two pairs beside each other', 'A bug report for each pair'],
    brief: ['Take a program of yours that works. Change one thing so that it goes wrong in a way that isn\'t obvious. Swap.', 'The other pair can\'t ask you anything. They have the program, the robot and a report to fill in.'],
    steps: ['Open a mission you have passed, and change one number or move one block.', 'Run it. It should fail, but not at once.', 'Swap devices. Find it, fix it, write the report.', 'Swap back. Was it the fault you planted?'],
    asks: [{ k: 'plant', label: 'What did you change, and why is it hard to spot?', need: 8 }, { k: 'found', label: 'The fault you found, and the evidence for it', need: 12, starters: ['It went wrong when', 'We knew it was'] }],
    links: [['Plant a fault, with the tool', '#m7-3'], ['Seventeen more cases', '#debug']],
    plan: [['5', 'Plant', 'One change only. It has to run, and it has to fail.'], ['10', 'Find and fix', 'No talking between pairs. One change at a time.'], ['5', 'Reports', 'Read one report aloud. Could you fix the robot from that alone?']],
    listen: ['Where it went wrong, before what is wrong.', '“We only changed one thing, so we know it was that.”'],
    record: 'Planted a fault for another pair, then traced and wrote up theirs.', dims: ['learner', 'growth'],
    sheets: [{ title: 'Bug report', boxes: [['What it should do', 2], ['What it does instead, and when', 2], ['What we checked, in order', 4], ['The fault', 1], ['The fix, and how we know it worked', 2]] }],
  },
  {
    id: 'primary', title: 'Teach a primary class', line: 'Make a mission for fifth or sixth class, then run it with them.', time: 'Two classes and a visit', classes: 3, after: 6, pic: 'art/track.webp',
    goal: 'Students explain an idea to somebody younger, watch them get stuck, and improve how they explain it.',
    need: ['A primary school and its visit rules', 'One device for every two pupils', 'Your school\'s forms for off-site visits and child safeguarding'],
    brief: ['You know something you have really understood when you can teach it to an eleven-year-old who is losing interest.', 'Your team makes one simple mission and runs a 30-minute session. They do the tapping. You are not allowed to touch the screen.'],
    steps: ['Pick one idea. Order, or loops, or sensing. Only one.', 'Build a mission in the Studio that needs it. Test it on somebody who has never seen it.', 'Plan 30 minutes: a hook, a go, a harder go, a question.', 'After the visit, write what you would change.'],
    asks: [{ k: 'idea', label: 'The one idea, in words an eleven-year-old would use', need: 8 }, { k: 'stuck', label: 'Where did they get stuck, and what did you say?', need: 12 }, { k: 'next', label: 'What would you change next time?', need: 10 }],
    links: [['Mission Studio', '#studio-new'], ['How the handbook explains it', '#handbook']],
    plan: [['Class 1', 'Choose and build', 'One idea for each team. Build a mission in the Studio.'], ['Class 2', 'Rehearse', 'Run it on another team, who play eleven-year-olds. Cut whatever takes too long.'], ['Visit', '30 minutes', 'One leads, one helps each table, one watches and writes. Hands off the screens.'], ['After', 'Look back', 'What did they say that surprised you?']],
    listen: ['Short sentences and a question at the end.', 'A helper who asks “what did you expect?” before giving the answer.'],
    warn: 'Both schools\' child safeguarding rules apply. A teacher from each school stays in the room. No accounts, names or photos of the pupils are needed: Studio missions open from a link.',
    record: 'Planned and ran a robotics session for a primary class.', dims: ['civic', 'growth', 'learner'],
    sheets: [{ title: 'Our 30 minutes', boxes: [['The one idea', 1], ['Hook (3 minutes): what we say first', 2], ['First go (8 minutes): what they do', 2], ['Harder go (12 minutes)', 2], ['The question at the end', 2], ['If the Wi-Fi fails, we will', 2], ['Who leads, who helps, who watches', 2]] }],
  },
  {
    id: 'test', title: 'Test it on us', line: 'Another team tries your mission in front of you. You are not allowed to help.', time: 'One class', classes: 1, after: 6, pic: 'art/studio.webp',
    goal: 'Students watch somebody use what they made, say nothing, and improve it from what they saw.',
    need: ['A finished Studio mission from each team', 'Two feedback cards a team'],
    brief: ['You know how your mission works. That makes you the worst person to test it.', 'Swap links with another team. Watch them. Say nothing, even when it hurts. Then swap over.'],
    steps: ['Open the other team\'s link and play it. Think aloud.', 'Makers: write down where they stop, frown or go wrong. Don\'t help.', 'Testers: two changes, both kind and both specific.', 'Makers: make at least one of them today.'],
    asks: [{ k: 'saw', label: 'What did they do that you did not expect?', need: 10 }, { k: 'fix', label: 'What did you change after watching?', need: 10, starters: ['We changed'] }],
    links: [['My missions', '#studio']],
    plan: [['5', 'The rule', 'Makers may not speak. Show what “kind and specific” sounds like: “I didn\'t know which square was the goal”, not “it\'s confusing”.'], ['10', 'First test', 'Testers think aloud. Makers write.'], ['10', 'Swap over', 'The same again, the other way.'], ['12', 'Change it', 'At least one change, today, and test it again.'], ['3', 'Close', 'One thing you saw that you would never have guessed.']],
    listen: ['“They thought” and “they went”, not “they were wrong”.', 'A change to the mission, not an excuse.'],
    record: 'Watched another team test something we made, and improved it from what we saw.', dims: ['learner', 'civic'],
    sheets: [{ title: 'Feedback card', line: 'Kind, specific and useful. Say what happened to you, not what is wrong with them.', boxes: [['Where we got stuck, or went the wrong way', 2], ['Change 1, and why', 2], ['Change 2, and why', 2], ['Keep this. It worked.', 1]] }],
  },
  {
    id: 'experiment', title: 'Break the experiment', line: 'Four experiments are done for you. Design the fifth.', time: 'One class', classes: 1, after: 6, pic: 'art/unit/rover.webp',
    goal: 'Students ask a question they can test, keep everything else the same, and say how sure they are.',
    need: ['A blank experiment sheet for each pair'],
    brief: ['A good experiment changes one thing, measures one thing and keeps the rest the same. A bad one feels exactly the same while you are doing it.', 'Ask a question about any robot here. Then try to break your own experiment before somebody else does.'],
    steps: ['Ask a question that a number can answer.', 'Choose the one thing you change, and three you keep the same.', 'Predict. Then run it at least three times for each setting.', 'Swap with a pair who try to find the flaw.'],
    asks: [{ k: 'q', label: 'Your question', need: 6, starters: ['Does', 'How much'] }, { k: 'same', label: 'What did you keep the same, and why does it matter?', need: 10 }, { k: 'found', label: 'What did you find, and how sure are you?', need: 15, starters: ['We found', 'We are fairly sure, because'] }],
    links: [['The four experiments', '#experiments'], ['Test track, blank program', '#studio-new']],
    plan: [['5', 'A bad one', '“Which robot is best?” Ask the class to break it. Best at what? Measured how?'], ['8', 'Design', 'One change, one measure, three things kept the same.'], ['15', 'Run it', 'At least three runs for each setting. Write every result, including the odd ones.'], ['8', 'Break it', 'Swap sheets. Find one thing they did not keep the same.'], ['4', 'Close', 'How sure are you, and what would make you surer?']],
    listen: ['“We only changed the speed.”', 'An odd result kept in the table and talked about.', '“We are not sure” said with a reason.'],
    record: 'Designed and ran an experiment of our own.', dims: ['learner'],
    sheets: [{ title: 'Our experiment', boxes: [['Question', 1], ['We will change', 1], ['We will measure', 1], ['We will keep these the same', 3], ['Prediction', 1], ['Results: setting, run 1, run 2, run 3, average', 6], ['What we found, and how sure we are', 3], ['The other pair\'s attack, and our answer', 3]] }],
  },
  {
    id: 'news', title: 'What went wrong this week?', line: 'Somebody brings a true story about a machine that failed. The class asks four questions.', time: 'Five minutes a week', classes: 0, after: 0, pic: 'art/rescue.webp',
    goal: 'Students get used to asking what let something happen before asking whose fault it was.',
    need: ['One student with a news story, chosen the week before', 'The question card'],
    brief: ['Machines go wrong every week, and somebody writes about it. Bring one story: a robot, a drone, a lift, an app, a car.', 'Say what happened in three sentences and where you read it. Then the class asks the four questions.'],
    steps: ['What was it meant to do, and what did it do?', 'What was different this time?', 'What did somebody know that the others didn\'t?', 'What should change, so that it can\'t happen again?'],
    asks: [{ k: 'story', label: 'Your story, in three sentences, and where you read it', need: 20 }, { k: 'change', label: 'What should change so that it can\'t happen again?', need: 10 }],
    links: [['The Inquiry', '#inquiry']],
    plan: [['1', 'The story', 'Three sentences and the source.'], ['3', 'Four questions', 'The class asks. “We don\'t know yet” is a fair answer.'], ['1', 'Next week', 'Who is bringing the next one?']],
    listen: ['A cause that isn\'t a person\'s name.', 'Somebody asking how we know that it is true.'],
    warn: 'Read the story yourself first. Leave out anything with deaths or injuries that could touch a family in the room.',
    record: 'Brought a real failure to class and led the questions about it.', dims: ['civic', 'learner'],
    sheets: [{ title: 'Four questions', boxes: [['What was it meant to do, and what did it do?', 2], ['What was different this time?', 2], ['What did somebody know that the others didn\'t?', 2], ['What should change?', 2], ['Where I read it, and how I know it is true', 2]] }],
  },
  {
    id: 'debate', title: 'Five-minute debate', line: 'One robot, one awkward question, and everybody has to pick a side.', time: 'Five minutes, every second week', classes: 0, after: 0, pic: 'art/unit/humanoid.webp',
    goal: 'Students take a position, hear the other side and are free to change their minds.',
    need: ['A clear wall, so that people can stand along it'],
    brief: ['There is a robot on the board and a question under it. Stand at one end of the room for yes, the other for no, or anywhere between.', 'You can move when somebody changes your mind. Moving isn\'t losing.'],
    steps: ['Stand where you think.', 'One person from each end speaks for 30 seconds.', 'Anybody can move.', 'Ask somebody who moved: what did it?'],
    asks: [{ k: 'side', label: 'Which question, where did you stand, and what is the best point against you?', need: 15 }],
    links: [['Meet the robots', '#robots']],
    plan: [['1', 'Stand', 'Read the question. Everybody stands, nobody speaks.'], ['3', 'Speak', 'One from each end, then the middle. 30 seconds each.'], ['1', 'Move', 'Move if you want to. Ask one person why.']],
    listen: ['A reason that starts with a person, not with the robot.', 'Somebody saying the other side\'s best point fairly.'],
    record: 'Took a side in a debate on robots and people.', dims: ['civic'],
  },
  {
    id: 'guest', title: 'Meet someone who does it', line: 'A technician, a farmer or a nurse takes questions that you prepared.', time: 'One class', classes: 1, after: 3, pic: 'art/hospital.webp',
    goal: 'Students prepare questions worth asking, and find out how somebody really got where they are.',
    need: ['A visitor or a video call that your school has approved', 'A question sheet for each pair'],
    brief: ['Somebody who works with machines gives you 25 minutes. Most visitors get asked the same five questions. Do better.', 'Good questions start with how, when or tell me about. Leave out the ones a search could answer.'],
    steps: ['Read what the person does. Write three questions each.', 'As a class, choose ten. Put them in order.', 'One asks, one follows up, everybody writes one thing down.', 'Send a thank you that names something they said.'],
    asks: [{ k: 'asked', label: 'The question you asked, and the answer', need: 12 }, { k: 'route', label: 'How did they get into the job? What surprised you?', need: 10 }],
    links: [['The jobs in this course', '#m7-7']],
    plan: [['Before', 'Questions', 'Ten minutes at the end of the class before. Send the visitor the list.'], ['5', 'Welcome', 'Two students introduce the visitor.'], ['25', 'Questions', 'Students run it. You keep the time.'], ['7', 'After', 'Pairs: what surprised you? Would you do it?'], ['3', 'Thank you', 'Two students write it now, not next week.']],
    listen: ['A follow-up question that comes from the answer.', 'Somebody asking what they would do differently.'],
    warn: 'Use your school\'s rules for visitors. A teacher stays in the room or on the call.',
    record: 'Prepared and put questions to somebody who works with machines.', dims: ['career'],
    sheets: [{ title: 'Questions for our visitor', boxes: [['What they do', 1], ['Tell me about the last time something broke', 3], ['How did you get into it? What did you do at 17?', 3], ['Our question', 3], ['Our follow-up', 3], ['One thing I will remember', 2]] }],
  },
  {
    id: 'work', title: 'Work experience lens', line: 'Look at your placement the way an engineer would.', time: 'A page for your folder', classes: 0, after: 0, pic: 'art/unit/worker.webp',
    goal: 'Students look closely at real work, and judge what should and shouldn\'t be handed to a machine.',
    need: ['A placement, a part-time job or a day helping somebody'],
    brief: ['Wherever you are placed, somebody is doing a job a machine could do, and somebody is doing one it never should. Find both.', 'Ask before you write anything about a person, and leave out names.'],
    steps: ['Pick one job you saw done many times.', 'What would a robot have to sense to do it?', 'Pick one job that should stay with a person. Say why.', 'Ask somebody there what they think.'],
    asks: [{ k: 'could', label: 'One job there that could be automated. What would the robot have to sense?', need: 15 }, { k: 'should', label: 'One job that shouldn\'t be, and why', need: 15 }, { k: 'asked', label: 'What did somebody who works there say about it?', hint: 'Their role, not their name.', need: 8 }],
    plan: [['Before', 'Hand it out', 'Give out the page the week before placements.'], ['After', 'Five minutes', 'Two or three students share. Compare across different kinds of work.']],
    listen: ['Detail that only somebody who was there would know.', '“It could, but it shouldn\'t” with a reason.'],
    warn: 'Nothing about patients, customers or anybody\'s private business.',
    record: 'Judged which jobs at a placement could be automated, and which should not be.', dims: ['career', 'civic'],
    sheets: [{ title: 'Work experience lens', boxes: [['Where I was (the kind of place)', 1], ['A job done many times a day', 2], ['What a robot would have to sense to do it', 3], ['A job that should stay with a person, and why', 3], ['What somebody there said', 3]] }],
  },
  {
    id: 'subject', title: 'Robots in my subject', line: 'Art, geography, home economics, PE, business. There is a robot in all of them.', time: 'One class', classes: 1, after: 5, pic: 'art/garden.webp',
    goal: 'Students carry an idea from this course into a subject they care about.',
    need: ['Teams formed by favourite subject, not by who is good at coding'],
    brief: ['Pick the subject you like most. Find where a robot, a sensor or a loop already does something in it, or could.', 'Make one thing to show: a drawing, a program, a chart, a recipe, a drill.'],
    steps: ['Choose a starting point, or make your own.', 'Make one thing in 20 minutes.', 'Show it in one minute to people who like a different subject.'],
    asks: [{ k: 'what', label: 'What did you make, and which idea from this course is in it?', need: 12 }],
    links: [['Pattern maker', '#level-m3-own'], ['Mission Studio', '#studio-new']],
    plan: [['5', 'Teams', 'By subject. Give each team its starting points.'], ['20', 'Make', 'One thing to show. Rough is fine.'], ['12', 'Show', 'One minute each, to people from other subjects.'], ['3', 'Close', 'Which one would you steal?']],
    listen: ['An idea from the course named out loud: a loop, a sensor, a rule.', 'The subject doing real work, not decoration.'],
    record: 'Linked robotics to another subject and made something to show it.', dims: ['learner', 'growth'],
    sheets: [{ title: 'Starting points', boxes: [['Art: a pattern a mower could cut. Which part repeats?', 1], ['Geography: a survey route for a drone over your own area. Where can it not fly?', 1], ['Home economics: write a recipe as a program. Where are the sensors?', 1], ['PE: a training drill with a loop and an “if”. When does it stop?', 1], ['Business: what would a delivery robot cost your town\'s shops, and who saves?', 1], ['Music: a rhythm with beeps and waits, using a loop.', 1], ['English: an interview with a robot that is tired of its job.', 1], ['Science: what would a robot measure in your school garden every hour?', 1], ['Ours', 3]] }],
  },
  {
    id: 'pitch', title: 'Mini-company pitch', line: 'Cost a robot service, set a price and ask for the money.', time: 'Two classes', classes: 2, after: 7, pic: 'art/port.webp',
    goal: 'Students work out what a service costs to run, set a price they can defend and answer hard questions.',
    need: ['A budget sheet for each team', 'Two or three people to be the investors'],
    brief: ['Not “a robot that does everything”. One service, one customer, one price.', 'Work out what it costs for a month, including the days it breaks. Then stand up and ask for the money.'],
    steps: ['Name one customer, and what they do now without you.', 'Work out a month: robot, power, repairs, the person who looks after it.', 'Set a price. Work out how many customers you need to break even.', 'Pitch for two minutes. Take three questions.'],
    asks: [{ k: 'who', label: 'Who pays, and what do they do today without you?', need: 10 }, { k: 'even', label: 'How many customers do you need to break even? Show the sum.', need: 8 }, { k: 'hard', label: 'The hardest question you were asked, and your answer', need: 12 }],
    links: [['What each robot can do', '#robots']],
    plan: [['Class 1', 'Cost it', 'One customer, one service. Fill in the budget. Look up real prices and write where each came from.'], ['Class 2', 'Pitch it', 'Two minutes and three questions a team. Investors give pretend money, and say why.']],
    listen: ['Repairs and wages in the budget, not only the robot.', 'A customer who already pays for something now.', 'An honest “we don\'t know, but we would find out by”.'],
    record: 'Costed, priced and pitched a robot service.', dims: ['career', 'learner'],
    sheets: [{ title: 'One month', line: 'Write where each price came from.', boxes: [['Our customer, and what they do today', 2], ['Robot (price divided by the months it will last)', 1], ['Power, internet and insurance', 1], ['Repairs and spare parts', 1], ['The person who looks after it (hours, and pay for an hour)', 1], ['Total for a month', 1], ['Our price for each customer', 1], ['Customers needed to break even (total divided by price)', 1], ['What could go wrong, and what it would cost', 2]] }],
  },
  {
    id: 'science', title: 'Young Scientist starter', line: 'Take one result from here and grow it into a project question.', time: 'From September', classes: 0, after: 6, pic: 'art/wind.webp',
    goal: 'A team turns something they noticed into a question nobody in the room can answer yet.',
    need: ['A teacher who will supervise', 'This year\'s closing date, from the website of the Stripe Young Scientist & Technology Exhibition'],
    brief: ['Most project ideas are too big. “Robots in farming” isn\'t a question. “Does a random mower miss more grass in a long garden than a square one?” is.', 'Start from something here that surprised you. A simulator can give you a first answer. A project needs something real as well.'],
    steps: ['Write down one thing that surprised you.', 'Turn it into a question with a number in the answer.', 'Get a first answer in the simulator. What does it leave out?', 'Plan how you would test it for real.'],
    asks: [{ k: 'odd', label: 'What surprised you?', need: 8 }, { k: 'q', label: 'Your question', hint: 'If you can answer it with a search, keep going.', need: 8 }, { k: 'real', label: 'What does the simulator leave out, and how would you test it for real?', need: 15 }],
    links: [['Experiments', '#experiments']],
    plan: [['September', 'Question', 'Entries usually close in late September, so start in the first week back. Check the date on the exhibition\'s own site.'], ['Autumn', 'First answers', 'Simulator first, then something real.'], ['January', 'The exhibition', 'Held in Dublin in early January.']],
    listen: ['A question small enough to finish.', 'Honesty about what a simulation can\'t show.'],
    record: 'Turned a result into a project question and planned how to test it.', dims: ['learner', 'growth'],
    sheets: [{ title: 'From surprise to question', boxes: [['What surprised us', 2], ['Five questions about it', 5], ['The one we will answer, with a number in it', 2], ['What the simulator says', 2], ['What it leaves out', 2], ['How we would test it for real, and what we need', 4]] }],
  },
]
export const extra = (id: string) => EXTRAS.find((x) => x.id === id)
export const askKey = (x: Extra, a: Ask) => `x:${x.id}:${a.k}`

/** Different ways through the second half of the year. */
export type Way = { id: RouteId; name: string; line: string; who: string; steps: { t: string; line: string; href: string; done: (p: { done: Record<string, unknown>; proof: Record<string, number> }) => boolean }[] }
const has = (k: string) => (p: { done: Record<string, unknown> }) => !!p.done[k]
const count = (r: RegExp, n: number) => (p: { done: Record<string, unknown> }) => Object.keys(p.done).filter((k) => r.test(k)).length >= n
export const ROUTES: Way[] = [
  { id: 'coder', name: 'Coder', line: 'Puzzles, precision and a blank page.', who: 'For people who like getting it exactly right.', steps: [
    { t: 'Python path, first six steps', line: 'From one command to loops of your own', href: '#python', done: count(/^l:p-/, 6) },
    { t: 'Three jobs from the board', line: 'Real briefs, empty programs', href: '#jobs', done: count(/^l:[jf]-/, 3) },
    { t: 'One Proving Ground trial', line: 'One program, 100 sites it has never seen', href: '#ground', done: (p) => Object.keys(p.proof).length > 0 },
    { t: 'Arena league day', line: 'Your brain against the class', href: '#extra-arena', done: has('x:arena') },
  ] },
  { id: 'investigator', name: 'Investigator', line: 'Evidence, argument and the reason it really happened.', who: 'For people who ask “how do you know?”', steps: [
    { t: 'The Inquiry', line: 'A robot hit somebody. Find out why', href: '#inquiry', done: has('inq:corridor') },
    { t: 'Two experiments', line: 'Guess, collect, claim', href: '#experiments', done: count(/^exp:/, 2) },
    { t: 'Break the experiment', line: 'Design one of your own', href: '#extra-experiment', done: has('x:experiment') },
    { t: 'The robot hearing', line: 'The council has to decide today', href: '#extra-hearing', done: has('x:hearing') },
  ] },
  { id: 'designer', name: 'Designer', line: 'People, places and making something for somebody.', who: 'For people who would rather talk to someone than to a screen.', steps: [
    { t: 'A robot for a real client', line: 'Somebody you can talk to', href: '#extra-client', done: has('x:client') },
    { t: 'Build a mission', line: 'Draw the place in Mission Studio', href: '#studio', done: count(/^(studio|l:s-)/, 1) },
    { t: 'Test it on us', line: 'Watch, and say nothing', href: '#extra-test', done: has('x:test') },
    { t: 'Rules or learning?', line: 'What should a robot decide for itself?', href: '#extra-ai', done: has('x:ai') },
  ] },
]
export const routeOf = (p: { folder: Record<string, { a?: string }> }): RouteId | undefined => ROUTES.find((r) => r.id === p.folder.route?.a)?.id

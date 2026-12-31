// Where each idea turns up outside school, who works on it and how people get into that work.
// Course details were checked on the colleges' own pages in December 2026. Check again each summer.

export type RealWorld = { title: string; art: string; facts: [string, string][]; role: string; does: string; route: string; link?: [string, string]; ask: string; options: string[] }
const SETU: [string, string] = ['Robotics and Automated Systems at SETU Carlow', 'https://setu.ie/courses/beng-in-robotics-and-automated-systems']
const TUD: [string, string] = ['Automation Engineering and Robotics at TU Dublin', 'https://tudublin.ie/study/undergraduate/courses/automation-engineering-tu701/']
const RAA: [string, string] = ['The Robotics and Automation Apprenticeship', 'https://www.lmetb.ie/wp-content/uploads/2026/04/RAA-Admissions-Policy.pdf']
const ATU: [string, string] = ['Automation and Robotics at ATU Galway', 'https://www.atu.ie/courses/bachelor-of-engineering-automation-and-robotics']

export const WORLD: Record<string, RealWorld> = {
  m0: {
    title: 'Robots that carry things', art: 'warehouse', facts: [['Where', 'Big online shops use fleets of small wheeled robots to bring shelves to the people who pack orders.'], ['Same idea', 'Each robot follows drive and turn instructions on a grid, just like your first program.']],
    role: 'Automation technician', does: 'Keeps the robots running, finds faults and changes their programs when the job changes.', route: 'There is a two-year apprenticeship (NFQ Level 6) where you are paid while you train. You need to be 17 or over, to be hired by an approved employer, and to have passed five Leaving Cert subjects including Maths and English, or a full QQI Level 5 award.', link: RAA,
    ask: 'Would you rather work beside a robot, or do the job without one?', options: ['Beside a robot', 'Without one', 'Depends on the job'],
  },
  m1: {
    title: 'Sense, think, act', art: 'm1', facts: [['Where', 'Washing machines, lifts and automatic doors all have sensors, a controller and motors.'], ['Same idea', 'Take any one of the three away and the machine stops being useful.']],
    role: 'Mechatronics engineer', does: 'Designs machines that mix mechanics, electronics and code.', route: 'SETU in Carlow has an engineering degree built on exactly those three subjects.', link: SETU,
    ask: 'Which part of the job sounds best to you?', options: ['Building it', 'Wiring it', 'Coding it'],
  },
  m2: {
    title: 'Getting the order right', art: 'port', facts: [['Where', 'A bottling line fills, then caps, then labels. In any other order you get a very wet factory.'], ['Same idea', 'The controllers on a factory floor run a list of steps, thousands of times a day.']],
    role: 'Controls engineer', does: 'Writes the programs that run production lines and makes sure each step waits for the one before.', route: 'TU Dublin teaches automation and robotics on a three-year degree (NFQ Level 7), with a work placement in second year.', link: TUD,
    ask: 'What else goes wrong if you change the order?', options: ['Baking', 'Getting dressed', 'Passing a driving test'],
  },
  m3: {
    title: 'Robots on the farm', art: 'farm', facts: [['Where', 'Robotic milking machines are at work on Irish dairy farms. Each cow gets the same steps, whatever time she turns up.'], ['Same idea', 'A loop does the boring part, and the farmer looks after the exceptions.']],
    role: 'Agri-tech engineer', does: 'Builds and looks after machines that milk, feed, weed and watch crops.', route: 'People come to it from engineering, from agricultural science and from growing up on a farm.',
    ask: 'Which farm job would you hand to a robot first?', options: ['Milking', 'Weeding', 'Counting animals'],
  },
  m4: {
    title: 'Small pieces, big jobs', art: 'garden', facts: [['Where', 'Robots now paint the lines on sports pitches. The pitch is broken into straight lines and arcs, and each one is a small program.'], ['Same idea', 'You split the route round the pool into legs. They do the same with a penalty box.']],
    role: 'Robotics engineer', does: 'Turns a messy real job into small steps a machine can do safely.', route: 'ATU in Galway runs a three-year degree (NFQ Level 7) for people who already have an employer behind them. You apply through a company, not the CAO, and spend one day a week on campus.', link: ATU,
    ask: 'Which big job would you break up this way?', options: ['Studying for exams', 'Organising an event', 'Cleaning a room'],
  },
  m5: {
    title: 'Cars that brake for you', art: 'm5', facts: [['Where', 'New cars sold in the EU have had to include automatic emergency braking since July 2024.'], ['Same idea', 'The car measures the gap ahead and acts when the number gets too small. Yours did that today.']],
    role: 'Test engineer', does: 'Sets up hundreds of near misses on a track, to be sure the sensor gets it right in rain, fog and darkness.', route: 'Engineering, physics and computer science all lead here.',
    ask: 'How much would you trust the car to brake?', options: ['Completely', 'As a backup', 'Not at all'],
  },
  m6: {
    title: 'Where people cannot go', art: 'rescue', facts: [['Where', 'After the Fukushima nuclear accident in 2011, robots went into the reactor buildings because the radiation was too high for people.'], ['Same idea', 'The buildings were damaged, so the plans were wrong. The robots had to look and decide.']],
    role: 'Emergency response specialist', does: 'Decides what the robot should check, reads what it finds, and decides what people do next.', route: 'Fire services and engineers work on this together, so there is more than one way in.',
    ask: 'Who should have the final say in a rescue?', options: ['A person', 'The robot', 'Both must agree'],
  },
  m7: {
    title: 'Fixing a robot on Mars', art: 'debug', facts: [['Where', 'In 1997 the Mars Pathfinder lander kept restarting. Engineers copied the fault on a twin on Earth, found the cause and sent up a fix.'], ['Same idea', 'Repeat the fault, find the cause, change one thing, test again. That is the method you used.']],
    role: 'Software tester', does: 'Breaks things on purpose, writes down exactly how, and helps to fix them.', route: 'Curiosity and patience matter as much as coding. Many testers start on short courses or apprenticeships.',
    ask: 'What is the hardest part of finding a bug?', options: ['Staying calm', 'Finding it', 'Proving it is fixed'],
  },
  m8: {
    title: 'The language you just used', art: 'm8', facts: [['Where', 'Python is used for films, games, science and artificial intelligence. It is named after Monty Python, not the snake.'], ['Same idea', 'Leaving Cert Computer Science students write Python or JavaScript. You have now read and changed real Python.']],
    role: 'Software developer', does: 'Writes, reads and improves code, usually in a team and usually somebody else\'s.', route: 'College, an apprenticeship or a conversion course. It is one of the easier careers to try at home first.',
    ask: 'What would you make first?', options: ['A game', 'Something useful', 'Something for a robot'],
  },
  m9: {
    title: 'Nobody at the wheel', art: 'm9', facts: [['Where', 'NASA\'s Perseverance rover plans its own way round rocks on Mars. A signal from Earth can take over 20 minutes, so nobody could steer it live.'], ['Same idea', 'Your mower had no route. It had rules, a sensor and time.']],
    role: 'Autonomy engineer', does: 'Writes the rules for machines that have to cope alone, and decides when they should stop and ask.', route: 'Usually a degree in engineering, computer science or maths.',
    ask: 'Where would you allow a robot with nobody watching?', options: ['A lawn', 'A road', 'A hospital'],
  },
  m10: {
    title: 'Start with the person', art: 'hospital', facts: [['Where', 'Some hospitals use robots to carry linen, meals and medicine, so that nurses spend more time with patients.'], ['Same idea', 'The good ones began with someone asking nurses what wastes their day.']],
    role: 'Product designer', does: 'Watches people, asks better questions, and tests rough versions early.', route: 'Design, engineering and healthcare all lead here. A portfolio helps, and you are building one now.',
    ask: 'Who would you interview first about a hospital robot?', options: ['A nurse', 'A patient', 'A cleaner'],
  },
  m11: {
    title: 'What comes next', art: 'm11', facts: [['Where', 'Irish students show projects at the Young Scientist and Technology Exhibition in Dublin each January. Robots turn up every year.'], ['Same idea', 'A good project explains a problem, a test and a result. You have just practised that.']],
    role: 'Whatever you choose', does: 'Nurses, farmers, builders and artists all work with people who write code. Knowing how it works puts you in the conversation.', route: 'If you liked this, look at Leaving Cert Computer Science, or enter a project for the January after next. Entries usually close in late September, so start before the summer.',
    ask: 'What will you do with this?', options: ['Keep coding', 'Use it in another subject', 'I know what it is now'],
  },
}

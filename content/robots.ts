import type { RobotKind, SiteKind } from '../engine/types.ts'

// The nine units, from Jordan's designs. "Same" is the point of the page: the code students
// already know works on all of them. Facts were checked on the linked pages in December 2026.

export type RobotInfo = {
  /** The unit number on its drawing. */
  unit: string
  kind: RobotKind; name: string; line: string; moves: string
  /** Commands only this robot has: Python, then what it does. */
  code: [string, string][]
  size: [string, string][]
  fact: string; source: [string, string]
  think: string
  sites: SiteKind[]
  /** Where it first appears in the course. */
  module: string
}
export const ROBOTS: RobotInfo[] = [
  {
    unit: 'R-01', kind: 'rover', name: 'All-purpose rover', line: 'The one you know from the workshop.', moves: 'Two motors at the front, and two free wheels behind. Drive both the same way to go straight, or against each other to turn on the spot.',
    code: [['robot.drive(50)', 'Go forward 50 cm'], ['robot.turn(90)', 'Turn right a quarter'], ['robot.distance()', 'How far to the next thing']], size: [['Tall', '16 cm'], ['Driven wheels', '2'], ['Sensors', '3']],
    fact: 'Steering by turning two driven wheels at different speeds is how most robot vacuums and many warehouse robots get around.', source: ['See how the parts fit in Build the Robot', '#m1-3'], think: 'What could you not ask a robot on wheels to do?', sites: ['warehouse', 'track', 'garden', 'hospital', 'port', 'farm', 'rescue'], module: 'm0',
  },
  {
    unit: 'M-01', kind: 'mower', name: 'Drone lawnmower', line: 'The workshop garden challenge, for real.', moves: 'Two driven wheels at the back and a blade underneath. It cuts whatever it drives over, so its path is the whole job.',
    code: [['robot.forward()', 'Start moving and keep going'], ['robot.touching()', 'Has it reached the fence?'], ['robot.colour()', 'Is it still on grass?']], size: [['Tall', '13 cm'], ['Cuts', '14 cm wide'], ['Driven wheels', '2']],
    fact: 'Most robot mowers cut a little grass very often and leave the clippings on the lawn, where they feed it.', source: ['How one maker describes it', 'https://www.husqvarna.com/us/products/robotic-lawn-mowers/how-it-works/'], think: 'What should a mower do when a hedgehog is in the grass?', sites: ['garden'], module: 'm3',
  },
  {
    unit: 'H-03', kind: 'cleaner', name: 'Home cleaning unit', line: 'The robot most people meet first.', moves: 'Two hidden wheels and a bumper all the way round. It is low enough to go under the sofa, if you let it.',
    code: [['robot.touching()', 'Has it bumped into something?'], ['randint(95, 160)', 'A turn it can never repeat'], ['while True:', 'Keep going until someone stops it']], size: [['Tall', '7 cm'], ['Cleans', '14 cm wide'], ['Maps', 'None']],
    fact: 'It is the same problem as the workshop mower: cover all of a space you cannot see, without a map.', source: ['Compare it with Robot Mower 3', '#m9-1'], think: 'Neat rows or random turns: which would you trust in a messy room?', sites: ['home'], module: 'm9',
  },
  {
    unit: 'D-02', kind: 'courier', name: 'Delivery robot', line: 'Shares the footpath with everyone else.', moves: 'Six wheels keep it steady over kerbs. It is slow on purpose, and it spends a lot of its time waiting for people.',
    code: [['robot.distance()', 'Is somebody in the way?'], ['robot.colour()', 'Has it reached the line?'], ['robot.beep()', 'Tell the customer it is here']], size: [['Tall', '24 cm'], ['Wheels', '6'], ['Top job', 'Waiting']],
    fact: 'One company\'s delivery robots cross more than 125,000 roads every day.', source: ['Starship Technologies, 2026', 'https://starship.xyz/press/autonomous-delivery-moves-into-the-mainstream-as-starship-technologies-passes-10-million-deliveries/'], think: 'Who should give way on a narrow footpath, you or the robot?', sites: ['street'], module: 'm5',
  },
  {
    unit: 'K-09', kind: 'dog', name: 'Robotic quadruped', line: 'Goes where wheels give up.', moves: 'Four legs, two joints each. Diagonal feet move together, so two are always on the ground. It can step high or crouch low.',
    code: [['robot.stance("climb")', 'Step up to 22 cm high, slowly'], ['robot.stance("crouch")', 'Fit under a 14 cm gap'], ['robot.height_ahead()', 'How tall the next obstacle is']], size: [['Tall', '26 cm'], ['Joints', '8'], ['Best step', '22 cm']],
    fact: 'In England, a robot dog inspects electricity cables in underground tunnels, so people spend less time in tight, risky spaces.', source: ['UK Power Networks', 'https://www.ukpowernetworks.co.uk/news/robot-dog'], think: 'Which places should send a robot in before a person?', sites: ['plant'], module: 'm6',
  },
  {
    unit: 'Q-04', kind: 'drone', name: 'Quadcopter', line: 'Four rotors and a third direction.', moves: 'Two rotors spin one way and two spin the other, so it does not spin itself. To go forward it leans forward.',
    code: [['robot.up(40)', 'Climb 40 cm'], ['robot.down(40)', 'Come down, and land if it reaches the ground'], ['robot.height()', 'How high it is now']], size: [['Wide', '20 cm'], ['Rotors', '4'], ['Can carry', '1 parcel']],
    fact: 'An Irish company, Manna, had made more than 250,000 drone deliveries by January 2026, over 60,000 of them from Dublin 15.', source: ['The Irish Times, January 2026', 'https://www.irishtimes.com/business/2026/01/28/manna-passes-drone-delivery-milestone'], think: 'Would you be happy with delivery drones over your street every day?', sites: ['wind'], module: 'm2',
  },
  {
    unit: 'X-01', kind: 'worker', name: 'Factory humanoid', line: 'The heavy lifter.', moves: 'It walks and carries like the home humanoid, in thicker armour. Yellow and silver bands help people see it coming.',
    code: [['robot.grab()', 'Lift what is in front of it'], ['robot.release()', 'Set it down in front of it'], ['robot.distance()', 'How far to the next thing']], size: [['Tall', '56 cm'], ['Reach', '14 cm'], ['Hands', '2']],
    fact: 'In 2025, humanoid robots spent 11 months loading metal parts in a BMW car factory in the United States.', source: ['The Robot Report', 'https://www.therobotreport.com/bmw-group-deploys-figure-03-humanoid-after-tests-previous-version/'], think: 'When is a robot arm the better choice?', sites: ['warehouse'], module: 'm10',
  },
  {
    unit: 'H-01', kind: 'humanoid', name: 'Home humanoid', line: 'Built for places made for people.', moves: 'Two legs, two arms. It shifts its weight over one foot, swings the other and moves its arms to stay balanced.',
    code: [['robot.grab()', 'Pick up what is in front of it'], ['robot.release()', 'Put it down in front of it'], ['robot.colour()', 'The colour of what it is looking at or holding']], size: [['Tall', '52 cm'], ['Reach', '14 cm'], ['Hands', '2']],
    fact: 'One home humanoid on sale since 2025 costs $20,000. When it meets a chore it does not know, the owner can book a person to guide it from far away.', source: ['The Robot Report', 'https://www.therobotreport.com/1x-announces-pre-order-launch-neo-humanoid-robot/'], think: 'Would you let a stranger see your home through a robot?', sites: ['home'], module: 'm10',
  },
  {
    unit: 'A-01', kind: 'arm', name: 'Industrial robot arm', line: 'Bolted down, and exact every time.', moves: 'It never drives. It turns at the base, reaches out, and works out the angle of every joint so the gripper ends up where you said.',
    code: [['robot.reach(20)', 'Stretch 20 cm further out'], ['robot.grab()', 'Close the gripper'], ['robot.release()', 'Open it again']], size: [['Reach', '96 cm'], ['Joints', '4'], ['Wheels', '0']],
    fact: 'About 5 million industrial robots were working in factories around the world at the end of 2025.', source: ['International Federation of Robotics', 'https://ifr.org/ifr-press-releases/news/five-million-robots-now-operate-in-factories-globally'], think: 'Which jobs in a factory should stay with people?', sites: ['factory'], module: 'm8',
  },
]
export const robotInfo = (k: RobotKind = 'rover') => ROBOTS.find((r) => r.kind === k)!

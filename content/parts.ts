import type { RobotKind } from '../engine/types.ts'

// What every part of every robot is for: the words behind the workshop, where any unit can be pulled apart. Names
// and jobs follow Jordan's working drawings. The key is the part's id in the 3D model without its side (R, L) or
// its end (F, B, M), so one entry covers all four legs. A part with a line of code is one a program can use.

export type PartInfo = { name: string; job: string; code?: string }
export const baseOf = (id: string) => id.replace(/(Front|Rear|[FBM])?[RL]$/, '').replace(/^hose\d$/, 'hose')
const p = (name: string, job: string, code?: string): PartInfo => ({ name, job, ...(code ? { code } : {}) })

export const PARTS: Record<RobotKind, Record<string, PartInfo>> = {
  rover: {
    frame: p('Chassis', 'The stiff base that every other part bolts on to. If it twists, nothing drives straight.'),
    body: p('Hub', 'Holds the computer and the battery. Your program runs in here, one line at a time.', 'for side in range(4):'),
    handle: p('Roof handle', 'For lifting it back to the start line. It also protects the top if the rover tips over.'),
    aerial: p('Antenna', 'Sends the readings back, so you can watch the numbers change while it drives.', 'print(robot.distance())'),
    arm: p('Suspension arm', 'Lets each wheel ride up over a bump while the body stays level.'),
    tyre: p('Wheel and motor', 'Turns the wheel an exact number of degrees, which is how it can drive an exact distance.', 'robot.drive(50)'),
    face: p('Distance sensor', 'Sends out a pulse of sound and times the echo, to work out how far away things are.', 'if robot.distance() < 10:'),
    colour: p('Colour sensor', 'Looks down and reads the light coming back off the floor, so it can follow a line.', 'robot.colour()'),
    bumper: p('Touch bumper', 'A switch behind a bar. It presses in when the rover runs into something.', 'if robot.touching():'),
    cells: p('Battery', 'A pack of small cells joined together. More cells means more driving time, and more weight to carry.'),
    board: p('Circuit board', 'The main chip reads your program. The silver fins on top of it carry the heat away.'),
  },
  mower: {
    chassis: p('Chassis', 'Sealed underneath, so wet grass stays away from the electronics.'),
    shell: p('Upper armour', 'Sheds rain and falling branches. It lifts off when the battery needs a look.'),
    face: p('Front sensors', 'Spot the edge of the lawn, and anything standing on it.', 'robot.colour()'),
    bumper: p('Impact bumper', 'Floats on springs. When it is pushed in, the mower stops and picks another way.', 'if robot.touching():'),
    side: p('Control module', 'Runs the program and decides how much power each wheel gets.', 'while True:'),
    lidar: p('Navigation sensor', 'Spins a beam of light around and times it coming back, to build a map of the garden.'),
    aerial: p('Status beacon', 'Shows from across the garden whether it is working, waiting or stuck.', "robot.light('green')"),
    cutter: p('Cutting deck', 'Small blades on a spinning bar. They must stop the moment the mower is lifted.'),
    wheel: p('Drive wheel', 'Deep treads for grip on wet grass. Two of them steer the whole robot.', 'robot.turn(90)'),
    caster: p('Front caster', 'Rolls freely in any direction, so the two drive wheels can do all the steering.'),
    cells: p('Battery', 'When it runs low, the robot stops mowing and has to find its own way back to charge.'),
    board: p('Circuit board', 'Reads every sensor and sets both wheel motors, many times a second.'),
  },
  cleaner: {
    shell: p('Top shell', 'Low and round, so it fits under a sofa and never catches a corner as it turns.'),
    lidar: p('Mapping sensor', 'Measures the distance to every wall around it, many times a second.'),
    button: p('Start button', 'Starts it, sends it home, and stops it. Every robot needs a simple way to stop.', 'robot.stop()'),
    brush: p('Side brush', 'Sweeps dirt out of corners and into the path of the vacuum.'),
    under: p('Drive wheels', 'Two hidden wheels on springs, so it can climb from a hard floor on to a rug.', 'robot.forward()'),
    cells: p('Battery', 'Flat and wide, so the robot can stay low enough to go under the furniture.'),
    board: p('Circuit board', 'Turns the readings into a plan. On a real one, this is also where the map is kept.'),
  },
  courier: {
    body: p('Structural frame', 'A light, strong chassis that carries the load without bending.'),
    hatch: p('Cargo door', 'A sealed, locked space for parcels. Only the right customer can open it.'),
    lid: p('Top access panel', 'Lifts off so an engineer can reach the power and control modules.'),
    light: p('Illumination strip', 'Makes it easy to see at night, and shows people what it is about to do.', "robot.light('red')"),
    sensor: p('Sensor array', 'Camera, lidar and short-range sensors that agree on what is ahead before it moves.', 'robot.distance()'),
    rear: p('Power system', 'The battery, and the cooling that keeps it at a safe temperature.'),
    aerial: p('Antenna and beacon', 'Finds its position from satellites and stays in touch with the rest of the fleet.'),
    wheel: p('All-terrain wheel', 'A motor inside every hub. If one slips, the other five keep it moving.', 'robot.drive(80)'),
    link: p('Suspension', 'A spring and damper for each wheel. All six stay on the ground over a kerb.'),
    cells: p('Battery', 'The heaviest single part, so it sits in the middle, where it helps with balance.'),
    board: p('Circuit board', 'Compares the camera, the lidar and your rules, then decides whether it is safe to move.'),
  },
  drone: {
    hull: p('Upper fuselage', 'Protects the flight computer, which corrects the balance hundreds of times a second.', 'robot.up(60)'),
    mast: p('GNSS antenna', 'Listens to satellites to work out where it is. Two together can tell which way it faces.'),
    arm: p('Folding arm', 'Holds a motor well away from the body, with its power and data cables inside.'),
    motor: p('Brushless motor', 'Speeds up or slows down in an instant. Changing the four speeds is the only way it steers.', 'robot.turn(90)'),
    prop: p('Propeller', 'Pushes air down so the drone goes up. Neighbours spin opposite ways, so it does not spin itself.', 'robot.up(60)'),
    skid: p('Landing gear', 'Keeps the camera off the ground, and bends a little to soften a landing.', 'robot.down(60)'),
    gimbal: p('Camera and gimbal', 'Motors tilt the camera against every wobble, so the picture stays level.', 'robot.colour()'),
  },
  dog: {
    frame: p('Structural frame', 'A light chassis with mounting points, so it can be fitted out for different jobs.'),
    power: p('Power system', 'A battery slung low. Heavy things near the ground make it harder to knock over.'),
    pod: p('Payload interface', 'Where sensors, tools or a delivery box clip on.'),
    band: p('Rear collar', 'Ties the two halves of the body together where the back legs push hardest.'),
    handle: p('Lifting handle', 'For the times it has to be carried. A robot this size takes two hands.'),
    aerials: p('Communication antennas', 'Two radio bands. If one is blocked by a wall, the other keeps it connected.'),
    neck: p('Neck actuator', 'Aims the head, so it can look somewhere without turning its whole body.'),
    head: p('Sensor head', 'Cameras and depth sensors that look at the ground ahead before a foot goes down.', 'robot.distance()'),
    socket: p('Hip joint', 'Swings the whole leg. Most of the balancing happens here.'),
    thigh: p('Leg actuator', 'A strong electric motor that can also feel how hard it is pushing.', 'robot.drive(40)'),
    knee: p('Knee joint', 'Folds the leg. Fold it a lot to crouch, a little to stand tall.', "robot.stance('crouch')"),
    shin: p('Lower leg', 'Long and light, because the parts that swing the fastest should weigh the least.'),
    foot: p('Terrain foot', 'A grippy pad that soaks up the shock and senses when it has touched the ground.', "robot.stance('climb')"),
  },
  arm: {
    base: p('Base', 'Bolted to the floor. It takes the full weight and every sudden stop.'),
    ring: p('Slew ring', 'One big bearing that lets everything above it turn smoothly.', 'robot.turn(90)'),
    turret: p('Turret', 'Turns the arm left and right. This is the first of its joints.', 'robot.turn(90)'),
    cheek: p('Shoulder actuator', 'The strongest motor in the arm, because it lifts all the rest.'),
    lower: p('Lower link', 'A stiff hollow casting. Any bend here would become a big miss at the gripper.'),
    hose: p('Power and signal hose', 'Carries electricity, air and data up the outside, with slack for every movement.'),
    elbow: p('Elbow actuator', 'Reaches out and pulls back in. It works with the shoulder to move in a straight line.', 'robot.reach(20)'),
    upper: p('Upper link', 'Tapers towards the end, because weight out here is the hardest to lift.'),
    wristjoint: p('Wrist', 'Keeps the gripper pointing straight down, whatever the rest of the arm is doing.'),
    gripper: p('End effector', 'The tool on the end. Swap it for a welder, a paint gun or a suction cup.', 'robot.grab()'),
    finger: p('Gripper finger', 'Closes until it feels the part, then holds with just enough force.', 'robot.release()'),
  },
  humanoid: {
    head: p('Vision unit', 'Two cameras side by side. The small difference between them shows how far away things are.', 'robot.distance()'),
    neck: p('Neck', 'Turns the head, so people can tell where it is looking.'),
    chest: p('Chest module', 'The main computer. It plans every step before a foot leaves the ground.', 'def fetch():'),
    pack: p('Utility pack', 'The battery and its cooling, close to the spine so it does not pull the robot over.'),
    pelvis: p('Core frame', 'Joins the legs to the body. Balance starts here.'),
    shoulder: p('Shoulder', 'Three motors at one point, so the arm can swing, lift and twist.'),
    upper: p('Arm actuator', 'Lifts the forearm and whatever it is carrying.'),
    elbow: p('Elbow', 'One simple hinge. Together with the shoulder it can put the hand almost anywhere.'),
    forearm: p('Forearm', 'The motors for the fingers live up here, so the hand can stay small.'),
    hand: p('Hand', 'Feels how hard it is holding on. An egg and a tin need very different grips.', 'robot.grab()'),
    thigh: p('Leg actuator', 'The biggest motors in the robot. They hold it up all day long.', 'robot.drive(60)'),
    knee: p('Knee joint', 'Bends a little even when standing, ready to catch a push.'),
    shin: p('Lower leg', 'Light and slim, so each step can be quick.'),
    ankle: p('Ankle', 'Tilts with the ground, so the whole foot stays flat.'),
    foot: p('Foot', 'Pressure sensors in the corners show which way it is starting to tip.'),
  },
  worker: {
    head: p('Optical sensor array', 'Sees colour, heat and depth at once, so it can work in dust, smoke or the dark.', 'robot.colour()'),
    neck: p('Neck interface', 'Carries power, data and cooling between the head and the body.'),
    chest: p('Reinforced torso', 'Protects the core computer behind a thick plate.', 'def stack(box):'),
    yoke: p('Shoulder yoke', 'Spreads the load from the arms across the whole back.'),
    core: p('Core frame', 'Bends and braces, so the robot can stoop for a crate without falling forwards.'),
    power: p('Central power system', 'Batteries that swap in seconds, so it can work a full shift.'),
    pack: p('Backpack power unit', 'Extra power for heavy lifts, and the fans that carry the heat away.'),
    shoulder: p('Shoulder joint', 'Lifts, swings and twists the arm, with armour over the motors.'),
    upper: p('Upper arm', 'High-torque motors for lifting. Torque is turning force.'),
    elbow: p('Elbow joint', 'Sealed against dust and precise to a fraction of a degree.'),
    forearm: p('Forearm', 'Carries the cables and motors that work the hand.'),
    hand: p('Hand', 'Grips a crate, a cable or a tool, and feels it if something slips.', 'robot.grab()'),
    hip: p('Hip joint', 'Moves the leg in three directions. Walking begins here.', 'robot.drive(60)'),
    thigh: p('Thigh armour', 'A tough outer plate that spreads the shock of a knock.'),
    knee: p('Knee joint', 'Takes the force of each step, with a hard stop so it can never bend backwards.'),
    shin: p('Lower leg', 'Composite armour over a hollow frame: strong, but light to swing.'),
    ankle: p('Ankle joint', 'Tilts to match a slope, so the whole sole stays on the ground.'),
    foot: p('Foot sensors', 'Feel the pressure under each corner and warn the computer before it tips.'),
  },
}

/** How a round of Find the Part scores: three stars for no misses, two for one or two. */
export const ROUNDS = 6
export const starsFor = (misses: number) => (misses === 0 ? 3 : misses <= 2 ? 2 : 1)
/** Six different parts to find: three by name, then three from what they do. */
export function hunt(kind: RobotKind, rand = Math.random): string[] {
  const l = Object.keys(PARTS[kind])
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] }
  return Array.from({ length: ROUNDS }, (_, i) => l[i % l.length])
}

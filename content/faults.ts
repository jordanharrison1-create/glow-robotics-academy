import type { RobotKind } from '../engine/types.ts'

// What is broken? A robot comes in with a complaint and its last few readings. Every part can be tested, and testing
// takes time, so a good engineer works out what to test first. `tests` holds readings worth reading: any other part is fine.

export type Fault = { id: string; said: string; log: string[]; part: string; why: string; tests: Record<string, string> }
const f = (id: string, said: string, log: string[], part: string, why: string, tests: Record<string, string>): Fault => ({ id, said, log, part, why, tests })

export const FAULTS: Record<RobotKind, Fault[]> = {
  rover: [
    f('circles', 'I tell it to drive straight and it goes round in a big curve to the left.', ['Program: drive 100', 'Left wheel turned 402°', 'Right wheel turned 655°', 'Battery 7.9 V'], 'tyre', 'The left motor is worn and turns slower than the right. Both wheels get the same order, so the rover curves towards the slow side.', { tyre: 'Left wheel: asked for 655°, turned 402°. Right wheel: 655°.', cells: '7.9 V, steady under load.', board: 'Both motor outputs send the same signal.' }),
    f('blind-red', 'It drives straight over the red line as if it was not there. It still stops at walls.', ['Colour: none, none, none, none', 'Distance: 62, 41, 22, 9', 'Stopped for the wall', 'Light on the underside: off'], 'colour', 'The lamp in the colour sensor has failed. Without its own light it reads darkness, whatever the floor is.', { colour: 'Reads "none" over red, white and black. Its lamp stays dark.', face: '30 cm target reads 30 cm.', board: 'Program runs to the end. The sensor port has power.' }),
  ],
  mower: [
    f('reboots', 'It mows for four minutes, then switches off and starts again from the beginning.', ['0:00 battery 25.1 V', '3:50 battery 24.8 V', '3:58 battery 14.2 V, restart', 'Blades: free'], 'cells', 'One cell has gone weak. It looks healthy at rest, then the voltage collapses when the motors pull hard, and the computer restarts.', { cells: '25 V at rest. Drops to 14 V when the blades start.', board: 'Restarts only when its supply falls below 16 V.', cutter: 'Spins freely. Normal current.', wheel: 'Both turn freely.' }),
    f('drifts', 'It has started missing strips. The map in the app looks bent.', ['Wheel turns match the program', 'Position jumps 40 cm, twice a minute', 'Sensor window: 3% light', 'Bumper pressed: 0'], 'lidar', 'Grass has dried over the window of the navigation sensor. It is measuring its own dirty glass, so the map slips.', { lidar: 'Sees a wall 2 cm away in every direction.', wheel: 'Turns the exact number asked for.', face: 'Sees grass and patio correctly.', board: 'Keeps the last map perfectly.' }),
  ],
  cleaner: [
    f('corners', 'The middle of the room is spotless. The corners are still full of crumbs.', ['Covered: 97% of the floor', 'Wheels: fine', 'Side brush: 0 turns a minute', 'Bin: half full'], 'brush', 'The side brush is jammed with hair. It is the only part that can reach into a corner.', { brush: 'Motor hums, brush does not turn. Hair round the shaft.', lidar: 'Draws all four corners.', under: 'Both wheels pull evenly.' }),
    f('rug', 'It gets to the edge of the rug and just sits there with its wheels spinning.', ['Asked to drive 40, moved 3', 'Left wheel: 900°', 'Right wheel: 896°', 'Battery 14.4 V'], 'under', 'The wheels turn but do not grip. The springs that press them to the floor have gone, so they cannot climb.', { under: 'Wheels turn, but the spring has no push left.', cells: '14.4 V, steady.', lidar: 'Sees the room as it is.', brush: 'Turns normally.' }),
  ],
  courier: [
    f('no-stop', 'It stopped 3 cm from a bin yesterday. It is meant to stop at 30.', ['Told: stop when distance is below 30', 'Distance: 90, 90, 90, 90, 3', 'Brakes: normal', 'Speed: 60 cm a second'], 'sensor', 'The sensor array is stuck on an old reading. The rule was right, but the number it was reading never changed until too late.', { sensor: 'Hand at 20 cm reads 90. Hand at 50 cm reads 90.', wheel: 'Stops within 4 cm of the order.', board: 'Compares the number with 30 correctly.' }),
    f('leans', 'The soup arrives on its side. It bounces off every kerb.', ['Tilt over a kerb: 19°, used to be 6°', 'Wheels on the ground: 4 of 6', 'Route: correct', 'Load: 6 kg'], 'link', 'The dampers have leaked, so the springs bounce with nothing to calm them, and two wheels leave the ground.', { link: 'Push down and it bounces five times. It should settle after one.', wheel: 'All six motors turn. Tread is good.', body: 'No cracks.', hatch: 'Locks properly.' }),
  ],
  drone: [
    f('spins', 'It takes off and slowly turns round and round, even when I ask for nothing.', ['Height: steady at 60', 'Heading: 0, 14, 29, 45', 'Motor speeds: 100, 100, 100, 100', 'One propeller was changed last week'], 'prop', 'The new propeller is the wrong handed one. Two must turn each way so their twist cancels. Now three push one way and one the other.', { prop: 'Front left has the same marking as its neighbour. They should be opposite.', motor: 'All four reach the same speed.', hull: 'It sees the turn and is trying to correct it.' }),
    f('shaky', 'The flight is smooth but every photo is blurred and tilted.', ['Height: steady', 'Body tilt: under 2°', 'Camera tilt: follows the body exactly', 'Wind: light'], 'gimbal', 'The gimbal has seized. It should tilt the opposite way to the body, and instead it is moving with it.', { gimbal: 'Tilt the drone 10° and the camera tilts 10°. It should stay level.', motor: 'Smooth, no vibration.', arm: 'Locks are tight.', mast: 'Twelve satellites.' }),
  ],
  dog: [
    f('trips', 'It clips its toes on every step, always with the same leg.', ['Front right foot lift: 4 cm', 'Other feet: 11 cm', 'Height ahead: 14 cm, correct', 'Hip angles: normal on all four'], 'knee', 'One knee will not fold all the way, so that foot never lifts high enough to clear the step.', { knee: 'Front right folds to 60°. The others fold to 110°.', socket: 'All four swing the full range.', head: 'Measured the step at 14 cm. That is right.', thigh: 'Pushes with normal force.' }),
    f('stairs-blind', 'It walks into steps it used to climb.', ['Height ahead: 0, 0, 0, 0', 'Legs: all normal', 'Balance: normal', 'Last job: a dusty boiler room'], 'head', 'Dust on the depth cameras. It believes the floor ahead is flat, so it never changes how it walks.', { head: 'A 14 cm block in front reads 0 cm.', knee: 'All four fold to 110°.', foot: 'Each one feels the ground.', power: '48 V, steady.' }),
  ],
  arm: [
    f('drops', 'It picks the part up perfectly and drops it halfway across.', ['Grip closed at 0.2 s', 'Grip force: 30, 22, 11, 4 newtons', 'Part weight: 0.8 kg', 'Path: exact'], 'hose', 'Air is leaking from the hose, so the grip starts firm and fades. Nothing is wrong with the fingers.', { hose: 'Hissing near the elbow. Pressure halves in two seconds.', finger: 'Pads are clean and close square.', gripper: 'Closes on time. Force fades while it holds.', wristjoint: 'Holds straight down.' }),
    f('misses', 'It used to put parts in the tray. Now it misses by the same 6 cm every time, always to the left.', ['Asked to turn 90°, turned 84°', 'Reach: exact', 'Height: exact', 'Wrong by the same amount each time'], 'turret', 'The joint that turns the arm has slipped on its gears. A fault that is the same every time is usually position, not grip or power.', { turret: 'Asked for 90°, stops at 84°. Every time.', ring: 'Turns smoothly, no grinding.', elbow: 'Reach is exact.', base: 'All bolts tight.' }),
  ],
  humanoid: [
    f('crush', 'It crushed a paper cup. Last week it could carry an egg.', ['Told: hold gently', 'Force felt: 0, 0, 0', 'Force used: 60 newtons', 'Cup found and reached correctly'], 'hand', 'The touch sensors in the hand read nothing, so it kept squeezing and waiting to feel the cup.', { hand: 'Press the fingertips: it still reads 0.', forearm: 'Finger motors move as they are told.', head: 'Found the cup within 1 cm.', chest: 'Asked for a gentle grip.' }),
    f('sways', 'It rocks from side to side when it is standing still.', ['Pressure, left foot: 50%', 'Pressure, right foot: 50%, never changes', 'Knees: normal', 'Pushes itself left, then right'], 'foot', 'The right foot always reports the same pressure. The robot corrects a tilt that is not there, then corrects the correction.', { foot: 'Stand on the right foot sensor: still 50%.', knee: 'Holds its bend.', ankle: 'Tilts freely.', pack: 'Voltage steady.' }),
  ],
  worker: [
    f('hot', 'It stops for ten minutes in the middle of every shift.', ['Motor heat: 40, 61, 78, stop at 80', 'Fans: 0 turns a minute', 'Loads: normal, 12 kg', 'Battery 71%'], 'pack', 'The cooling fans in the backpack have failed. The robot is protecting its own motors by stopping.', { pack: 'Fans have power and do not turn.', power: '71%, healthy.', thigh: 'Gets hot, then works again once it cools.', chest: 'Stops at 80°, as it should.' }),
    f('wrong-box', 'It carries the good crates to repairs and leaves the damaged ones.', ['Red label: read as green', 'Green label: read as red', 'Grip: firm', 'Everything it was told to do, it did'], 'head', 'Two colour channels were swapped when the camera was last serviced. The program is right and the eyes are wrong.', { head: 'Red card reads green. Green card reads red. Blue is correct.', hand: 'Grips and lets go on time.', chest: 'Follows "if red, carry" exactly.', neck: 'Data arrives with no errors.' }),
  ],
}
export const TESTS = 4
/** Three stars: the right part first, with two tests or fewer. */
export const fixStars = (tests: number, wrong: number) => Math.max(1, 3 - (tests > 2 ? 1 : 0) - wrong)

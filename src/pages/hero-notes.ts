/** Words from the working drawing: the part, its name, and one line. */
export const NOTES: Record<string, [name: string, line: string]> = {
  head: ['Head & optical sensors', 'Sees colour, heat and depth'], chest: ['Reinforced torso', 'Protects the core systems'], shoulder: ['Shoulder joint', 'Turns three ways'], upper: ['Upper arm actuators', 'High-torque electric motors'],
  elbow: ['Elbow joint', 'Precise, sealed, one axis'], forearm: ['Forearm assembly', 'Carries the sensor cables'], hand: ['Articulated hand', 'Grips parts and tools'], power: ['Central power system', 'Battery swaps while it runs'], hip: ['Hip joint', 'Balance starts here'],
  thigh: ['Thigh armour', 'Spreads the load'], knee: ['Knee joint', 'Takes the shock of each step'], shin: ['Lower leg', 'Composite armour'], ankle: ['Ankle joint', 'Adapts to rough ground'], foot: ['Foot & balance sensors', 'Feels pressure and force'],
  pack: ['Backpack power unit', 'Cooling and heavy-duty power'], neck: ['Neck interface', 'Power, data and cooling'], core: ['Core frame', 'Bends and braces'], yoke: ['Shoulder yoke', 'Holds the arms on'],
}

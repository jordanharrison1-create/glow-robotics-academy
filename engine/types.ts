// The one program format. Blocks and Python are two ways of writing the same tree,
// and the same interpreter runs it on phones, in tests and on the server.

export type SensorName = 'distance' | 'colour' | 'touch' | 'heading' | 'timer' | 'height' | 'ahead'
export type BinOp = '+' | '-' | '*' | '/' | '//' | '%' | '<' | '>' | '<=' | '>=' | '==' | '!=' | 'and' | 'or'

export type Expr =
  | { t: 'num'; v: number }
  | { t: 'str'; v: string }
  | { t: 'bool'; v: boolean }
  | { t: 'sensor'; s: SensorName }
  | { t: 'at'; zone: string }
  | { t: 'var'; name: string }
  | { t: 'op'; op: BinOp; a: Expr; b: Expr }
  | { t: 'not'; a: Expr }
  | { t: 'random'; a: Expr; b: Expr }
  | { t: 'fn'; name: string; args: Expr[] }

type Base = { id: string; line?: number }
export type Stmt = Base &
  (
    | { t: 'drive'; cm: Expr; back?: boolean }
    | { t: 'turn'; deg: Expr; left?: boolean }
    | { t: 'go'; back?: boolean }
    | { t: 'stop' }
    | { t: 'speed'; v: Expr }
    | { t: 'wait'; s: Expr }
    | { t: 'waitUntil'; c: Expr }
    | { t: 'repeat'; n: Expr; body: Stmt[] }
    | { t: 'forever'; body: Stmt[] }
    | { t: 'until'; c: Expr; body: Stmt[] }
    | { t: 'if'; c: Expr; body: Stmt[]; else?: Stmt[] }
    | { t: 'set'; name: string; v: Expr }
    | { t: 'change'; name: string; v: Expr }
    | { t: 'call'; name: string; args?: Expr[] }
    | { t: 'light'; colour: Expr }
    | { t: 'beep' }
    | { t: 'show'; v: Expr }
    // Robots that fly, reach, carry or change how they walk
    | { t: 'rise'; cm: Expr; down?: boolean }
    | { t: 'reach'; cm: Expr; back?: boolean }
    | { t: 'grab' }
    | { t: 'drop' }
    | { t: 'stance'; v: Expr }
    // Python only
    | { t: 'while'; c: Expr; body: Stmt[] }
    | { t: 'for'; name: string; from: Expr; to: Expr; by: Expr; body: Stmt[] }
    | { t: 'break' }
    | { t: 'continue' }
    | { t: 'return'; v?: Expr }
  )
export type StmtKind = Stmt['t']
export type Def = { name: string; params?: string[]; body: Stmt[]; id: string; line?: number }
export type Program = { main: Stmt[]; defs: Def[] }

export type Colour = 'red' | 'green' | 'blue' | 'yellow' | 'white' | 'black' | 'grey'
export type Rect = { x: number; y: number; w: number; h: number }
/** Every robot the simulator knows. Each one moves in its own way. */
export type RobotKind = 'rover' | 'mower' | 'cleaner' | 'courier' | 'dog' | 'drone' | 'worker' | 'humanoid' | 'arm'
/** The robot on a site. Gardens belong to the mower, and everything else is the rover's unless it says so. */
export const robotOf = (s: { robot?: RobotKind; kind: SiteKind }): RobotKind => s.robot ?? (s.kind === 'garden' ? 'mower' : 'rover')
/** The two that walk on two legs and carry things in their hands. */
export const twoLegs = (k: RobotKind) => k === 'humanoid' || k === 'worker'
export type SiteKind = 'track' | 'warehouse' | 'rescue' | 'garden' | 'farm' | 'hospital' | 'port' | 'wind' | 'plant' | 'factory' | 'home' | 'street'
export type ObstacleKind = 'rack' | 'crate' | 'wall' | 'rubble' | 'plant' | 'lounger' | 'hedge' | 'dock' | 'crop' | 'bale' | 'trough' | 'bed' | 'cabinet' | 'container' | 'barrier' | 'turbine' | 'house' | 'step' | 'pipe' | 'tank' | 'table' | 'belt' | 'sofa' | 'kitchen' | 'person' | 'car' | 'bench' | 'tree'

/** An area on the floor. Later zones sit on top of earlier ones. */
export type Zone = Rect & {
  name: string
  /** What the colour sensor sees. Leave out for invisible checkpoints. */
  colour?: Colour
  role?: 'goal' | 'mark' | 'water' | 'lawn' | 'paving' | 'line'
  label?: string
}
export type Obstacle = Rect & { kind: ObstacleKind; name: string; tall: number
  /** Clear space underneath, in cm. A low robot can pass. */
  under?: number
  /** Goes back and forth by this much, taking this many seconds each way and waiting at both ends. */
  move?: { dx: number; dy: number; every: number; wait: number; /** Moves once and stays, after the robot has been to this zone. */ by?: string }
}
/** Something a robot can pick up. x and y are its middle. */
export type Item = { name: string; x: number; y: number; z?: number; size: number; colour: Colour; look?: 'box' | 'parcel' | 'cup' | 'part' | 'medicine' | 'toy' }

/** A place, measured in centimetres from the top left. Heading 0 points up the map, 90 points right. */
export type Site = {
  id: string
  name: string
  kind: SiteKind
  w: number
  h: number
  floor: Colour
  start: { x: number; y: number; h: number }
  zones: Zone[]
  obstacles: Obstacle[]
  /** true: solid walls round the edge. false: the robot can drive off. */
  walled: boolean
  /** Low barriers round an outdoor course. Solid, but the site beyond them is still in view. */
  rail?: boolean
  dark?: boolean
  /** Raining: the ground is slick, for hands and for the picture. */
  wet?: boolean
  /** Standing water, where wheels lose most of what grip is left. */
  puddles?: { x: number; y: number; r: number }[]
  /** Dirt on the distance sensor: every so many seconds, for a moment, it reads this instead of the truth. */
  dirt?: { every: number; lasts: number; reads: number }
  /** A Test Drive course done in code: programs may go as fast as hands can. */
  quick?: boolean
  /** The robot that works here. Left out, it is the workshop robot. */
  robot?: RobotKind
  items?: Item[]
  /** The floor colour a cleaning robot has to cover. */
  clean?: Colour
}

export type Check =
  | { k: 'end'; zone: string }
  | { k: 'home'; within: number }
  | { k: 'visit'; zones: string[] }
  | { k: 'cover'; min: number; verb?: string }
  | { k: 'placed'; zone: string; colour?: Colour; n?: number; high?: number }
  | { k: 'nobump' }
  | { k: 'uses'; what: StmtKind | `sensor:${SensorName}` | 'var' | 'def'; n?: number }
  | { k: 'maxBlocks'; n: number }
  | { k: 'maxTime'; s: number }
  | { k: 'did'; what: 'light' | 'beep' | 'touch' | 'grab' | 'land'; zone?: string; colour?: string; n?: number; high?: [number, number]; /** Each one this far from the others, in cm. */ apart?: number }
  /** The number on the screen has to be how many steps of this many cm the robot took. */
  | { k: 'tally'; cm: number }
  | { k: 'shows'; value: string }
  | { k: 'gap'; min: number; max: number }
  | { k: 'real' }
  /** Never faster than this, in cm a second. */
  | { k: 'limit'; max: number }

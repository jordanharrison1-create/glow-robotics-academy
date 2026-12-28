// The one program format. Blocks and Python are two ways of writing the same tree,
// and the same interpreter runs it on phones, in tests and on the server.

export type SensorName = 'distance' | 'colour' | 'touch' | 'heading' | 'timer'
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
export type SiteKind = 'track' | 'warehouse' | 'rescue' | 'garden' | 'farm' | 'hospital' | 'port'
export type ObstacleKind = 'rack' | 'crate' | 'wall' | 'rubble' | 'plant' | 'lounger' | 'hedge' | 'dock' | 'crop' | 'bale' | 'trough' | 'bed' | 'cabinet' | 'container' | 'barrier'

/** An area on the floor. Later zones sit on top of earlier ones. */
export type Zone = Rect & {
  name: string
  /** What the colour sensor sees. Leave out for invisible checkpoints. */
  colour?: Colour
  role?: 'goal' | 'mark' | 'water' | 'lawn' | 'paving' | 'line'
  label?: string
}
export type Obstacle = Rect & { kind: ObstacleKind; name: string; tall: number }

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
  dark?: boolean
}

export type Check =
  | { k: 'end'; zone: string }
  | { k: 'home'; within: number }
  | { k: 'visit'; zones: string[] }
  | { k: 'cover'; min: number }
  | { k: 'nobump' }
  | { k: 'uses'; what: StmtKind | `sensor:${SensorName}` | 'var' | 'def'; n?: number }
  | { k: 'maxBlocks'; n: number }
  | { k: 'maxTime'; s: number }
  | { k: 'did'; what: 'light' | 'beep' | 'touch'; zone?: string; colour?: string; n?: number }
  | { k: 'gap'; min: number; max: number }
  | { k: 'real' }

import { HANDS_OFF, type Stick } from '../../../engine/sim.ts'
import type { RobotKind } from '../../../engine/types.ts'

// Everything a person can drive with: keys, a stick under the thumb, or a game controller.
// Each one gives the same thing, a Stick, so the robot never knows which it was.

const KEYS: Record<string, string> = { KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyE: 'up', KeyQ: 'down', Space: 'main', ShiftLeft: 'second', ShiftRight: 'second' }
export type Held = Set<string>

/** A small dead zone, so a resting thumb does nothing, then gentle near the middle and full at the edge. */
export function shape(v: number, dead = 0.14) {
  const a = Math.abs(v)
  if (a < dead) return 0
  const k = Math.min(1, (a - dead) / (1 - dead))
  return Math.sign(v) * (k * 0.45 + k * k * 0.55)
}

export class Controls {
  keys: Held = new Set()
  /** Buttons held on the screen: up, down, main or second. */
  touch: Held = new Set()
  pad = { x: 0, y: 0 }
  /** What was used last, so the help shows the right thing. */
  used: 'keys' | 'touch' | 'gamepad' = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'
  onRestart?: () => void
  private kind: RobotKind
  private wasBack = false
  constructor(kind: RobotKind) { this.kind = kind }
  attach() {
    const down = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(el.tagName)) return
      if (e.code === 'KeyR' && !e.repeat) return this.onRestart?.()
      const k = KEYS[e.code]
      if (!k || (e.code === 'Space' && /BUTTON|A/.test(el.tagName))) return
      e.preventDefault()
      this.used = 'keys'
      this.keys.add(k)
    }
    const up = (e: KeyboardEvent) => { const k = KEYS[e.code]; if (k) this.keys.delete(k) }
    const clear = () => { this.keys.clear(); this.touch.clear(); this.pad = { x: 0, y: 0 } }
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    addEventListener('blur', clear)
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', clear) }
  }
  read(): Stick {
    const on = (k: string) => this.keys.has(k) || this.touch.has(k), n = (a: string, b: string) => (on(a) ? 1 : 0) - (on(b) ? 1 : 0)
    const s: Stick = { ...HANDS_OFF, go: n('fwd', 'back') || -shape(this.pad.y), turn: n('right', 'left') || shape(this.pad.x) }
    let main = on('main'), second = on('second'), lift = n('up', 'down')
    const g = navigator.getGamepads?.().find((x) => x?.connected)
    if (g) {
      const x = shape(g.axes[0] ?? 0, 0.18), y = shape(g.axes[1] ?? 0, 0.18), t = (g.buttons[7]?.value ?? 0) - (g.buttons[6]?.value ?? 0)
      if (x || y || t || g.buttons.some((b) => b.pressed)) this.used = 'gamepad'
      s.turn ||= x
      s.go ||= -y
      lift ||= t
      main ||= !!g.buttons[0]?.pressed
      second ||= !!g.buttons[1]?.pressed
      if (g.buttons[9]?.pressed && !this.wasBack) this.onRestart?.()
      this.wasBack = !!g.buttons[9]?.pressed
    }
    if (this.kind === 'drone') s.lift = lift || (main ? 1 : 0) - (second ? 1 : 0)
    else if (this.kind === 'dog') s.stance = main ? 'climb' : second ? 'crouch' : 'walk'
    else { s.act = main; if (this.kind === 'arm') s.lift = lift }
    return s
  }
}

type Tip = [keys: string, does: string]
/** What to press, for whichever way the person is driving. */
export function helpFor(kind: RobotKind, used: Controls['used']): Tip[] {
  const K = used === 'keys', G = used === 'gamepad', two = kind === 'worker' || kind === 'humanoid'
  const move: Tip[] = kind === 'arm'
    ? [[K ? 'A D' : 'Stick sideways', 'Turn'], [K ? 'W S' : 'Stick up and down', 'Reach out and in'], [K ? 'E Q' : G ? 'Triggers' : 'Up and Down', 'Raise and lower']]
    : [[K ? 'W S' : 'Stick up and down', 'Forward and back'], [K ? 'A D' : 'Stick sideways', 'Turn']]
  if (kind === 'drone') move.push([K ? 'E Q' : G ? 'Triggers' : 'Up and Down', 'Climb and descend'])
  if (kind === 'dog') move.push([K ? 'Space' : G ? 'A button' : 'Climb', 'Hold for steps'], [K ? 'Shift' : G ? 'B button' : 'Crouch', 'Hold for pipes'])
  if (two || kind === 'arm') move.push([K ? 'Space' : G ? 'A button' : 'Grab', 'Pick up, then let go'])
  return move
}

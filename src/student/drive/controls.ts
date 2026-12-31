import { HANDS_OFF, SLIDES, type Stick } from '../../../engine/sim.ts'
import type { RobotKind } from '../../../engine/types.ts'
import { twoLegs } from '../../../engine/types.ts'
import { settings } from '../../store.ts'

// Everything a person can drive with: keys, one or two sticks under the thumbs, or a game controller.
// Each one gives the same thing, a Stick, so the robot never knows which it was.

const KEYS: Record<string, string> = { KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyE: 'up', KeyQ: 'down', Space: 'main', KeyC: 'second', ShiftLeft: 'boost', ShiftRight: 'boost' }
/** Two people at one keyboard: letters for the first, arrows for the second. */
const SEAT: Record<string, string>[] = [
  { KeyW: 'fwd', KeyS: 'back', KeyA: 'left', KeyD: 'right', Space: 'main', KeyQ: 'main', ShiftLeft: 'boost', KeyE: 'boost' },
  { ArrowUp: 'fwd', ArrowDown: 'back', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'main', Period: 'main', ShiftRight: 'boost', Slash: 'boost' },
]
export type Held = Set<string>

/** A small dead zone, so a resting thumb does nothing, then gentle near the middle and full at the edge. */
export function shape(v: number, dead = 0.12) {
  const a = Math.abs(v)
  if (a < dead) return 0
  const k = Math.min(1, (a - dead) / (1 - dead))
  return Math.sign(v) * (k * 0.45 + k * k * 0.55)
}
/** Two-stick robots that need height put it on the steering thumb, as drone pilots do. */
export const lifts = (k: RobotKind) => k === 'drone' || k === 'arm'

/** What each button on the screen does, biggest first. `boost` is the robot's own ability. */
export type Button = { id: string; name: string; icon: string }
export function buttonsFor(kind: RobotKind, two: boolean, boost: string): Button[] {
  const own: Button = { id: 'boost', name: boost, icon: kind === 'mower' || kind === 'cleaner' ? 'wide' : 'bolt' }
  const height: Button[] = [{ id: 'up', name: 'Up', icon: 'up' }, { id: 'down', name: 'Down', icon: 'down' }]
  if (kind === 'drone') return two ? [own] : [own, ...height]
  if (kind === 'arm') return [{ id: 'main', name: 'Grab', icon: 'hand' }, own, ...(two ? [] : height)]
  if (kind === 'dog') return [own, { id: 'main', name: 'Climb', icon: 'up' }, { id: 'second', name: 'Crouch', icon: 'down' }]
  if (twoLegs(kind)) return [{ id: 'main', name: 'Grab', icon: 'hand' }, own]
  if (SLIDES(kind)) return [own, { id: 'main', name: 'Slide', icon: 'slide' }]
  if (kind === 'courier') return [own, { id: 'main', name: 'Bell', icon: 'bell' }]
  return [own]
}

export class Controls {
  keys: Held = new Set()
  /** Buttons held on the screen. */
  touch: Held = new Set()
  /** The steering stick, and the second one when there are two. */
  pad = { x: 0, y: 0 }
  pad2 = { x: 0, y: 0 }
  /** What was used last, so the help shows the right thing. */
  used: 'keys' | 'touch' | 'gamepad' = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'
  onRestart?: () => void
  /** Turning the camera with a game controller's right stick. */
  look = { x: 0, y: 0 }
  private kind: RobotKind
  private wasBack = false
  /** Set when two people share the device: which of them this is, from 0. */
  seat?: 0 | 1
  constructor(kind: RobotKind) { this.kind = kind }
  attach() {
    const down = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(el.tagName)) return
      if (e.code === 'KeyR' && !e.repeat && this.seat === undefined) return this.onRestart?.()
      const k = this.keyOf(e.code)
      if (!k || (/Space|Enter/.test(e.code) && /BUTTON|A/.test(el.tagName))) return
      if (/Arrow/.test(e.code) && el.closest('.drive-card')) return // the card scrolls with the arrow keys
      e.preventDefault()
      this.used = 'keys'
      this.keys.add(k)
    }
    const up = (e: KeyboardEvent) => { const k = this.keyOf(e.code); if (k) this.keys.delete(k) }
    addEventListener('keydown', down)
    addEventListener('keyup', up)
    addEventListener('blur', this.clear)
    return () => { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', this.clear) }
  }
  private keyOf(code: string) { return (this.seat === undefined ? KEYS : SEAT[this.seat])[code] as string | undefined }
  clear = () => { this.keys.clear(); this.touch.clear(); this.pad = { x: 0, y: 0 }; this.pad2 = { x: 0, y: 0 } }
  buzz(ms: number | number[]) { if (settings.get().buzz && this.used !== 'keys') try { navigator.vibrate?.(ms) } catch { /* not on this device */ } }
  read(): Stick {
    const set = settings.get(), two = set.sticks === 'two' && this.used === 'touch', q = set.quick
    const on = (k: string) => this.keys.has(k) || this.touch.has(k), n = (a: string, b: string) => (on(a) ? 1 : 0) - (on(b) ? 1 : 0)
    const s: Stick = { ...HANDS_OFF, go: n('fwd', 'back') || -shape(two ? this.pad2.y : this.pad.y), turn: n('right', 'left') || Math.max(-1, Math.min(1, shape(this.pad.x) * q)) }
    let main = on('main'), second = on('second'), boost = on('boost'), lift = n('up', 'down') || (two && lifts(this.kind) ? -shape(this.pad.y, 0.22) : 0)
    // A push that is nearly straight is meant to be straight
    if (this.used === 'touch' && !two && Math.abs(this.pad.y) > 0.6 && Math.abs(this.pad.x) < 0.2) s.turn = 0
    const all = (navigator.getGamepads?.() ?? []).filter((x) => x?.connected)
    // One controller and two people: the second person takes it, and the first keeps the keys
    const g = this.seat === undefined ? all[0] : all.length > 1 ? all[this.seat] : this.seat ? all[0] : undefined
    this.look.x = this.look.y = 0
    if (g) {
      const b = (i: number) => !!g.buttons[i]?.pressed, x = shape(g.axes[0] ?? 0, 0.18), y = shape(g.axes[1] ?? 0, 0.18), t = (g.buttons[7]?.value ?? 0) - (g.buttons[6]?.value ?? 0)
      if (x || y || t || g.buttons.some((k) => k.pressed)) this.used = 'gamepad'
      this.look.x = shape(g.axes[2] ?? 0, 0.18)
      this.look.y = shape(g.axes[3] ?? 0, 0.18)
      s.turn ||= Math.max(-1, Math.min(1, x * q))
      // Triggers are the pedals on wheels and legs, and the height for anything that rises
      if (lifts(this.kind)) { s.go ||= -y; lift ||= t } else s.go ||= t || -y
      main ||= b(0)
      second ||= b(1)
      boost ||= b(2) || b(5)
      if (b(9) && !this.wasBack) this.onRestart?.()
      this.wasBack = b(9)
    }
    s.boost = boost
    if (this.kind === 'drone') s.lift = lift || (main ? 1 : 0) - (second ? 1 : 0)
    else if (this.kind === 'dog') s.stance = main || lift > 0 ? 'climb' : second || lift < 0 ? 'crouch' : 'walk'
    else if (this.kind === 'arm') { s.act = main; s.lift = lift }
    else if (twoLegs(this.kind)) s.act = main
    else if (this.kind === 'courier') s.bell = main
    else s.slide = main
    return s
  }
}

type Tip = [keys: string, does: string]
/** What to press, for whichever way the person is driving. */
export function helpFor(kind: RobotKind, used: Controls['used'], boost: string, does: string, two = false): Tip[] {
  const K = used === 'keys', G = used === 'gamepad', T2 = two && !K && !G, side = settings.get().thumb === 'left' ? ['Left', 'Right'] : ['Right', 'Left']
  const go = K ? 'W S' : G && !lifts(kind) ? 'Triggers' : T2 ? `${side[1]} stick` : 'Stick up and down', turn = K ? 'A D' : T2 ? `${side[0]} stick, sideways` : 'Stick sideways', high = K ? 'E Q' : G ? 'Triggers' : T2 ? `${side[0]} stick, up and down` : 'Up and Down'
  const tips: Tip[] = kind === 'arm' ? [[turn, 'Turn'], [go, 'Reach out and in'], [high, 'Raise and lower']] : [[go, 'Forward and back'], [turn, 'Turn']]
  if (kind === 'drone') tips.push([high, 'Climb and descend'])
  const main = K ? 'Space' : G ? 'A button' : ''
  if (kind === 'dog') tips.push([main || 'Climb', 'Hold for steps'], [K ? 'C' : G ? 'B button' : 'Crouch', 'Hold for pipes'])
  if (twoLegs(kind) || kind === 'arm') tips.push([main || 'Grab', 'Pick up, then let go'])
  if (SLIDES(kind)) tips.push([main || 'Slide', 'Hold to swing the back round'])
  if (kind === 'courier') tips.push([main || 'Bell', 'People near by wait for you'])
  tips.push([K ? 'Shift' : G ? 'X button' : boost, does])
  return tips
}

import { settings } from '../store.ts'
let ctx: AudioContext | null = null
/** A short tone made in the browser, so there are no sound files to download. */
export function tone(freqs: number[], len = 0.12, vol = 0.05) {
  if (!settings.get().sound) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    freqs.forEach((f, i) => {
      const o = ctx!.createOscillator(), g = ctx!.createGain()
      const t = ctx!.currentTime + i * len * 0.8
      o.frequency.value = f
      o.type = 'triangle'
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(vol, t + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, t + len)
      o.connect(g).connect(ctx!.destination)
      o.start(t)
      o.stop(t + len + 0.02)
    })
  } catch { /* no sound on this device */ }
}
export const beep = () => tone([880], 0.14, 0.08)
export const win = () => tone([523, 659, 784, 1047], 0.16, 0.05)

export const thud = () => { tone([90, 60], 0.12, 0.14); noise(0.09, 900, 0.05) }
export const splash = () => noise(0.7, 1800, 0.08)
export const tick = () => tone([1320], 0.05, 0.02)
export const chime = () => tone([784, 1175], 0.18, 0.045)
export const miss = () => tone([330, 247], 0.18, 0.04)

function noise(len: number, freq: number, vol: number) {
  if (!settings.get().sound) return
  try {
    ctx ??= new AudioContext()
    const b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = b
    f.type = 'lowpass'
    f.frequency.value = freq
    g.gain.value = vol
    s.connect(f).connect(g).connect(ctx.destination)
    s.start()
  } catch { /* no sound on this device */ }
}

// The motors. Wheels hum, rotors buzz whenever the drone is up, joints whine, and things with legs have footsteps.
type Voice = { wave: OscillatorType; low: number; high: number; cut: number; vol: number; step?: number }
const WHEELS: Voice = { wave: 'sawtooth', low: 58, high: 132, cut: 420, vol: 0.022 }
const VOICE: Record<string, Voice> = {
  rover: WHEELS, courier: { ...WHEELS, low: 74, high: 150, cut: 360, vol: 0.018 }, mower: { ...WHEELS, wave: 'square', low: 64, high: 92, cut: 300, vol: 0.02 },
  drone: { wave: 'sawtooth', low: 168, high: 214, cut: 900, vol: 0.013 }, cleaner: { wave: 'triangle', low: 236, high: 262, cut: 700, vol: 0.02 }, arm: { wave: 'sawtooth', low: 118, high: 240, cut: 620, vol: 0.013 },
  dog: { wave: 'sawtooth', low: 120, high: 190, cut: 380, vol: 0.006, step: 8 }, humanoid: { wave: 'sawtooth', low: 104, high: 160, cut: 340, vol: 0.005, step: 11 }, worker: { wave: 'sawtooth', low: 84, high: 128, cut: 300, vol: 0.007, step: 11 },
}
let hum: { a: OscillatorNode; b: OscillatorNode; g: GainNode; f: BiquadFilterNode; kind: string } | null = null
let gone = 0, stepAt = 0
/** Called every frame with the speed in cm/s. `up` is true while a robot is off the ground. */
export function motor(speed: number, kind = 'rover', up = false) {
  const v = Math.min(1, Math.abs(speed) / 40), now = performance.now(), dt = Math.min(0.1, (now - stepAt) / 1000), k = VOICE[kind] ?? WHEELS
  stepAt = now
  if (!settings.get().sound || !ctx) {
    if (hum) hum.g.gain.value = 0
    return
  }
  if (k.step && v && (gone += Math.abs(speed) * dt) > k.step) { gone = 0; noise(0.06, kind === 'dog' ? 700 : 380, kind === 'worker' ? 0.05 : 0.03) }
  const on = kind === 'drone' ? up : v > 0
  try {
    if (!hum) {
      if (!on) return
      const a = ctx.createOscillator(), b = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter()
      f.type = 'lowpass'
      g.gain.value = 0
      for (const o of [a, b]) { o.connect(f); o.start() }
      f.connect(g).connect(ctx.destination)
      hum = { a, b, g, f, kind: '' }
    }
    if (hum.kind !== kind) { hum.kind = kind; hum.a.type = hum.b.type = k.wave; hum.f.frequency.value = k.cut }
    const note = k.low + (k.high - k.low) * v
    hum.a.frequency.setTargetAtTime(note, ctx.currentTime, 0.06)
    hum.b.frequency.setTargetAtTime(note * 1.013 + 1, ctx.currentTime, 0.08) // a hair apart, like two real motors
    hum.g.gain.setTargetAtTime(on ? k.vol * (0.3 + 0.3 * v) : 0, ctx.currentTime, 0.05)
  } catch { /* no sound on this device */ }
}
/** Browsers only allow sound after a tap, so Run wakes it up. */
export function wakeSound() {
  if (!settings.get().sound) return
  try { ctx ??= new AudioContext(); void ctx.resume() } catch { /* no sound on this device */ }
}

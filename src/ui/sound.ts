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

/** Goal horns, opened by rank. Each is two or three saw notes with a filter on, a little out of tune, as real ones are. */
const HORNS: Record<string, { f: number[]; len: number; cut: number; slide?: number; again?: number }> = {
  air: { f: [370, 466, 554], len: 0.9, cut: 2600 }, siren: { f: [520, 524], len: 0.5, cut: 1900, slide: 1.6, again: 3 }, ship: { f: [98, 147, 196.8], len: 1.7, cut: 620 },
}
export function horn(id: string) {
  const h = HORNS[id]
  if (!h || !settings.get().sound || !ctx) return
  try {
    for (let r = 0; r < (h.again ?? 1); r++) for (const f of h.f) {
      const t = ctx.currentTime + r * h.len, o = ctx.createOscillator(), q = ctx.createBiquadFilter(), g = ctx.createGain()
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); if (h.slide) o.frequency.exponentialRampToValueAtTime(f * h.slide, t + h.len * 0.9)
      q.type = 'lowpass'; q.frequency.value = h.cut
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.075, t + 0.05); g.gain.setValueAtTime(0.075, t + h.len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + h.len)
      o.connect(q).connect(g).connect(ctx.destination); o.start(t); o.stop(t + h.len + 0.02)
    }
  } catch { /* no sound on this device */ }
}

export const thud = () => { tone([90, 60], 0.12, 0.14); noise(0.09, 900, 0.05) }
export const splash = () => noise(0.7, 1800, 0.08)
export const tick = () => tone([1320], 0.05, 0.02)
export const chime = () => tone([784, 1175], 0.18, 0.045)
export const miss = () => tone([330, 247], 0.18, 0.04)

// Gates climb a scale while the run stays clean, so a good run can be heard building
const STEPS = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]
export const gatePass = (clean: number) => { const f = 392 * 2 ** (STEPS[Math.min(STEPS.length, Math.max(1, clean)) - 1] / 12); tone([f, f * 1.5], 0.16, 0.05) }
export const go = () => tone([523, 1047], 0.3, 0.06)
export const cellUp = () => tone([988, 1319, 1976], 0.09, 0.045)
export const bellRing = () => { tone([1568, 1568, 2093], 0.16, 0.05) }
export const whoosh = () => { noise(0.5, 2600, 0.07); tone([196, 294, 440], 0.09, 0.03) }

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
let footAt = 0
/** One foot coming down. `heavy` is 0 to 1; with no volume it only keeps the time. */
export function footfall(heavy: number, vol = 1) {
  footAt = performance.now()
  noise(0.05 + heavy * 0.05, 820 - heavy * 480, (0.022 + heavy * 0.036) * vol)
  if (heavy > 0.6 && settings.get().sound && ctx) tone([74, 52], 0.07, 0.03 * vol)
}
/** A hall full of people, for a goal or a near thing. */
export function cheer(k: number) {
  if (!settings.get().sound || !ctx) return
  try {
    const len = 0.7 + k * 1.7, b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) { const t = i / d.length; d[i] = (Math.random() * 2 - 1) * Math.min(1, t * 9) * (1 - t) ** 1.6 }
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    s.buffer = b; f.type = 'bandpass'; f.Q.value = 0.7; g.gain.value = 0.05 + k * 0.09
    f.frequency.setValueAtTime(620, ctx.currentTime); f.frequency.linearRampToValueAtTime(980, ctx.currentTime + len * 0.25); f.frequency.linearRampToValueAtTime(560, ctx.currentTime + len)
    s.connect(f).connect(g).connect(ctx.destination); s.start()
  } catch { /* no sound on this device */ }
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
  if (k.step && v && now - footAt > 1500 && (gone += Math.abs(speed) * dt) > k.step) { gone = 0; noise(0.06, kind === 'dog' ? 700 : 380, kind === 'worker' ? 0.05 : 0.03) }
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

// Music for Test Drive, off unless someone turns it on. A bass note and a hat to begin with; more parts join as the run stays clean.
let bar = 0, nextAt = 0, level = 0, clockId: ReturnType<typeof setInterval> | undefined
const BASS = [55, 55, 0, 55, 65.4, 0, 49, 0, 55, 55, 0, 55, 73.4, 0, 65.4, 49], LEAD = [440, 0, 523, 0, 659, 0, 523, 587, 0, 440, 0, 392, 0, 440, 523, 0]
function note(f: number, t: number, len: number, vol: number, wave: OscillatorType, cut: number) {
  const o = ctx!.createOscillator(), g = ctx!.createGain(), q = ctx!.createBiquadFilter()
  o.type = wave
  o.frequency.value = f
  q.type = 'lowpass'
  q.frequency.setValueAtTime(cut, t)
  q.frequency.exponentialRampToValueAtTime(cut * 0.3, t + len)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(q).connect(g).connect(ctx!.destination)
  o.start(t)
  o.stop(t + len + 0.02)
}
/** 0 stops it. Higher numbers bring in more of the parts. */
export function beat(n: number) {
  level = settings.get().music && settings.get().sound && ctx ? n : 0
  if (!level) { clearInterval(clockId); clockId = undefined; return }
  if (clockId) return
  bar = 0
  nextAt = ctx!.currentTime + 0.05
  // Notes are booked a little ahead, so a slow frame never makes the beat stumble
  clockId = setInterval(() => {
    while (level && nextAt < ctx!.currentTime + 0.18) {
      const i = bar++ % 16
      if (BASS[i]) note(BASS[i] * 2, nextAt, 0.2, 0.035, 'sawtooth', 500 + level * 120)
      if (i % 8 === 0) note(62, nextAt, 0.16, 0.1, 'sine', 300)
      if (level > 1 && i % 4 === 2) note(6200, nextAt, 0.03, 0.006, 'square', 9000)
      if (level > 2 && i % 8 === 4) note(190, nextAt, 0.09, 0.03, 'triangle', 1500)
      if (level > 3 && LEAD[i]) note(LEAD[i], nextAt, 0.16, 0.012, 'square', 1800)
      nextAt += 0.125
    }
  }, 60)
}

let lastKnock = 0
/** Card, plastic, tin or steel, louder the harder it is hit. */
export function knock(hard: number, what: string) {
  const now = performance.now()
  if (now - lastKnock < 55) return
  lastKnock = now
  const v = Math.min(1, hard / 3)
  if (what === 'drum') tone([170 - v * 30, 118], 0.22, 0.05 + v * 0.08)
  else if (what === 'can') tone([1250 + Math.random() * 300, 860], 0.07, 0.015 + v * 0.03)
  else if (what === 'ball') tone([240, 180], 0.08, 0.03 + v * 0.05)
  else noise(what === 'carton' ? 0.12 : 0.07, what === 'carton' ? 650 : 1500, 0.025 + v * 0.05)
}

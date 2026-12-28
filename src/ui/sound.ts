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

// The motors: one quiet note that rises with speed and stops when the robot does.
let hum: { o: OscillatorNode; g: GainNode; f: BiquadFilterNode } | null = null
export function motor(speed: number) {
  const v = Math.min(1, Math.abs(speed) / 40)
  if (!settings.get().sound || !ctx) {
    if (hum) hum.g.gain.value = 0
    return
  }
  try {
    if (!hum) {
      if (!v) return
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter()
      o.type = 'sawtooth'
      f.type = 'lowpass'
      f.frequency.value = 420
      g.gain.value = 0
      o.connect(f).connect(g).connect(ctx.destination)
      o.start()
      hum = { o, g, f }
    }
    hum.o.frequency.setTargetAtTime(58 + v * 74, ctx.currentTime, 0.06)
    hum.g.gain.setTargetAtTime(v ? 0.012 + v * 0.01 : 0, ctx.currentTime, 0.05)
  } catch { /* no sound on this device */ }
}
/** Browsers only allow sound after a tap, so Run wakes it up. */
export function wakeSound() {
  if (!settings.get().sound) return
  try { ctx ??= new AudioContext(); void ctx.resume() } catch { /* no sound on this device */ }
}

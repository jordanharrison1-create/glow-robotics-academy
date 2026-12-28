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

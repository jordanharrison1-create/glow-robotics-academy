// Our own sine and cosine. Browsers are allowed to round Math.sin differently, which would let the
// same program end in slightly different places on an iPad and on the server. These use only
// + - * /, which every device rounds the same way.

function sinSmall(r: number) {
  const s = r * r
  return r * (1 + s * (-1 / 6 + s * (1 / 120 + s * (-1 / 5040 + s * (1 / 362880 - s / 39916800)))))
}
function cosSmall(r: number) {
  const s = r * r
  return 1 + s * (-1 / 2 + s * (1 / 24 + s * (-1 / 720 + s * (1 / 40320 - s / 3628800))))
}
const RAD = 0.017453292519943295

export function sinDeg(d: number): number {
  let a = d % 360
  if (a < 0) a += 360
  if (a >= 180) return -sinDeg(a - 180)
  if (a > 90) a = 180 - a
  return a <= 45 ? sinSmall(a * RAD) : cosSmall((90 - a) * RAD)
}
export const cosDeg = (d: number) => sinDeg(d + 90)

/** Angle in the range -180 to 180. */
export function wrap(d: number) {
  const a = ((d % 360) + 540) % 360
  return a - 180 === -180 ? 180 : a - 180
}

/** Small repeatable random number generator (mulberry32). Integer maths only. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashText(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
export const round1 = (n: number) => Math.round(n * 10) / 10

// The rest of what the driving and the Arena need, made from the same five sums (a square root is exact
// everywhere too). A match played on a phone has to end the same way when the server plays it again.
export const hypot = (x: number, y: number) => Math.sqrt(x * x + y * y)
/** Sine and cosine of an angle in radians. */
export const sin = (r: number) => sinDeg(r / RAD)
export const cos = (r: number) => cosDeg(r / RAD)
function atan(x: number): number {
  if (x < 0) return -atan(-x)
  if (x > 1) return 1.5707963267948966 - atan(1 / x)
  // Halved twice, so the series below is short
  const a = x / (1 + Math.sqrt(1 + x * x)), b = a / (1 + Math.sqrt(1 + a * a)), s = b * b
  let n = 0
  for (let k = 17; k > 0; k -= 2) n = 1 / k - s * n
  return 4 * b * n
}
/** The direction of a point, in degrees from -180 to 180, the way Math.atan2 measures it. */
export function atan2Deg(y: number, x: number): number {
  if (x === 0) return y > 0 ? 90 : y < 0 ? -90 : 0
  const a = atan(y / x) / RAD
  return x > 0 ? a : y >= 0 ? a + 180 : a - 180
}
/** e to the power of x, for the small numbers that friction uses. */
export function exp(x: number): number {
  let h = 0
  while (Math.abs(x) > 0.1) { x /= 2; h++ }
  let n = 1
  for (let k = 9; k > 0; k--) n = 1 + (x / k) * n
  while (h--) n *= n
  return n
}

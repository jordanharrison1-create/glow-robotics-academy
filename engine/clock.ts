// The time, put right against the server's. School tablets are often days or years out, and the newest copy
// of a piece of writing wins, so a wrong clock could throw away newer work from another device.

let offset = 0
export const now = () => Date.now() + offset
/** How far this device is out, in milliseconds. Anything under a minute is only the trip to the server and back. */
export function setOffset(ms: number) { offset = Number.isFinite(ms) && Math.abs(ms) > 60_000 ? Math.round(ms) : 0 }
export const getOffset = () => offset

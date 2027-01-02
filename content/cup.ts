import { playOut, readCode, type Brain, type Game, type Player } from '../engine/arena.ts'

// The class cup. Everybody's brain plays four matches, then the best four go into semi-finals and a final.
// Every result comes from a whole match, and the same entries always give the same results.

export type Entry = { id: string; name: string; code: string; kind: Player; brain: Brain }
export type Game1 = { a: number; b: number; seed: number; score: [number, number]; won: 0 | 1 | -1 }
export type Row = { i: number; played: number; won: number; drew: number; lost: number; diff: number; points: number }
export const cupKey = (g: Game) => `cup:${g}`
export function entryOf(game: Game, id: string, name: string, code: string | undefined): Entry | null {
  const r = code ? readCode(code) : null
  return r?.game === game ? { id, name, code: code!, kind: r.kind, brain: r.brain } : null
}
/** Who plays whom: everybody once a round, nobody twice, and one sits out if the number is odd. */
export function draw(n: number, rounds = 4): [number, number][][] {
  const m = n + (n % 2), ring = Array.from({ length: m }, (_, i) => i), out: [number, number][][] = []
  for (let r = 0; r < Math.min(rounds, m - 1); r++) {
    out.push(Array.from({ length: m / 2 }, (_, i) => [ring[i], ring[m - 1 - i]] as [number, number]).filter(([a, b]) => a < n && b < n))
    ring.splice(1, 0, ring.pop()!)
  }
  return out
}
export function match(game: Game, l: Entry[], a: number, b: number, seed: number): Game1 {
  const m = playOut(game, l[a], l[b], seed), w = m.over?.won ?? -1
  return { a, b, seed, score: [m.score[0], m.score[1]], won: w === 0 ? 0 : w === 1 ? 1 : -1 }
}
export function table(n: number, games: Game1[]): Row[] {
  const t: Row[] = Array.from({ length: n }, (_, i) => ({ i, played: 0, won: 0, drew: 0, lost: 0, diff: 0, points: 0 }))
  for (const g of games) for (const [me, s] of [[g.a, 0], [g.b, 1]] as const) {
    const r = t[me]
    r.played++; r.diff += g.score[s] - g.score[1 - s]
    if (g.won < 0) { r.drew++; r.points++ } else if (g.won === s) { r.won++; r.points += 3 } else r.lost++
  }
  // Points for each match, so that somebody who sat a round out isn't behind for it
  return t.sort((x, y) => y.points / (y.played || 1) - x.points / (x.played || 1) || y.diff - x.diff || x.i - y.i)
}
/** Semi-finals and a final need a winner, so a drawn match is played again from another start. */
export function decide(game: Game, l: Entry[], a: number, b: number, seed: number): Game1 {
  for (let k = 0; k < 5; k++) { const g = match(game, l, a, b, seed + k); if (g.won >= 0) return g }
  return { ...match(game, l, a, b, seed), won: 0 }
}

/** One cup match as a link, so it can be watched again exactly as it was played. */
const safe = (n: string) => n.replace(/[.#%?&/]/g, ' ').trim().slice(0, 20)
export const cupLink = (game: Game, g: Game1, l: Entry[]) => `#arena-show.${game}.${g.seed}.${l[g.a].code}.${l[g.b].code}.${safe(l[g.a].name)}.${safe(l[g.b].name)}`
/** A game from a class match, as the same sort of link, with the way back to it. */
export const gameLink = (game: Game, seed: number, a: string, b: string, an: string, bn: string, id: string) => `#arena-show.${game}.${seed}.${a}.${b}.${safe(an)}.${safe(bn)}.${id}`
export function readShow(s: string) {
  const [, game, seed, a, b, an, bn, back] = s.split('.'), x = readCode(a ?? ''), y = readCode(b ?? '')
  return x && y && x.game === game && y.game === game && +seed > 0 ? { game: x.game, seed: +seed, a: x, b: y, names: [an || 'Home', bn || 'Away'] as [string, string], /** The class match it belongs to. */ back: back && /^[\w-]{1,40}$/.test(back) ? back : undefined } : null
}

import type { Colour, SiteKind } from '../../engine/types.ts'
/** One scene unit is 27 cm. */
export const U = 1 / 27
export const FLOOR: Record<Colour, string> = { red: '#e8503f', green: '#5aa642', blue: '#2f7fd6', yellow: '#ffc234', white: '#e4e6ea', black: '#262a33', grey: '#33499a' }

/** Light, sky and walls for each kind of place, by day and in the dark. */
export type Look = { sky: string; haze: string; ground: string; walls: string; tall: number; sun: string; power: number; from: [number, number, number]; env: number; fill: number; fogAt: number; out?: boolean }
const L = (o: Partial<Look>): Look => ({ sky: '#0f1725', haze: '#0f1725', ground: '#1a2332', walls: '#2a3753', tall: 2, sun: '#dfe9ff', power: 2.2, from: [-4, 8, 4], env: 0.34, fill: 2.4, fogAt: 13, ...o })
export const LOOK: Record<SiteKind, Look> = {
  track: L({ sky: '#bdeef0', haze: '#7fdde0', ground: '#4fcfd2', sun: '#fff6e8', power: 2.6, env: 0.5 }),
  warehouse: L({ sky: '#dfe9f5', haze: '#c3d2e6', ground: '#8f9fb9', walls: '#dfe7f2', sun: '#fff4e2', power: 2.4, env: 0.5 }),
  rescue: L({ sky: '#080b12', haze: '#080b12', ground: '#14171e', walls: '#4d4a49', tall: 0.6, sun: '#8fa6d8', power: 0.8, env: 0.2, fill: 0.7 }),
  garden: L({ sky: '#9ddcf8', haze: '#d3eef8', ground: '#d8cdb9', walls: '#2c5233', tall: 0.6, sun: '#ffe6c4', power: 3, env: 0.5, fill: 2, out: true }),
  farm: L({ sky: '#ffd99e', haze: '#ffe9c6', ground: '#83b04e', walls: '#83b04e', tall: 0, sun: '#ffd2a0', power: 3.1, from: [-6, 6, 2.4], env: 0.48, fill: 2, fogAt: 15, out: true }),
  hospital: L({ sky: '#bfe8ee', haze: '#d3eef1', ground: '#9fc9d2', walls: '#d5e2e8', tall: 1.5, sun: '#fff4e4', power: 1.7, env: 0.36, fill: 2 }),
  port: L({ sky: '#a9dcf6', haze: '#dcebf3', ground: '#8c9cb4', walls: '#8c9cb4', tall: 0, sun: '#ffdfb8', power: 2.9, from: [-7, 5, 1.5], env: 0.36, fill: 1.8, fogAt: 15, out: true }),
  wind: L({ sky: '#8fd0f7', haze: '#def1f8', ground: '#7fb457', walls: '#7fb457', tall: 0, sun: '#fff0d6', power: 3, from: [-6, 8, 3], env: 0.5, fill: 2, fogAt: 16, out: true }),
  plant: L({ sky: '#ffcf9a', haze: '#ffd9ae', ground: '#8791aa', walls: '#a9b6cf', tall: 1.2, sun: '#ffdcb0', power: 2.4, from: [-5, 7, 3], env: 0.42, fill: 2.1 }),
  factory: L({ sky: '#e4edf8', haze: '#cbd8ea', ground: '#93a3bf', walls: '#e6edf6', tall: 1.7, sun: '#fff6e8', power: 2.2, env: 0.48 }),
  home: L({ sky: '#ffe6cf', haze: '#ffefdf', ground: '#c9b79f', walls: '#fff3e4', tall: 1.35, sun: '#fff0d8', power: 2.2, from: [-5, 7, 4], env: 0.4, fill: 2.1 }),
  street: L({ sky: '#a5d9f6', haze: '#dff0f7', ground: '#98a4b8', walls: '#98a4b8', tall: 0, sun: '#ffeccb', power: 2.9, from: [-6, 7, 3], env: 0.42, fill: 2, fogAt: 15, out: true }),
}
export const DARK: Partial<Look> = { sky: '#080b12', haze: '#080b12', ground: '#14171e', sun: '#8fa6d8', power: 0.8, env: 0.2, fill: 0.7, tall: 0.6, walls: '#4d4a49' }

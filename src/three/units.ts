import type { Colour, SiteKind } from '../../engine/types.ts'
/** One scene unit is 27 cm. */
export const U = 1 / 27
export const FLOOR: Record<Colour, string> = { red: '#c4402f', green: '#64864b', blue: '#3a74a6', yellow: '#efb11f', white: '#e6e6e2', black: '#26292e', grey: '#4a4f56' }

/** Light, sky and walls for each kind of place, by day and in the dark. */
export type Look = { sky: string; haze: string; ground: string; walls: string; tall: number; sun: string; power: number; from: [number, number, number]; env: number; fill: number; fogAt: number; out?: boolean }
const L = (o: Partial<Look>): Look => ({ sky: '#e3e5e7', haze: '#d3d6d9', ground: '#a9adb1', walls: '#d8dadb', tall: 2, sun: '#fff8ee', power: 2.3, from: [-4, 8, 4], env: 0.48, fill: 2.4, fogAt: 13, ...o })
export const LOOK: Record<SiteKind, Look> = {
  track: L({ sky: '#eceeef', haze: '#cfd3d7', ground: '#b9bdc1', power: 2.5, env: 0.5 }),
  warehouse: L({ sky: '#e8e9ea', haze: '#c9ccd0', ground: '#93979b', walls: '#d3d5d6', power: 2.3 }),
  rescue: L({ sky: '#0b0d10', haze: '#0b0d10', ground: '#16181b', walls: '#4b4845', tall: 0.6, sun: '#9fb0cc', power: 0.8, env: 0.2, fill: 0.7 }),
  garden: L({ sky: '#c9d8e2', haze: '#e4eaec', ground: '#c4bfb3', walls: '#3a5238', tall: 0.6, sun: '#ffeed6', power: 2.8, env: 0.48, fill: 2, out: true }),
  farm: L({ sky: '#d5dde2', haze: '#ece6da', ground: '#7f8862', walls: '#7f8862', tall: 0, sun: '#ffe2bd', power: 2.9, from: [-6, 6, 2.4], env: 0.46, fill: 2, fogAt: 15, out: true }),
  hospital: L({ sky: '#eef1f2', haze: '#dde1e3', ground: '#c3c8cb', walls: '#e6e8e8', tall: 1.5, power: 1.8, env: 0.4, fill: 2 }),
  port: L({ sky: '#c3cfd8', haze: '#dfe4e7', ground: '#8f9498', walls: '#8f9498', tall: 0, sun: '#ffe9cf', power: 2.8, from: [-7, 5, 1.5], env: 0.4, fill: 1.8, fogAt: 15, out: true }),
  wind: L({ sky: '#bccddb', haze: '#e3e9ec', ground: '#6d7a58', walls: '#6d7a58', tall: 0, sun: '#fff1dc', power: 2.8, from: [-6, 8, 3], env: 0.46, fill: 2, fogAt: 16, out: true }),
  plant: L({ sky: '#cfd3d6', haze: '#dcdcd8', ground: '#84888c', walls: '#b7babd', tall: 1.2, sun: '#ffeed6', power: 2.3, from: [-5, 7, 3], env: 0.44, fill: 2.1 }),
  factory: L({ sky: '#e6e8e9', haze: '#ccd0d3', ground: '#94989c', walls: '#d6d9da', tall: 1.7, power: 2.2, env: 0.42 }),
  home: L({ sky: '#efebe4', haze: '#f1ede6', ground: '#c4bbad', walls: '#ebe7df', tall: 1.35, sun: '#fff1de', power: 2.2, from: [-5, 7, 4], env: 0.42, fill: 2.1 }),
  street: L({ sky: '#c5d0d8', haze: '#e4e8ea', ground: '#8f9295', walls: '#8f9295', tall: 0, sun: '#fff0d8', power: 2.7, from: [-6, 7, 3], env: 0.44, fill: 2, fogAt: 15, out: true }),
}
export const DARK: Partial<Look> = { sky: '#0b0d10', haze: '#0b0d10', ground: '#16181b', sun: '#9fb0cc', power: 0.8, env: 0.2, fill: 0.7, tall: 0.6, walls: '#4b4845' }

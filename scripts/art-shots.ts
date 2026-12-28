// World units are decimetres-ish: 10 = 1 metre on site. cam.at and cam.look are optional close-ups.
type Shot = { site: string | [string, ...unknown[]]; w?: number; h?: number; level?: 'high' | 'low'; mode?: 'site' | 'follow' | 'top'; pose?: Record<string, unknown>; trail?: [number, number][]; cut?: number[][]; cam?: { at: number[]; look: number[]; fov?: number }; finish?: string; part?: string }
export const ART: Record<string, Shot> = {
  m0: { site: 'whFirst', mode: 'follow', pose: { x: 100, y: 118, h: 0, d: 30 }, trail: [[100, 144], [100, 119]] },
  m1: { site: 'trackOpen', mode: 'follow', pose: { x: 50, y: 60, h: 30, d: 90 } },
  m2: { site: 'trackCorner', pose: { x: 20, y: 40, h: 0, d: 90 }, trail: [[20, 80], [20, 41]] },
  m3: { site: 'mower1', pose: { x: 84, y: 40, h: 180, d: 90 }, cut: [[8, 7, 76, 14], [77, 7, 14, 40]] },
  m4: { site: 'mower2', pose: { x: 80, y: 60, h: 180, d: 80 }, cut: [[73, 8, 14, 55]] },
  m5: { site: ['whStop', 60], mode: 'follow', pose: { x: 100, y: 100, h: 0, d: 20 }, trail: [[100, 144], [100, 101]] },
  m6: { site: ['junction', 'left'], pose: { x: 80, y: 70, h: 0, d: 45 } },
  m7: { site: 'rescueMaze', pose: { x: 18, y: 70, h: 0, d: 40 } },
  m8: { site: 'whDeliver', pose: { x: 100, y: 90, h: 40, d: 60 }, trail: [[100, 144], [100, 91]] },
  m9: { site: 'mower3', pose: { x: 34, y: 66, h: 150, d: 60 }, cut: [[24, 52, 18, 14], [8, 34, 14, 50]] },
  m10: { site: 'whTwoBays', mode: 'follow', pose: { x: 130, y: 90, h: 90, d: 60 }, finish: '#3fb9bb' },
  m11: { site: 'rescueMaze2', mode: 'follow', pose: { x: 126, y: 95, h: 0, d: 30 }, part: 'beacon' },
  hero: { site: 'whBlocked', w: 1440, h: 960, pose: { x: 100, y: 100, h: 0, d: 20 }, trail: [[100, 144], [100, 101]] },
  stop: { site: 'trackMark', pose: { x: 50, y: 60, h: 0, d: 80 }, trail: [[50, 88], [50, 61]] },
  debug: { site: ['whStop', 60], mode: 'follow', pose: { x: 100, y: 88, h: 0, d: 4 }, trail: [[100, 144], [100, 90]] },
  warehouse: { site: 'whTwoBays', pose: { x: 100, y: 120, h: 0, d: 60 } },
  garden: { site: 'mowerOpen', pose: { x: 50, y: 50, h: 60, d: 60 }, cut: [[8, 8, 14, 80], [22, 8, 14, 60]] },
  rescue: { site: 'rescueMaze', mode: 'follow', pose: { x: 18, y: 70, h: 0, d: 30 } },
}

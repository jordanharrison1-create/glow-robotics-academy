import * as T from 'three'
import type { SiteKind } from '../../engine/types.ts'

// Indoor walls and ceilings, painted once onto a picture for each wall: cladding, doors, windows, signs and stripes.
// Seen from the robot's height a bare wall looks unfinished, and this costs nothing extra to draw.

export type Side = 'back' | 'front' | 'left' | 'right'
/** Rooms that get tall painted walls and a ceiling. */
export const ROOMS: Partial<Record<SiteKind, number>> = { warehouse: 2.9, factory: 3.9, home: 2.1, hospital: 2.1 }

function paper(w: number, h: number, px: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas')
  c.width = Math.min(2048, Math.round(w * px))
  c.height = Math.round(h * px)
  const g = c.getContext('2d')!
  // Everything below is written in scene units, with y going up from the floor
  g.scale(c.width / w, -c.height / h)
  g.translate(0, -h)
  draw(g, w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
type G = CanvasRenderingContext2D
const box = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h) }
const words = (g: G, s: string, x: number, y: number, size: number, c: string, font = 'Goldman, Barlow, sans-serif', align: CanvasTextAlign = 'center') => { g.save(); g.translate(x, y); g.scale(1, -1); g.fillStyle = c; g.font = `700 ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, 0, 0); g.restore() }
/** Text drawn at a very small font size can vanish, so the canvas is measured in hundredths. */
const big = (g: G, s: string, x: number, y: number, size: number, c: string) => { g.save(); g.scale(0.01, 0.01); words(g, s, x * 100, y * 100, size * 100, c); g.restore() }
const fade = (g: G, w: number, h: number, low: number) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, `rgba(10,14,20,${low})`); q.addColorStop(0.3, 'rgba(10,14,20,0)'); q.addColorStop(0.75, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(255,255,255,.14)'); g.fillStyle = q; g.fillRect(0, 0, w, h) }
const chevrons = (g: G, x: number, y: number, w: number, h: number) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); box(g, '#fcbf1a', x, y, w, h); g.fillStyle = '#24272c'; for (let i = x - h; i < x + w + h; i += h * 2) { g.beginPath(); g.moveTo(i, y); g.lineTo(i + h, y); g.lineTo(i + h * 2, y + h); g.lineTo(i + h, y + h); g.fill() } g.restore() }

function cladding(g: G, w: number, h: number, a: string, b: string) {
  box(g, a, 0, 0, w, h)
  for (let x = 0; x < w; x += 0.12) { box(g, b, x, 0, 0.045, h); box(g, 'rgba(255,255,255,.18)', x + 0.045, 0, 0.012, h) }
}
function rollerDoor(g: G, x: number, w: number, h: number, sign: string) {
  box(g, '#3a3f46', x - 0.08, 0, w + 0.16, h + 0.1)
  box(g, '#9ba1a6', x, 0, w, h)
  for (let y = 0; y < h; y += 0.1) box(g, 'rgba(20,24,30,.22)', x, y, w, 0.018)
  chevrons(g, x, 0, w, 0.1)
  box(g, '#3f4c56', x + w * 0.3, h * 0.62, w * 0.4, 0.16)
  box(g, 'rgba(190,215,230,.5)', x + w * 0.31, h * 0.62 + 0.012, w * 0.38, 0.136)
  box(g, '#22262d', x + w / 2 - 0.34, h + 0.14, 0.68, 0.26)
  big(g, sign, x + w / 2, h + 0.27, 0.2, '#fcbf1a')
}
function windowRow(g: G, w: number, y: number, hh: number, light: string) {
  const n = Math.max(2, Math.round(w / 1.3)), each = w / n
  for (let i = 0; i < n; i++) {
    const x = i * each + each * 0.12, ww = each * 0.76
    box(g, '#5a6067', x - 0.03, y - 0.03, ww + 0.06, hh + 0.06)
    const q = g.createLinearGradient(0, y, 0, y + hh)
    q.addColorStop(0, light)
    q.addColorStop(1, '#ffffff')
    g.fillStyle = q
    g.fillRect(x, y, ww, hh)
    for (let k = 1; k < 4; k++) box(g, '#5a6067', x + (ww * k) / 4 - 0.012, y, 0.024, hh)
  }
}
function door(g: G, x: number, w: number, h: number, c: string, frame: string) {
  box(g, frame, x - 0.05, 0, w + 0.1, h + 0.05)
  box(g, c, x, 0, w, h)
  g.strokeStyle = 'rgba(20,24,30,.22)'
  g.lineWidth = 0.014
  g.strokeRect(x + w * 0.14, h * 0.1, w * 0.72, h * 0.34)
  g.strokeRect(x + w * 0.14, h * 0.52, w * 0.72, h * 0.38)
  g.fillStyle = '#7d8389'
  g.beginPath(); g.arc(x + w * 0.88, h * 0.47, 0.028, 0, 7); g.fill()
}

const WALL: Partial<Record<SiteKind, (g: G, w: number, h: number, side: Side) => void>> = {
  warehouse(g, w, h, side) {
    cladding(g, w, h, '#c9cdcf', 'rgba(60,68,76,.16)')
    box(g, '#565d65', 0, 0, w, 0.55)
    box(g, '#fcbf1a', 0, 0.55, w, 0.05)
    windowRow(g, w, h - 0.62, 0.4, '#cfdde6')
    const n = side === 'back' ? 0 : Math.max(1, Math.floor(w / 2.1))
    for (let i = 0; i < n; i++) rollerDoor(g, (w * (i + 0.5)) / n - 0.55, 1.1, 1.35, `BAY ${(side === 'left' ? 1 : side === 'right' ? 4 : 7) + i}`)
    for (let x = 0; x <= w; x += w / Math.max(2, Math.round(w / 2))) { box(g, '#6b7178', x - 0.05, 0, 0.1, h); box(g, 'rgba(255,255,255,.22)', x - 0.05, 0, 0.02, h) }
    fade(g, w, h, 0.34)
  },
  factory(g, w, h, side) {
    box(g, '#d3d7d9', 0, 0, w, h)
    for (let x = 0; x < w; x += 0.9) { box(g, 'rgba(40,48,56,.2)', x, 0, 0.012, h); box(g, 'rgba(255,255,255,.4)', x + 0.012, 0, 0.01, h) }
    box(g, 'rgba(40,48,56,.16)', 0, 1.1, w, 0.012)
    box(g, '#33383f', 0, 0, w, 0.34)
    box(g, '#fcbf1a', 0, 0.34, w, 0.045)
    windowRow(g, w, h - 0.55, 0.32, '#d5e2ea')
    if (side !== 'back') {
      big(g, side === 'front' ? 'CELL 01' : side === 'left' ? 'A-01' : 'KEEP CLEAR', w / 2, 1.42, side === 'right' ? 0.26 : 0.52, 'rgba(34,38,45,.82)')
      chevrons(g, w / 2 - 0.9, 0.98, 1.8, 0.09)
      door(g, w * 0.08, 0.6, 1.3, '#8d959b', '#33383f')
      for (let i = 0; i < 5; i++) box(g, '#4b525a', w * 0.84, 0.75 + i * 0.09, 0.55, 0.045)
    }
    fade(g, w, h, 0.3)
  },
  home(g, w, h, side) {
    box(g, side === 'left' ? '#d9d3c7' : '#e9e4da', 0, 0, w, h)
    for (let x = 0; x < w; x += 0.34) box(g, 'rgba(120,108,90,.07)', x, 0.62, 0.012, h)
    // Half-height panelling, as in a lot of Irish houses
    box(g, '#f4f2ec', 0, 0, w, 0.6)
    for (let x = 0.08; x < w - 0.3; x += 0.62) { g.strokeStyle = 'rgba(120,110,95,.35)'; g.lineWidth = 0.014; g.strokeRect(x, 0.18, 0.5, 0.32) }
    box(g, '#fbfaf6', 0, 0.59, w, 0.045)
    box(g, '#fbfaf6', 0, 0, w, 0.11)
    box(g, 'rgba(90,80,65,.22)', 0, 0.105, w, 0.012)
    box(g, '#fbfaf6', 0, h - 0.09, w, 0.09)
    if (side === 'back') { fade(g, w, h, 0.18); return }
    if (side === 'front') { door(g, w * 0.16, 0.72, 1.5, '#4d6f82', '#fbfaf6'); door(g, w * 0.68, 0.72, 1.5, '#f1eee6', '#fbfaf6') } else {
      // A window with the evening coming in, and curtains
      const x = w * 0.5 - 0.6, q = g.createLinearGradient(0, 0.75, 0, 1.7)
      q.addColorStop(0, '#b9c59c'); q.addColorStop(0.32, '#dfe6d8'); q.addColorStop(0.4, '#f3e3c4'); q.addColorStop(1, '#a9c4d8')
      box(g, '#fbfaf6', x - 0.07, 0.74, 1.34, 1.02)
      g.fillStyle = q; g.fillRect(x, 0.8, 1.2, 0.9)
      box(g, '#fbfaf6', x + 0.585, 0.8, 0.03, 0.9); box(g, '#fbfaf6', x, 1.24, 1.2, 0.03)
      for (const e of [0, 1]) for (let i = 0; i < 5; i++) box(g, i % 2 ? '#b4a690' : '#c8bba6', e ? x + 1.2 + i * 0.06 - 0.06 : x - 0.24 + i * 0.06, 0.62, 0.062, 1.2)
      box(g, '#7a6a55', x - 0.32, 1.81, 1.84, 0.03)
    }
    const art = [['#22262d', '#fcbf1a', '#f1eee6'], ['#4d6f82', '#e9d8b8', '#a5463a'], ['#94785a', '#f1eee6', '#3e4f38']]
    ;(side === 'front' ? [w * 0.42, w * 0.53] : [w * 0.1, w * 0.86]).forEach((x, i) => { const [a, b, c] = art[(i + (side === 'left' ? 1 : 0)) % 3]; box(g, '#3a3027', x - 0.02, 0.95, 0.44, 0.54); box(g, b, x, 0.97, 0.4, 0.5); g.fillStyle = a; g.beginPath(); g.moveTo(x, 0.97); g.lineTo(x + 0.4, 0.97); g.lineTo(x + 0.4, 1.12); g.lineTo(x + 0.22, 1.28); g.lineTo(x, 1.08); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x + 0.29, 1.35, 0.055, 0, 7); g.fill() })
    fade(g, w, h, 0.2)
  },
  hospital(g, w, h, side) {
    box(g, '#eceeee', 0, 0, w, h)
    box(g, '#c2ced2', 0, 0, w, 0.4)
    box(g, '#8c9297', 0, 0.4, w, 0.05)
    box(g, '#6f8d9b', 0, 1.36, w, 0.05)
    if (side !== 'back') {
      const n = Math.max(1, Math.round(w / 1.8))
      for (let i = 0; i < n; i++) { const x = (w * (i + 0.5)) / n; door(g, x - 0.36, 0.72, 1.25, '#a9b6bb', '#7d8a90'); box(g, '#dfe9ee', x + 0.08, 0.72, 0.14, 0.4); big(g, `${side === 'left' ? 1 : side === 'right' ? 2 : 3}${i + 1}`, x + 0.56, 1.05, 0.17, '#4b5a62') }
    }
    fade(g, w, h, 0.2)
  },
}
WALL.track = (g, w, h, side) => {
  box(g, '#e3e6e8', 0, 0, w, h)
  for (let x = 0; x < w; x += 1.1) { box(g, 'rgba(40,48,56,.2)', x, 0, 0.014, h); box(g, 'rgba(255,255,255,.7)', x + 0.014, 0, 0.012, h) }
  box(g, 'rgba(40,48,56,.16)', 0, 1.5, w, 0.012)
  box(g, '#2c3138', 0, 0, w, 0.3)
  box(g, '#fcbf1a', 0, 0.3, w, 0.04)
  box(g, '#ffffff', 0, h - 0.16, w, 0.07)
  if (side === 'back' || side === 'front') {
    // A long observation window, with the control room behind it
    const x = w * 0.5 - 1.3
    box(g, '#2c3138', x - 0.06, 0.74, 2.72, 0.84)
    const q = g.createLinearGradient(0, 0.8, 0, 1.52); q.addColorStop(0, '#31404b'); q.addColorStop(1, '#5d7686'); g.fillStyle = q; g.fillRect(x, 0.8, 2.6, 0.72)
    for (let i = 0; i < 5; i++) { box(g, '#141a20', x + 0.14 + i * 0.5, 0.8, 0.34, 0.26); box(g, i % 2 ? '#7fd0ea' : '#fcbf1a', x + 0.17 + i * 0.5, 0.94, 0.28, 0.1) }
    box(g, 'rgba(255,255,255,.12)', x + 0.3, 0.8, 0.5, 0.72)
    for (const e of [1, 2, 3]) box(g, '#2c3138', x + e * 0.65 - 0.012, 0.8, 0.024, 0.72)
    big(g, 'TEST FLOOR 01', w / 2, 1.78, 0.17, '#22262d')
  } else {
    big(g, side === 'left' ? 'T-01' : 'T-02', w * 0.3, 1.15, 0.6, 'rgba(34,38,45,.85)')
    chevrons(g, w * 0.3 - 0.75, 0.72, 1.5, 0.08)
    door(g, w * 0.62, 0.8, 1.45, '#8d959b', '#2c3138')
    box(g, '#c3392e', w * 0.86, 0.85, 0.16, 0.34)
  }
  fade(g, w, h, 0.22)
}
const has = (k: SiteKind) => !!WALL[k]
/** The picture for one wall, or null where the plain colour is right. */
export const wallPicture = (k: SiteKind, side: Side, w: number, h: number, low: boolean) => (has(k) ? paper(w, h, low ? 110 : 220, (g, a, b) => WALL[k]!(g, a, b, side)) : null)

/** Ceilings are only drawn from below, so the view from above still looks straight in. */
export function ceiling(k: SiteKind, W: number, H: number, h: number, dark: boolean) {
  const t = paper(W, H, 90, (g, w, d) => {
    if (k === 'home') { box(g, '#f3f0ea', 0, 0, w, d); const q = g.createRadialGradient(w / 2, d / 2, 0.05, w / 2, d / 2, 1.3); q.addColorStop(0, '#fffdf4'); q.addColorStop(0.09, '#fff6dc'); q.addColorStop(1, 'rgba(255,246,220,0)'); g.fillStyle = q; g.fillRect(0, 0, w, d); return }
    const tile = k === 'hospital'
    box(g, tile ? '#e4e7e8' : '#8f969c', 0, 0, w, d)
    if (tile) for (let x = 0; x < w; x += 0.55) box(g, 'rgba(60,70,80,.2)', x, 0, 0.015, d), box(g, 'rgba(60,70,80,.2)', 0, x, w, 0.015)
    else { for (let x = 0; x < w; x += 0.16) box(g, 'rgba(20,24,30,.14)', x, 0, 0.05, d); for (let y = 0.4; y < d; y += 1.1) { box(g, '#5d646b', 0, y, w, 0.13); box(g, 'rgba(255,255,255,.2)', 0, y + 0.1, w, 0.03) } }
    for (let y = 0.95; y < d; y += 1.1) for (let x = 0.5; x < w - 0.6; x += 1.5) { box(g, '#d6dde1', x - 0.02, y - 0.02, 0.94, 0.2); box(g, '#ffffff', x, y, 0.9, 0.16) }
  })
  const m = new T.Mesh(new T.PlaneGeometry(W, H).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ map: t, color: dark ? '#15181d' : '#ffffff', fog: true }))
  m.position.y = h
  return m
}

import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Gate } from '../../engine/drive.ts'
import { U } from './units.ts'

// The gates of a Test Drive course: a frame to pass through on the ground, a ring to fly through in the air.
// The next one is yellow with a slow light running round it, the one after is pale, and passed ones fold away.

const YELLOW = new T.Color('#fcbf1a'), PALE = new T.Color('#c9ced3'), WHITE = new T.Color('#ffffff')
type One = { g: T.Group; frame: T.MeshBasicMaterial; pane: T.ShaderMaterial; u: { t: { value: number }; c: { value: T.Color }; k: { value: number } }; flash: number; gone: number; dot: T.Mesh | null; solid: T.Mesh[] }

export class Gates {
  root = new T.Group()
  next = 0
  private all: One[]
  constructor(gates: Gate[], from: { x: number; y: number }, px: (x: number) => number, pz: (y: number) => number) {
    this.all = gates.map((q, i) => {
      const a = gates[i - 1] ?? from, b = gates[i + 1] ?? q, air = q.z !== undefined
      // Face half way between the way in and the way out
      const l1 = Math.hypot(q.x - a.x, q.y - a.y) || 1, l2 = Math.hypot(b.x - q.x, b.y - q.y) || 1
      let dx = (q.x - a.x) / l1 + (i < gates.length - 1 ? ((b.x - q.x) / l2) * 0.6 : 0), dy = (q.y - a.y) / l1 + (i < gates.length - 1 ? ((b.y - q.y) / l2) * 0.6 : 0)
      if (Math.hypot(dx, dy) < 0.3) { dx = (q.x - a.x) / l1; dy = (q.y - a.y) / l1 }
      const g = new T.Group(), w = q.r * U * 0.86, h = 0.95
      g.position.set(px(q.x), air ? q.z! * U : 0, pz(q.y))
      g.rotation.y = Math.atan2(dx, dy)
      const frame = new T.MeshBasicMaterial({ color: PALE, toneMapped: false, transparent: true })
      const u = { t: { value: 0 }, c: { value: PALE.clone() }, k: { value: 0 } }
      const pane = new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: u,
        vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: air
          ? 'varying vec2 v; uniform float t,k; uniform vec3 c; void main(){ float r=length(v-.5)*2.; float a=smoothstep(.55,1.,r)*.45+smoothstep(.05,.0,abs(r-fract(t*.55)))*.3*(1.-r*.4); gl_FragColor=vec4(c,a*k); }'
          : 'varying vec2 v; uniform float t,k; uniform vec3 c; void main(){ float e=abs(v.x-.5)*2.; float a=pow(e,5.)*.5+pow(1.-v.y,3.)*.28+smoothstep(.05,.0,abs(fract(v.y-t*.5)-.5))*.16; gl_FragColor=vec4(c,a*k); }',
      })
      let dot: T.Mesh | null = null
      const solid: T.Mesh[] = []
      if (air) {
        g.add(new T.Mesh(new T.TorusGeometry(w, 0.03, 10, 48), frame), new T.Mesh(new T.CircleGeometry(w, 40), pane))
        // A thin line to the ground, so the height can be judged
        const pole = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, q.z! * U - w, 6).translate(0, -w - (q.z! * U - w) / 2, 0), frame)
        dot = new T.Mesh(new T.RingGeometry(0.1, 0.15, 28).rotateX(-Math.PI / 2).translate(0, 0.03 - q.z! * U, 0), frame)
        g.add(pole, dot)
      } else {
        // An aluminium frame with a lit strip let into both faces, on a bolted plate with a ballast block
        const body: T.BufferGeometry[] = [], lit: T.BufferGeometry[] = [], block: T.BufferGeometry[] = []
        const bar = (l: number, x: number, y: number, turn: number) => {
          const put = (q: T.BufferGeometry) => q.rotateZ(turn).translate(x, y, 0)
          for (const s of [-1, 1]) body.push(put(new T.BoxGeometry(0.018, l, 0.075).translate(s * 0.034, 0, 0)))
          body.push(put(new T.BoxGeometry(0.056, l, 0.034)))
          lit.push(put(new T.BoxGeometry(0.044, l * 0.985, 0.056)))
        }
        for (const e of [-1, 1]) {
          bar(h, e * w, h / 2, 0); bar(0.2, e * (w - 0.066), h + 0.062, e * 0.7)
          body.push(new T.BoxGeometry(0.27, 0.012, 0.27).translate(e * w, 0.006, 0), new T.BoxGeometry(0.1, 0.05, 0.1).translate(e * w, 0.035, 0), new T.BoxGeometry(0.095, 0.03, 0.085).translate(e * w, h - 0.01, 0))
          for (const a of [-1, 1]) for (const c of [-1, 1]) body.push(new T.CylinderGeometry(0.011, 0.011, 0.012, 6).translate(e * w + a * 0.11, 0.017, c * 0.11))
          block.push(new T.CylinderGeometry(0.075, 0.095, 0.075, 20, 1).translate(e * w, 0.05, 0.0))
        }
        bar((w - 0.12) * 2, 0, h + 0.13, Math.PI / 2)
        const steel = new T.Mesh(mergeGeometries(body)!, new T.MeshStandardMaterial({ color: '#565d65', roughness: 0.42, metalness: 0.65 })), weight = new T.Mesh(mergeGeometries(block)!, new T.MeshStandardMaterial({ color: '#2a2d31', roughness: 0.85 }))
        steel.castShadow = weight.castShadow = true
        solid.push(steel, weight)
        g.add(steel, weight, new T.Mesh(mergeGeometries(lit)!, frame), new T.Mesh(new T.PlaneGeometry(w * 2 - 0.05, h + 0.1).translate(0, (h + 0.1) / 2, 0), pane))
      }
      if (i === gates.length - 1 && !air) {
        // The finish: a chequered board over the last gate
        const c = document.createElement('canvas')
        c.width = 512; c.height = 128
        const k = c.getContext('2d')!
        k.fillStyle = '#17191d'; k.fillRect(0, 0, 512, 128)
        for (let y = 0; y < 2; y++) for (let x = 0; x < 20; x++) for (const at of [0, 104]) { k.fillStyle = (x + y) % 2 ? '#f4f4f2' : '#17191d'; k.fillRect(x * 25.6, at + y * 12, 25.6, 12) }
        k.fillStyle = '#fcbf1a'; k.font = '700 58px Goldman, Barlow, sans-serif'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('FINISH', 256, 67)
        const t = new T.CanvasTexture(c)
        t.colorSpace = T.SRGBColorSpace
        for (const e of [0, Math.PI]) g.add(new T.Mesh(new T.PlaneGeometry(w * 1.7, w * 0.425).translate(0, h + 0.16 + w * 0.24, 0.03).rotateY(e), new T.MeshBasicMaterial({ map: t, toneMapped: false })))
      }
      this.root.add(g)
      return { g, frame, pane, u, flash: 0, gone: 0, dot, solid }
    })
    this.reset()
  }
  /** Lights the next gate. Returns where the one just passed stands. */
  pass(i: number): [number, number, number] | null {
    const o = this.all[i]
    if (!o) return null
    o.flash = 1
    this.next = i + 1
    return [o.g.position.x, o.g.position.y + (o.dot ? 0 : 0.5), o.g.position.z]
  }
  reset(next = 0) {
    this.next = next
    this.all.forEach((o, i) => { o.flash = 0; o.gone = i < next ? 1 : 0; o.g.visible = i >= next; for (const q of o.solid) q.visible = true; o.g.scale.setScalar(1) })
  }
  at(i: number) { return this.all[i]?.g.position ?? null }
  tick(t: number, dt: number) {
    this.all.forEach((o, i) => {
      const n = i - this.next
      o.u.t.value = t
      if (n < 0) {
        o.flash = Math.max(0, o.flash - dt * 2)
        o.gone = Math.min(1, o.gone + dt * 1.8)
        o.u.k.value = o.flash * 2.4
        o.frame.color.copy(WHITE)
        o.frame.opacity = 1 - o.gone
        // The frame drops out of sight at once, and only its light flies outwards
        for (const q of o.solid) q.visible = false
        o.g.scale.setScalar(1 + o.gone * 0.35)
        o.g.visible = o.gone < 1
        return
      }
      o.frame.color.copy(n === 0 ? YELLOW : PALE)
      o.frame.opacity = n === 0 ? 1 : n === 1 ? 0.7 : 0.28
      o.u.c.value.copy(n === 0 ? YELLOW : PALE)
      o.u.k.value = n === 0 ? 1 + Math.sin(t * 4) * 0.15 : n === 1 ? 0.22 : 0.05
    })
  }
}

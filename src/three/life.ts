import * as T from 'three'
import type { Site, Zone } from '../../engine/types.ts'
import { FLOOR, U } from './units.ts'

// The parts of a site that move by themselves: water, grass, crops, conveyors, a crane, smoke, the
// light curtain round a goal. None of it changes what the robot senses.

export type Mover = (t: number, dt: number) => void
export type Place = { x: (cm: number) => number; z: (cm: number) => number }

/** A soft curtain of light round a target, so students can see where to go from any angle. */
export class Marker {
  mesh = new T.Group()
  hit = false
  private flash = 0
  private u = { t: { value: 0 }, c: { value: new T.Color() }, k: { value: 1 } }
  private base: T.Color
  zone: Zone
  constructor(zone: Zone, p: Place) {
    this.zone = zone
    const main = zone.role === 'goal'
    this.base = new T.Color(zone.colour === 'red' ? '#ff6a50' : zone.colour === 'yellow' ? '#fcbf1a' : zone.colour === 'blue' ? '#6fb2ff' : '#ffffff')
    this.u.c.value.copy(this.base)
    const w = zone.w * U - 0.03, d = zone.h * U - 0.03, h = main ? 0.62 : 0.24
    const m = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: this.u,
      // Seen from low down, the four sides line up and add together, so each one gives less light
      vertexShader: 'varying vec2 v; varying float e; void main(){ v=uv; vec4 q=modelMatrix*vec4(position,1.); e=mix(.3,1.,smoothstep(.18,.62,normalize(cameraPosition-q.xyz).y)); gl_Position=projectionMatrix*viewMatrix*q; }',
      fragmentShader: 'varying vec2 v; varying float e; uniform float t,k; uniform vec3 c; void main(){ float a=pow(1.-v.y,2.2)*.5; float s=smoothstep(.06,.0,abs(fract(v.y-t*.35)-.5))*.35*(1.-v.y); gl_FragColor=vec4(c,(a+s)*k*e); }',
    })
    for (const [len, x, z, r] of [[w, 0, d / 2, 0], [w, 0, -d / 2, 0], [d, w / 2, 0, Math.PI / 2], [d, -w / 2, 0, Math.PI / 2]] as const) {
      const f = new T.Mesh(new T.PlaneGeometry(len, h).translate(0, h / 2, 0), m)
      f.position.set(x, 0.01, z)
      f.rotation.y = r
      this.mesh.add(f)
    }
    this.mesh.position.set(p.x(zone.x + zone.w / 2), 0, p.z(zone.y + zone.h / 2))
  }
  /** True the first time the robot gets there. */
  touch(x: number, y: number) {
    const z = this.zone
    if (this.hit || x < z.x || y < z.y || x > z.x + z.w || y > z.y + z.h) return false
    this.hit = true
    this.flash = 1
    this.u.c.value.set('#fcbf1a')
    return true
  }
  reset() {
    this.hit = false
    this.flash = 0
    this.u.c.value.copy(this.base)
  }
  tick(t: number, dt: number) {
    this.flash = Math.max(0, this.flash - dt * 1.6)
    this.u.t.value = t
    this.u.k.value = (this.hit ? 0.75 : 0.72 + Math.sin(t * 2.4) * 0.2) + this.flash * 1.6
    this.mesh.scale.y = 1 + this.flash * 1.4
  }
}

export function water(w: number, d: number, deep = '#3f6473', pale = '#a9c4ce'): [T.Mesh, Mover] {
  const u = { t: { value: 0 }, a: { value: new T.Color(deep) }, b: { value: new T.Color(pale) }, s: { value: new T.Vector2(w, d) } }
  const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec2 v; uniform vec2 s; void main(){ v=uv*s; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float t; uniform vec3 a,b;
      float c(vec2 p){ vec2 i=p; float q=1.; for(int n=0;n<4;n++){ float f=t*(.5-.12*float(n)); i=p+vec2(cos(f-i.x)+sin(f+i.y),sin(f-i.y)+cos(f+i.x)); q+=1./length(vec2(p.x/(sin(i.x+f)/.005),p.y/(cos(i.y+f)/.005))); } q/=4.; q=1.17-pow(q,1.4); return pow(abs(q),8.); }
      void main(){ float k=clamp(c(mod(v*6.,6.283)-250.),0.,1.); gl_FragColor=vec4(mix(a,b,k*.6+.12),1.);
      #include <colorspace_fragment>
      }`,
  }))
  return [m, (t) => void (u.t.value = t * 0.9)]
}

/** Blades or leaves planted on a grid. Those on cut grass shrink away. */
export function plants(list: { x: number; z: number; cell: number }[], tall: number, colours: string[], wide = 0.012, blades = 7): { mesh: T.InstancedMesh; tick: Mover; near: (x: number, z: number, r: number) => void; cut: (lawn: Uint8Array) => void; reset: () => void } {
  // A tuft is a few narrow blades that each start in their own spot, arch over and thin to a point, dark at the root
  const pos: number[] = [], nor: number[] = [], col: number[] = []
  for (let i = 0; i < blades; i++) {
    const a = i * 2.4, out = wide * (1.2 + ((i * 7) % 5) * 0.55), x = Math.cos(a * 1.7) * out, z = Math.sin(a * 1.7) * out, h = tall * (0.62 + ((i * 13) % 8) * 0.055), lean = tall * (0.12 + ((i * 5) % 6) * 0.09), dx = Math.cos(a), dz = Math.sin(a), w = wide * 0.42, px = -dz * w, pz = dx * w, warm = (i % 5) * 0.03
    const at = (t: number, s: number, k: number) => { pos.push(x + dx * lean * t * t + px * s, h * (t - 0.12 * t * t * t), z + dz * lean * t * t + pz * s); nor.push(dx * 0.35 + px * s * 14, 1, dz * 0.35 + pz * s * 14); col.push(k + warm, k, k * 0.8) }
    at(0, -1, 0.42); at(0, 1, 0.42); at(0.5, 0.82, 0.86); at(0, -1, 0.42); at(0.5, 0.82, 0.86); at(0.5, -0.82, 0.86); at(0.5, -0.82, 0.86); at(0.5, 0.82, 0.86); at(1, 0, 1.3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  const mat = new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true })
  const u = { value: 0 }, by = { value: new T.Vector3() }
  mat.onBeforeCompile = (s) => {
    s.uniforms.wind = u
    s.uniforms.by = by
    s.vertexShader = `uniform vec3 by; uniform float wind;\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\n float bend=transformed.y*transformed.y*${(1.4 / tall).toFixed(2)}; transformed.x+=sin(wind*1.7+instanceMatrix[3].x*2.6+instanceMatrix[3].z*1.3)*bend*.3;
 { vec3 aw=vec3(instanceMatrix[3].x-by.x,0.,instanceMatrix[3].z-by.y); float al=length(aw), ak=by.z>0.?1.-smoothstep(by.z*.55,by.z,al):0.; float ah=transformed.y; vec3 ap=transpose(mat3(instanceMatrix))*(aw/max(al,.001)); transformed+=normalize(ap+vec3(0.,1e-4,0.))*ak*ah*.95; transformed.y-=ak*ah*.62; }`)
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
  }
  const mesh = new T.InstancedMesh(g, mat, list.length)
  const o = new T.Object3D(), c = new T.Color()
  const put = (i: number, k: number) => {
    const p = list[i], r = (i * 7919) % 100
    o.position.set(p.x, 0.004, p.z)
    o.rotation.y = r
    o.scale.setScalar(k * (0.75 + r / 200))
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
  }
  const gone = new Uint8Array(list.length)
  list.forEach((_, i) => { put(i, 1); mesh.setColorAt(i, c.set(colours[(i * 31) % colours.length])) })
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  return {
    mesh, tick: (t) => void (u.value = t),
    /** Blades lean away from whatever is standing in them, and come back up behind it. */
    near: (x, z, r) => void by.value.set(x, z, r),
    cut(lawn) {
      let any = false
      for (let i = 0; i < list.length; i++) { const n = lawn[list[i].cell] === 2 ? 1 : 0; if (gone[i] !== n) { gone[i] = n; put(i, n ? 0.24 : 1); any = true } }
      if (any) mesh.instanceMatrix.needsUpdate = true
    },
    reset() {
      let any = false
      for (let i = 0; i < list.length; i++) if (gone[i]) { gone[i] = 0; put(i, 1); any = true }
      if (any) mesh.instanceMatrix.needsUpdate = true
    },
  }
}

const soft = () => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(255,255,255,.8)')
  r.addColorStop(0.4, 'rgba(255,255,255,.28)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(c)
}
export function glow(colour: string, size: number, opacity = 0.7) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: soft(), color: colour, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false }))
  s.scale.setScalar(size)
  return s
}
export function smoke(x: number, y: number, z: number, n = 5, colour = '#8a8f9c'): [T.Group, Mover] {
  const g = new T.Group(), map = soft()
  const list = Array.from({ length: n }, (_, i) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map, color: colour, transparent: true, depthWrite: false }))
    g.add(s)
    return { s, o: i / n }
  })
  g.position.set(x, y, z)
  return [g, (t) => list.forEach(({ s, o }) => {
    const k = (t * 0.13 + o) % 1
    s.position.set(Math.sin(t * 0.3 + o * 9) * 0.12 + k * 0.25, k * 1.5, Math.cos(o * 14) * 0.08)
    s.scale.setScalar(0.3 + k * 1.1)
    s.material.opacity = Math.sin(k * Math.PI) * 0.2
  })]
}
/** Dust hanging in the air. */
export function motes(W: number, H: number, colour: string, n = 60): [T.Points, Mover] {
  const p = new Float32Array(n * 3), s = Float32Array.from({ length: n * 3 }, () => Math.random())
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(p, 3))
  const m = new T.Points(g, new T.PointsMaterial({ color: colour, size: 0.022, transparent: true, opacity: 0.55, depthWrite: false }))
  m.frustumCulled = false
  return [m, (t) => {
    for (let i = 0; i < n; i++) p.set([(s[i * 3] - 0.5) * W + Math.sin(t * 0.2 + i) * 0.2, 0.15 + ((s[i * 3 + 1] + t * 0.012) % 1) * 1.5, (s[i * 3 + 2] - 0.5) * H + Math.cos(t * 0.17 + i * 2) * 0.2], i * 3)
    g.attributes.position.needsUpdate = true
  }]
}
/** A screen that shows a moving trace, for a ward monitor or a control desk. */
export function monitor(w: number, h: number, colour = '#cfeefa'): [T.Mesh, Mover] {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 72
  const g = c.getContext('2d')!, tex = new T.CanvasTexture(c)
  let last = -1
  const beat = (x: number) => { const k = x % 32; return k < 14 ? 0 : k < 16 ? -5 : k < 18 ? 24 : k < 20 ? -10 : k < 25 ? 4 : 0 }
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex }))
  return [m, (t) => {
    const n = Math.floor(t * 12)
    if (n === last) return
    last = n
    g.fillStyle = '#16181c'
    g.fillRect(0, 0, 128, 72)
    g.strokeStyle = colour
    g.lineWidth = 3
    g.beginPath()
    for (let x = 0; x < 128; x += 2) g.lineTo(x, 44 - beat(x + n * 2))
    g.stroke()
    tex.needsUpdate = true
  }]
}
export const goalColour = (z: Zone) => (z.colour ? FLOOR[z.colour] : '#fcbf1a')
export const markersFor = (s: Site, p: Place) => s.zones.filter((z) => (z.role === 'goal' || z.role === 'mark') && (z.label || z.role === 'goal') && Math.min(z.w, z.h) >= 8).map((z) => new Marker(z, p))

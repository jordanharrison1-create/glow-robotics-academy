import * as T from 'three'

// Short-lived bits: dust, sparks, grass clippings, splashes and the burst when a mission is passed.
// One draw call, a fixed number of points, all moved on the processor.

const MAX = 420
export type Burst = { n: number; at: [number, number, number]; spread?: number; up?: number; out?: number; colour: string | string[]; life?: number; size?: number; fall?: number; dir?: [number, number]; grow?: number }

export class Particles {
  mesh: T.Points
  busy = false
  private pos = new Float32Array(MAX * 3)
  private col = new Float32Array(MAX * 4)
  private size = new Float32Array(MAX)
  private vel = new Float32Array(MAX * 3)
  private life = new Float32Array(MAX)
  private full = new Float32Array(MAX)
  private fall = new Float32Array(MAX)
  private grow = new Float32Array(MAX)
  private at = 0
  private mat: T.ShaderMaterial
  constructor() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage))
    g.setAttribute('tint', new T.BufferAttribute(this.col, 4).setUsage(T.DynamicDrawUsage))
    g.setAttribute('size', new T.BufferAttribute(this.size, 1).setUsage(T.DynamicDrawUsage))
    this.mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { scale: { value: 600 } },
      vertexShader: 'attribute vec4 tint; attribute float size; uniform float scale; varying vec4 v; void main(){ v=tint; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=size*scale/-p.z; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec4 v; void main(){ float d=length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor=vec4(v.rgb,v.a*smoothstep(.5,.22,d)); }',
    })
    this.mesh = new T.Points(g, this.mat)
    this.mesh.frustumCulled = false
    this.mesh.visible = false
  }
  view(height: number, fov: number) {
    this.mat.uniforms.scale.value = height / (2 * Math.tan((fov * Math.PI) / 360))
  }
  burst(b: Burst) {
    const list = [b.colour].flat().map((c) => new T.Color(c))
    for (let k = 0; k < b.n; k++) {
      const i = (this.at = (this.at + 1) % MAX), a = Math.random() * Math.PI * 2, o = (b.out ?? 0.5) * (0.3 + Math.random() * 0.7), c = list[k % list.length]
      const s = b.spread ?? 0.05
      this.pos.set([b.at[0] + (Math.random() - 0.5) * s, b.at[1] + Math.random() * s * 0.4, b.at[2] + (Math.random() - 0.5) * s], i * 3)
      this.vel.set([Math.cos(a) * o + (b.dir?.[0] ?? 0), (b.up ?? 0.5) * (0.4 + Math.random() * 0.6), Math.sin(a) * o + (b.dir?.[1] ?? 0)], i * 3)
      this.col.set([c.r, c.g, c.b, 1], i * 4)
      this.life[i] = this.full[i] = (b.life ?? 0.7) * (0.6 + Math.random() * 0.4)
      this.size[i] = (b.size ?? 0.03) * (0.6 + Math.random() * 0.8)
      this.fall[i] = b.fall ?? 2
      this.grow[i] = b.grow ?? 0
    }
    this.busy = true
    this.mesh.visible = true
  }
  tick(dt: number) {
    if (!this.busy) return
    let live = false
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue
      this.life[i] -= dt
      const j = i * 3
      if (this.life[i] <= 0) { this.size[i] = 0; continue }
      live = true
      this.vel[j + 1] -= this.fall[i] * dt
      for (let k = 0; k < 3; k++) this.pos[j + k] += this.vel[j + k] * dt
      if (this.pos[j + 1] < 0.012) { this.pos[j + 1] = 0.012; this.vel[j + 1] *= -0.3; this.vel[j] *= 0.6; this.vel[j + 2] *= 0.6 }
      this.size[i] += this.grow[i] * dt
      this.col[i * 4 + 3] = Math.min(1, (this.life[i] / this.full[i]) * 1.6) * (this.grow[i] ? 0.35 : 1)
    }
    for (const k of ['position', 'tint', 'size']) this.mesh.geometry.attributes[k].needsUpdate = true
    this.busy = live
    this.mesh.visible = live
  }
  clear() {
    this.life.fill(0)
    this.size.fill(0)
    this.mesh.visible = this.busy = false
  }
  dispose() {
    this.mesh.geometry.dispose()
    this.mat.dispose()
  }
}

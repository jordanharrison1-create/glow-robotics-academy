import * as T from 'three'

// The camera's own look, on devices that can afford it: lamps and sparks spill a soft light, the corners fall away a
// little, and the picture is graded with cool shadows and warm lights. Everything is drawn once into a deep-colour
// picture, then the bright parts are shrunk, blurred and laid back over it.

const VERT = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }'
export class Lens {
  private r: T.WebGLRenderer
  private full: T.WebGLRenderTarget
  private small: T.WebGLRenderTarget[] = []
  private cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad = new T.Mesh(new T.PlaneGeometry(2, 2))
  private down: T.ShaderMaterial
  private up: T.ShaderMaterial
  private out: T.ShaderMaterial
  constructor(r: T.WebGLRenderer, night: boolean) {
    this.r = r
    this.quad.frustumCulled = false
    this.full = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })
    for (let i = 0; i < 5; i++) this.small.push(new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }))
    const make = (uniforms: Record<string, T.IUniform>, fragmentShader: string, x: object = {}) => new T.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...x })
    // Thirteen taps, so small lights do not flicker as they move
    this.down = make({ map: { value: null }, px: { value: new T.Vector2() }, cut: { value: 0 } }, `varying vec2 v; uniform sampler2D map; uniform vec2 px; uniform float cut;
      vec3 s(float x,float y){ return min(texture2D(map,v+px*vec2(x,y)).rgb,vec3(6.)); }
      void main(){
        vec3 c=(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125+s(0.,0.)*.125+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125+(s(0.,-2.)+s(-2.,0.)+s(2.,0.)+s(0.,2.))*.0625;
        if(cut>0.){ float l=max(c.r,max(c.g,c.b)); float k=max(0.,l-cut); c*=min(1.,k*1.6)*k/max(l,1e-4)*1.4; }
        gl_FragColor=vec4(c,1.); }`)
    this.up = make({ map: { value: null }, px: { value: new T.Vector2() } }, `varying vec2 v; uniform sampler2D map; uniform vec2 px;
      vec3 s(float x,float y){ return texture2D(map,v+px*vec2(x,y)).rgb; }
      void main(){ gl_FragColor=vec4((s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.)+2.*(s(0.,-1.)+s(-1.,0.)+s(1.,0.)+s(0.,1.))+4.*s(0.,0.))/16.,1.); }`, { blending: T.AdditiveBlending, transparent: true })
    this.out = make({ map: { value: null }, glow: { value: null }, power: { value: night ? 0.38 : 0.32 }, edge: { value: night ? 0.42 : 0.24 }, shape: { value: 1 } }, `varying vec2 v; uniform sampler2D map,glow; uniform float power,edge,shape;
      void main(){
        vec3 c=texture2D(map,v).rgb+texture2D(glow,v).rgb*power;
        float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(l),c,1.1);
        c*=mix(vec3(.93,.985,1.07),vec3(1.025,1.,.965),smoothstep(.0,.6,l));
        c=mix(c,c*c*(3.-2.*min(c,1.)),.16*step(l,1.));
        vec2 q=(v-.5)*vec2(min(shape,1.25),min(1./shape,1.25)); c*=1.-edge*smoothstep(.12,.72,dot(q,q)*1.6);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`, { toneMapped: true })
  }
  size(w: number, h: number, ratio: number) {
    const W = Math.max(2, Math.round(w * ratio)), H = Math.max(2, Math.round(h * ratio))
    this.full.setSize(W, H)
    this.small.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 2)), Math.max(2, H >> (i + 2))))
    this.out.uniforms.shape.value = w / h
  }
  private pass(m: T.ShaderMaterial, to: T.WebGLRenderTarget | null, from?: T.WebGLRenderTarget) {
    if (from) { m.uniforms.map.value = from.texture; m.uniforms.px.value.set(1 / from.width, 1 / from.height) }
    this.quad.material = m
    this.r.setRenderTarget(to)
    this.r.render(this.quad, this.cam)
  }
  draw(s: T.Scene, c: T.Camera) {
    const r = this.r, clear = r.autoClear
    r.setRenderTarget(this.full)
    r.render(s, c)
    this.down.uniforms.cut.value = 0.98
    this.pass(this.down, this.small[0], this.full)
    this.down.uniforms.cut.value = 0
    for (let i = 1; i < this.small.length; i++) this.pass(this.down, this.small[i], this.small[i - 1])
    r.autoClear = false
    for (let i = this.small.length - 1; i > 0; i--) this.pass(this.up, this.small[i - 1], this.small[i])
    r.autoClear = clear
    this.out.uniforms.map.value = this.full.texture
    this.out.uniforms.glow.value = this.small[0].texture
    this.pass(this.out, null)
  }
  dispose() { this.full.dispose(); this.small.forEach((t) => t.dispose()); this.quad.geometry.dispose(); [this.down, this.up, this.out].forEach((m) => m.dispose()) }
}

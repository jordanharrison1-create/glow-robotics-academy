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
  private shade: T.ShaderMaterial
  private dim: T.WebGLRenderTarget
  /** Soft shade where things meet, worked out from how far away each point is. */
  corners = true
  constructor(r: T.WebGLRenderer, night: boolean) {
    this.r = r
    this.quad.frustumCulled = false
    this.full = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })
    this.full.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType)
    this.dim = new T.WebGLRenderTarget(4, 4, { depthBuffer: false })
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
    this.shade = make({ deep: { value: this.full.depthTexture }, inv: { value: new T.Matrix4() }, proj: { value: new T.Matrix4() }, px: { value: new T.Vector2() } }, `varying vec2 v; uniform highp sampler2D deep; uniform mat4 inv,proj; uniform vec2 px;
      vec3 at(vec2 u){ vec4 p=inv*vec4(vec3(u,texture2D(deep,u).r)*2.-1.,1.); return p.xyz/p.w; }
      void main(){
        float d=texture2D(deep,v).r; if(d>.99999){ gl_FragColor=vec4(1.); return; }
        vec3 p=at(v); if(-p.z>13.){ gl_FragColor=vec4(1.); return; }
        vec3 a=at(v+vec2(px.x,0.))-p, b=p-at(v-vec2(px.x,0.)), c=at(v+vec2(0.,px.y))-p, e=p-at(v-vec2(0.,px.y));
        vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
        float turn=6.283*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))), sum=0., R=.34;
        float w=min(.16,R*proj[1][1]*.5/-p.z), sx=proj[0][0]/proj[1][1];
        for(int i=0;i<10;i++){
          float g=(float(i)+.5)/10., k=turn+g*17.6; vec2 o=vec2(cos(k)*sx,sin(k))*w*sqrt(g)*g;
          vec3 q=at(v+o)-p; float l=dot(q,q); sum+=max(0.,dot(q,n)-.012-.002*-p.z)/(l+.004)*max(0.,1.-l/(R*R))*sqrt(l);
        }
        gl_FragColor=vec4(vec3(mix(clamp(1.-sum*.28,0.,1.),1.,smoothstep(7.,13.,-p.z))),1.); }`)
    this.out = make({ dim: { value: null }, dimPx: { value: new T.Vector2() }, dimOn: { value: 1 }, map: { value: null }, glow: { value: null }, power: { value: night ? 0.38 : 0.32 }, edge: { value: night ? 0.42 : 0.24 }, shape: { value: 1 } }, `varying vec2 v; uniform sampler2D map,glow,dim; uniform vec2 dimPx; uniform float power,edge,shape,dimOn;
      void main(){
        vec3 c=texture2D(map,v).rgb;
        if(dimOn>0.){ float o=0.; for(int y=0;y<3;y++) for(int x=0;x<3;x++) o+=texture2D(dim,v+(vec2(float(x),float(y))-1.)*dimPx*1.3).r; o/=9.; o=mix(o,1.,smoothstep(.75,1.6,max(c.r,max(c.g,c.b)))); c*=mix(vec3(o),vec3(1.),vec3(.1,.13,.17)); }
        c+=texture2D(glow,v).rgb*power;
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
    this.dim.setSize(Math.max(2, W >> 1), Math.max(2, H >> 1))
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
    this.out.uniforms.dimOn.value = +this.corners
    if (this.corners) {
      this.shade.uniforms.inv.value.copy((c as T.PerspectiveCamera).projectionMatrixInverse)
      this.shade.uniforms.proj.value.copy((c as T.PerspectiveCamera).projectionMatrix)
      this.shade.uniforms.px.value.set(1 / this.full.width, 1 / this.full.height)
      this.pass(this.shade, this.dim)
      this.out.uniforms.dim.value = this.dim.texture
      this.out.uniforms.dimPx.value.set(1 / this.dim.width, 1 / this.dim.height)
    }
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
  dispose() { this.full.depthTexture?.dispose(); this.full.dispose(); this.dim.dispose(); this.shade.dispose(); this.small.forEach((t) => t.dispose()); this.quad.geometry.dispose(); [this.down, this.up, this.out].forEach((m) => m.dispose()) }
}

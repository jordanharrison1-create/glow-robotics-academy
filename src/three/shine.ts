import * as T from 'three'
import { noiseMap } from './surface.ts'

// What the ground gives back. On fast devices the whole place is drawn a second time from under the floor, small and
// soft, and the floor mixes that picture in: strongly on a wet street, a little on a polished ward, and in puddles in
// a yard. Clouds cross the sun outdoors, so their shadows drift over the ground, the walls and the trees.

export type Air = {
  /** The second picture, and how to find a point of the world in it. `on` is 0 while there is none. */
  mir: { value: T.Texture | null }; mirAt: { value: T.Matrix4 }; mirOn: { value: number }
  cloudT: { value: number }; cloudK: { value: number }
}
export const air = (clouds: number): Air => ({ mir: { value: null }, mirAt: { value: new T.Matrix4() }, mirOn: { value: 0 }, cloudT: { value: 0 }, cloudK: { value: clouds } })

const wrap = <M extends T.Material>(mat: M, tag: string, f: (s: T.WebGLProgramParametersWithUniforms) => void): M => {
  const old = mat.onBeforeCompile.bind(mat), key = Object.hasOwn(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey() : mat.onBeforeCompile.toString()
  mat.onBeforeCompile = (s, r) => { old(s, r); f(s) }
  mat.customProgramCacheKey = () => `${key}|${tag}`
  return mat
}
const WHERE = `
  { vec4 aW=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    aW=instanceMatrix*aW;
  #endif
  aP=(modelMatrix*aW).xyz; }`

/** Drifting cloud shadow: it takes away sunlight only, so shade is never doubled. */
export const clouded = <M extends T.Material>(mat: M, a: Air): M => (a.cloudK.value ? wrap(mat, 'cloud', (s) => {
  Object.assign(s.uniforms, { cloudT: a.cloudT, cloudK: a.cloudK, cloudN: { value: noiseMap() } })
  s.vertexShader = `varying vec3 aP;\n${s.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>${WHERE}`)
  s.fragmentShader = `varying vec3 aP; uniform sampler2D cloudN; uniform float cloudT,cloudK;\n${s.fragmentShader}`.replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
      directLight.color*=1.-cloudK*smoothstep(.42,.7,texture2D(cloudN,(aP.xz+aP.y*.5)*.017+vec2(cloudT*.0055,cloudT*.002)).r);`))
}) : mat)

/**
 * A floor that shines. `gloss` is how much of the picture shows straight on, `pools` how much of the ground lies under
 * standing water, and `wet` moves the surface with falling rain.
 */
export const shiny = <M extends T.Material>(mat: M, a: Air, o: { gloss: number; pools: number; wet?: boolean }): M => wrap(mat, `shine${o.gloss}${o.pools}${o.wet ? 'w' : ''}`, (s) => {
  Object.assign(s.uniforms, { mir: a.mir, mirAt: a.mirAt, mirOn: a.mirOn, mirN: { value: noiseMap() }, mirT: a.cloudT })
  s.vertexShader = `varying vec3 mP; varying vec4 mQ; uniform mat4 mirAt;\n${s.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\n mP=(modelMatrix*vec4(transformed,1.)).xyz; mQ=mirAt*vec4(mP,1.);')
  s.fragmentShader = `varying vec3 mP; varying vec4 mQ; uniform sampler2D mir,mirN; uniform float mirOn,mirT; float pool=0.;\n${s.fragmentShader}`
    .replace('#include <color_fragment>', `#include <color_fragment>
      { float a=texture2D(mirN,mP.xz*.047+.13).r*.72+texture2D(mirN,mP.xz*.21).r*.28; pool=${o.pools ? `smoothstep(${(0.66 - o.pools * 0.2).toFixed(3)},${(0.7 - o.pools * 0.2).toFixed(3)},a)` : '0.'}; float damp=${o.pools ? `smoothstep(${(0.6 - o.pools * 0.2).toFixed(3)},${(0.7 - o.pools * 0.2).toFixed(3)},a)` : '0.'}; diffuseColor.rgb*=mix(1.,.56,max(damp*.7,pool)); }`)
    .replace('#include <opaque_fragment>', `
      if(mirOn>0.){
        vec3 e=normalize(cameraPosition-mP); float f=pow(1.-clamp(e.y,0.,1.),3.);
        vec2 n=(texture2D(mirN,mP.xz*3.1).rg-.5)*${o.pools ? 'mix(.02,.0015,pool)' : '.007'};
        ${o.wet ? `for(int i=0;i<3;i++){ float g=float(i); vec2 q=mP.xz*(3.1+g*1.3)+g*7.3, c=floor(q), d=fract(q)-.5; float h=fract(sin(dot(c,vec2(12.98,78.23))+g)*4375.5), t=fract(mirT*1.3+h), l=length(d-vec2(h-.5,fract(h*7.)-.5)*.5); n+=normalize(d+1e-4)*sin((l-t*.42)*70.)*smoothstep(.06,.0,abs(l-t*.42))*(1.-t)*.012; }` : ''}
        vec2 u=mQ.xy/mQ.w+n; vec4 r=texture2D(mir,u,${o.wet ? '1.' : o.pools ? 'mix(3.2,.0,pool)' : '1.6'});
        float k=mirOn*mix(${o.gloss.toFixed(3)}*(.35+f*1.5),.13+f*.85,pool); ${o.wet || o.pools ? '' : 'k*=.75+texture2D(mirN,mP.xz*.31).r*.5;'}
        outgoingLight=mix(outgoingLight,r.rgb/max(r.a,.01),clamp(k,0.,.9)*r.a);
      }
      #include <opaque_fragment>`)
})

export class Mirror {
  private t = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter })
  private cam = new T.PerspectiveCamera()
  private plane = new T.Plane()
  private a: Air
  constructor(a: Air) { this.a = a; a.mir.value = this.t.texture; a.mirOn.value = 1 }
  size(w: number, h: number, ratio: number) { this.t.setSize(Math.max(4, Math.round(w * ratio * 0.5)), Math.max(4, Math.round(h * ratio * 0.5))) }
  draw(r: T.WebGLRenderer, scene: T.Scene, eye: T.PerspectiveCamera, hide: (T.Object3D | null | undefined)[]) {
    const c = this.cam
    eye.updateMatrixWorld()
    // The same view, turned over in the floor
    const p = eye.getWorldPosition(new T.Vector3()), look = eye.getWorldDirection(new T.Vector3()).add(p), up = new T.Vector3(0, 1, 0).applyQuaternion(eye.getWorldQuaternion(new T.Quaternion()))
    if (p.y < 0.02) return
    c.position.set(p.x, -p.y, p.z)
    c.up.set(up.x, -up.y, up.z)
    c.lookAt(look.x, -look.y, look.z)
    c.near = eye.near; c.far = eye.far
    c.projectionMatrix.copy(eye.projectionMatrix)
    c.updateMatrixWorld()
    this.a.mirAt.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse)
    // Only what stands above the floor: the near edge of the view is laid along it
    this.plane.setFromNormalAndCoplanarPoint(new T.Vector3(0, 1, 0), new T.Vector3(0, 0.016, 0)).applyMatrix4(c.matrixWorldInverse)
    const m = c.projectionMatrix.elements, k = new T.Vector4(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant)
    const q = new T.Vector4((Math.sign(k.x) + m[8]) / m[0], (Math.sign(k.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14])
    k.multiplyScalar(2 / k.dot(q))
    m[2] = k.x; m[6] = k.y; m[10] = k.z + 1; m[14] = k.w
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    const was = hide.map((o) => o?.visible)
    hide.forEach((o) => o && (o.visible = false))
    this.a.mirOn.value = 0
    const to = r.getRenderTarget()
    r.setRenderTarget(this.t)
    r.render(scene, c)
    r.setRenderTarget(to)
    this.a.mirOn.value = 1
    hide.forEach((o, i) => o && (o.visible = was[i]!))
  }
  dispose() { this.t.dispose(); this.a.mirOn.value = 0; this.a.mir.value = null }
}

/** A rival's run, drawn as light: bright at the edges, thin in the middle, with fine lines running up it. */
export function hologram(): { solid: T.Material; light: T.ShaderMaterial } {
  return {
    // First where it is, so the near side hides the far side and it never looks like an x-ray
    solid: new T.MeshBasicMaterial({ colorWrite: false, transparent: true }),
    light: new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthFunc: T.LessEqualDepth, blending: T.NormalBlending, uniforms: { t: { value: 0 }, k: { value: 0.8 }, c: { value: new T.Color('#5cc8f2') } },
      vertexShader: 'varying vec3 n,e,w; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; e=-p.xyz; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*p; }',
      fragmentShader: `varying vec3 n,e,w; uniform float t,k; uniform vec3 c;
        void main(){ float f=1.-abs(dot(normalize(n),normalize(e))), rim=pow(f,2.2); float line=.82+.18*step(.5,fract(w.y*46.-t*.9)), band=smoothstep(.06,0.,abs(fract(w.y*.7-t*.35)-.5));
          vec3 col=mix(c*.55,c*1.5+.2,rim)+band*c*.5; gl_FragColor=vec4(col,k*(.13+rim*.85+band*.2)*line);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  }
}

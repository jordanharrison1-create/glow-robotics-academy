import * as T from 'three'
import { noiseMap } from './surface.ts'
import type { Look } from './units.ts'

// The sky over every outdoor place: a gradient that meets the haze at the horizon, a sun or a moon, and clouds that
// drift. It turns with the world, so looking round feels like looking round.

export function skyDome(l: Look, o: { night: boolean; wet: boolean; land: 'hills' | 'town' }): { mesh: T.Mesh; tick: (t: number) => void; follow: (p: T.Vector3) => void } {
  const u = {
    grit: { value: noiseMap() }, t: { value: 0 }, high: { value: new T.Color(l.sky) }, low: { value: new T.Color(l.haze) }, sun: { value: new T.Vector3(...l.from).normalize() }, tint: { value: new T.Color(o.night ? '#b9c9ea' : l.sun) },
    cover: { value: o.wet ? 0.95 : o.night ? 0.3 : 0.55 },
  }
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform sampler2D grit; uniform float t,cover; uniform vec3 high,low,sun,tint;
      void main(){
        vec3 v=normalize(d); float h=max(v.y,0.);
        ${o.night || o.wet ? '' : 'vec3 deep=high*vec3(.6,.78,1.);'}
        vec3 c=mix(low,${o.night || o.wet ? 'high' : 'deep'},smoothstep(.0,.3,h));
        ${o.night ? '' : o.wet ? 'c=mix(c,high*high*.92,smoothstep(.35,1.,h)*.55);' : 'c=mix(c,deep*deep*.8,smoothstep(.25,1.,h)*.7);'}
        float s=max(dot(v,sun),0.);
        ${o.night ? 'c+=tint*(smoothstep(.9988,.9994,s)*.95+pow(s,60.)*.09); vec2 q=vec2(atan(v.z,v.x)*3.2,v.y*7.); float st=texture2D(grit,q).g*texture2D(grit,q*1.73+.31).g; c+=vec3(.75,.82,1.)*smoothstep(.86,.97,st)*smoothstep(.05,.3,h);'
          : o.wet ? '' : 'c+=tint*(pow(s,8.)*.13+pow(s,90.)*.35+smoothstep(.9992,.9996,s)*.8);'}
        vec2 p=v.xz/(h+.14)*.085+vec2(t*.0011,t*.0004);
        float n=texture2D(grit,p).r*.62+texture2D(grit,p*2.9+.4).r*.26+texture2D(grit,p*7.1).r*.12;
        float k=smoothstep(.66-cover*.28,.8-cover*.16,n)*smoothstep(.02,.12,h);
        float lit=texture2D(grit,p+sun.xz*.012).r;
        vec3 w=${o.night ? 'mix(low*1.15,low*1.9,n)' : o.wet ? 'mix(vec3(.38,.42,.46),vec3(.66,.69,.72),n)' : 'mix(vec3(.6,.67,.75),vec3(1.12,1.1,1.06),clamp(.58+(n-lit)*3.4-smoothstep(.55,.9,n)*.35,0.,1.))+tint*pow(s,14.)*.35*(1.-k)'};
        c=mix(c,w,k*${o.night ? '.5' : '.86'});
        // What stands on the horizon: two ranges of hills with trees along them, or the roofs, cranes and chimneys of a town
        float a=atan(v.z,v.x)/6.28318+.5;
        for(int i=0;i<2;i++){
          float g=float(i), rise=0., win=0.;
          ${o.land === 'hills'
            ? 'float u=a*(2.+g)+g*.37; rise=(texture2D(grit,vec2(u,.21+g*.3)).r-.25)*(.17-g*.075)+(texture2D(grit,vec2(a*23.,.7)).r-.5)*(.004+g*.014)*smoothstep(.35,.6,texture2D(grit,vec2(a*5.+g,.4)).r);'
            : 'float n1=(70.+g*46.), id=floor(a*n1), f=fract(a*n1), k1=fract(sin(id*12.98+g*7.)*4375.5), k2=fract(sin(id*78.2+g)*2731.); float gap=step(.06,f)*step(f,.94); rise=.012+gap*(.02+k1*k1*k1*(.07-g*.03)+(k2<.55?(.5-abs(f-.5))*.022:0.)); if(k2>.93&&abs(f-.5)<.07) rise+=.05; win=step(.5,texture2D(grit,vec2(floor(a*n1*9.)*.0137,floor(v.y*340.)*.031)).g)*step(.2,fract(a*n1*9.))*step(.35,fract(v.y*340.))*gap;'}
          rise-=.034; float edge=smoothstep(rise+.0016,rise-.0016,v.y);
          vec3 far=mix(low,${o.night ? 'low*.35' : o.land === 'hills' ? 'vec3(.17,.24,.17)' : 'vec3(.3,.34,.39)'},${o.night ? '.8' : o.wet ? '.3+g*.2' : '.34+g*.3'});
          ${o.night ? 'far+=win*vec3(.5,.36,.14)*step(.62,texture2D(grit,vec2(a*31.,v.y*9.)).g);' : 'far*=1.-win*.05;'}
          far=mix(far,low,smoothstep(.012,-.05,v.y)*.92);
          c=mix(c,far,edge);
        }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(46, 48, 28), m)
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return { mesh, tick: (t) => void (u.t.value = t), follow: (p) => void mesh.position.copy(p) }
}

/** The same outdoor place after dark. */
export const nightOf = (l: Look): Look => ({ ...l, sky: '#0a1020', haze: '#1b2636', ground: '#30363d', sun: '#a9bde6', power: 1.15, env: 0.24, fill: 0.85, from: [-5, 6, -3] })
/** ...and in the rain. */
export const wetOf = (l: Look): Look => ({ ...l, sky: '#7c8790', haze: '#a3abb1', sun: '#dfe6ec', power: 1.15, env: 0.62, fill: 1.9, fogAt: Math.max(7, l.fogAt - 6) })

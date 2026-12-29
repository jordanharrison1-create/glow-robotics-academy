import * as T from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'

// How a robot is drawn as a working drawing: white paper faces, thin lines along the edges, and a bold outline. The
// outline is the shape again, seen from behind and grown by a few pixels along `out_` (see dress in skin.ts).

export const INK = new T.Color('#16191d'), HOT = new T.Color('#fcbf1a')

export const paperOf = (keep: T.Plane) => new T.MeshBasicMaterial({ color: '#fbfaf7', toneMapped: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, clippingPlanes: [keep] })
export const thinOf = (opacity: number, linewidth: number, keep: T.Plane) => { const m = new LineMaterial({ color: '#1d2126', linewidth, transparent: true, opacity }); m.clippingPlanes = [keep]; m.clipping = true; return m }
export const inkOf = (keep: T.Plane, px: { value: T.Vector2 }, wide = 1, tint = INK) => new T.ShaderMaterial({
  side: T.BackSide, clipping: true, clippingPlanes: [keep], uniforms: { px, wide: { value: wide }, tint: { value: tint.clone() } },
  vertexShader: `attribute vec3 out_; uniform vec2 px; uniform float wide;
#include <clipping_planes_pars_vertex>
void main(){ vec4 mvPosition = modelViewMatrix*vec4(position,1.); vec4 p = projectionMatrix*mvPosition; vec3 q = normalMatrix*out_; vec2 n = length(out_)<.5 ? vec2(0.) : normalize(q.xy+1e-5); p.xy += n*px*wide*p.w; gl_Position = p;
#include <clipping_planes_vertex>
}`,
  fragmentShader: `uniform vec3 tint;
#include <clipping_planes_pars_fragment>
void main(){
#include <clipping_planes_fragment>
gl_FragColor = vec4(tint,1.);
#include <colorspace_fragment>
}`,
})

import * as T from 'three'
import type { Geo } from './kit.ts'
import { picture, ready } from './photo.ts'

// What the robots are made of. The shapes have no texture coordinates, so the finish is worked out from where each
// point is on the part: grain and scratches come from one small picture drawn here, and every vertex knows how far it
// is from the nearest hard edge, which is where paint wears through and where a machined edge catches the light.

/** Roughness, metalness, how much the paint has worn at the edges, how much dirt it holds. */
export type Finish = [number, number, number, number]
export const FINISH = {
  paint: [0.42, 0.12, 0.75, 0.5], satin: [0.48, 0.3, 0.45, 0.5], gloss: [0.26, 0.05, 0.3, 0.25], metal: [0.3, 0.92, 0, 0.45], cast: [0.6, 0.55, 0.35, 0.7],
  rubber: [0.86, 0, 0, 0.6], plastic: [0.56, 0.02, 0, 0.35], decal: [0.6, 0, 0, 0.3],
} satisfies Record<string, Finish>

let noise: T.CanvasTexture | null = null
/** Red: fine grain. Green: scratches. Blue: clouds of dirt and fingerprints. */
function grain() {
  if (noise) return noise
  const n = 512, c = document.createElement('canvas')
  c.width = c.height = n
  const g = c.getContext('2d', { willReadFrequently: true })!
  let s = 7
  const R = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  g.fillStyle = '#000'
  g.fillRect(0, 0, n, n)
  g.globalCompositeOperation = 'lighter'
  // Scratches: long and faint, with a few deep ones. Drawn over the edges too, so the picture repeats without a join.
  g.lineCap = 'round'
  for (let i = 0; i < 230; i++) {
    const x = R() * n, y = R() * n, a = R() < 0.7 ? -0.5 + R() * 0.5 : R() * 6.28, l = 12 + R() * R() * 190, k = Math.round(50 + R() * R() * 205)
    g.strokeStyle = `rgb(0,${k},0)`
    g.lineWidth = 0.5 + R() * R() * 1.3
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { if (Math.abs(x + dx - n / 2) > n || Math.abs(y + dy - n / 2) > n) continue; g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + Math.cos(a) * l * 0.5 + R() * 3, y + dy + Math.sin(a) * l * 0.5 + R() * 3, x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l); g.stroke() }
  }
  // Clouds, from grids of random values that wrap round
  const grids = [4, 9, 21, 47].map((m) => ({ m, v: Float32Array.from({ length: m * m }, R) }))
  const im = g.getImageData(0, 0, n, n), d = im.data
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0, amp = 0.5
    for (const { m, v: q } of grids) {
      const fx = (x / n) * m, fy = (y / n) * m, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), x1 = (x0 + 1) % m, y1 = (y0 + 1) % m
      v += amp * ((q[y0 * m + x0] * (1 - sx) + q[y0 * m + x1] * sx) * (1 - sy) + (q[y1 * m + x0] * (1 - sx) + q[y1 * m + x1] * sx) * sy)
      amp *= 0.55
    }
    const i = (y * n + x) * 4
    d[i] = 128 + (R() - 0.5) * 150
    d[i + 2] = Math.max(0, Math.min(255, (v / 1.02 - 0.5) * 420 + 128))
    d[i + 3] = 255
  }
  g.putImageData(im, 0, 0)
  const t = (noise = new T.CanvasTexture(c))
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}

const FAR = 1e4
/**
 * Gives a shape what the finish needs: `edge`, the distance to the hard edges of its own triangle; `out`, the smooth
 * direction at each corner, used to round edges off and to grow outlines; and `surf`, the finish itself.
 */
export function dress(g: Geo, finish: Finish, sharp = 0.9, digits = 4): Geo {
  const p = g.getAttribute('position').array, n = p.length / 3, edge = new Float32Array(n * 3).fill(FAR), out = new Float32Array(n * 3), surf = new Float32Array(n * 4)
  const m = 10 ** digits, id = new Int32Array(n), ids = new Map<string, number>(), sum: number[] = [], fn = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(p[i * 3] * m)},${Math.round(p[i * 3 + 1] * m)},${Math.round(p[i * 3 + 2] * m)}`
    let v = ids.get(k)
    if (v === undefined) { ids.set(k, (v = ids.size)); sum.push(0, 0, 0) }
    id[i] = v
  }
  const sides = new Map<number, number[]>(), N = ids.size, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), e1 = new T.Vector3(), e2 = new T.Vector3()
  for (let t = 0; t < n; t += 3) {
    a.fromArray(p, t * 3); b.fromArray(p, t * 3 + 3); c.fromArray(p, t * 3 + 6)
    e1.subVectors(b, a).cross(e2.subVectors(c, a)).normalize()
    e1.toArray(fn, t)
    for (let j = 0; j < 3; j++) {
      const u = id[t + j], v = id[t + ((j + 1) % 3)], k = u < v ? u * N + v : v * N + u, s = sides.get(k)
      if (s) s.push(t); else sides.set(k, [t])
    }
  }
  const dot = (i: number, j: number) => fn[i] * fn[j] + fn[i + 1] * fn[j + 1] + fn[i + 2] * fn[j + 2]
  // Each flat face counts once at a corner, however many triangles it was cut into
  const seen = new Map<number, number[]>()
  for (let t = 0; t < n; t += 3) for (let j = 0; j < 3; j++) { const v = id[t + j], l = seen.get(v) ?? []; if (l.some((o) => dot(o, t) > 0.995)) continue; l.push(t); seen.set(v, l); sum[v * 3] += fn[t]; sum[v * 3 + 1] += fn[t + 1]; sum[v * 3 + 2] += fn[t + 2] }
  for (let t = 0; t < n; t += 3) {
    const q = [a, b, c].map((v, j) => v.fromArray(p, (t + j) * 3)), area = e1.subVectors(b, a).cross(e2.subVectors(c, a)).length()
    for (let j = 0; j < 3; j++) {
      const j1 = (j + 1) % 3, u = id[t + j], v = id[t + j1], s = sides.get(u < v ? u * N + v : v * N + u)!
      if (s.length === 2 && dot(s[0], s[1]) > sharp) continue
      const h = area / (q[j].distanceTo(q[j1]) || 1)
      for (let i = 0; i < 3; i++) edge[(t + i) * 3 + j] = i === (j + 2) % 3 ? h : 0
    }
    for (let j = 0; j < 3; j++) {
      const v = id[t + j] * 3, l = Math.hypot(sum[v], sum[v + 1], sum[v + 2]) || 1
      out[(t + j) * 3] = sum[v] / l; out[(t + j) * 3 + 1] = sum[v + 1] / l; out[(t + j) * 3 + 2] = sum[v + 2] / l
      surf.set(finish, (t + j) * 4)
    }
  }
  // Faces that meet at a shallow angle are one curved surface, so they are shaded as one
  const at = new Map<number, number[]>(), nor = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { const l = at.get(id[i]); if (l) l.push(i); else at.set(id[i], [i]) }
  for (let i = 0; i < n; i++) {
    const t = i - (i % 3)
    let x = 0, y = 0, z = 0
    for (const j of at.get(id[i])!) { const o = j - (j % 3); if (dot(o, t) > 0.86) { x += fn[o]; y += fn[o + 1]; z += fn[o + 2] } }
    const l = Math.hypot(x, y, z) || 1
    nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l
  }
  g.setAttribute('normal', new T.BufferAttribute(nor, 3))
  g.setAttribute('edge', new T.BufferAttribute(edge, 3))
  g.setAttribute('out_', new T.BufferAttribute(out, 3))
  g.setAttribute('surf', new T.BufferAttribute(surf, 4))
  return g
}

/**
 * What the robot in the scene has driven through: how much is on it, what colour it is, how high it reaches in scene
 * units, and how wet it is. One robot at a time is in a place like that, so there is one of these.
 */
export const soil = { soilK: { value: 0 }, soilC: { value: new T.Color('#6b5236') }, soilH: { value: 0.4 }, soilW: { value: 0 } }

/** The painted metal itself. `photo` is the picture some of it wears, and the paint its yellow parts are to have. `unit` is how many scene units make 10 cm, so scratches are the same size on every robot. */
export function skin(unit: number, more: T.MeshStandardMaterialParameters = {}, plain = false, photo?: { file: string; metal: boolean; paint: T.Color; was: string }): T.MeshStandardMaterial | T.MeshLambertMaterial {
  const all = { vertexColors: true, side: T.DoubleSide, shadowSide: T.FrontSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...more } as const
  // Slow devices get the same worn paint, without the reflections
  if (photo) picture(photo.file)
  const m = plain ? new T.MeshLambertMaterial(all) : new T.MeshStandardMaterial(all)
  m.onBeforeCompile = (s) => {
    s.uniforms.grain = { value: grain() }
    s.uniforms.unit = { value: unit }
    Object.assign(s.uniforms, soil)
    if (photo) Object.assign(s.uniforms, { photo: { value: picture(photo.file) }, got: ready(photo.file), paint: { value: photo.paint }, was: { value: new T.Color(photo.was) }, bare: { value: +photo.metal } })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 edge; attribute vec3 out_; attribute vec4 surf;${photo ? ' attribute vec3 pic; varying vec3 vPic;' : ''}
varying vec3 vEdge; varying vec3 vOut; varying vec4 vSurf; varying vec3 vAt; varying vec3 vFace; varying vec3 vUp;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
${photo ? 'vPic = pic;' : ''} vEdge = edge; vOut = normalMatrix * out_; vSurf = surf; vAt = position; vFace = normal; vUp = vec3((modelMatrix * vec4(position, 1.)).y, (mat3(modelMatrix) * normal).y, 0.);`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D grain; uniform float unit, soilK, soilH, soilW; uniform vec3 soilC; varying vec3 vUp; float muck;
varying vec3 vEdge; varying vec3 vOut; varying vec4 vSurf; varying vec3 vAt; varying vec3 vFace;
#define PHOTO 1.25
vec3 gr; float wearK; float rim; float onPic = 0.; float shine = 0.;${photo ? ' uniform sampler2D photo; uniform float got, bare; uniform vec3 paint, was; varying vec3 vPic;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 f = abs(vFace); vec3 q = vAt / unit;
  vec2 uv = f.x > f.y && f.x > f.z ? q.zy : f.y > f.z ? q.xz : q.xy;
  gr = texture2D(grain, uv * .23 + f.xy * .37).rgb;
  float d = min(vEdge.x, min(vEdge.y, vEdge.z)) / unit;
  rim = 1. - smoothstep(0., .05, d);
  float chip = 1. - smoothstep(.012, .03 + .075 * gr.b, d + (gr.r - .5) * .035 + (1. - gr.b) * .03);
  float cut = smoothstep(.34, .8, gr.g) * (.35 + gr.b * .6);
  wearK = clamp(max(chip * .85, cut * .55), 0., 1.) * vSurf.z;
  // Dirt gathers in the low clouds and just inside the edges
  float dirt = vSurf.w * (.34 * (1. - gr.b) + .16 * smoothstep(.16, .03, d));
  diffuseColor.rgb *= 1. - dirt;
  diffuseColor.rgb *= .97 + .06 * gr.r;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .64, .66), wearK);
${photo ? `  onPic = vPic.z > .5 ? got : 0.;
  if (onPic > 0.) { vec3 t = texture2D(photo, vPic.xy).rgb; float hi = max(t.r, max(t.g, t.b)), lo = min(t.r, t.b);
    // Its yellow, or its red, is the paint a student may change. Everything else is as it was drawn
    float y = smoothstep(.45, .8, (was.r > was.g * 2.5 ? t.r - max(t.g, t.b) : min(t.r, t.g * 1.35) - t.b) / max(hi, .02)) * smoothstep(.03, .12, hi);
    vec3 c = mix(t, paint * (t.r / was.r), y * step(.02, distance(paint, was)));
    shine = smoothstep(.16, .5, hi) * (1. - y) * bare;
    diffuseColor.rgb = mix(diffuseColor.rgb, c * mix(mix(1., PHOTO, bare), mix(.72, .85, bare), smoothstep(.2, .7, lo)) * (.96 + .08 * gr.r), onPic); wearK *= 1. - onPic; }
` : ''}  // Thrown up from the ground: thick low down, in spots higher up, and a film on top
  muck = 0.;
  if (soilK > 0.) { vec3 sp = texture2D(grain, uv * 1.6 + .31).rgb; float hi = clamp(vUp.x / soilH, 0., 1.), cover = soilK * (1.75 - hi * 1.15) + max(0., vUp.y) * soilK * .12;
    muck = clamp(smoothstep(.8 - cover, 1.22 - cover, sp.b * .4 + gr.b * .4 + sp.r * .2) * .85 + soilK * (.34 * (1. - hi) + .26 * max(0., vUp.y)), 0., .94);
    diffuseColor.rgb = mix(diffuseColor.rgb, soilC * (.72 + .5 * sp.r), muck * (1. - soilW * .6)); diffuseColor.rgb *= 1. - soilW * .28 * soilK; }${plain ? ' diffuseColor.rgb *= 1. + rim * .55 + vSurf.y * .25;' : ''} }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(mix(vSurf.x + (.5 - gr.b) * .22 + gr.g * .12, .34, wearK), mix(.93, .2, soilW), max(muck, soilW * soilK * .75)) - shine * .16, .06, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(mix(vSurf.y, .55, shine), .85, wearK) * (1. - muck * (1. - soilW));')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 o = normalize(vOut); if (dot(o, normal) > .2) normal = normalize(mix(normal, o, rim * .62));${photo ? `
  // Lines drawn on the picture are gaps and lips in the metal, so the light finds them
  if (onPic > 0.) { vec3 k = vec3(.3, .6, .1); vec2 ux = dFdx(vPic.xy), uy = dFdy(vPic.xy); float h0 = sqrt(dot(texture2D(photo, vPic.xy).rgb, k));
    vec2 dh = vec2(sqrt(dot(texture2D(photo, vPic.xy + ux).rgb, k)), sqrt(dot(texture2D(photo, vPic.xy + uy).rgb, k))) - h0;
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
    // One dot of the picture, in the units of the scene, is about as deep as a gap goes
    float dot1 = length(sx) / max(length(ux * vec2(textureSize(photo, 0))), .05);
    normal = normalize(max(abs(det), 1e-12) * normal - sign(det) * (clamp(dh.x, -.3, .3) * r1 + clamp(dh.y, -.3, .3) * r2) * dot1 * 1.6); }` : ''} }`)
  }
  m.customProgramCacheKey = () => (plain ? 'skin-plain' : 'skin') + (photo ? '-photo' : '')
  return m
}

/** A photographer's studio for the metal to reflect: a big soft light above, strips either side, a dark floor. */
export function studio(r: T.WebGLRenderer) {
  const s = new T.Scene(), geo: T.BufferGeometry[] = [], mats: T.Material[] = []
  const lit = (w: number, h: number, x: number, y: number, z: number, k: number, tint = '#ffffff') => { const g = new T.PlaneGeometry(w, h), m = new T.MeshBasicMaterial({ color: new T.Color(tint).multiplyScalar(k), side: T.DoubleSide }), o = new T.Mesh(g, m); o.position.set(x, y, z); o.lookAt(0, 0, 0); s.add(o); geo.push(g); mats.push(m) }
  const wall = new T.MeshBasicMaterial({ side: T.BackSide, vertexColors: true }), ball = new T.SphereGeometry(20, 24, 16), p = ball.getAttribute('position'), col = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20, k = y < -0.02 ? 0.1 + Math.max(0, 0.14 + y) * 0.6 : 0.34 + y * 0.34; col.set([k, k * 1.01, k * 1.03], i * 3) }
  ball.setAttribute('color', new T.BufferAttribute(col, 3))
  s.add(new T.Mesh(ball, wall)); geo.push(ball); mats.push(wall)
  lit(11, 7, 0, 14, 3, 7); lit(2.6, 13, -13, 4, 5, 6.5, '#fff4e4'); lit(1.6, 13, 13, 4, 2, 6, '#e8f2ff'); lit(1.4, 12, 9, 3, -11, 9, '#eef5ff'); lit(1.4, 12, -9, 3, -11, 7); lit(9, 1.6, 0, 1.5, 15, 1.4)
  const pm = new T.PMREMGenerator(r), t = pm.fromScene(s, 0.015).texture
  pm.dispose(); geo.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose())
  return t
}

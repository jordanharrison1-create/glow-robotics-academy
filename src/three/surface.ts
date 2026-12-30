import * as T from 'three'

// What makes a painted box read as cardboard, brick, steel or concrete. Every surface is a photograph of the real thing
// (scripts/surfaces.py makes the sheets, public/art/world/CREDITS.txt says whose they are), laid on by where a point is in
// the room, so nothing needs unwrapping. The photograph only says how much lighter, darker or warmer each spot is than the
// rest: the paint still chooses the colour. A second sheet holds the bumps and how dull each spot is, for fast devices.
// Until the sheets arrive, and on the slowest devices, things keep their plain paint.

export type Skin = keyof typeof KINDS | 'none'
type Kind = {
  /** Which photograph, by its place in the sheet, and how wide one copy of it is in the scene. */
  at: number; wide: number
  /** How strongly the photograph colours the paint, and how deep its bumps are. */
  tint?: number; deep?: number
  /** Each thing takes its own piece of the photograph, turned to run along it, and has its own shade. */
  own?: boolean
  /** What time does to corners. */
  edge?: 'paint' | 'bare' | 'card' | 'wood' | 'stone'
  /** Open ground, which has to go on for ever without showing its repeat. */
  open?: boolean
  /** Spreads the shine: how far the photograph's dull and bright spots move it. */
  dull?: number
}
const KINDS = {
  grain: { at: 1, wide: 1.1, tint: 0.12, deep: 0.1, dull: 0.2 }, card: { at: 17, wide: 0.62, own: true, edge: 'card', tint: 0.8, deep: 0.5 },
  brick: { at: 2, wide: 0.72, deep: 1.1 }, oldbrick: { at: 3, wide: 1.15, deep: 1.2 }, slates: { at: 3, wide: 0.95, tint: 1.3, deep: 1.6 },
  wood: { at: 4, wide: 0.62, own: true, edge: 'wood', tint: 1.5, deep: 0.8 }, boards: { at: 5, wide: 0.86, tint: 0.9, deep: 0.7 }, bark: { at: 11, wide: 0.42, deep: 1.4 },
  steel: { at: 7, wide: 0.5, own: true, edge: 'bare', tint: 0.65, deep: 0.35, dull: 0.8 }, paint: { at: 8, wide: 0.95, own: true, edge: 'paint', dull: 0.7 },
  stone: { at: 0, wide: 1.3, tint: 0.5, deep: 0.9, edge: 'stone' }, concrete: { at: 1, wide: 1.2, tint: 1.2, deep: 0.8, edge: 'stone' }, cast: { at: 13, wide: 1.5, deep: 1 }, rock: { at: 12, wide: 0.8, own: true, tint: 1.3, deep: 1.5 },
  cloth: { at: 6, wide: 0.34, deep: 0.9 }, linen: { at: 19, wide: 0.4, tint: 1.4, deep: 1 }, straw: { at: 16, wide: 0.7, tint: 0.9, deep: 1.2 },
  asphalt: { at: 18, wide: 0.42, tint: 0.55, deep: 0.7, open: true }, earth: { at: 9, wide: 1.4, deep: 1, open: true }, ground: { at: 1, wide: 2.2, tint: 1.1, deep: 0.5, open: true }, fields: { at: 16, wide: 0.75, tint: 0.85, deep: 0.8, open: true },
  // The floor of a site, which has its lines and zones painted on it
  slabfloor: { at: 1, wide: 1.9, tint: 0.9, deep: 0.6, open: true, dull: 0.5 }, plate: { at: 7, wide: 1.4, tint: 0.8, deep: 0.5, dull: 0.6 }, boardfloor: { at: 14, wide: 1.5, tint: 1.2, deep: 0.8, dull: 0.5 }, vinyl: { at: 1, wide: 2.6, tint: 0.28, deep: 0.12, open: true, dull: 0.2 },
  paving: { at: 15, wide: 1.25, tint: 1.4, deep: 1.3 }, yard: { at: 9, wide: 1.1, tint: 0.9, deep: 1, open: true }, debris: { at: 12, wide: 1.2, tint: 0.9, deep: 1.1, open: true }, lawn: { at: 16, wide: 0.6, tint: 0.8, deep: 0.8, open: true },
} satisfies Record<string, Kind>
const LAYERS = 20, COLS = 4

/** What each paint in PAINT is made of. Anything that glows or can be seen through is left alone. */
export function skinOf(k: string): Skin {
  if (/^(card|tape)/.test(k)) return 'card'
  if (k === 'brickB') return 'oldbrick'
  if (/^brick/.test(k)) return 'brick'
  if (/^(fence|barn)/.test(k)) return 'boards'
  if (k === 'trunk') return 'bark'
  if (/^wood/.test(k)) return 'wood'
  if (/^(steel|deck|rail$|pipe|tank)/.test(k)) return 'steel'
  if (/^(c\d$|hull|crane|warn|edge|stripe|tub|beam)/.test(k)) return 'paint'
  if (/^rub/.test(k)) return 'rock'
  if (k === 'roof') return 'slates'
  if (k === 'soil') return 'earth'
  if (k === 'wall') return 'cast'
  if (/^(slab|cap|coping)/.test(k)) return 'concrete'
  if (/^(tar|render|pot)/.test(k)) return 'stone'
  if (/^hay/.test(k)) return 'straw'
  if (/^(sheet|curt|blanket)/.test(k)) return 'linen'
  if (/^(sofa|cushion)/.test(k)) return 'cloth'
  if (/^(lit|cool|pane|auto|sky|window|far|white|hedge|leaf|core)/.test(k)) return 'none'
  return 'grain'
}

// ---------- the sheets ----------
const blank = (v: number[]) => { const d = new Uint8Array(LAYERS * 4); for (let i = 0; i < LAYERS; i++) d.set(v, i * 4); const t = new T.DataArrayTexture(d, 1, 1, LAYERS); t.needsUpdate = true; return t }
const sheet = { col: { value: null as T.DataArrayTexture | null }, rel: { value: null as T.DataArrayTexture | null } }
const asked = new Map<string, Promise<void>>(), heard = new Set<() => void>()
/** Calls back when a sheet arrives, for scenes that only draw when something changes. Returns the way to stop. */
export const onSurface = (f: () => void) => { heard.add(f); return () => void heard.delete(f) }
/** True once every sheet that has been asked for is here. */
export const surfaced = () => pending === 0
let pending = 0
const BASE = (import.meta as unknown as { env?: { BASE_URL: string } }).env?.BASE_URL ?? ''
function fetchSheet(file: string, to: { value: T.DataArrayTexture | null }) {
  if (asked.has(file) || typeof document === 'undefined') return
  pending++
  asked.set(file, (async () => {
    const im = new Image()
    im.src = `${BASE}art/world/${file}.webp`
    await im.decode()
    const n = im.width / COLS, c = document.createElement('canvas'), d = new Uint8Array(n * n * 4 * LAYERS)
    c.width = c.height = n
    const g = c.getContext('2d', { willReadFrequently: true })!
    for (let i = 0; i < LAYERS; i++) {
      g.drawImage(im, (i % COLS) * n, Math.floor(i / COLS) * n, n, n, 0, 0, n, n)
      d.set(g.getImageData(0, 0, n, n).data, i * n * n * 4)
      // A little at a time, so that a game already running never stutters
      if (i % 3 === 2) await new Promise((r) => setTimeout(r))
    }
    const t = new T.DataArrayTexture(d, n, n, LAYERS)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.minFilter = T.LinearMipmapLinearFilter
    t.magFilter = T.LinearFilter
    t.generateMipmaps = true
    t.anisotropy = n > 300 ? 8 : 4
    t.needsUpdate = true
    to.value = t
  })().catch(() => undefined).then(() => { pending--; heard.forEach((f) => f()) }))
}

let noise: T.DataTexture | null = null
/** Three kinds of noise that repeat without a seam: soft clouds, fine speckle, and long streaks. */
export function noiseMap() {
  if (noise) return noise
  const N = 128, d = new Uint8Array(N * N * 4)
  let s = 7
  const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
  const grid = (n: number, m: number) => { const g = Array.from({ length: n * m }, rand); return (u: number, v: number) => { const x = u * n, y = v * m, i = Math.floor(x), j = Math.floor(y), f = x - i, e = y - j, a = f * f * (3 - 2 * f), b = e * e * (3 - 2 * e), at = (p: number, q: number) => g[(p % n) + (q % m) * n]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b } }
  const c = [grid(4, 4), grid(9, 9), grid(20, 20)], k = [grid(64, 3), grid(32, 5)]
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4
    d[i] = (c[0](u, v) * 0.5 + c[1](u, v) * 0.32 + c[2](u, v) * 0.18) * 255
    d[i + 1] = rand() * 255
    d[i + 2] = (k[0](u, v) * 0.6 + k[1](u, v) * 0.4) * 255
    d[i + 3] = 255
  }
  noise = new T.DataTexture(d, N, N)
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.minFilter = T.LinearMipmapLinearFilter
  noise.magFilter = T.LinearFilter
  noise.generateMipmaps = true
  noise.needsUpdate = true
  return noise
}

/** Adds the surface to a material whose mesh is already placed in the world. `fine` also takes the bumps and the shine. */
export function skin<M extends T.Material>(mat: M, what: Skin, fine: boolean): M {
  if (what === 'none') return mat
  const k: Kind = KINDS[what], f = (n: number) => n.toFixed(3), mixed = what === 'lawn'
  sheet.col.value ??= blank([128, 128, 128, 255])
  sheet.rel.value ??= blank([128, 128, 128, 255])
  fetchSheet(fine ? 'surface' : 'surface-s', sheet.col)
  if (fine) fetchSheet('relief', sheet.rel)
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { grit: { value: noiseMap() }, sCol: sheet.col, sRel: sheet.rel })
    s.vertexShader = `varying vec3 sP,sN; varying vec4 sE; varying vec2 sL; attribute vec4 rim; attribute vec2 lie;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n sP=(modelMatrix*vec4(transformed,1.)).xyz; sN=mat3(modelMatrix)*objectNormal; sE=rim; sL=lie;')
    s.fragmentShader = `varying vec3 sP,sN; varying vec4 sE; varying vec2 sL; uniform sampler2D grit; uniform sampler2DArray sCol,sRel; vec3 sR=vec3(.5); float sBare=0.; int sAt=${k.at};\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 sA=abs(sN); int sF=sA.y>max(sA.x,sA.z)?1:sA.x>sA.z?0:2; vec2 sU=sF==1?sP.xz:sF==0?sP.zy:sP.xy;
        vec3 sB=texture2D(grit,sU*.31).rgb;
        vec2 sV=sU;
        ${k.own ? `bool sW=sF==1?sL.x<.5:sF==0?sL.x>1.5:sL.x<.5; if(sW) sV=sV.yx; sV+=fract(sL.y*vec2(7.31,13.7))*9.;` : 'const bool sW=false;'}
        ${mixed ? `if(diffuseColor.g<=diffuseColor.r*1.02) { sAt=15; sV*=${f(KINDS.lawn.wide / 1.25)}; }` : ''}
        vec2 sT=vec2(sV.x,-sV.y)/${f(k.wide)};
        vec3 sC=texture(sCol,vec3(sT,sAt)).rgb;
        ${k.open ? `vec2 sT2=mat2(.8,.6,-.6,.8)*sT*.37+.31; float sM=smoothstep(.35,.65,texture2D(grit,sU*.11).r); sC=mix(sC,texture(sCol,vec3(sT2,sAt)).rgb,${mixed ? '(sAt==15?0.:1.)*' : ''}(.25+sM*.4));` : ''}
        sC=mix(vec3(1.),pow(sC*1.992,vec3(2.2)),${f(k.tint ?? 1)});
        float sD=.88+sB.r*.24;
        ${k.open ? 'sD*=.84+texture2D(grit,sU*.055).r*.32;' : ''}
        ${k.own ? 'sD*=.92+.16*fract(sL.y*31.7);' : ''}
        ${what === 'fields' ? FIELDS : ''}
        ${what === 'straw' ? 'sC=vec3(dot(sC,vec3(.3,.59,.11)));' : ''}
        diffuseColor.rgb*=max(sC,0.)*sD;
        ${k.edge ? `if(sE.z>0.){ float e=min(min(sE.x,sE.z-sE.x),min(sE.y,sE.w-sE.y)), g=texture2D(grit,sU*3.7).r, h=texture2D(grit,sU*11.).g; ${EDGE[k.edge]} }` : ''}
        ${what === 'cloth' || what === 'linen' || k.open ? '' : 'if(sA.y<.6) diffuseColor.rgb*=mix(vec3(.6,.58,.55),vec3(1.),smoothstep(-.02,.3,sP.y+(sB.r-.5)*.26));'}`)
      .replace('#include <roughnessmap_fragment>', fine ? `#include <roughnessmap_fragment>
        sR=texture(sRel,vec3(sT,sAt)).rgb; roughnessFactor=clamp(roughnessFactor+(sR.b-${f(DULL[k.at])})*${f(k.dull ?? 0.4)}+sBare*.12,.08,1.);` : '#include <roughnessmap_fragment>')
    if (fine) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 b=(sR.rg-.502)*${f((k.deep ?? 1) * 1.7)}; if(sW) b=b.yx; vec3 w=sF==1?vec3(b.x,0.,b.y):sF==0?vec3(0.,b.y,b.x):vec3(b,0.); normal=normalize(normal+mat3(viewMatrix)*w); }`)
  }
  mat.customProgramCacheKey = () => `skin-${what}${fine ? 'f' : ''}`
  return mat
}
/** The average dullness of each photograph, so that a surface keeps the shine its paint was given. */
const DULL = [0.91, 0.68, 0.98, 0.93, 0.73, 0.51, 0.63, 0.47, 0.38, 0.88, 0.81, 0.9, 0.52, 0.87, 0.44, 0.51, 0.87, 0.84, 0.8, 0.66]
/** What wear does near a corner. e is how far away the corner is, g soft noise and h fine speckle. */
const EDGE = {
  // Paint goes first where things are knocked: a pale line, then bare steel, with dirt lodged behind it
  paint: `float w=(1.-smoothstep(.002,.006+g*g*.022,e))*step(.045,min(sE.z,sE.w)), q=smoothstep(.62,.72,g+(h-.5)*.2)*(1.-smoothstep(.002,.009,e))*step(.07,min(sE.z,sE.w)); diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.22*(1.-smoothstep(.0,.09,e))*(.4+g)),diffuseColor.rgb*1.3+.03,w*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.17,.15)*(.6+h*.7),q); sBare=q;`,
  bare: 'float w=1.-smoothstep(.001,.005+g*g*.014,e); diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.16*(1.-smoothstep(.0,.07,e))),diffuseColor.rgb*1.45+.04,w*.6);',
  card: 'float w=1.-smoothstep(.001,.004+g*g*.03,e); diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.14*(1.-smoothstep(.0,.08,e))),diffuseColor.rgb*1.28+.03,w*.55*(.5+h));',
  wood: 'float w=1.-smoothstep(.001,.004+g*g*.02,e); diffuseColor.rgb*=1.-.3*(1.-smoothstep(.0,.03,e))*(1.-w)+w*.12;',
  stone: 'float w=1.-smoothstep(.002,.006+g*g*.03,e); diffuseColor.rgb*=1.+w*.16-.12*(1.-smoothstep(.0,.06,e))*(1.-w);',
}
/** Farmland: a patchwork of fields with hedges between them, once clear of where the robot works. */
const FIELDS = `float far=texture2D(grit,sU*.055).r;
   vec2 q=mat2(.86,.5,-.5,.86)*sU+vec2(far*.8); q.y/=4.6; float row=floor(q.y); q.x=q.x/(5.2+2.*fract(sin(row*7.3)*43.))+row*.37; vec2 id=vec2(floor(q.x),row),f=fract(q),w=fwidth(q);
   float each=fract(sin(dot(id,vec2(12.98,78.23)))*4375.5), e=min(min(f.x,1.-f.x)*5.2,min(f.y,1.-f.y)*4.6), on=smoothstep(8.,9.5,length(sU));
   vec3 crop=each<.18?vec3(1.62,1.34,.95):each<.36?vec3(.72,.86,.7):each<.6?vec3(1.12,1.2,.86):each<.8?vec3(.92,1.02,.8):vec3(1.3,1.32,1.);
   float lines=.96+.06*sin((each<.5?f.x*5.2:f.y*4.6)*9.)*(1.-clamp(max(w.x,w.y)*14.,0.,1.));
   diffuseColor.rgb*=mix(vec3(1.),crop*lines*mix(.34+far*.2,1.,smoothstep(.1,.2+max(w.x,w.y)*4.,e)),on);`

let leafMap: T.CanvasTexture | null = null
/** One spray of leaves, drawn pale so each clump can take its own green. */
function leaves() {
  if (leafMap) return leafMap
  const c = document.createElement('canvas'), g = c.getContext('2d')!
  c.width = c.height = 128
  let s = 11
  const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
  for (let i = 0; i < 44; i++) {
    const a = rand() * 6.283, r = Math.sqrt(rand()) * 46, l = 11 + rand() * 7, v = 150 + Math.floor(rand() * 105)
    g.save()
    g.translate(64 + Math.cos(a) * r, 64 + Math.sin(a) * r)
    g.rotate(a + (rand() - 0.5) * 1.6)
    g.fillStyle = `rgb(${v},${v},${v - 14})`
    g.beginPath()
    g.moveTo(-l, 0)
    g.quadraticCurveTo(0, -l * 0.62, l, 0)
    g.quadraticCurveTo(0, l * 0.62, -l, 0)
    g.fill()
    g.strokeStyle = `rgba(60,60,40,.35)`
    g.lineWidth = 1.4
    g.beginPath(); g.moveTo(-l, 0); g.lineTo(l * 0.8, 0); g.stroke()
    g.restore()
  }
  leafMap = new T.CanvasTexture(c)
  leafMap.colorSpace = T.SRGBColorSpace
  leafMap.anisotropy = 4
  // The real spray takes over when it arrives
  if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
    const im = new Image(), t = leafMap
    im.src = `${BASE}art/world/leaves.webp`
    pending++
    im.decode().then(() => { t.dispose(); t.image = im as unknown as HTMLCanvasElement; t.needsUpdate = true }).catch(() => undefined).then(() => { pending--; heard.forEach((f) => f()) })
  }
  return leafMap
}

/** Clumps of leaves: position, size, which way is out, and a green. */
export type Leaf = { x: number; y: number; z: number; r: number; nx: number; ny: number; nz: number; c: string; sway: number }
/** Every leaf clump on a site in one draw call. Light falls on a clump as it would on the whole crown, so trees look round. */
export function crown(list: Leaf[], shadow: boolean): { mesh: T.Mesh; tick: (t: number) => void } {
  const n = list.length * 2, pos = new Float32Array(n * 12), nor = new Float32Array(n * 12), uv = new Float32Array(n * 8), col = new Float32Array(n * 12), sway = new Float32Array(n * 4), idx: number[] = []
  const q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), c = new T.Color(), corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  let s = 5, k = 0
  const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
  for (const l of list) for (let i = 0; i < 2; i++) {
    q.setFromEuler(e.set((rand() - 0.5) * 1.7, rand() * 6.283, i * 1.57 + rand()))
    c.set(l.c).multiplyScalar(0.82 + rand() * 0.4)
    corner.forEach(([a, b], j) => {
      v.set(a * l.r, b * l.r, 0).applyQuaternion(q)
      const p = k * 12 + j * 3
      pos.set([l.x + v.x, Math.max(0.01, l.y + v.y), l.z + v.z], p)
      nor.set([l.nx + v.x * 0.8, l.ny + 0.25, l.nz + v.z * 0.8], p)
      col.set([c.r, c.g, c.b], p)
      uv.set([(a + 1) / 2, (b + 1) / 2], k * 8 + j * 2)
      sway[k * 4 + j] = l.sway
    })
    idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3)
    k++
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.BufferAttribute(nor, 3))
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  g.setAttribute('color', new T.BufferAttribute(col, 3))
  g.setAttribute('sway', new T.BufferAttribute(sway, 1))
  g.setIndex(idx)
  const u = { value: 0 }
  const m = new T.MeshLambertMaterial({ map: leaves(), vertexColors: true, alphaTest: 0.45, side: T.DoubleSide })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.wind = u
    sh.vertexShader = `uniform float wind; attribute float sway;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.x+=sin(wind*1.3+position.x*2.1+position.z*1.3)*sway; transformed.z+=cos(wind*1.1+position.x*1.7)*sway*.6;')
    // Both sides of a leaf are lit as part of the crown, not as a flat card
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; float faceDirection=1.;')
  }
  const mesh = new T.Mesh(g, m)
  mesh.castShadow = shadow
  mesh.receiveShadow = true
  return { mesh, tick: (t) => void (u.value = t) }
}

/** Shared by every material in one place: where the robot is, how wide a hole to cut, and whether to cut at all. */
export type Cutaway = { cutTo: { value: T.Vector3 }; cutR: { value: number } }
export const cutaway = (): Cutaway => ({ cutTo: { value: new T.Vector3() }, cutR: { value: 0 } })
/**
 * Lets the camera look through whatever stands between it and the robot. Points close to that line are left out in a
 * fine pattern, more of them nearer the middle, so a wall seems to thin and not to vanish.
 */
export function seeThrough<M extends T.Material>(mat: M, u: Cutaway): M {
  const raw = mat.onBeforeCompile, old = raw.bind(mat), tag = Object.hasOwn(mat, 'customProgramCacheKey') ? mat.customProgramCacheKey() : raw.toString()
  mat.onBeforeCompile = (s, r) => {
    old(s, r)
    Object.assign(s.uniforms, u)
    s.vertexShader = `varying vec3 cP;\n${s.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 cW=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        cW=instanceMatrix*cW;
      #endif
      cP=(modelMatrix*cW).xyz; }`)
    s.fragmentShader = `varying vec3 cP; uniform vec3 cutTo; uniform float cutR;\n${s.fragmentShader}`.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if(cutR>0.){ vec3 cA=cutTo-cameraPosition, cB=cP-cameraPosition; float cL=length(cA); vec3 cD=cA/cL; float cT=dot(cB,cD);
        if(cT<cL-.42){ float cK=1.-smoothstep(.45,1.,length(cB-cD*cT)/(cutR*mix(.7,1.,clamp(cT/cL,0.,1.))));
          if(cK>fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*.96+.03) discard; } }`)
  }
  mat.customProgramCacheKey = () => `${tag}|cut`
  return mat
}

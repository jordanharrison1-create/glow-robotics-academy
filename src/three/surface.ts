import * as T from 'three'

// What makes a painted box read as cardboard, brick, steel or concrete: grain, mortar, brushing, wear near the
// ground and a slightly uneven shine. It is worked out from where a point is in the room, so nothing needs its own
// texture file, and one small picture of noise (made here) serves every material.

export type Skin = 'grain' | 'card' | 'brick' | 'wood' | 'steel' | 'paint' | 'stone' | 'cloth' | 'ground' | 'fields' | 'none'
const KIND: Record<Exclude<Skin, 'none'>, number> = { grain: 0, card: 1, brick: 2, wood: 3, steel: 4, paint: 5, stone: 6, cloth: 7, ground: 8, fields: 9 }
/** What each paint in PAINT is made of. Anything that glows or can be seen through is left alone. */
export function skinOf(k: string): Skin {
  if (/^(card|tape)/.test(k)) return 'card'
  if (/^brick/.test(k)) return 'brick'
  if (/^(wood|fence|trunk|barn)/.test(k)) return 'wood'
  if (/^(steel|deck|rail$|pipe|tank|beam)/.test(k)) return 'steel'
  if (/^(c\d$|hull|crane|warn|edge|stripe|tub)/.test(k)) return 'paint'
  if (/^(wall|cap|rub|slab|coping|tar|slab2|render|roof|pot|soil)/.test(k)) return 'stone'
  if (/^(sofa|curt|cushion|blanket|sheet|hay)/.test(k)) return 'cloth'
  if (/^(lit|cool|pane|auto|sky|window|far|white|hedge|leaf|core)/.test(k)) return 'none'
  return 'grain'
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

/** Adds the surface to a material whose mesh is already placed in the world. `fine` also bends the light over the bumps. */
export function skin<M extends T.Material>(mat: M, what: Skin, fine: boolean): M {
  if (what === 'none') return mat
  const n = KIND[what]
  mat.onBeforeCompile = (s) => {
    s.uniforms.grit = { value: noiseMap() }
    s.vertexShader = `varying vec3 sP; varying vec3 sN;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n sP=(modelMatrix*vec4(transformed,1.)).xyz; sN=mat3(modelMatrix)*objectNormal;')
    s.fragmentShader = `varying vec3 sP; varying vec3 sN; uniform sampler2D grit; float sH=.5;\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 sA=abs(sN); vec2 sU=sA.y>.7?sP.xz:sA.x>sA.z?sP.zy:sP.xy;
        ${n >= 8 ? 'vec3 sF=texture2D(grit,sU*1.7).rgb;' : 'vec3 sB=texture2D(grit,sU*.31).rgb, sF=texture2D(grit,sU*2.3).rgb;'}
        float sT=1.;
        ${SHADE[n]}
        ${n > 6 ? '' : 'if(sA.y<.6) sT*=mix(.7,1.,smoothstep(0.,.34,sP.y+sB.r*.12-.06));'}
        diffuseColor.rgb*=sT;`)
      .replace('#include <roughnessmap_fragment>', n >= 8 ? '#include <roughnessmap_fragment>' : `#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+(sB.r-.5)*${n === 4 || n === 5 ? '.55' : '.3'},.08,1.);`)
    if (fine) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 a=dFdx(-vViewPosition), b=dFdy(-vViewPosition), r1=cross(b,normal), r2=cross(normal,a); float t=dot(a,r1); vec3 g=sign(t)*(dFdx(sH)*r1+dFdy(sH)*r2);
          normal=normalize(abs(t)*normal-g*${BUMP[n]}); }`)
  }
  mat.customProgramCacheKey = () => `skin${n}${fine ? 'f' : ''}`
  return mat
}
/** How each surface changes the colour (sT) and how high it stands (sH). sB is broad noise, sF fine: r clouds, g speckle, b streaks. */
const SHADE = [
  'sT=.9+sB.r*.2+(sF.g-.5)*.05; sH=sF.r;',
  // Cardboard: faint ridges, softer in patches
  'sT=.86+sB.r*.24+(sF.b-.5)*.035+(sF.g-.5)*.05; sH=sF.b*.4;',
  // Brick in courses, each a slightly different fired colour
  `vec2 q=sU/vec2(.2,.068); float row=floor(q.y); q.x+=mod(row,2.)*.5; vec2 id=vec2(floor(q.x),row), f=fract(q);
   vec2 w=fwidth(q); float m=smoothstep(0.,.05+w.x,min(f.x,1.-f.x))*smoothstep(0.,.14+w.y,min(f.y,1.-f.y));
   float each=fract(sin(dot(id,vec2(12.98,78.23)))*4375.5); m=mix(m,.86,clamp(w.y*1.4-.35,0.,1.));
   sT=mix(1.5,.78+each*.36+(sF.r-.5)*.3,m); sH=m*.9+sF.r*.1;`,
  // Timber: long grain, up the face
  'float g=texture2D(grit,vec2(sU.x*2.6,sU.y*.34)).b; sT=.76+g*.36+sB.r*.12; sH=g;',
  // Metal: brushed, with dull patches
  'float g=texture2D(grit,vec2(sU.x*.5,sU.y*3.2)).b; sT=.88+sB.r*.16+(g-.5)*.1; sH=.5;',
  // Painted steel: rain marks that run down, and chips low on the side
  `float g=texture2D(grit,vec2(sU.x*5.3,sU.y*.12)).b, chip=smoothstep(.74,.79,texture2D(grit,sU*4.1).r+(.14-min(sP.y,.3))*.32)*step(sA.y,.6)*smoothstep(.12,.3,sF.g);
   sT=.88+sB.r*.15+(sA.y<.6?(smoothstep(.55,.9,g)*-.11):(sF.r-.5)*.08); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.075,.04),chip*.75); sH=1.-chip;`,
  // Concrete, plaster and rock
  'sT=.8+sB.r*.3+(sF.r-.5)*.22+(sF.g-.5)*.09; sH=sF.r*.7+sF.g*.3;',
  'sT=.86+sB.r*.18+(sF.g-.5)*.12; sH=sF.g;',
  // Open ground: drifts of lighter and darker over metres, with fine grit close up
  'float far=texture2D(grit,sU*.055).r; sT=.8+far*.36+(sF.g-.5)*.1; sH=.5;',
  // Farmland: a patchwork of fields with hedges between them, once clear of where the robot works
  `float far=texture2D(grit,sU*.055).r; sT=.8+far*.36+(sF.g-.5)*.1; sH=.5;
   vec2 q=mat2(.86,.5,-.5,.86)*sU+vec2(far*.8); q.y/=4.6; float row=floor(q.y); q.x=q.x/(5.2+2.*fract(sin(row*7.3)*43.))+row*.37; vec2 id=vec2(floor(q.x),row),f=fract(q),w=fwidth(q);
   float each=fract(sin(dot(id,vec2(12.98,78.23)))*4375.5), e=min(min(f.x,1.-f.x)*5.2,min(f.y,1.-f.y)*4.6), on=smoothstep(8.,9.5,length(sU));
   vec3 crop=each<.18?vec3(1.62,1.34,.95):each<.36?vec3(.72,.86,.7):each<.6?vec3(1.12,1.2,.86):each<.8?vec3(.92,1.02,.8):vec3(1.3,1.32,1.);
   float lines=.96+.06*sin((each<.5?f.x*5.2:f.y*4.6)*9.)*(1.-clamp(max(w.x,w.y)*14.,0.,1.));
   diffuseColor.rgb*=mix(vec3(1.),crop*lines*mix(.34+far*.2,1.,smoothstep(.1,.2+max(w.x,w.y)*4.,e)),on);`,
]
const BUMP = ['.003', '.0025', '.006', '.004', '.0', '.0012', '.008', '.003', '.0', '.0']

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

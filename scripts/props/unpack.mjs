// Opens packed .glb models (meshopt) with three's own decoder and writes plain numbers and pictures for kit.py.
//   node scripts/props/unpack.mjs <out folder> <file.glb>...
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { basename } from 'node:path'
import { MeshoptDecoder as M } from 'three/addons/libs/meshopt_decoder.module.js'
await M.ready
const [out, ...files] = process.argv.slice(2), T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }
const mul = (a, b) => { const o = Array(16).fill(0); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o }
const local = (n) => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [a, b, c] = n.scale ?? [1, 1, 1], t = n.translation ?? [0, 0, 0]; return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...t, 1] }
for (const f of files) {
  const d = readFileSync(f), n = d.readUInt32LE(12), j = JSON.parse(d.subarray(20, 20 + n)), bin = d.subarray(28 + n), name = basename(f, '.glb'), dir = `${out}/${name}`, cache = new Map()
  mkdirSync(dir, { recursive: true })
  const view = (i) => {
    if (cache.has(i)) return cache.get(i)
    const v = j.bufferViews[i], e = v.extensions?.EXT_meshopt_compression
    let r
    if (e) { r = new Uint8Array(e.count * e.byteStride); M.decodeGltfBuffer(r, e.count, e.byteStride, bin.subarray(e.byteOffset ?? 0, (e.byteOffset ?? 0) + e.byteLength), e.mode, e.filter) } else r = bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)
    cache.set(i, r)
    return r
  }
  const acc = (i) => { const a = j.accessors[i], v = view(a.bufferView), C = T[a.componentType], k = N[a.type], st = j.bufferViews[a.bufferView].extensions?.EXT_meshopt_compression?.byteStride ?? j.bufferViews[a.bufferView].byteStride ?? k * C.BYTES_PER_ELEMENT, o = [], max = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] : 1, dv = new DataView(v.buffer, v.byteOffset, v.byteLength), g = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType]; for (let q = 0; q < a.count; q++) for (let c = 0; c < k; c++) o.push(dv[g]((a.byteOffset ?? 0) + q * st + c * C.BYTES_PER_ELEMENT, true) / max); return o }
  const parts = []
  const walk = (i, m) => { const nd = j.nodes[i], w = mul(m, local(nd)); if (nd.mesh != null) for (const p of j.meshes[nd.mesh].primitives) { const x = j.materials?.[p.material] ?? {}, uvt = x.pbrMetallicRoughness?.baseColorTexture?.extensions?.KHR_texture_transform; parts.push({ m: w, p: acc(p.attributes.POSITION), n: acc(p.attributes.NORMAL), u: acc(p.attributes.TEXCOORD_0), i: acc(p.indices), mat: x, uvt }) } for (const c of nd.children ?? []) walk(c, w) }
  for (const r of j.scenes[j.scene ?? 0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
  const src = (t) => t && (j.textures[t.index].extensions?.EXT_texture_webp?.source ?? j.textures[t.index].source)
  j.images?.forEach((im, i) => writeFileSync(`${dir}/${i}.webp`, view(im.bufferView)))
  writeFileSync(`${dir}/mesh.json`, JSON.stringify(parts.map((p) => ({ ...p, mat: { name: p.mat.name, alpha: p.mat.alphaMode, col: src(p.mat.pbrMetallicRoughness?.baseColorTexture), orm: src(p.mat.pbrMetallicRoughness?.metallicRoughnessTexture), factor: p.mat.pbrMetallicRoughness?.baseColorFactor, metal: p.mat.pbrMetallicRoughness?.metallicFactor, rough: p.mat.pbrMetallicRoughness?.roughnessFactor } }))))
  const P = parts.flatMap((p) => { const o = []; for (let q = 0; q < p.p.length; q += 3) o.push([0, 1, 2].map((r) => p.m[r] * p.p[q] + p.m[4 + r] * p.p[q + 1] + p.m[8 + r] * p.p[q + 2] + p.m[12 + r])); return o }), mm = [0, 1, 2].map((r) => [Math.min(...P.map((v) => v[r])), Math.max(...P.map((v) => v[r]))].map((v) => v.toFixed(2)))
  console.log(name, parts.length, mm.join(' | '), parts.map((p) => `${p.mat.name}:${p.mat.alphaMode ?? ''}:${Math.min(...p.u).toFixed(2)}..${Math.max(...p.u).toFixed(2)}${p.uvt ? ' UVT' : ''}`).join(' '))
}

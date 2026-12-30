const env = (import.meta as unknown as { env?: { BASE_URL: string; MODE: string } }).env
const BASE = env?.BASE_URL ?? ''

/** Fetch a packed shape. The preview's host hands raw binary files only to some visitors, so there the same bytes come as text (scripts/preview-packs.ts). */
export async function pack(path: string): Promise<ArrayBuffer> {
  const text = env?.MODE === 'preview'
  const r = await fetch(`${BASE}art/world/${path}.${text ? 'json' : 'bin'}`)
  if (!r.ok) throw new Error(String(r.status))
  if (!text) return r.arrayBuffer()
  const s = atob(await r.json() as string), out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out.buffer
}

// Keeps the course working when the Wi-Fi drops. scripts/precache.ts fills in the lists at build time.
// The code is saved first. Pictures for the next two lessons follow one at a time, a while later, and at a
// different moment on each device, so that thirty tablets in one room don't all fetch them together.
// The rest are saved as they are seen, or all at once from Settings.
// Pages come from the network first, so updates arrive. Everything else comes from the device first.
const VERSION = 'dev'
const CORE = {}
const REST = {}
const CACHE = `glow-${VERSION}`
const LIST = '/__saved' // which edition of each file is in a cache

/** Saves one file, taking it from an earlier version's cache if it has not changed. */
async function keep(c, path, print) {
  if (await c.match(path)) return
  for (const k of await caches.keys()) {
    if (!k.startsWith('glow-') || k === CACHE) continue
    const old = await caches.open(k), list = await old.match(LIST), had = list && (await list.json())[path] === print && (await old.match(path))
    if (had) return c.put(path, had)
  }
  const r = await fetch(path, { cache: path.startsWith('/assets/') ? 'default' : 'no-cache' })
  if (r.ok) await c.put(path, r)
}
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE)
    await c.put(LIST, new Response(JSON.stringify({ ...CORE, ...REST })))
    // One failed file must not stop the course being saved.
    await Promise.all(Object.entries(CORE).map(([p, h]) => keep(c, p, h).catch(() => null)))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', (e) => {
  // The version before this one stays, in case a page that is still open needs its files.
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('glow-') && x !== CACHE).slice(0, -1).map((x) => caches.delete(x)))).then(() => self.clients.claim()))
})
let busy = false
self.addEventListener('message', (e) => {
  const want = e.data && e.data.save
  if (!want || busy) return
  busy = true
  const tell = (m) => e.source && e.source.postMessage(m)
  e.waitUntil((async () => {
    // A folder ends in / and means the files in it, not in the folders below.
    const inIt = (p) => want === 'all' || p.startsWith('/assets/') || want.some((w) => (w.endsWith('/') ? p.startsWith(w) && !p.slice(w.length).includes('/') : p === w))
    const c = await caches.open(CACHE), list = Object.entries(REST).filter(([p]) => inIt(p))
    let missed = 0, n = 0
    for (const [p, h] of list) { await keep(c, p, h).catch(() => missed++); if (++n % 10 === 0) tell({ saved: n, of: list.length, missed }); if (missed > 3) break }
    tell({ saved: n - missed, of: list.length, missed, end: true })
    busy = false
  })())
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/') || url.pathname.endsWith('.mp4')) return
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => { if (r.ok && url.pathname === '/') { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put('/', copy))) } return r }).catch(() => caches.open(CACHE).then((c) => c.match('/')).then((r) => r || caches.match('/'))))
    return
  }
  // This version's copy first. An older one is only for a page that was opened before an update.
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(c.put(e.request, copy)) }
    return r
  }).catch((x) => caches.match(e.request).then((old) => { if (old) return old; throw x })))))
})

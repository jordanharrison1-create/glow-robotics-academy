// Keeps the course working when the Wi-Fi drops. scripts/precache.ts fills in the list at build time.
// Pages come from the network first, so updates arrive. Everything else comes from the device first.
const VERSION = 'dev'
const FILES = []
const CACHE = `glow-${VERSION}`
self.addEventListener('install', (e) => {
  // One failed picture must not stop the course being saved.
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(FILES.map((f) => c.add(f).catch(() => null)))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  // The version before this one stays, in case a page that is still open needs its files.
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('glow-') && x !== CACHE).slice(0, -1).map((x) => caches.delete(x)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/auth/')) return
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('/', copy)) } return r }).catch(() => caches.match('/')))
    return
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)) }
    return r
  })))
})

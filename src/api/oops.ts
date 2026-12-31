// Tells us a page stopped working: which page, and what the browser said. Never who, and never what they wrote.
const seen = new Set<string>()
export function oops(e: unknown) {
  if (!import.meta.env.PROD || import.meta.env.MODE === 'preview') return
  const message = (e instanceof Error ? `${e.name}: ${e.message}` : String(e)).slice(0, 300)
  const at = e instanceof Error ? /assets\/([\w.-]+:\d+:\d+)/.exec(e.stack ?? '')?.[1] ?? '' : ''
  // Only the page's name, since codes and ids can follow it in the address
  const place = location.hash.slice(1).split('-')[0].replace(/[^a-z0-9]/gi, '').slice(0, 20)
  if (!message || seen.has(message) || seen.size > 4) return
  seen.add(message)
  void fetch('/api/oops', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ place, message: `${message}${at && ` at ${at}`}` }), keepalive: true }).catch(() => null)
}
export function watchCrashes() {
  addEventListener('error', (e) => { if (e.error) oops(e.error) })
  addEventListener('unhandledrejection', (e) => { if (e.reason instanceof Error && !/fetch|network|load failed|abort/i.test(`${e.reason.name} ${e.reason.message}`)) oops(e.reason) })
}

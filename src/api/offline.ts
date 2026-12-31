import { MODULES } from '../../content/modules.ts'
import { moduleDone } from '../../content/game.ts'
import { progress } from '../store.ts'

// What a device keeps for a day with no Wi-Fi. The code is always there. Pictures for the next two lessons follow
// by themselves, and the rest only when somebody asks, because a school's connection and a phone's data both cost.
const post = (m: unknown) => navigator.serviceWorker.ready.then((r) => r.active?.postMessage(m))
export const nextArt = (p = progress.get()) => { const next = MODULES.filter((m) => !moduleDone(p, m.id)).slice(0, 2).map((m) => `/art/${m.id}.webp`); return [...next, '/art/s/', '/art/skin/', '/art/world/', '/art/stop.webp', '/art/debug.webp'] }
export const saveNext = () => post({ save: nextArt() })
/** Everything. Calls back with how many files are done. */
export function saveAll(on: (done: number, of: number, missed: number) => void) {
  const f = (e: MessageEvent) => { if (e.data?.saved === undefined) return; on(e.data.saved, e.data.of, e.data.missed); if (e.data.end) navigator.serviceWorker.removeEventListener('message', f) }
  navigator.serviceWorker.addEventListener('message', f)
  void post({ save: 'all' })
}
export const canSave = () => 'serviceWorker' in navigator && !!navigator.serviceWorker.controller

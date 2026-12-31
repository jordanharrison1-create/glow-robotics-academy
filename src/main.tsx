import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { oops, watchCrashes } from './api/oops.ts'
import { saveNext } from './api/offline.ts'
import { startBackend } from './api/sync.ts'
import { startMotion, watchTextSize } from './ui/motion.ts'
import './styles.css'

/** If one screen breaks, the student gets a way back instead of a blank page. Their work is already saved. */
class Guard extends Component<{ children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  componentDidCatch(e: unknown) { oops(e) }
  render() {
    return this.state.bad ? <main className="wrap narrow intro" style={{ minHeight: '80dvh' }}><h1>That screen stopped working</h1><p>Your work is saved. Reload to carry on.</p><button className="btn main" onClick={() => location.reload()}>Reload</button></main> : this.props.children
  }
}
createRoot(document.getElementById('root')!).render(<StrictMode><Guard><App /></Guard></StrictMode>)
watchCrashes()
// A picture that has not arrived (no signal, and not saved yet) shows a plain robot outline, not a broken mark.
const OUTLINE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90" fill="none" stroke="#8b9199" stroke-width="2.5"><path d="M34 34h52l8 14v16H26V48zM46 34l4-10h20l4 10M60 24V12"/><circle cx="38" cy="68" r="9"/><circle cx="82" cy="68" r="9"/><circle cx="60" cy="10" r="2.5"/></svg>')}`
addEventListener('error', (e) => { const i = e.target; if (i instanceof HTMLImageElement && !i.src.startsWith('data:')) { i.removeAttribute('srcset'); i.src = OUTLINE; i.style.objectFit = 'contain' } }, true)
startMotion()
watchTextSize()
void startBackend()
if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.MODE !== 'preview') addEventListener('load', () => {
  void navigator.serviceWorker.register('/sw.js').catch(() => null)
  // The code is saved for offline use straight away. The next lessons' pictures wait for a random moment, so a class does not fetch them all together.
  if (!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) setTimeout(() => void saveNext(), (20 + Math.random() * 100) * 1000)
})

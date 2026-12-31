import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { oops, watchCrashes } from './api/oops.ts'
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
startMotion()
watchTextSize()
void startBackend()
if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.MODE !== 'preview') addEventListener('load', () => {
  void navigator.serviceWorker.register('/sw.js').catch(() => null)
  // The code is saved for offline use straight away. The pictures wait for a random moment, so a class does not fetch them all together.
  if (!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) setTimeout(() => void navigator.serviceWorker.ready.then((r) => r.active?.postMessage('save the rest')), (20 + Math.random() * 100) * 1000)
})

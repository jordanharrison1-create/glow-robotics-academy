import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useBackend } from '../api/client.ts'
import { heldAll } from '../api/held.ts'
import { answerAsk, itsMe, signOut } from '../api/sync.ts'

// Questions that keep one student's work away from another's on a shared tablet.

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const about = (a: { steps: number; writing: number }) => [a.steps && count(a.steps, 'finished step'), a.writing && count(a.writing, 'piece') + ' of writing'].filter(Boolean).join(' and ') || 'some practice runs'

/** Covers the whole page, so nothing of the last student's is in view until we know who this is. */
function Cover({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const page = document.querySelectorAll<HTMLElement>('#main, .top, .tabbar, .foot')
    page.forEach((e) => { e.inert = true })
    ref.current?.focus()
    return () => page.forEach((e) => { e.inert = false })
  }, [title])
  return <div className="ask-cover" role="dialog" aria-modal="true" aria-label={title} ref={ref} tabIndex={-1}><div className="stack"><h1>{title}</h1>{children}</div></div>
}
export function Asks() {
  const a = useBackend((b) => b.ask), [err, setErr] = useState('')
  useEffect(() => setErr(''), [a])
  if (!a) return null
  if (a.kind === 'who') return (
    <Cover title={`Are you ${a.name}?`}>
      <p>This device was left signed in.</p>
      <div className="row"><button className="btn main" onClick={itsMe}>Yes, that's me</button><button className="btn line" onClick={() => void signOut('join').catch((e: Error) => setErr(e.message))}>No, I'm someone else</button></div>
      {err && <p role="alert">{err}</p>}
    </Cover>
  )
  return (
    <Cover title={a.kind === 'held' ? 'Is this yours too?' : 'Is this work yours?'}>
      {a.kind === 'held' ? <p>This device kept some unsaved work for {a.name} in {a.cls}: {about(a)}. If that was you, it can go into your record.</p> : <p>Someone used this device before you signed in and left {about(a)}. If it was you, it can go into your record. If not, leave it out: your teacher would see it as yours.</p>}
      <div className="row"><button className="btn main" onClick={() => answerAsk(true)}>Yes, add it to mine</button><button className="btn line" onClick={() => answerAsk(false)}>No, leave it out</button></div>
    </Cover>
  )
}
/** On the pages where people sign in: whose work is waiting on this device. */
export function Waiting() {
  const me = useBackend((b) => b.me), ask = useBackend((b) => b.ask), list = heldAll()
  void ask
  if (me?.user || !list.length) return me && !me.user && me.closed ? <p className="note warn">{me.closed}</p> : null
  return <div className="note warn held-note" role="status">{list.map((x) => <p key={x.id}><b>{x.name}</b>{x.cls && ` in ${x.cls}`}, your sign-in ended before your last work was saved. It is still on this device. <a href={x.code ? `#join-${x.code}` : '#join'}>Sign in again to save it</a>.</p>)}</div>
}

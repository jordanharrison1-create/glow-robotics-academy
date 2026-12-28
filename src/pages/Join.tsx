import { useState } from 'react'
import { student, useBackend } from '../api/client.ts'
import { joinClass } from '../api/sync.ts'
import { go } from '../nav.ts'
import { asset } from '../ui/ui.tsx'

export function Join({ code: start }: { code: string }) {
  const b = useBackend((x) => x)
  const me = student(b)
  const [code, setCode] = useState(start.toUpperCase()), [name, setName] = useState(''), [back, setBack] = useState(''), [again, setAgain] = useState(false)
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  if (me) return <div className="flood c-teal join"><div className="wrap narrow intro"><img src={asset('art/team.webp')} alt="" className="end-art" /><h1>You're in {me.class.name}</h1><p>Signed in as {me.user!.name}. Your comeback code is <b className="mono">{me.comeback}</b>. Write it down: it brings your work back on any other device.</p><a className="btn main" href="#home">Go to missions</a></div></div>
  if (b.status === 'demo') return <div className="flood c-teal join"><div className="wrap narrow intro"><img src={asset('art/team.webp')} alt="" className="end-art" /><h1>Classes aren't switched on here</h1><p>This is a demo, so there are no classes to join. Everything else works, and your progress is saved on this device.</p><a className="btn main" href="#home">Go to missions</a></div></div>
  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try { await joinClass(code, name, again ? back : undefined); go('home') } catch (x) { setErr((x as Error).message) }
    setBusy(false)
  }
  return (
    <div className="flood c-teal join"><div className="wrap narrow" style={{ maxWidth: 480 }}>
      <img src={asset('art/team.webp')} alt="" className="end-art" />
      <h1>Join your class</h1>
      <form className="stack" style={{ marginTop: 20 }} onSubmit={send}>
        <label className="field">Class code<input className="mono" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" placeholder="GLOW-" required /></label>
        <label className="field">First name or nickname<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" maxLength={20} required /><small className="mute">Your class will see this. Don't use your surname.</small></label>
        {again ? <label className="field">Comeback code<input className="mono" value={back} onChange={(e) => setBack(e.target.value.toUpperCase())} autoComplete="off" required /><small className="mute">Your teacher can look it up for you.</small></label> : <button type="button" className="btn ghost" onClick={() => setAgain(true)}>I've joined before</button>}
        {err && <p className="note warn" role="alert">{err}</p>}
        <button className="btn main" disabled={busy}>{busy ? 'Joining' : 'Join'}</button>
      </form>
    </div></div>
  )
}

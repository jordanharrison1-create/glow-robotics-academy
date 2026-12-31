import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { api, student, teacher, useBackend } from '../api/client.ts'
import { devTeacher, familySignIn, joinClass, signOut } from '../api/sync.ts'
import { go } from '../nav.ts'
import { toast } from '../store.ts'
import { demoOn } from '../teacher/data.ts'
import { Icon } from '../ui/icons.tsx'
import { robotInfo } from '../../content/robots.ts'
import { asset, By, cx, Switch } from '../ui/ui.tsx'
import { DOORS, type Door } from '../ui/Doors.tsx'
import { Waiting } from '../ui/Asks.tsx'

// One page, three ways in. Students need a class code, teachers a school account, and parents the code on the
// slip from school. A link or a printed card can fill the boxes in: #join-GLOW-XXXXX, #join-GLOW-XXXXX-YYYYYY, #parent-HOME-XXXX-XXXX.

export function SignIn({ as, code = '' }: { as: Door; code?: string }) {
  const me = useBackend((b) => b.me?.user ?? null), b = useBackend((x) => x)
  const d = DOORS.find((x) => x.id === as)!
  const [bad] = useState(() => new URLSearchParams(location.search).get('signin_error'))
  useEffect(() => { if (bad) history.replaceState(null, '', `${location.pathname}${location.hash}`) }, [bad])
  const mine = me && (me.kind === 'family' ? 'parent' : me.kind)
  return (
    <div className="signin">
      <div className="si-art" aria-hidden="true"><img key={d.art} src={asset(`art/unit/${d.art}.webp`)} alt="" /><p className="si-tag"><i className="mono">{robotInfo(d.art).unit}</i>{robotInfo(d.art).name}</p><i className="corners" /></div>
      <div className="si-in">
        <nav className="si-tabs" aria-label="Who is signing in">{DOORS.map((x) => <a key={x.id} href={`#${x.hash}`} aria-current={x.id === as ? 'page' : undefined}>{x.name}</a>)}</nav>
        <h1>{d.title}</h1><p className="lead">{d.line}</p>
        {bad && <p className="note warn" role="alert">{bad}</p>}
        {as === 'student' && <Waiting />}
        {b.status === 'offline' && <p className="note warn">You are offline. Connect to the internet to sign in.</p>}
        {b.status === 'demo' && <p className="note">This is a preview with no accounts behind it. Try the page: nothing you type is saved or sent.</p>}
        {mine && !(mine === 'parent' && as === 'parent') ? <Already as={as} /> : as === 'student' ? <StudentDoor start={code} /> : as === 'teacher' ? <TeacherDoor /> : <ParentDoor start={code} again={mine === 'parent'} />}
        <div className="si-by"><By /></div>
      </div>
    </div>
  )
}

function Already({ as }: { as: Door }) {
  const s = useBackend(student), t = useBackend(teacher), [err, setErr] = useState('')
  const home = s ? 'home' : t ? 'teacher' : 'family'
  return (
    <div className="stack">
      {s ? <><p><b>You're in {s.class.name}</b>, signed in as {s.user!.name}.</p><div className="si-code"><small>Your comeback code</small><b className="mono">{s.comeback}</b><span>Write it down. It brings your work back on any other device.</span></div>{s.family && <div className="si-code"><small>For someone at home</small><b className="mono">{s.family}</b><span>A parent or guardian can use this to see your progress. They can't see your reflections, your code or how many tries you took.</span></div>}</>
        : t ? <p>This device is signed in as <b>{t.name}</b>.</p> : <p>This device is signed in for a parent or guardian.</p>}
      <div className="row"><a className="btn main" href={`#${home}`}>{s ? 'Go to missions' : t ? 'Go to your classes' : 'See the progress page'}</a><button className="btn" onClick={() => void signOut(DOORS.find((d) => d.id === as)!.hash).catch((e: Error) => setErr(e.message))}>Sign out</button></div>
      {err && <p className="note warn" role="alert">{err}</p>}
    </div>
  )
}

const bare = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^GLOW/, '')
function StudentDoor({ start }: { start: string }) {
  const [, c0 = start, b0 = ''] = /^(?:GLOW-?)?([A-Z0-9]{4,5})(?:-([A-Z0-9]{6}))?$/i.exec(start) ?? []
  const b = useBackend((x) => x), demo = b.status === 'demo'
  const [code, setCode] = useState(c0 && `GLOW-${bare(c0)}`), [name, setName] = useState(''), [back, setBack] = useState(b0.toUpperCase()), [again, setAgain] = useState(!!b0)
  const [cls, setCls] = useState<{ code: string; name: string; join: 'open' | 'cards' | 'closed' } | null>(null), [own, setOwn] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const want = bare(code), found = cls?.code === want ? cls : null
  // The class's name appears as soon as the code is right, so nobody joins the wrong one.
  useEffect(() => {
    if (want.length < 5 || cls?.code === want || b.status === 'checking' || b.status === 'offline') return
    let dead = false
    const t = setTimeout(() => {
      if (demo) return setCls({ code: want, name: 'Sample class', join: 'open' })
      api<{ name: string; join: 'open' | 'cards' | 'closed'; shared: boolean }>('/api/class', { body: { code: want } }).then((r) => { if (!dead) { setCls({ code: want, name: r.name, join: r.join }); setOwn(!r.shared); if (r.join !== 'open') setAgain(true); setErr('') } }, (e: Error) => { if (!dead) setErr(e.message) })
    }, 250)
    return () => { dead = true; clearTimeout(t) }
  }, [want, b.status]) // eslint-disable-line react-hooks/exhaustive-deps
  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (!found) return setErr(want.length < 5 ? 'A class code has five letters and numbers after GLOW.' : err || 'Checking that code')
    if (demo) { toast(`Hello${name ? `, ${name}` : ''}`, 'With real accounts you would now be in your class'); return go('home') }
    setBusy(true); setErr('')
    try { await joinClass(code, name, again ? back : undefined, own); go('home') } catch (x) { setErr((x as Error).message) }
    setBusy(false)
  }
  const sso = (p: 'google' | 'microsoft') => `/auth/${p}/start?as=student&code=${want}${own ? '&own=1' : ''}`
  const g = b.config?.google || demo, ms = b.config?.microsoft || demo
  return (
    <form className="stack" onSubmit={send} noValidate>
      <label className="field">Class code<input className="mono big-in" value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr('') }} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="GLOW-" maxLength={12} /></label>
      {found && <p className="si-found" role="status"><Icon id="check" size={18} />{found.name}</p>}
      {found && (
        <div className="si-next stack">
          {found.join === 'cards' && <p className="note">This class signs in with login cards. The code is on yours.</p>}
          {found.join === 'closed' && <p className="note">Joining is closed for new students. If you have joined before, use your comeback code.</p>}
          {again ? <label className="field">Comeback code<input className="mono big-in" value={back} onChange={(e) => setBack(e.target.value.toUpperCase())} autoComplete="off" spellCheck={false} maxLength={8} /><small>Six letters and numbers. It is on your login card, and your teacher can look it up.</small></label>
            : <label className="field">First name or nickname<input className="big-in" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" maxLength={22} autoFocus /><small>Your class will see this. Don't use your surname.</small></label>}
          {err && <p className="note warn" role="alert">{err}</p>}
          <Switch on={own} onChange={setOwn} label="This is my own device" line={own ? 'You stay signed in on it.' : 'Leave this off on a school tablet. It signs you out after class.'} />
          <button className="btn main" disabled={busy || (again ? back.length < 6 : !name.trim())}>{busy ? 'Joining' : 'Join'}</button>
          {found.join === 'open' && <button type="button" className="link" onClick={() => { setAgain(!again); setErr('') }}>{again ? 'New here? Use your first name' : 'Used another device before? Use your comeback code'}</button>}
          {(g || ms) && (!again || found.join === 'cards') && <div className="si-or"><span>or use your school account</span><div className="row">{g && <Sso p="google" href={sso('google')} demo={demo} to="home" />}{ms && <Sso p="microsoft" href={sso('microsoft')} demo={demo} to="home" />}</div><small>We never keep your email.</small></div>}
        </div>
      )}
      {!found && err && <p className="note warn" role="alert">{err}</p>}
      {!found && <p className="si-foot">No class? <a href="#home">Start the course without an account</a>. Your progress stays on this device.</p>}
    </form>
  )
}

function TeacherDoor() {
  const c = useBackend((b) => b.config), status = useBackend((b) => b.status), demo = status === 'demo', [remember, setRemember] = useState(false), q = remember ? '?remember=1' : ''
  const look = () => { demoOn.set(true); go('teacher') }
  return (
    <div className="stack">
      <div className="si-sso">
        {(c?.google || demo) && <Sso p="google" href={`/auth/google/start${q}`} demo={demo} to="teacher" wide />}
        {(c?.microsoft || demo) && <Sso p="microsoft" href={`/auth/microsoft/start${q}`} demo={demo} to="teacher" wide />}
        {c?.devLogin && <button className="btn" onClick={() => void devTeacher()}>Test sign-in (this computer only)</button>}
        {status === 'online' && c && !c.google && !c.microsoft && !c.devLogin && <p className="note warn">Sign-in has not been set up on this server yet.</p>}
      </div>
      <Switch on={remember} onChange={setRemember} label="Keep me signed in" line="Only on a device nobody else uses. Otherwise you are signed out at the end of the school day." />
      <button className="btn ghost" onClick={look}>Look around with a sample class</button>
      <ol className="si-steps"><li><b>Sign in</b><span>Use your school account. If your school has given us your name, you go straight in. If not, we check who you are first, usually once.</span></li><li><b>Make a class</b><span>Name it and choose your days. You get a dated plan that misses out the holidays.</span></li><li><b>Hand out the code</b><span>Put the poster on the board, or print a login card for each student.</span></li></ol>
    </div>
  )
}

function ParentDoor({ start, again }: { start: string; again: boolean }) {
  const demo = useBackend((b) => b.status === 'demo')
  const [code, setCode] = useState(start.toUpperCase()), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (demo) return go('family-sample')
    setBusy(true); setErr('')
    try { await familySignIn(code); go('family') } catch (x) { setErr((x as Error).message) }
    setBusy(false)
  }
  return (
    <form className="stack" onSubmit={send}>
      {again && <p>You are already signed in. <a href="#family">See the progress page</a>, or add another child here.</p>}
      <label className="field">Family code<input className="mono big-in" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="HOME-" maxLength={16} required /><small>It is on the slip from school. Your teenager can also find it under Settings.</small></label>
      {err && <p className="note warn" role="alert">{err}</p>}
      <button className="btn main" disabled={busy}>{busy ? 'Opening' : again ? 'Add' : 'Open'}</button>
      <ul className="ticks si-ticks">{['No account, email or password', 'Modules finished, rank and badges', 'A good question to ask for each one'].map((x) => <li key={x}><Icon id="check" size={18} />{x}</li>)}</ul>
      <p className="si-foot">No code yet? <a href="#family-sample">See a sample page</a></p>
    </form>
  )
}

function Sso({ p, href, demo, to, wide }: { p: 'google' | 'microsoft'; href: string; demo: boolean; to: string; wide?: boolean }) {
  const inner: ReactNode = <><Mark p={p} />{wide ? `Continue with ${p === 'google' ? 'Google' : 'Microsoft'}` : p === 'google' ? 'Google' : 'Microsoft'}</>
  return demo ? <button type="button" className={cx('btn sso', wide && 'wide')} onClick={() => { if (to === 'teacher') demoOn.set(true); go(to) }}>{inner}</button> : <a className={cx('btn sso', wide && 'wide')} href={href}>{inner}</a>
}
function Mark({ p }: { p: 'google' | 'microsoft' }) {
  if (p === 'microsoft') return <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true"><path fill="#f25022" d="M0 0h7.5v7.5H0z" /><path fill="#7fba00" d="M8.500 0H16v7.500H8.500z" /><path fill="#00a4ef" d="M0 8.500h7.500V16H0z" /><path fill="#ffb900" d="M8.500 8.500H16V16H8.500z" /></svg>
  return <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.500 0 6.600 1.200 9.100 3.600l6.800-6.800C35.800 2.400 30.300 0 24 0 14.600 0 6.600 5.400 2.600 13.300l7.900 6.100C12.400 13.700 17.700 9.500 24 9.500z" /><path fill="#4285F4" d="M46.100 24.500c0-1.600-.1-3.100-.4-4.500H24v9h12.400c-.5 2.900-2.200 5.300-4.600 6.900l7.400 5.700c4.300-4 6.900-9.900 6.900-17.100z" /><path fill="#FBBC05" d="M10.500 28.600c-.5-1.400-.8-3-.8-4.600s.3-3.200.8-4.600l-7.900-6.100C.9 16.600 0 20.200 0 24s.9 7.400 2.600 10.700l7.900-6.100z" /><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.400-5.700c-2.100 1.400-4.800 2.300-8.500 2.300-6.300 0-11.600-4.200-13.500-10l-7.900 6.100C6.600 42.600 14.600 48 24 48z" /></svg>
}

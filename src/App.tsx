import { Check } from './student/Check.tsx'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { JOBS } from '../content/jobs.ts'
import { LEVELS } from '../content/levels.ts'
import { PY_LEVELS } from '../content/pypath.ts'
import { moduleById } from '../content/modules.ts'
import { activeWeeks, rankOf, totalXp, XP } from '../content/game.ts'
import { family, student, teacher, useBackend } from './api/client.ts'
import { useHash } from './nav.ts'
import { Settings } from './Settings.tsx'
import { settings, useProgress } from './store.ts'
import { Missions } from './student/Missions.tsx'
import { Landing } from './pages/Landing.tsx'
import { Icon } from './ui/icons.tsx'
import { listenLive, liveNow } from './api/live.ts'
import { CountUp } from './ui/CountUp.tsx'
import { flyXp } from './ui/motion.ts'
import { By, cx, Logo, Shield, Toasts } from './ui/ui.tsx'
import { Asks } from './ui/Asks.tsx'

// The first download holds only the home pages. The editor, the 3D robot and the teacher side each
// load when someone opens them.
const ModulePage = lazy(() => import('./student/ModulePage.tsx').then((m) => ({ default: m.ModulePage })))
const Lab = lazy(() => import('./lab/Lab.tsx').then((m) => ({ default: m.Lab })))
const Jobs = lazy(() => import('./student/Jobs.tsx').then((m) => ({ default: m.Jobs })))
const Robots = lazy(() => import('./student/Robots.tsx').then((m) => ({ default: m.Robots })))
const Handbook = lazy(() => import('./student/Handbook.tsx').then((m) => ({ default: m.Handbook })))
const Experiments = lazy(() => import('./student/Experiments.tsx').then((m) => ({ default: m.Experiments })))
const ExtrasHome = lazy(() => import('./student/Extra.tsx').then((m) => ({ default: m.ExtrasHome })))
const ExtraPage = lazy(() => import('./student/Extra.tsx').then((m) => ({ default: m.ExtraPage })))
const RuleLab = lazy(() => import('./student/Extra.tsx').then((m) => ({ default: m.RuleLab })))
const Inquiry = lazy(() => import('./student/Inquiry.tsx').then((m) => ({ default: m.Inquiry })))
const PyPath = lazy(() => import('./student/PyPath.tsx').then((m) => ({ default: m.PyPath })))
const PyStepPage = lazy(() => import('./student/PyPath.tsx').then((m) => ({ default: m.PyStepPage })))
const Studio = lazy(() => import('./student/Studio.tsx').then((m) => ({ default: m.Studio })))
const Drive = lazy(() => import('./student/Drive.tsx').then((m) => ({ default: m.Drive })))
const DriveCode = lazy(() => import('./student/Drive.tsx').then((m) => ({ default: m.DriveCode })))
const RacePage = lazy(() => import('./student/RacePage.tsx').then((m) => ({ default: m.RacePage })))
const Sabotage = lazy(() => import('./student/Sabotage.tsx').then((m) => ({ default: m.Sabotage })))
const BugLab = lazy(() => import('./student/Sabotage.tsx').then((m) => ({ default: m.BugLab })))
const BuildPage = lazy(() => import('./student/Build.tsx').then((m) => ({ default: m.BuildPage })))
const Night = lazy(() => import('./student/Team.tsx').then((m) => ({ default: m.Night })))
const NightLab = lazy(() => import('./student/Team.tsx').then((m) => ({ default: m.NightLab })))
const Relay = lazy(() => import('./student/Team.tsx').then((m) => ({ default: m.Relay })))
const RelayLab = lazy(() => import('./student/Team.tsx').then((m) => ({ default: m.RelayLab })))
const Ground = lazy(() => import('./student/Ground.tsx').then((m) => ({ default: m.Ground })))
const GroundLab = lazy(() => import('./student/Ground.tsx').then((m) => ({ default: m.GroundLab })))
const GroundTest = lazy(() => import('./student/Ground.tsx').then((m) => ({ default: m.GroundTest })))
const ArenaHome = lazy(() => import('./student/Arena.tsx').then((m) => ({ default: m.ArenaHome })))
const ArenaPage = lazy(() => import('./student/Arena.tsx').then((m) => ({ default: m.ArenaPage })))
const DriveHome = lazy(() => import('./student/Drive.tsx').then((m) => ({ default: m.DriveHome })))
const Play = lazy(() => import('./student/Studio.tsx').then((m) => ({ default: m.PlayMission })))
const Daily = lazy(() => import('./student/Predict.tsx').then((m) => ({ default: m.Daily })))
const Case = lazy(() => import('./student/Case.tsx').then((m) => ({ default: m.CasePage })))
const DebugHome = lazy(() => import('./student/Case.tsx').then((m) => ({ default: m.DebugHome })))
const League = lazy(() => import('./student/League.tsx').then((m) => ({ default: m.League })))
const Matches = lazy(() => import('./student/Matches.tsx').then((m) => ({ default: m.Matches })))
const MatchNew = lazy(() => import('./student/Matches.tsx').then((m) => ({ default: m.MatchNew })))
const MatchPlay = lazy(() => import('./student/Matches.tsx').then((m) => ({ default: m.MatchPlay })))
const MatchPage = lazy(() => import('./student/Matches.tsx').then((m) => ({ default: m.MatchPage })))
const PlayHome = lazy(() => import('./student/PlayHome.tsx').then((m) => ({ default: m.PlayHome })))
const Portfolio = lazy(() => import('./student/Portfolio.tsx').then((m) => ({ default: m.Portfolio })))
const Folder = lazy(() => import('./student/Folder.tsx').then((m) => ({ default: m.Folder })))
const Present = lazy(() => import('./student/Folder.tsx').then((m) => ({ default: m.Present })))
const SignIn = lazy(() => import('./pages/SignIn.tsx').then((m) => ({ default: m.SignIn })))
const Family = lazy(() => import('./pages/Family.tsx').then((m) => ({ default: m.Family })))
const Certificate = lazy(() => import('./student/Portfolio.tsx').then((m) => ({ default: m.Certificate })))
const Recap = lazy(() => import('./student/Recap.tsx').then((m) => ({ default: m.Recap })))
const Schools = lazy(() => import('./pages/Schools.tsx').then((m) => ({ default: m.Schools })))
const LiveBar = lazy(() => import('./student/LiveBar.tsx'))
const Speed = lazy(() => import('./pages/Speed.tsx').then((m) => ({ default: m.Speed })))
const Info = lazy(() => import('./pages/Info.tsx').then((m) => ({ default: m.Info })))
const Teacher = lazy(() => import('./teacher/Teacher.tsx').then((m) => ({ default: m.Teacher })))

const TABS = [['home', 'Missions', 'home'], ['jobs', 'Jobs', 'board'], ['debug', 'Debug', 'bug'], ['play', 'Play', 'wheel'], ['portfolio', 'Portfolio', 'folder']] as const
const T_TABS = [['teacher', 'Today', 'home'], ['teacher-lessons', 'Lessons', 'book'], ['teacher-class', 'Class', 'chart'], ['teacher-print', 'Print', 'print']] as const
const INFO = ['schools', 'privacy', 'privacy-students', 'credits', 'about']

type Page = { el: ReactNode; title: string; tab?: string; area: 'student' | 'teacher' | 'site'; lab?: boolean }
function route(h: string): Page {
  if (h === '') return { el: <Landing />, title: 'Robotics & Coding Academy', area: 'site' }
  const m = /^(m\d+)-(\d+)$/.exec(h)
  const mod = m && moduleById(m[1])
  if (mod) return { el: <ModulePage m={mod} at={+m[2] - 1} />, title: mod.title, tab: 'home', area: 'student', lab: true }
  if (h === 'check') return { el: <Check />, title: 'Before and after', tab: 'home', area: 'student' }
  if (h === 'handbook' || h.startsWith('handbook-')) return { el: <Handbook key={h} at={h.slice(9)} />, title: 'Handbook', tab: 'home', area: 'student' }
  if (h === 'experiments' || h.startsWith('experiments-')) return { el: <Experiments key={h} at={h.slice(12)} />, title: 'Experiments', tab: 'home', area: 'student' }
  if (h === 'extras' || h.startsWith('extras-')) return { el: <ExtrasHome />, title: 'Choose your route', tab: 'home', area: 'student' }
  if (h.startsWith('extra-')) return { el: <ExtraPage key={h} id={h.slice(6)} />, title: 'More classes', tab: 'home', area: 'student' }
  if (h === 'level-x-hearing') return { el: <RuleLab />, title: 'Keep the rule', tab: 'home', area: 'student', lab: true }
  if (h === 'inquiry') return { el: <Inquiry />, title: 'The Inquiry', tab: 'debug', area: 'student' }
  if (h === 'python') return { el: <PyPath />, title: 'Python path', tab: 'home', area: 'student' }
  const step = PY_LEVELS.find((x) => `level-${x.id}` === h)
  if (step) return { el: <PyStepPage key={h} id={step.id} />, title: step.title, tab: 'home', area: 'student', lab: true }
  if (h.startsWith('level-d-')) return { el: <DriveCode key={h} id={h.slice(6)} />, title: 'Test Drive in code', tab: 'play', area: 'student', lab: true }
  if (h === 'build' || h.startsWith('build-')) return { el: <BuildPage key={h} at={h.slice(6)} />, title: 'Build to a brief', tab: 'play', area: 'student' }
  if (h === 'night') return { el: <Night />, title: 'Rescue night', tab: 'play', area: 'student' }
  if (h.startsWith('level-night-')) return { el: <NightLab key={h} id={h.slice(12)} />, title: 'Rescue night', tab: 'play', area: 'student', lab: true }
  if (h === 'relay') return { el: <Relay />, title: 'The relay', tab: 'play', area: 'student' }
  if (h.startsWith('level-relay-')) return { el: <RelayLab key={h} id={h.slice(12)} />, title: 'The relay', tab: 'play', area: 'student', lab: true }
  if (h.startsWith('level-')) {
    const l = LEVELS.find((x) => x.id === h.slice(6))
    const j = l ? undefined : JOBS.find((x) => x.id === h.slice(6))
    if (j) return { el: <Lab key={j.id} level={j} base={XP.job + (j.job!.grade - 1) * 10} onNext={() => { location.hash = `jobs-${j.sites[0].kind}` }} nextLabel="Back to the job board" />, title: j.title, tab: 'jobs', area: 'student', lab: true }
    if (l) return { el: <Lab key={l.id} level={l} base={XP.stretch} onNext={() => { location.hash = 'home' }} nextLabel="Back to missions" />, title: l.title, tab: 'home', area: 'student', lab: true }
  }
  if (h === 'jobs' || h.startsWith('jobs-')) return { el: <Jobs key={h} at={h.slice(5)} />, title: 'Job board', tab: 'jobs', area: 'student' }
  if (h === 'robots' || h.startsWith('robots-')) return { el: <Robots key={h} at={h.slice(7)} />, title: 'Robots', tab: 'jobs', area: 'student' }
  if (h === 'play') return { el: <PlayHome />, title: 'Play', tab: 'play', area: 'student' }
  if (h === 'drive') return { el: <DriveHome />, title: 'Test Drive', tab: 'play', area: 'student' }
  if (h.startsWith('drive-')) return { el: <Drive key={h} kind={h.slice(6)} />, title: 'Test Drive', tab: 'play', area: 'student', lab: true }
  if (h === 'arena') return { el: <ArenaHome />, title: 'The Arena', tab: 'play', area: 'student' }
  if (h.startsWith('arena-')) return { el: <ArenaPage key={h} id={h.slice(6)} />, title: 'The Arena', tab: 'play', area: 'student', lab: true }
  if (h.startsWith('race-')) return { el: <RacePage key={h} id={h.slice(5)} />, title: 'Race the program', tab: 'play', area: 'student', lab: true }
  if (h === 'ground') return { el: <Ground />, title: 'Proving Ground', tab: 'play', area: 'student' }
  if (h.startsWith('ground-test-')) return { el: <GroundTest key={h} id={h.slice(12)} />, title: 'Proving Ground', tab: 'play', area: 'student' }
  if (h.startsWith('ground-') || h.startsWith('level-g-')) return { el: <GroundLab key={h} id={h.replace(/^(ground|level-g)-/, '')} />, title: 'Proving Ground', tab: 'play', area: 'student', lab: true }
  if (h.startsWith('play-')) return { el: <Play key={h} code={h.slice(5)} />, title: 'Studio mission', tab: 'play', area: 'student', lab: true }
  if (h === 'studio' || h.startsWith('studio-')) return { el: <Studio at={h.slice(7)} />, title: 'Mission Studio', tab: 'play', area: 'student', lab: h.startsWith('studio-edit') }
  if (h.startsWith('case-')) return { el: <Case key={h} id={h.slice(5)} />, title: 'Debugging Detective', tab: 'debug', area: 'student', lab: true }
  if (h === 'sabotage') return { el: <Sabotage />, title: 'Break it and send it', tab: 'debug', area: 'student' }
  if (h.startsWith('bug-')) return { el: <BugLab key={h} code={h.slice(4)} />, title: 'Debugging Detective', tab: 'debug', area: 'student', lab: true }
  if (h === 'debug') return { el: <DebugHome />, title: 'Debugging Detective', tab: 'debug', area: 'student' }
  if (h === 'stop') return { el: <Daily />, title: 'Where Will It Stop?', tab: 'play', area: 'student', lab: true }
  if (h === 'league' || h.startsWith('league-')) return { el: <League at={h.slice(7)} />, title: h === 'league-play' ? 'Robot League' : 'Class table', tab: 'play', area: 'student', lab: h === 'league-play' }
  if (h === 'matches') return { el: <Matches />, title: 'Class matches', tab: 'play', area: 'student' }
  if (/^match-new([-.]|$)/.test(h)) return { el: <MatchNew key={h} at={h.slice(9)} />, title: 'Challenge a classmate', tab: 'play', area: 'student' }
  if (/^match-play(-\d)?$/.test(h)) return { el: <MatchPlay at={h.slice(10)} />, title: 'Class match', tab: 'play', area: 'student', lab: h !== 'match-play' }
  if (h.startsWith('match-')) return { el: <MatchPage key={h} id={h.slice(6)} />, title: 'Class match', tab: 'play', area: 'student' }
  if (h === 'portfolio') return { el: <Portfolio />, title: 'Portfolio', tab: 'portfolio', area: 'student' }
  if (h === 'folder-show') return { el: <Present />, title: 'Present', tab: 'portfolio', area: 'student', lab: true }
  if (h === 'folder' || h.startsWith('folder-')) return { el: <Folder key={h} at={h.slice(7)} />, title: 'TY folder', tab: 'portfolio', area: 'student' }
  if (h === 'family' || h.startsWith('family-')) return { el: <Family key={h} code={h.slice(7)} />, title: 'For parents', area: 'site' }
  if (h === 'story') return { el: <Recap />, title: 'Your story', tab: 'portfolio', area: 'student', lab: true }
  if (h === 'certificate') return { el: <Certificate />, title: 'Certificate', tab: 'portfolio', area: 'student' }
  if (h === 'join' || h.startsWith('join-')) return { el: <SignIn as="student" code={h.slice(5)} />, title: 'Join your class', area: 'site' }
  if (h === 'parent' || h.startsWith('parent-')) return { el: <SignIn as="parent" code={h.slice(7)} />, title: 'Parent sign-in', area: 'site' }
  if (h === 'teacher-signin') return { el: <SignIn as="teacher" />, title: 'Teacher sign-in', area: 'site' }
  if (h === 'speed') return { el: <Speed />, title: 'Speed test', area: 'site' }
  if (h === 'schools') return { el: <Schools />, title: 'For schools', area: 'site' }
  if (INFO.includes(h)) return { el: <Info key={h} page={h} />, title: 'About', area: 'site' }
  if (h.startsWith('teacher')) return { el: <Teacher at={h} />, title: 'Teacher', tab: h.startsWith('teacher-lesson') ? 'teacher-lessons' : h.startsWith('teacher-class') || h.startsWith('teacher-student') || h.startsWith('teacher-re') || h.startsWith('teacher-groups') || h.startsWith('teacher-setup') || h.startsWith('teacher-crews') ? 'teacher-class' : h.startsWith('teacher-print') ? 'teacher-print' : 'teacher', area: 'teacher', lab: /^teacher-(play|replay|training|answer)/.test(h) }
  return { el: <Missions />, title: 'Missions', tab: 'home', area: 'student' }
}

export function App() {
  const h = useHash()
  const st = settings.use((s) => s)
  const page = route(h)
  const main = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => { const shut = () => setOpen(false); addEventListener('hashchange', shut); return () => removeEventListener('hashchange', shut) }, [])
  const first = useRef(true)
  const status = useBackend((b) => b.status)
  const isStudent = useBackend((b) => !!student(b)), isTeacher = useBackend((b) => !!teacher(b)), isFamily = useBackend(family)
  const offline = status === 'offline'
  const live = liveNow.use((x) => !!x.live)
  const meId = useBackend((b) => student(b)?.user?.id)
  useEffect(listenLive, [meId, status])

  // Bright unless someone chooses the dark colours.
  useEffect(() => {
    const d = document.documentElement
    d.dataset.theme = st.theme === 'dark' ? 'dark' : 'light'
    d.dataset.contrast = st.contrast ? 'on' : 'off'
    d.dataset.motion = st.motion ? 'on' : 'off'
    d.dataset.font = st.font
    d.style.setProperty('--zoom', String(st.size / 100))
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', d.dataset.theme === 'dark' ? '#15171a' : '#f8f7f4')
    if (st.font === 'lexend') void import('./lexend.ts')
  }, [st, page.area])
  useEffect(() => {
    document.title = page.title === 'Robotics & Coding Academy' ? page.title : `${page.title} | Robotics & Coding Academy`
    if (first.current) { first.current = false; return }
    scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [h]) // eslint-disable-line react-hooks/exhaustive-deps

  // While the join screen opens a class, students and teachers never see each other's pages.
  const tabs = page.area === 'teacher' ? T_TABS : page.area === 'student' ? TABS : null
  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus() }}>Skip to content</a>
      {status === 'demo' && page.area === 'teacher' && <p className="demo no-print">Demo. The class shown here is made up.</p>}
      {offline && <p className="demo no-print" role="status">You are offline. Everything you do is saved on this device.</p>}
      <header className={cx('top no-print', page.area === 'student' && status === 'online' && !isStudent && !isTeacher && 'guest')}>
        {page.lab && <a className="ib back" href={page.area === 'teacher' ? '#teacher' : `#${page.tab}`} aria-label={page.area === 'teacher' ? 'Back to today' : `Back to ${(TABS.find((t) => t[0] === page.tab)?.[1] ?? 'missions').toLowerCase()}`}><Icon id="back" /></a>}
        <a className="brand" href={page.area === 'teacher' ? '#teacher' : isStudent ? '#home' : '#'} aria-label="Robotics & Coding Academy, home"><Logo /></a>
        {tabs && <nav className="tabs" aria-label="Main">{tabs.map(([id, n, i]) => <a key={id} href={`#${id}`} aria-current={page.tab === id ? 'page' : undefined}><Icon id={i} />{n}</a>)}</nav>}
        <span className="grow" />
        {page.area === 'student' && <Level />}
        {page.area === 'student' && status === 'online' && !isStudent && !isTeacher && <a className="btn sm" href="#join">Sign in</a>}
        {page.area === 'site' && <><a className="lv wide" href="#schools">For schools</a><a className="lv wide" href="#home">Course</a>{isStudent ? <a className="btn sm main" href="#home">My course</a> : isTeacher ? <a className="btn sm main" href="#teacher">My classes</a> : isFamily ? <a className="btn sm main" href="#family">Progress</a> : <a className="btn sm main" href="#join">Sign in</a>}</>}
        <button className="ib" onClick={() => setOpen(true)} aria-label="Settings"><Icon id="gear" /></button>
      </header>
      {live && page.area === 'student' && <Suspense fallback={null}><LiveBar /></Suspense>}
      <main id="main" ref={main} tabIndex={-1} className={tabs && !page.lab ? 'has-tabs' : undefined}>{/^(level-|bug-|m\d+-\d|teacher-print-(cards|families))/.test(h) && <h1 className="sr">{page.title}</h1>}
        <Suspense fallback={<div className="stage-wait" style={{ position: 'static', minHeight: '70dvh', background: 'none' }} role="status"><i className="spin" />Loading</div>}>{page.el}</Suspense>
      </main>
      {!page.lab && <Foot />}
      {tabs && !page.lab && <nav className="tabbar no-print" aria-label="Main">{tabs.map(([id, n, i]) => <a key={id} href={`#${id}`} aria-current={page.tab === id ? 'page' : undefined}><Icon id={i} size={23} />{n}</a>)}</nav>}
      {open && <Settings onClose={() => setOpen(false)} />}
      <Toasts />
      <Asks />
    </>
  )
}
function Level() {
  const xp = useProgress((p) => totalXp(p)), days = useProgress((p) => p.days)
  const r = rankOf(xp), s = activeWeeks(days)
  const was = useRef(xp)
  const [bump, setBump] = useState(0)
  useEffect(() => { const d = xp - was.current; was.current = xp; if (d > 0 && d < 400) { flyXp(d); const t = setTimeout(() => setBump((n) => n + 1), 1350); return () => clearTimeout(t) } }, [xp])
  return <a className="lv" href="#portfolio" aria-label={`${xp} XP. Rank ${r.level}, ${r.name}${s ? `, ${s} active week${s === 1 ? '' : 's'}` : ''}`}><Shield n={r.level} size={34} /><span key={bump} className={bump ? 'xp-n bump' : 'xp-n'}><CountUp to={xp} ms={1500} /></span></a>
}
function Foot() {
  return (
    <footer className="foot no-print"><div className="wrap">
      <nav aria-label="More"><a href="#join">Sign in</a><a href="#home">Students</a><a href="#teacher">Teachers</a><a href="#schools">For schools</a><a href="#family">For parents</a><a href="#privacy">Privacy</a><a href="#privacy-students">Privacy for students</a><a href="#speed">Speed test</a><a href="#credits">Credits</a></nav>
      <div className="foot-by"><Logo full /><By>Where Creativity Meets Coding</By></div>
    </div></footer>
  )
}

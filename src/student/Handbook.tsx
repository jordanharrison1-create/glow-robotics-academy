import { useMemo, useState } from 'react'
import { codeOf, HANDBOOK, pageFor, type Page } from '../../content/handbook.ts'
import { IDEAS } from '../../content/ideas.ts'
import { LESSONS } from '../../content/lessons.ts'
import { programOf } from '../../content/levels.ts'
import { MODULES } from '../../content/modules.ts'
import { toPython } from '../../engine/python.ts'
import { runAll } from '../../engine/sim.ts'
import type { Site } from '../../engine/types.ts'
import { Blocks } from '../editor/Blocks.tsx'
import { PyLine } from '../editor/Python.tsx'
import { ls } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, cx, PrintButton, Seg } from '../ui/ui.tsx'
import { Ghost, IdeaBench } from './Explore.tsx'
import { TraceView } from './Trace.tsx'

type Lang = 'blocks' | 'python'
/** Every idea in the course, one page each. For a student who is stuck, was out, or wants it said another way. */
export function Handbook({ at }: { at: string }) {
  const p = pageFor(at)
  return p ? <PageView key={p.id} p={p} /> : <Contents />
}
function Contents() {
  const [q, setQ] = useState('')
  const words = LESSONS.flatMap((l) => l.words.map(([w, d]) => ({ w, d, id: l.id }))).sort((a, b) => a.w.localeCompare(b.w))
  const want = q.trim().toLowerCase(), hit = (s: string) => s.toLowerCase().includes(want)
  const pages = HANDBOOK.filter((p) => !want || hit(`${p.name} ${p.line} ${p.trap.think} ${p.use.join(' ')} ${codeOf(p)} ${MODULES.find((m) => m.id === p.id)!.idea}`)), found = words.filter((x) => !want || hit(`${x.w} ${x.d}`))
  return (
    <div className="wrap hb-home">
      <h1>Handbook</h1>
      <p className="mute">Every idea in the course on one page each. Open it when you are stuck, when you missed a class, or before you explain something to somebody else.</p>
      <label className="field hb-find">Find an idea or a word<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="loop, sensor, def" /></label>
      {pages.length > 0 && <ol className="hb-list">{pages.map((p) => { const n = MODULES.findIndex((m) => m.id === p.id); return <li key={p.id}><a href={`#handbook-${p.id}`}><b className="mono">{String(n + 1).padStart(2, '0')}</b><span><b>{p.name}</b><small>{p.line}</small></span><Icon id="next" size={18} /></a></li> })}</ol>}
      {found.length > 0 && <section className="sec"><h2>Words</h2><dl className="hb-words">{found.map((x) => <div key={x.w}><dt><a href={`#handbook-${x.id}`}>{x.w}</a></dt><dd>{x.d}</dd></div>)}</dl></section>}
      {!pages.length && !found.length && <p className="mute">Nothing for "{q}". Try a simpler word.</p>}
    </div>
  )
}
/** Code with a note beside each part saying what that part is for. */
function Steps({ p, lang }: { p: Page; lang: Lang }) {
  const code = codeOf(p), prog = useMemo(() => programOf(code), [code])
  let n = 0
  return (
    <div className={cx('hb-steps', lang)}>
      {lang === 'python' ? p.steps!.map(([why, src], i) => <div key={why}><p><b className="mono">{i + 1}</b>{why}</p><pre className="py mono">{src.split('\n').map((l) => <div key={n} className="py-row"><i>{++n}</i><code><PyLine text={l} />{'\n'}</code></div>)}</pre></div>)
        : <><ol>{p.steps!.filter(([, src]) => !/^from random/.test(src)).map(([why]) => <li key={why}>{why}</li>)}</ol><div className="code-card"><Blocks program={prog} blocks={[]} site={p.site!} /></div></>}
    </div>
  )
}
const run = (site: Site, code: string, maxTime = 60) => runAll(site, programOf(code), { maxTime })
function PageView({ p }: { p: Page }) {
  const m = MODULES.find((x) => x.id === p.id)!, i = m.n, words = LESSONS[i].words
  const [lang, setLang0] = useState<Lang>(() => (ls.get('glow-hb') as Lang | null) ?? (i >= 8 ? 'python' : 'blocks')), setLang = (l: Lang) => { setLang0(l); ls.set('glow-hb', l) }
  const [step, setStep] = useState(false), [side, setSide] = useState<'bad' | 'good'>('bad')
  const good = useMemo(() => (p.site ? run(p.site, codeOf(p), p.maxTime) : null), [p])
  const trapSite = p.trap.badSite ?? p.site
  const two = useMemo(() => (p.trap.bad && trapSite ? { bad: run(trapSite, p.trap.bad, p.maxTime), good: run(trapSite, p.trap.good!, p.maxTime) } : null), [p, trapSite])
  if (step && p.trace) return <div><button className="btn ghost sm hb-back" onClick={() => setStep(false)}><Icon id="back" size={16} />{p.name}</button><TraceView t={p.trace} python={lang === 'python'} onDone={() => setStep(false)} doneLabel="Back to the page" /></div>
  return (
    <article className="wrap hb">
      <div className="row spread no-print"><a className="btn ghost sm" href="#handbook"><Icon id="back" size={16} />Handbook</a><div className="row"><PrintButton /></div></div>
      <header className="hb-top"><div><p className="kick mono"><b>{String(i + 1).padStart(2, '0')}</b><i>/</i>{m.title}</p><h1>{p.name}</h1><p className="hb-line">{p.line}</p></div><img src={asset(`art/${p.id}.webp`)} alt="" /></header>
      <p className="hb-like"><b>It is like this.</b> {p.like}</p>
      {p.steps && good && <section>
        <div className="row spread"><h2>How it is built</h2><Seg label="Language" value={lang} onChange={setLang} options={[['blocks', 'Blocks'], ['python', 'Python']]} /></div>
        <div className="hb-two"><Steps p={p} lang={lang} /><div className="tapmap hb-map"><Ghost sim={good} label={`The path this program takes. ${p.site!.name}.`} /></div></div>
        {p.trace && <button className="btn" onClick={() => { setStep(true); scrollTo(0, 0) }}><Icon id="step" size={18} />Step through one yourself</button>}
      </section>}
      <section className="hb-trap">
        <p className="eyebrow">The mix-up</p><h2>“{p.trap.think}”</h2>
        {two && <><div className="hb-two"><div className="stack"><Seg label="Which program" value={side} onChange={setSide} options={[['bad', 'With the mix-up'], ['good', 'Put right']]} /><div className="code-card">{lang === 'python' ? <pre className="py mono">{toPython(programOf(p.trap[side]!)).text.split('\n').map((l, k) => <div key={k} className="py-row"><i>{k + 1}</i><code><PyLine text={l} />{'\n'}</code></div>)}</pre> : <Blocks key={side} program={programOf(p.trap[side]!)} blocks={[]} site={trapSite!} />}</div></div><div className="tapmap hb-map"><Ghost sim={two[side]} label={side === 'bad' ? 'Where the program with the mix-up goes.' : 'Where the corrected program goes.'} /></div></div></>}
        <p>{p.trap.why}</p>
      </section>
      <div className="hb-two even"><section><h2>Use it when</h2><ul>{p.use.map((u) => <li key={u}>{u}</li>)}</ul><p><b>Think twice about</b> {p.avoid}</p></section><section><h2>Words</h2><dl className="words">{words.map(([w, d]) => <div key={w}><dt>{w}</dt><dd>{d}</dd></div>)}</dl></section></div>
      {IDEAS[p.id] && <section className="no-print hb-live"><h2>Feel it move</h2><IdeaBench d={IDEAS[p.id]} python={lang === 'python'} /></section>}
      <nav className="hb-foot no-print" aria-label="More"><span className="mute">Goes with</span>{p.see.map((s) => <a key={s} className="btn sm" href={`#handbook-${s}`}>{pageFor(s)!.name}</a>)}<span className="grow" /><a className="btn main" href={`#${p.id}-1`}>Go to {m.title}<Icon id="next" size={18} /></a></nav>
    </article>
  )
}

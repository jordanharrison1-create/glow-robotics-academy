import { XP } from '../../content/game.ts'
import { mixedLines, PY_PATH } from '../../content/pypath.ts'
import { Lab } from '../lab/Lab.tsx'
import { PyLine } from '../editor/Python.tsx'
import { useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'
import { asset, cx, Stars } from '../ui/ui.tsx'

// The Python path: twelve short steps for anyone who wants more Python than the weekly lessons have time for.

const Code = ({ code }: { code: string }) => <pre className="py mono peek" tabIndex={0} aria-label="Example"><code>{code.split('\n').map((l, i) => <span key={i}><PyLine text={l} />{'\n'}</span>)}</code></pre>

export function PyPath() {
  const done = useProgress((p) => p.done)
  const n = PY_PATH.filter((s) => done[`l:${s.level.id}`]).length
  const next = PY_PATH.find((s) => !done[`l:${s.level.id}`])
  return (
    <div className="wrap">
      <section className="py-hero"><i className="corners" aria-hidden="true" /><img src={asset('art/unit/arm.webp')} alt="" />
        <div><p className="kick mono"><b>Python path</b><i>/</i>{n} of {PY_PATH.length} done</p><h1>From one command to a blank page</h1><p>Twelve short steps, at your own pace. You put lines in order first, then finish programs that are half written. By the last step you write the whole thing yourself.</p>
          {next ? <a className="btn main" href={`#level-${next.level.id}`}>{n ? `Carry on: ${next.level.title}` : 'Start step 1'}<Icon id="next" size={18} /></a> : <p><b>All twelve done.</b> The league and the job board both take Python.</p>}
        </div>
        <ol className="py-spine" aria-hidden="true">{PY_PATH.map((s, i) => <li key={s.level.id} className={cx(done[`l:${s.level.id}`] && 'on', s === next && 'now')}>{i + 1}</li>)}</ol>
      </section>
      <ol className="py-steps">
        {PY_PATH.map((s, i) => {
          const d = done[`l:${s.level.id}`]
          return (
            <li key={s.level.id} data-rise className={cx('card', s === next && 'now', d && 'got')}>
              <div className="row spread"><span className="mono step-n">{String(i + 1).padStart(2, '0')}</span>{d ? <Stars n={d.stars ?? 1} /> : <span className="mono mute">+{XP.python} XP</span>}</div>
              <h2><a href={`#level-${s.level.id}`}>{s.level.title}</a></h2>
              <p className="mute">{s.idea}</p>
              <Code code={s.show} />
              <small>{s.level.arrange ? 'Put the lines in order' : s.level.start ? 'Fix or finish the program' : 'Write it yourself'}</small>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

export function PyStepPage({ id }: { id: string }) {
  const i = PY_PATH.findIndex((s) => s.level.id === id)
  const s = PY_PATH[i], next = PY_PATH[i + 1]
  const seen = useProgress((p) => !!p.done[`l:${id}`])
  return <Lab level={s.level} base={XP.python} bank={s.level.arrange && mixedLines(s.level)} onNext={() => { location.hash = next ? `level-${next.level.id}` : 'python' }} nextLabel={next ? 'Next step' : 'Back to the path'}
    extra={<details className="teach" open={!seen}><summary><span className="mono">{i + 1}/{PY_PATH.length}</span>{s.idea}</summary><p>{s.tell}</p><Code code={s.show} /></details>} />
}

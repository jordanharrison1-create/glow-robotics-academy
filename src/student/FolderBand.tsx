import { parts, partsDone } from '../../content/folder.ts'
import { useProgress } from '../store.ts'
import { Icon } from '../ui/icons.tsx'

/** The way into the TY folder, showing what comes next. */
export function FolderBand() {
  const p = useProgress((x) => x), list = parts(p), next = list.find((x) => !x.done)
  return <a className="folder-band" href="#folder"><span><h2>TY folder</h2><p>{next ? <>{partsDone(p)} of {list.length} parts ready. Next: {next.name.toLowerCase()}.</> : 'Every part is ready. Time to practise presenting it.'}</p><span className="nine" aria-hidden="true">{list.map((x) => <i key={x.name} className={x.done ? 'on' : ''} />)}</span></span><Icon id="next" /></a>
}

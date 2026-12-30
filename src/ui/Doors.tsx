import type { RobotKind } from '../../engine/types.ts'
import { Icon } from './icons.tsx'
import { asset } from './ui.tsx'

export type Door = 'student' | 'teacher' | 'parent'
export const DOORS: { id: Door; hash: string; name: string; art: RobotKind; title: string; line: string }[] = [
  { id: 'student', hash: 'join', name: 'Student', art: 'rover', title: 'Join your class', line: 'All you need is the code on the board and your first name.' },
  { id: 'teacher', hash: 'teacher-signin', name: 'Teacher', art: 'worker', title: 'Teacher sign-in', line: 'Set up a class in two minutes, then press start.' },
  { id: 'parent', hash: 'parent', name: 'Parent', art: 'humanoid', title: 'Follow along from home', line: 'See where your teenager is in the course and what to ask them about it.' },
]
/** The three ways in, as cards for the front page. */
export function Doors() {
  return <div className="doors">{DOORS.map((d) => <a key={d.id} href={`#${d.hash}`} data-rise><i className="pic"><img src={asset(`art/unit/${d.art}-s.webp`)} alt="" loading="lazy" /></i><span><b>{d.name}</b><small>{{ student: 'Class code and first name', teacher: 'School Google or Microsoft', parent: 'The family code from school' }[d.id]}</small></span><i className="go"><Icon id="arrow" size={24} /></i></a>)}</div>
}


import { toPython } from './python.ts'
import { Sim, type Sample } from './sim.ts'
import type { Expr, Program, Site, Stmt } from './types.ts'

// Turns a program into questions a student answers one step at a time: which command runs next, and what
// is this number now? The answers come from running the program, so they can never be out of step with it.

export type Visit = { id: string; /** The names and what they hold, just before this command runs. */ vars: Record<string, number | string>; x: number; y: number; h: number; distance: number; /** How much of the drive has been done. */ n: number }
export type Ask =
  | { k: 'next'; at: number; from: string; answer: string; ask: string; /** What to say about any other command. */ why: string }
  | { k: 'value'; at: number; from: string; name: string; ask: string; options: number[]; answer: number; why: string; wrong: Record<number, string> }
export type Trace = { site: Site; visits: Visit[]; asks: Ask[]; trace: Sample[]; end: { x: number; y: number; h: number; distance: number }; lines: Record<string, number> }

const flat = (l: Stmt[]): Stmt[] => l.flatMap((s) => [s, ...('body' in s ? flat(s.body) : []), ...(s.t === 'if' && s.else ? flat(s.else) : [])])
const say = (e: Expr, v: Visit): string => (e.t === 'num' ? String(e.v) : e.t === 'var' ? String(v.vars[e.name] ?? e.name) : e.t === 'sensor' && e.s === 'distance' ? String(Math.round(v.distance)) : '')
const LESS: Record<string, string> = { '<': 'less than', '>': 'more than', '<=': 'at most', '>=': 'at least' }

export function traceOf(site: Site, program: Program, most = 7, maxTime = 40, first = true): Trace {
  const sim = new Sim(site, program, { maxTime }), visits: Visit[] = []
  let seen = 0
  const note = () => { if (sim.started !== seen) { seen = sim.started; visits.push({ id: sim.active, vars: sim.names(), x: sim.x, y: sim.y, h: sim.h, distance: sim.distance, n: sim.trace.length }) } }
  // Several quick commands can start in one step, so each one is caught as it starts
  sim.watch = note
  while (sim.status === 'running') sim.step()
  const all = flat(program.main), by = new Map(all.map((s) => [s.id, s]))
  const loops = all.flatMap((s) => (s.t === 'repeat' || s.t === 'for' ? [s] : []))
  const forks = all.flatMap((s) => (s.t === 'if' ? [s] : []))
  const asks: Ask[] = []
  const word = (id: string) => by.get(id)
  for (let i = 0; i < visits.length; i++) {
    const v = visits[i], s = word(v.id), next = visits[i + 1]
    if (!s) continue
    if (s.t === 'change' || (s.t === 'set' && visits.slice(0, i).some((x) => x.id === s.id))) {
      const old = Number(v.vars[s.name]), now = Number(next?.vars[s.name] ?? sim.names()[s.name]), by = now - old
      if (Number.isFinite(now) && Number.isFinite(old) && now !== old) {
        const wrong: Record<number, string> = { [old]: `That was ${s.name} before this line ran. This line changes it by ${by}.`, [by]: `${by} is how much it changes by, not what it holds. It already held ${old}.` }
        let extra = now + by
        while (extra === old || extra === by || extra === now) extra += 1
        wrong[extra] = `That is one change too many. This line has run once more, not twice: ${old} and then ${by} makes ${now}.`
        delete wrong[now]
        asks.push({ k: 'value', at: i, from: s.id, name: s.name, ask: `This line has just run. What does ${s.name} hold now?`, options: [...new Set([now, ...Object.keys(wrong).map(Number)])].sort((a, b) => a - b), answer: now, why: `${old} ${by < 0 ? 'less' : 'and'} ${Math.abs(by)} is ${now}. The old number is gone.`, wrong })
      }
    }
    if (!next) continue
    if (s.t === 'if') {
      const c = s.c, yes = flat(s.body).some((x) => x.id === next.id)
      const sum = c.t === 'op' && LESS[c.op] ? `${say(c.a, v)} ${yes ? 'is' : 'is not'} ${LESS[c.op]} ${say(c.b, v)}` : `the test is ${yes ? 'true' : 'false'}`
      asks.push({ k: 'next', at: i, from: s.id, answer: next.id, ask: 'The robot has reached the if. Look at the reading. Which command runs next?', why: `${sum[0].toUpperCase()}${sum.slice(1)}, so ${yes ? 'the commands inside the if run and the else is skipped' : s.else ? 'the if part is skipped and the else part runs' : 'the commands inside the if are skipped'}.` })
      continue
    }
    const fork = forks.find((f) => { const a = f.body, b = f.else ?? []; return (a[a.length - 1]?.id === s.id || b[b.length - 1]?.id === s.id) && !flat([...a, ...b]).some((x) => x.id === next.id) })
    if (fork && fork.else && !loops.some((l) => flat(l.body).some((x) => x.id === fork.id) && l.body[l.body.length - 1].id === fork.id)) {
      const inIf = fork.body[fork.body.length - 1].id === s.id
      asks.push({ k: 'next', at: i, from: s.id, answer: next.id, ask: 'This command has just finished. Which one runs next?', why: inIf ? 'Only one side of an if ever runs. The if part has run, so the robot jumps past the else and carries on below.' : 'The else part has run. The robot carries on with the first command below the whole if.' })
      continue
    }
    const loop = loops.find((l) => l.body[l.body.length - 1]?.id === s.id || flat(l.body).some((x) => x.id === s.id && !flat(l.body).some((y) => y.id === next.id)))
    if (loop && loop.body.length) {
      const inside = new Set(flat(loop.body).map((x) => x.id)), first = loop.body[0].id
      const done = visits.slice(0, i + 1).filter((x) => x.id === first).length, more = inside.has(next.id)
      asks.push({ k: 'next', at: i, from: s.id, answer: next.id, ask: 'This command has just finished. Which one runs next?', why: more ? `That was time ${done} round the loop, and it is not finished yet. It goes back to the first command inside.` : `That was time ${done}, the last one. The loop is finished, so the robot carries on with the first command after it.` })
    } else if (first && i === 0 && asks.length === 0) asks.push({ k: 'next', at: 0, from: s.id, answer: next.id, ask: 'This is the first command. Which one runs next?', why: 'Top to bottom, one at a time. The next command starts when this one has finished.' })
  }
  // Too many of the same question teaches nothing: keep the first ones, and always the last way out of a loop
  let keep = asks
  while (keep.length > most) {
    const same = (a: Ask) => keep.filter((b) => b.k === a.k && b.from === a.from)
    const big = [...keep].sort((a, b) => same(b).length - same(a).length)[0], g = same(big), drop = g[Math.floor(g.length / 2)]
    keep = keep.filter((a) => a !== drop)
  }
  return { site, visits, asks: keep, trace: sim.trace, end: { x: sim.x, y: sim.y, h: sim.h, distance: sim.distance }, lines: toPython(program).lines }
}

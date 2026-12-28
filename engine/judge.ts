import { allExprs, allStmts, countBlocks } from './program.ts'
import { runAll, type Sim } from './sim.ts'
import type { Check, StmtKind } from './types.ts'

// Marks a finished run in plain English. "You touched the pool after the second turn" is good. "Wrong" is not.

export type Goal = { checks: Check[]; early?: boolean; maxTime?: number }
export type CheckResult = { ok: boolean; msg: string }
export type Verdict = { pass: boolean; headline: string; detail: string; checks: { label: string; ok: boolean }[] }

const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth']
const after = (turns: number) => (turns === 0 ? 'before the first turn' : `after the ${ORD[turns] ?? `${turns}th`} turn`)
const secs = (t: number) => `${t.toFixed(1)} seconds in`
const the = (s: string) => (/^(bay|bed|checkpoint|corner)|\d$/i.test(s) ? s : `the ${s}`)

const BLOCK_NAMES: Partial<Record<StmtKind | string, string>> = {
  repeat: 'a repeat block', until: 'a repeat until block', forever: 'a forever block', if: 'an if block', waitUntil: 'a wait until block', def: 'your own block', var: 'a variable',
  'sensor:distance': 'the distance sensor', 'sensor:colour': 'the colour sensor', 'sensor:touch': 'the bumper', 'sensor:heading': 'the heading sensor',
  'sensor:height': 'the height sensor', 'sensor:ahead': 'the height ahead sensor', stance: 'a change of stance', grab: 'a pick up block',
}

export function checkLabel(c: Check): string {
  switch (c.k) {
    case 'end': return `Stop at ${the(c.zone)}`
    case 'home': return `Finish within ${c.within} cm of the start`
    case 'visit': return c.zones.length === 1 ? `Go through ${the(c.zones[0])}` : `Visit ${c.zones.length} places in order: ${c.zones.join(', ')}`
    case 'cover': return `${c.verb ?? 'Mow'} ${c.min}% of the ${c.verb ? 'floor' : 'grass'}`
    case 'placed': return `Put ${c.colour ? `${c.n && c.n > 1 ? `${c.n} ${c.colour} ones` : `the ${c.colour} one`}` : c.n && c.n > 1 ? `${c.n} things` : 'it'} ${c.high ? 'on top at' : 'down at'} ${the(c.zone)}`
    case 'nobump': return 'No bumps'
    case 'uses': return `Use ${BLOCK_NAMES[c.what] ?? c.what}${c.n && c.n > 1 ? ` ${c.n} times` : ''}`
    case 'maxBlocks': return c.n === 1 ? "Just 1 block" : `${c.n} blocks or fewer`
    case 'maxTime': return `${c.s} seconds or less`
    case 'did': if (c.what === 'grab' || c.what === 'land') return `${c.what === 'land' ? 'Land' : 'Pick something up'}${c.zone ? ` at ${the(c.zone)}` : ''}`
      return c.what === 'touch' ? 'Touch the dock with the bumper' : `${c.what === 'light' ? `Turn the light ${c.colour ?? 'on'}` : c.n ? `Beep ${c.n} times` : 'Beep'}${c.zone ? ` at ${the(c.zone)}` : ''}`
    case 'gap': return `Stop ${c.min} to ${c.max} cm from what's ahead`
    case 'real': return 'Still works with real-world wobble'
  }
}

const far = (i: { x: number; y: number }, z: { x: number; y: number; w: number; h: number }) => Math.sqrt((i.x - z.x - z.w / 2) ** 2 + (i.y - z.y - z.h / 2) ** 2)

export function runCheck(c: Check, s: Sim, goal: Goal): CheckResult {
  const p = s.program
  switch (c.k) {
    case 'end': {
      if (s.inZone(c.zone)) return { ok: true, msg: '' }
      const z = s.site.zones.find((x) => x.name === c.zone)
      if (!z) return { ok: false, msg: `This site has no ${c.zone}.` }
      const cx = z.x + z.w / 2, cy = z.y + z.h / 2
      const d = Math.round(Math.sqrt((s.x - cx) ** 2 + (s.y - cy) ** 2))
      return { ok: false, msg: s.visited.has(c.zone) ? `The robot reached ${the(c.zone)} but didn't stop there. It finished ${d} cm past the middle.` : `The robot stopped ${d} cm from ${the(c.zone)}.` }
    }
    case 'home': {
      const d = Math.sqrt((s.x - s.site.start.x) ** 2 + (s.y - s.site.start.y) ** 2)
      return { ok: d <= c.within, msg: `The robot finished ${Math.round(d)} cm from where it started. It needs to be within ${c.within} cm.` }
    }
    case 'visit': {
      let i = 0
      for (const v of s.visits) if (v === c.zones[i]) i++
      return { ok: i >= c.zones.length, msg: i === 0 ? `The robot never reached ${the(c.zones[0])}.` : `The robot reached ${the(c.zones[i - 1])}, but not ${the(c.zones[i] ?? '')} after that.` }
    }
    case 'placed': {
      const zs = s.site.zones.filter((z) => z.name === c.zone), like = s.items.filter((i) => !c.colour || i.colour === c.colour)
      const there = like.filter((i) => i !== s.held && zs.some((z) => i.x >= z.x && i.x <= z.x + z.w && i.y >= z.y && i.y <= z.y + z.h))
      const good = there.filter((i) => i.z >= (c.high ?? 0) - 1), want = c.n ?? 1
      if (good.length >= want) return { ok: true, msg: '' }
      const what = like[0]?.name.replace(/ \d+$/, '') ?? 'item'
      if (s.held && like.includes(s.held)) return { ok: false, msg: `The robot is still holding the ${s.held.name}. Put it down at ${the(c.zone)}.` }
      if (there.length > good.length) return { ok: false, msg: `The ${there[0].name} is at ${the(c.zone)}, but it needs to be up on top, not on the bottom.` }
      if (want > 1) return { ok: false, msg: `${good.length} of ${want} are at ${the(c.zone)}.` }
      const z = zs[0], near = z && [...like].sort((a, b) => far(a, z) - far(b, z))[0]
      if (!near || !s.events.some((e) => e.type === 'grab')) {
        const near = s.events.find((e) => e.type === 'miss')
        return { ok: false, msg: near?.what ? `It tried to pick up the ${near.what.split(',')[0]}, but the gripper was${near.what.split(',')[1].replace(' too high', '')} too high to reach it.` : near ? `It tried to pick something up, but nothing was close enough. The ${what} is still where it started.` : `The robot never picked up the ${what}.` }
      }
      return { ok: false, msg: `The ${near.name} ended ${Math.round(far(near, z))} cm from the middle of ${the(c.zone)}.` }
    }
    case 'cover': return { ok: s.coverage >= c.min, msg: `The robot ${c.verb ? 'cleaned' : 'mowed'} ${Math.floor(s.coverage)}% of the ${c.verb ? 'floor' : 'grass'}. The target is ${c.min}%.` }
    case 'nobump': {
      const e = s.events.find((x) => x.type === 'bump')
      return { ok: !e, msg: e ? `The robot hit the ${e.what} ${after(e.turns)}.` : '' }
    }
    case 'uses': {
      const n = c.what === 'def' ? p.defs.filter((d) => d.body.length && allStmts(p).some((x) => x.t === 'call' && x.name === d.name)).length
        : c.what === 'var' ? allExprs(p).filter((e) => e.t === 'var').length
        : c.what.startsWith('sensor:') ? allExprs(p).filter((e) => e.t === 'sensor' && `sensor:${e.s}` === c.what).length
        : allStmts(p).filter((x) => x.t === c.what || (c.what === 'repeat' && x.t === 'for') || (c.what === 'until' && x.t === 'while')).length
      return { ok: n >= (c.n ?? 1), msg: `The robot got there, but this task asks you to use ${BLOCK_NAMES[c.what] ?? c.what}.` }
    }
    case 'maxBlocks': return { ok: countBlocks(p) <= c.n, msg: `Your program has ${countBlocks(p)} blocks. Can you do it in ${c.n}?` }
    case 'maxTime': return { ok: s.t <= c.s, msg: `It took ${s.t.toFixed(1)} seconds. Aim for ${c.s}.` }
    case 'did': {
      const hits = s.events.filter((e) => {
        if (e.type !== c.what || (e.what === 'off' && c.what === 'light')) return false
        if (c.colour && e.what !== c.colour) return false
        if (c.high && (e.z < c.high[0] || e.z > c.high[1])) return false
        const z = c.zone && c.what !== 'touch' ? s.site.zones.filter((x) => x.name === c.zone) : null
        return !z || z.some((r) => e.x >= r.x - 8 && e.x <= r.x + r.w + 8 && e.y >= r.y - 8 && e.y <= r.y + r.h + 8)
      })
      const ok = hits.length >= (c.n ?? 1), where = c.zone ? ` at ${the(c.zone)}` : ''
      if (c.what === 'grab') return { ok, msg: `The robot didn't pick anything up${where}.` }
      if (c.what === 'land') return { ok, msg: s.z > 2 ? `The drone is still ${Math.round(s.z)} cm up in the air. Bring it down to land${where}.` : `The drone didn't land${where}.` }
      if (c.high && !ok && s.events.some((e) => e.type === c.what)) return { ok, msg: `The ${c.what} happened at ${Math.round(s.events.find((e) => e.type === c.what && (e.z < c.high![0] || e.z > c.high![1]))?.z ?? 0)} cm high. It needs to be ${c.high[0]} to ${c.high[1]} cm up.` }
      return { ok, msg: c.what === 'touch' ? "The bumper never touched the dock." : c.what === 'light' ? `The light needs to turn ${c.colour ?? 'on'}${where}.` : c.n && hits.length ? `The robot beeped ${hits.length === 1 ? 'once' : `${hits.length} times`}. It needs to beep ${c.n} times.` : `The robot didn't beep${where}.` }
    }
    case 'gap': return { ok: s.distance >= c.min && s.distance <= c.max, msg: `The robot stopped ${Math.round(s.distance)} cm away. Aim for ${c.min} to ${c.max} cm.` }
    case 'real': {
      for (const seed of [11, 22, 33]) {
        const r = runAll(s.site, p, { real: true, seed, maxTime: goal.maxTime }, stopEarly(goal))
        if (!judgeRun(r, { ...goal, checks: goal.checks.filter((x) => x.k !== 'real') }).pass) return { ok: false, msg: 'It worked in perfect conditions, but not when the wheels slipped a little. Use sensors to correct for it.' }
      }
      return { ok: true, msg: '' }
    }
  }
}

/** For missions that end the moment the goal is met, such as mowing 80%. */
export const stopEarly = (goal: Goal) => (goal.early ? (s: Sim) => goal.checks.filter((c) => c.k !== 'real').every((c) => runCheck(c, s, goal).ok) : undefined)

export function judgeRun(s: Sim, goal: Goal): Verdict {
  const checks = goal.checks.map((c) => ({ label: checkLabel(c), ...runCheck(c, s, goal) }))
  const list = checks.map(({ label, ok }) => ({ label, ok }))
  const last = s.events[s.events.length - 1]
  const out = (headline: string, detail: string): Verdict => ({ pass: false, headline, detail, checks: list.map((c) => ({ ...c, ok: c.ok && s.status !== 'water' && s.status !== 'edge' && s.status !== 'error' })) })
  if (s.status === 'error') return out('The program stopped', s.error)
  if (s.status === 'water') return out(`It touched the ${last.what}`, `You touched the ${last.what} ${after(last.turns)}, ${secs(s.t)}. Watch the replay from just before that point.`)
  if (s.status === 'edge') return out(s.kind === 'drone' ? 'It flew out of the area' : s.kind === 'dog' || s.kind === 'humanoid' ? 'It walked off the edge' : 'It drove off the edge', `The robot left the area ${after(last.turns)}, ${secs(s.t)}. Check the distance in the block that was running.`)
  const bad = checks.find((c) => !c.ok)
  if (!bad) return { pass: true, headline: '', detail: '', checks: list }
  if (!allStmts(s.program).length) return out('Nothing to run yet', 'Tap a block to add it, then press Run.')
  if (s.stuck) return out('The robot got stuck', s.bumping ? 'It was pushing against something and going nowhere. Check what is in front of it, and what the program is waiting for.' : 'It stood still for 12 seconds. The program is waiting for something that never happens, or going round a loop that does not move it.')
  if (s.status === 'timeout') return out('Time ran out', `${bad.msg} The robot had ${Math.round(s.t)} seconds. ${s.lawnTotal ? 'Look at the pattern it made, and at the patches it never reached.' : 'Check that every wait and every loop can finish.'}`)
  const bump = s.events.find((e) => e.type === 'bump')
  const usesFail = goal.checks[checks.indexOf(bad)].k === 'uses'
  const hint = bump && !bad.msg.includes('hit') && !usesFail && !goal.checks.some((c) => c.k === 'did' && c.what === 'touch') ? ` It also hit the ${bump.what} ${after(bump.turns)}, which may be why.` : ''
  return out(usesFail ? 'Nearly there' : 'Not yet', bad.msg + hint)
}

export type Gap = { x: number; y: number; tx: number; ty: number; cm: number }
/** When the first thing that went wrong is where the robot stopped, the straight line from there to where it should be. */
export function gapOf(s: Sim, goal: Goal): Gap | null {
  if (s.status === 'error' || !s.program.main.length) return null
  const c = goal.checks.find((x) => !runCheck(x, s, goal).ok)
  if (!c || (c.k !== 'end' && c.k !== 'home')) return null
  const z = c.k === 'end' ? s.site.zones.find((x) => x.name === c.zone) : null
  if (c.k === 'end' && !z) return null
  const tx = z ? z.x + z.w / 2 : s.site.start.x, ty = z ? z.y + z.h / 2 : s.site.start.y
  const cm = Math.round(Math.sqrt((s.x - tx) ** 2 + (s.y - ty) ** 2))
  return cm >= 4 ? { x: s.x, y: s.y, tx, ty, cm } : null
}

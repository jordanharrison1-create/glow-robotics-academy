import { addWeeks, average, count, CREW_NAMES, finished, mix, type CrewRow, type CrewsDesk, type CrewsView, type Got } from '../../content/crews.ts'
import { around, leagueMission, places, SMALL, weekOf, type BoardId, type First, type Run } from '../../content/daily.ts'
import { KEEP_DAYS, isArena, MAX_OPEN, missionOf, nameOf, needs, opens, overall, piloted, robotName, score, settle, validGames, codeChoices, type Card, type Ended, type Entry, type Hand, type Lobby, type Mate, type Score, type Spec, type Watch } from '../../content/matches.ts'
import { courseFor } from '../../content/drive.ts'
import { judgeRun, stopEarly } from '../../engine/judge.ts'
import { hashText } from '../../engine/maths.ts'
import { countBlocks } from '../../engine/program.ts'
import { parsePython, toPython } from '../../engine/python.ts'
import { runAll } from '../../engine/sim.ts'
import type { Program } from '../../engine/types.ts'
import { ls, progress } from '../store.ts'
import { demoClass, demoCode, demoPupils } from '../teacher/data.ts'
import type { LeagueDesk, LeagueView } from './client.ts'

// The sample class, for trying matches, the class table and crews with no server. The names are made up. What they
// do is not: every time comes from a program or a drive run in the same engine as everybody else's.

type Row = { id: string; a: string; b: string; games: Spec[]; seed: number; ea: Entry[] | null; eb: Entry[] | null; ends: Ended[] | null; won: -1 | 0 | 1 | null; state: Card['state']; ac: string | null; bc: string | null; seen: boolean; t: number }
type Kept = { rows: Row[]; runs: { week: string; py: string }[]; posted: string; reacts: Record<string, string>; crew: Record<string, string>; mixed: number; away: string[]; paused: string[] }
const KEY = 'glow-sample', ME = 'me', DAY = 864e5
let pupils: ReturnType<typeof demoPupils> | null = null
const people = () => (pupils ??= demoPupils())
const nameFor = (id: string) => people().find((p) => p.id === id)?.name ?? 'You'
const dice = (s: string) => (hashText(s) % 1000) / 1000

/** What one of them would hand in. Nobody in the sample class is perfect. */
function did(id: string, s: Spec, seed: number, i: number): Entry {
  const k = dice(`${id}${s}${seed}`), n = +id.slice(5)
  if (isArena(s)) return { brain: demoCode(s, n) }
  const m = missionOf(s)
  if (m) return { program: parsePython(`robot.speed(${Math.round(18 + k * 16)})\n${m.model}`) }
  // A careful driver, held back a little: by lifting off early on a course with gates, or by starting late on a job
  const late = courseFor(s.slice(6))!.gates.length ? '' : `0,0,0,0x${Math.round(60 + k * 420)};`
  for (const keen of [0.66 + k * 0.2, 0.9, 1]) { const x = piloted(s, seed, i, keen); if (x && score(s, seed, i, { sticks: late + x })) return { sticks: late + x }; if (x) return { sticks: x } }
  return { sticks: '' }
}
const fresh = (): Kept => {
  const t = Date.now(), sent = (id: string, a: string, games: Spec[], seed: number, h: number): Row => ({ id, a, b: ME, games, seed, ea: games.map((g, i) => did(a, g, seed, i)), eb: null, ends: null, won: null, state: 'open', ac: null, bc: null, seen: false, t: t - h * 36e5 })
  return { rows: [sent('s1', 'demo-0', ['drive:rover'], 41, 2), sent('s2', 'demo-1', [codeChoices(7)[0]], 7, 20), sent('s3', 'demo-6', ['sumo'], 90, 26)], runs: [], posted: '', reacts: {}, crew: {}, mixed: 5, away: ['demo-9'], paused: [] }
}
let kept: Kept | null = null
function state(): Kept {
  if (kept) return kept
  try { const k = JSON.parse(ls.get(KEY) ?? 'null') as Kept | null; if (k && Array.isArray(k.rows) && k.rows.every((r) => validGames(r.games))) kept = { ...fresh(), ...k, rows: k.rows.filter((r) => r.t > Date.now() - KEEP_DAYS * DAY) } } catch { /* start again */ }
  return (kept ??= fresh())
}
const save = () => ls.set(KEY, JSON.stringify(kept))

// ---------- matches ----------
const turn = (w: -1 | 0 | 1, mine: boolean) => (w < 0 ? -1 : (w === 0) === mine ? 0 : 1)
function card(r: Row): Card {
  const mine = r.a === ME
  return {
    id: r.id, mine, name: nameFor(mine ? r.b : r.a), who: mine ? r.b : r.a, games: r.games, seed: r.seed, state: r.state, t: r.t, fresh: mine && r.state !== 'open' && !r.seen,
    ...(r.ends ? { won: turn(r.won!, mine), ends: r.ends.map((e) => ({ me: mine ? e.a : e.b, them: mine ? e.b : e.a, won: turn(e.won, mine), goals: e.goals && (mine ? e.goals : [e.goals[1], e.goals[0]] as [number, number]), seed: e.seed })), cheer: { mine: mine ? r.ac : r.bc, theirs: mine ? r.bc : r.ac } } : {}),
  }
}
const hands = (l: Entry[] | null): Hand[] | null => l && l.map((e) => ('program' in e ? { py: toPython(e.program).text } : e))
function watch(r: Row): Watch {
  const mine = r.a === ME, a = hands(r.ea), b = hands(r.eb), theirs = mine ? b : a
  return { card: card(r), mine: mine ? a : b, theirs: r.state === 'done' ? theirs : !mine && r.state === 'open' ? theirs!.map((h) => (h.sticks ? { sticks: h.sticks } : {})) : null }
}
function take(games: Spec[], seed: number, raw: unknown): Score[] | string {
  const l = Array.isArray(raw) ? games.map((g, i) => score(g, seed, i, raw[i])) : []
  return l.length === games.length && l.every(Boolean) ? (l as Score[]) : 'One of your games did not finish when it was run again. Have another go.'
}
function end(r: Row) {
  const sa = take(r.games, r.seed, r.ea) as Score[], sb = take(r.games, r.seed, r.eb) as Score[]
  r.ends = r.games.map((g, i) => settle(g, r.seed, i, r.ea![i], r.eb![i], sa[i], sb[i]))
  r.won = overall(r.ends); r.state = 'done'; r.t = Date.now()
  const near = r.ends.some((e) => (e.goals ? Math.abs(e.goals[0] - e.goals[1]) < 2 : Math.abs(e.a.time! - e.b.time!) < 1)), c = near ? 'close' : hashText(r.id) % 2 ? 'clever' : 'again'
  if (r.a === ME) r.bc = c; else r.ac = c
}
function matches(b: string, c: string, m: string, x: Record<string, unknown>): unknown {
  const k = state(), set = demoClass.get().settings, mine = progress.get()
  if (!b && m === 'GET') {
    const mates: Mate[] = people().map((p) => ({ id: p.id, name: p.name, opens: opens(p.p), paused: k.paused.includes(p.id), waiting: k.rows.filter((r) => r.a === ME && r.b === p.id && r.state === 'open').length }))
    return { on: set.matches, now: set.matches === 'on', paused: false, all: set.matchAll, opens: opens(mine), mates, cards: [...k.rows].sort((p, q) => q.t - p.t).map(card) } satisfies Lobby
  }
  if (b === 'waiting') return set.matches === 'off' ? { in: 0, out: 0 } : { in: k.rows.filter((r) => r.b === ME && r.state === 'open').length, out: k.rows.filter((r) => r.a === ME && r.state !== 'open' && !r.seen).length }
  if (!b) {
    const to = people().find((p) => p.id === x.to), games = x.games, seed = Number(x.seed)
    if (!to || !validGames(games)) return 'That match cannot be played'
    if (!set.matchAll && !needs(games).every((n) => opens(mine).includes(n) || opens(to.p).includes(n))) return 'Neither of you has opened that kind of match yet'
    if (k.rows.filter((r) => r.a === ME && r.b === to.id && r.state === 'open').length >= MAX_OPEN) return `They have ${MAX_OPEN} challenges from you already. Wait for an answer.`
    const ok = take(games, seed, x.entries)
    if (typeof ok === 'string') return ok
    const r: Row = { id: `s${Date.now().toString(36)}`, a: ME, b: to.id, games, seed, ea: x.entries as Entry[], eb: games.map((g, i) => did(to.id, g, seed, i)), ends: null, won: null, state: 'open', ac: null, bc: null, seen: false, t: Date.now() }
    end(r) // In the sample class they answer at once
    k.rows = [r, ...k.rows].slice(0, 30); save()
    return { id: r.id }
  }
  const r = k.rows.find((q) => q.id === b)
  if (!r) return 'That match is not there any more'
  if (m === 'DELETE') { k.rows = k.rows.filter((q) => q !== r); save(); return { ok: true } }
  if (c === 'decline') { k.rows = k.rows.filter((q) => q !== r); save(); return { ok: true } }
  if (c === 'cheer') { const s = r.a === ME ? 'ac' : 'bc'; r[s] = r[s] === x.kind ? null : String(x.kind); save(); return { ok: true } }
  if (c === 'answer') {
    const ok = take(r.games, r.seed, x.entries)
    if (r.state !== 'open') return 'That match is over'
    if (typeof ok === 'string') return ok
    r.eb = x.entries as Entry[]; end(r); r.seen = true; save()
    return watch(r)
  }
  if (r.a === ME && !r.seen) { r.seen = true; save() }
  return watch(r)
}

// ---------- this week ----------
let table: { week: string; runs: (Run & { program: Program })[]; firsts: First[] } | null = null
function play(week: string, program: Program) {
  const m = leagueMission(week), r = runAll(m.site, program, { maxTime: m.maxTime }, stopEarly(m))
  return judgeRun(r, m).pass ? { time: Math.round(r.t * 100) / 100, blocks: countBlocks(program), bumps: r.events.filter((e) => e.type === 'bump').length } : null
}
function league(week: string) {
  if (table?.week === week) return table
  const model = leagueMission(week).model, runs: (Run & { program: Program })[] = [], firsts: First[] = []
  people().forEach((p, i) => {
    if (i % 7 === 3) return // two of them have not played yet
    const k = dice(`${p.id}${week}`), go = (speed: number, wait: number) => { const program = parsePython(`${speed ? `robot.speed(${speed})\n` : ''}robot.wait(${wait})\n${model}`), r = play(week, program); return r && { ...r, program } }
    const r = go(i % 3 ? Math.round(24 + k * 20) : 0, Math.round(1 + k * 9) / 10), f = go(Math.round(17 + k * 6), 1)
    if (!r) return
    runs.push({ id: `r-${p.id}`, who: p.id, name: p.name, ...r })
    firsts.push({ who: p.id, time: f && i % 2 ? Math.max(f.time, r.time) : r.time })
  })
  return (table = { week, runs, firsts })
}
function mineIn(week: string) { return state().runs.filter((r) => r.week === week).flatMap((r, i) => { const p = parsePython(r.py), x = play(week, p); return x ? [{ id: `mine-${i}`, who: ME, name: 'You', ...x, program: p }] : [] }) }
function view(week: string): LeagueView {
  const k = state(), t = league(week), mine = mineIn(week), posted = k.posted === week, all = [...t.runs, ...(posted ? mine : [])], firsts = [...t.firsts, ...(mine[0] ? [{ who: ME, time: mine[0].time }] : [])]
  const boards = Object.fromEntries((['time', 'blocks', 'clean', 'better'] as BoardId[]).map((b) => [b, around(places(all, b, firsts), ME).map((r) => {
    const n = hashText(`${r.id}${week}`) % 4, kind = ['clever', 'fast', 'clean'][n], own = k.reacts[r.id] ?? null, reacts: Record<string, number> = r.who !== ME && kind ? { [kind]: 1 + (n % 2) } : {}
    if (own) reacts[own] = (reacts[own] ?? 0) + 1
    return { id: r.id, rank: r.rank, name: r.name, time: r.time, blocks: r.blocks, bumps: r.bumps, cut: r.cut, me: r.who === ME, reacts, mine: own }
  })])) as LeagueView['boards']
  return { total: { done: t.runs.length + (mine.length ? 1 : 0), of: people().length + 1 }, best: null, half: false, small: people().length + 1 < SMALL, boards, you: mine.length ? { posted, first: mine[0].time, time: Math.min(...mine.map((r) => r.time)), blocks: Math.min(...mine.map((r) => r.blocks)) } : null }
}

// ---------- crews ----------
const WEEK = 2
function groups(me: boolean) {
  const k = state(), ids = people().map((p) => p.id), l = mix(ids, [], k.mixed).map((g, i) => ({ id: `c${i}`, name: CREW_NAMES[(i * 4 + k.mixed) % CREW_NAMES.length], ids: g }))
  for (const [s, to] of Object.entries(k.crew)) { const c = l.find((q) => q.id === to); if (c) { for (const q of l) q.ids = q.ids.filter((i) => i !== s); c.ids.push(s) } }
  if (me) l.reduce((a, b) => (b.ids.length < a.ids.length ? b : a)).ids.push(ME)
  return l
}
const point = (id: string, w: number) => [3, 2, 2, 1, 3, 2, 1, 0][hashText(`${id}:${w}:crew`) % 8]
function myGot(week: string): Got {
  const runs = mineIn(week), from = Date.parse(week)
  return { module: finished(progress.get(), (t) => t > from - 2 * DAY && t < from + 9 * DAY && weekOf(new Date(t)) === week), league: runs.length > 0, better: runs.length > 1 && Math.min(...runs.map((r) => r.time)) < runs[0].time - 0.05 }
}
function crewRows(me: boolean): { rows: CrewRow[]; l: ReturnType<typeof groups>; got: Got; start: string } {
  const start = addWeeks(weekOf(), -WEEK), got = myGot(weekOf()), l = groups(me), k = state()
  const rows = l.map((c) => { const weeks = Array.from({ length: WEEK + 1 }, (_, w) => Math.round(average(c.ids.filter((i) => !(w === WEEK && k.away.includes(i))).map((i) => (i === ME ? (w === WEEK ? count(got) : 2) : point(i, w)))) * 10) / 10); return { id: c.id, name: c.name, weeks, total: Math.round(weeks.reduce((a, b) => a + b, 0) * 10) / 10, mine: c.ids.includes(ME) } })
  return { rows: rows.sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)), l, got, start }
}
function crews(): CrewsView {
  if (!demoClass.get().settings.crews) return { on: false, start: '', week: 0, rows: [], mates: [], got: null, away: false }
  const { rows, l, got, start } = crewRows(true)
  return { on: true, start, week: WEEK, rows, mates: l.find((c) => c.ids.includes(ME))!.ids.filter((i) => i !== ME).map(nameFor), got, away: false }
}
const PAIRS: [number, number, Spec[], Card['state'], number][] = [[0, 4, ['drive:rover'], 'done', 1], [6, 1, ['sumo'], 'done', 3], [8, 2, ['drive:drone'], 'open', 5], [12, 6, ['football', 'football', 'football'], 'done', 22], [5, 11, [codeChoices(3)[1]], 'declined', 27], [10, 7, ['drive:dog:night'], 'done', 30]]
function desk(): CrewsDesk {
  const k = state(), on = demoClass.get().settings.crews, { rows, l, start } = crewRows(false)
  return {
    on, start: on ? start : '', week: on ? WEEK : 0, rows: on ? rows : [], people: people().map((p) => ({ id: p.id, name: p.name, crew: on ? l.find((c) => c.ids.includes(p.id))?.id ?? null : null, away: k.away.includes(p.id), paused: k.paused.includes(p.id), n: point(p.id, WEEK) })),
    matches: PAIRS.map(([a, b, g, s, h]) => ({ a: people()[a].name, b: people()[b].name, what: g.length > 1 ? `Best of three, ${robotName(g[0]) ? 'driving' : nameOf(g[0]).toLowerCase()}` : nameOf(g[0]), state: s, t: Date.now() - h * 36e5 })),
  }
}
const put = (l: string[], id: string, on: boolean) => (on ? [...new Set([...l, id])] : l.filter((x) => x !== id))

/** One question, answered the way the server would. A string is a reason why not. */
export function answer(path: string, m: string, x: Record<string, unknown>): unknown {
  const u = new URL(path, 'http://x'), [, a, b = '', c = '', d = ''] = u.pathname.split('/').filter(Boolean), k = state(), week = weekOf()
  if (a === 'matches') return matches(b, c, m, x)
  if (a === 'crews') return crews()
  if (a === 'league') {
    if (!b && m === 'GET') return view(u.searchParams.get('week') ?? week)
    if (b === 'run') { const r = league(week).runs.find((q) => q.id === c); return r ? { py: toPython(r.program).text } : 'That run is not on the board any more' }
    if (b === 'post') { k.posted = x.on ? week : ''; save(); return { ok: true } }
    if (b === 'react') { const id = String(x.entry); if (k.reacts[id] === x.kind) delete k.reacts[id]; else k.reacts[id] = String(x.kind); save(); return { ok: true } }
    const r = play(week, x.program as Program)
    if (!r) return 'That program does not finish the mission'
    k.runs = [...k.runs.filter((q) => q.week === week), { week, py: toPython(x.program as Program).text }].slice(-12); save()
    return { ok: true, ...r }
  }
  if (a === 'classes' && c === 'league') {
    const t = league(week)
    return { rows: places(t.runs, 'time').map((r, i) => ({ id: r.who, name: r.name, time: r.time, blocks: r.blocks, first: t.firsts.find((f) => f.who === r.who)?.time ?? r.time, posted: i % 5 !== 3 })), of: people().length } satisfies LeagueDesk
  }
  if (a === 'classes' && c === 'crews' && !d) {
    const id = String(x.student ?? '')
    if (m === 'PUT') {
      if (x.mix) { k.mixed++; k.crew = {} } else if (typeof x.away === 'boolean') k.away = put(k.away, id, x.away); else if (typeof x.paused === 'boolean') k.paused = put(k.paused, id, x.paused); else if (x.crew) k.crew[id] = String(x.crew)
      save()
    }
    return desk()
  }
  return 'Not in the sample class'
}

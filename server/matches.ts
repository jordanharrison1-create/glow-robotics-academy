import { CHEERS, MAX_OPEN, needs, nameOf, opens, overall, robotName, score, settle, validGames, type Card, type Ended, type Entry, type Hand, type Lobby, type OpenId, type Score, type Watch } from '../content/matches.ts'
import { toPython } from '../engine/python.ts'
import type { Progress } from '../engine/progress.ts'
import type { Program } from '../engine/types.ts'
import { newId } from './auth.ts'
import type { Db } from './db.ts'
import { HttpError } from './http.ts'

// Class matches. A challenge holds what its sender did, the other student answers with what they did, and the
// server runs both before it believes either. There are no messages: only a challenge, an answer or a "not this time".

type Row = { id: string; class_id: string; a_id: string; b_id: string; games: string; seed: number; a: string | null; b: string | null; scores: string; ends: string | null; won: -1 | 0 | 1 | null; state: Card['state']; a_cheer: string | null; b_cheer: string | null; a_seen: number; created_at: number; done_at: number; an: string; bn: string }
export type MatchRules = { matches: 'on' | 'lesson' | 'off'; matchAll: boolean }
/** Everything still waiting in one student's list, from the whole class. */
const MOST_IN = 12

export function matchRooms(db: Db, standing: (studentId: string) => Progress) {
  const of = (cls: string, who: string) => db.prepare('SELECT m.*, x.name AS an, y.name AS bn FROM matches m JOIN students x ON x.id = m.a_id JOIN students y ON y.id = m.b_id WHERE m.class_id = ? AND (m.a_id = ? OR m.b_id = ?) ORDER BY m.done_at DESC').all(cls, who, who) as Row[]
  const paused = (id: string) => !!(db.prepare('SELECT no_matches AS n FROM students WHERE id = ?').get(id) as { n: number } | undefined)?.n
  const lesson = (cls: string) => !!db.prepare('SELECT 1 FROM live_lessons WHERE class_id = ? AND until > ?').get(cls, Date.now())
  const now = (cls: string, r: MatchRules) => r.matches === 'on' || (r.matches === 'lesson' && lesson(cls))

  const card = (r: Row, me: string): Card => {
    const mine = r.a_id === me, ends = r.ends ? (JSON.parse(r.ends) as Ended[]) : null, turn = (w: -1 | 0 | 1) => (w < 0 ? -1 : (w === 0) === mine ? 0 : 1)
    return {
      id: r.id, mine, name: mine ? r.bn : r.an, who: mine ? r.b_id : r.a_id, games: JSON.parse(r.games), seed: r.seed, state: r.state, t: r.done_at,
      ...(ends ? { won: turn(r.won!), ends: ends.map((e) => ({ me: mine ? e.a : e.b, them: mine ? e.b : e.a, won: turn(e.won), goals: e.goals && (mine ? e.goals : [e.goals[1], e.goals[0]] as [number, number]), seed: e.seed })), cheer: { mine: mine ? r.a_cheer : r.b_cheer, theirs: mine ? r.b_cheer : r.a_cheer } } : {}),
      fresh: mine && r.state !== 'open' && !r.a_seen,
    }
  }
  const find = (cls: string, me: string, id: string) => {
    const r = of(cls, me).find((x) => x.id === id)
    if (!r) throw new HttpError(404, 'That match is not there any more')
    return r
  }
  function able(cls: string, me: string, r: MatchRules) {
    if (r.matches === 'off') throw new HttpError(403, 'Your teacher has switched class matches off')
    if (!now(cls, r)) throw new HttpError(403, 'Class matches are for lesson time in your class')
    if (paused(me)) throw new HttpError(403, 'Your teacher has paused class matches for you. Ask them about it.')
  }
  /** Runs every entry. Nothing is stored unless all of them work. */
  function take(games: string[], seed: number, raw: unknown): { entries: Entry[]; scores: Score[] } {
    if (!Array.isArray(raw) || raw.length !== games.length) throw new HttpError(400, 'Finish every game first')
    const scores = games.map((g, i) => score(g, seed, i, raw[i]))
    const bad = scores.findIndex((x) => !x)
    if (bad >= 0) throw new HttpError(400, `${nameOf(games[bad])} did not finish when we ran it again. Have another go.`)
    // Only what was asked for goes in the database
    return { entries: raw.map((x: Entry) => ('sticks' in x ? { sticks: x.sticks } : 'program' in x ? { program: x.program } : { brain: x.brain })), scores: scores as Score[] }
  }
  const hands = (s: string | null): Hand[] | null => (s ? (JSON.parse(s) as Entry[]).map((e) => ('program' in e ? { py: toPython(e.program as Program).text } : e)) : null)

  return {
    lobby(cls: string, me: string, r: MatchRules): Lobby {
      const mates = db.prepare('SELECT id, name, no_matches FROM students WHERE class_id = ? AND id <> ? AND last_seen IS NOT NULL ORDER BY name COLLATE NOCASE').all(cls, me) as { id: string; name: string; no_matches: number }[]
      const rows = r.matches === 'off' ? [] : of(cls, me)
      return { on: r.matches, now: now(cls, r), paused: paused(me), all: r.matchAll, opens: opens(standing(me)), cards: rows.map((x) => card(x, me)), mates: r.matches === 'off' ? [] : mates.map((m) => ({ id: m.id, name: m.name, opens: opens(standing(m.id)), paused: !!m.no_matches, waiting: rows.filter((x) => x.state === 'open' && x.a_id === me && x.b_id === m.id).length })) }
    },
    /** How many challenges are waiting, and how many results are new. Cheap enough to ask for on any page. */
    waiting: (cls: string, me: string, r: MatchRules) => (r.matches === 'off' ? { in: 0, out: 0 } : { in: of(cls, me).filter((x) => x.b_id === me && x.state === 'open').length, out: of(cls, me).filter((x) => x.a_id === me && x.state !== 'open' && !x.a_seen).length }),
    send(cls: string, me: string, r: MatchRules, x: Record<string, unknown>) {
      able(cls, me, r)
      const games = x.games, to = String(x.to ?? ''), seed = Number(x.seed)
      if (!validGames(games) || !Number.isInteger(seed) || seed < 1 || seed > 1e9) throw new HttpError(400, 'That match cannot be played')
      if (to === me || !db.prepare('SELECT 1 FROM students WHERE id = ? AND class_id = ?').get(to, cls)) throw new HttpError(404, 'That student is not in your class')
      if (paused(to)) throw new HttpError(403, 'They are not taking matches at the moment')
      if (!r.matchAll) {
        const have = new Set<OpenId>([...opens(standing(me)), ...opens(standing(to))]), want = needs(games).find((n) => !have.has(n))
        if (want) throw new HttpError(403, 'Neither of you has opened that kind of match yet')
      }
      const open = db.prepare("SELECT a_id FROM matches WHERE class_id = ? AND b_id = ? AND state = 'open'").all(cls, to) as { a_id: string }[]
      if (open.filter((o) => o.a_id === me).length >= MAX_OPEN) throw new HttpError(409, `They have ${MAX_OPEN} challenges from you already. Wait for an answer.`)
      if (open.length >= MOST_IN) throw new HttpError(409, 'They have plenty of challenges waiting. Try somebody else.')
      const { entries, scores } = take(games, seed, x.entries), id = newId(), t = Date.now()
      db.prepare('INSERT INTO matches (id, class_id, a_id, b_id, games, seed, a, scores, created_at, done_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(id, cls, me, to, JSON.stringify(games), seed, JSON.stringify(entries), JSON.stringify(scores), t, t)
      return { id }
    },
    open(cls: string, me: string, id: string): Watch {
      const r = find(cls, me, id), mine = r.a_id === me
      if (mine && r.state !== 'open' && !r.a_seen) db.prepare('UPDATE matches SET a_seen = 1 WHERE id = ?').run(id)
      const a = hands(r.a), b = hands(r.b), theirs = mine ? b : a
      // A drive is there to be raced. A program or a brain stays hidden until the answer is in.
      return { card: card(r, me), mine: mine ? a : b, theirs: r.state === 'done' ? theirs : !mine && r.state === 'open' ? theirs!.map((h) => (h.sticks ? { sticks: h.sticks } : {})) : null }
    },
    answer(cls: string, me: string, r: MatchRules, id: string, x: Record<string, unknown>) {
      able(cls, me, r)
      const m = find(cls, me, id)
      if (m.b_id !== me || m.state !== 'open') throw new HttpError(409, 'That match is over')
      const games = JSON.parse(m.games) as string[], { entries, scores } = take(games, m.seed, x.entries), a = JSON.parse(m.a!) as Entry[], sa = JSON.parse(m.scores) as Score[]
      const ends = games.map((g, i) => settle(g, m.seed, i, a[i], entries[i], sa[i], scores[i]))
      db.prepare("UPDATE matches SET b = ?, ends = ?, won = ?, state = 'done', done_at = ? WHERE id = ?").run(JSON.stringify(entries), JSON.stringify(ends), overall(ends), Date.now(), id)
      return this.open(cls, me, id)
    },
    /** What was recorded goes at once. Only "not this time" is left, for the one who asked. */
    decline(cls: string, me: string, id: string) {
      const m = find(cls, me, id)
      if (m.b_id !== me || m.state !== 'open') throw new HttpError(409, 'That match is over')
      db.prepare("UPDATE matches SET state = 'declined', a = NULL, done_at = ? WHERE id = ?").run(Date.now(), id)
    },
    /** The sender takes back a challenge nobody has answered, or clears one that was turned down. */
    drop(cls: string, me: string, id: string) {
      const m = find(cls, me, id)
      if (m.a_id !== me || m.state === 'done') throw new HttpError(409, 'That match has been played')
      db.prepare('DELETE FROM matches WHERE id = ?').run(id)
    },
    cheer(cls: string, me: string, id: string, k: unknown) {
      const m = find(cls, me, id)
      if (m.state !== 'done' || !CHEERS.some(([c]) => c === k)) throw new HttpError(400, 'Unknown reaction')
      const col = m.a_id === me ? 'a_cheer' : 'b_cheer'
      db.prepare(`UPDATE matches SET ${col} = ? WHERE id = ?`).run(m[col] === k ? null : String(k), id)
    },
    /** For the teacher: who is playing whom. */
    desk: (cls: string) => (db.prepare('SELECT m.games, m.state, m.done_at, x.name AS an, y.name AS bn FROM matches m JOIN students x ON x.id = m.a_id JOIN students y ON y.id = m.b_id WHERE m.class_id = ? ORDER BY m.done_at DESC LIMIT 40').all(cls) as Row[]).map((r) => { const g = JSON.parse(r.games) as string[]; return { a: r.an, b: r.bn, what: g.length > 1 ? `Best of three, ${robotName(g[0]) ? 'driving' : g[0].startsWith('code') ? 'code' : nameOf(g[0]).toLowerCase()}` : nameOf(g[0]), state: r.state, t: r.done_at } }),
    copy: (id: string) => (db.prepare('SELECT m.*, x.name AS an, y.name AS bn FROM matches m JOIN students x ON x.id = m.a_id JOIN students y ON y.id = m.b_id WHERE m.a_id = ? OR m.b_id = ?').all(id, id) as Row[]).map((r) => ({ sent: r.a_id === id, games: (JSON.parse(r.games) as string[]).map(nameOf), state: r.state, when: new Date(r.done_at).toISOString(), mine: hands(r.a_id === id ? r.a : r.b), reaction: r.a_id === id ? r.a_cheer : r.b_cheer })),
  }
}

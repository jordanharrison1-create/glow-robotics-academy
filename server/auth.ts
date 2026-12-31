import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import type { Config } from './config.ts'
import { salt, type Db } from './db.ts'
import { cookies, HttpError } from './http.ts'

// Teachers sign in with Google or Microsoft, then wait for approval. Students use a class code and a
// first name, and get a comeback code for other devices. They can also use a school Google or Microsoft account:
// we keep a keyed hash that recognises it next time, never the email. Parents use a code and give us nothing.

export const SESSION_COOKIE = 'glow_sid'
export const STATE_COOKIE = 'glow_oauth'
export type Provider = 'google' | 'microsoft'
export type TeacherWho = { kind: 'teacher'; id: string; name: string; email: string | null; status: 'pending' | 'approved' | 'denied'; admin: boolean; school: string | null; schoolId: string | null }
export type StudentWho = { kind: 'student'; id: string; name: string; classId: string; /** Signed in on a device other people use. */ shared: boolean }
/** A parent or guardian. One sign-in can hold a code for each of their children. */
export type FamilyWho = { kind: 'family'; codes: string[] }
export type Who = TeacherWho | StudentWho | FamilyWho

const b64url = (b: Buffer) => b.toString('base64url')
export const newId = () => randomUUID()
const hash = (s: string) => createHash('sha256').update(s).digest('hex')

/** The database keeps only a hash, so a copy of it can't be used to sign in as anyone. */
export function createSession(db: Db, _cfg: Config, kind: Who['kind'], userId: string, ttl: number) {
  const id = b64url(randomBytes(32))
  db.prepare('INSERT INTO sessions (id, kind, user_id, expires_at, ttl) VALUES (?, ?, ?, ?, ?)').run(hash(id), kind, userId, Date.now() + ttl, ttl)
  return id
}
/** A shared tablet forgets a student after this long unused: longer than a double class, shorter than a lunch and a class. */
export const SHARED_TTL = 100 * 60_000
/** A teacher on a classroom computer: one school day, unless they ask to be remembered. */
export const DAY_TTL = 10 * 3_600_000
/** Someone who keeps coming back stays signed in. Returns the cookie's value, and how long it lasts, when it has been given more time. */
export function extendSession(db: Db, cfg: Config, req: IncomingMessage) {
  const sid = cookies(req)[SESSION_COOKIE]
  if (!sid) return null
  const s = db.prepare('SELECT ttl, kind FROM sessions WHERE id = ?').get(hash(sid)) as { ttl: number | null; kind: string } | undefined
  if (!s || s.ttl === DAY_TTL) return null // a school day is a school day, however busy
  const full = s.ttl ?? cfg.sessionDays * 86_400_000
  const r = db.prepare('UPDATE sessions SET expires_at = ? WHERE id = ? AND expires_at > ? AND expires_at < ?').run(Date.now() + full, hash(sid), Date.now(), Date.now() + full * 0.8)
  return Number(r.changes) ? { sid, ttl: full } : null
}
/** Signs someone out on every device. */
export const endAllSessions = (db: Db, kind: Who['kind'], userId: string) => db.prepare('DELETE FROM sessions WHERE kind = ? AND user_id = ?').run(kind, userId)
export function endSession(db: Db, req: IncomingMessage) {
  const sid = cookies(req)[SESSION_COOKIE]
  if (sid) db.prepare('DELETE FROM sessions WHERE id = ?').run(hash(sid))
}
export function whoami(db: Db, cfg: Config, req: IncomingMessage): Who | null {
  const sid = cookies(req)[SESSION_COOKIE]
  if (!sid) return null
  const s = db.prepare('SELECT kind, user_id, expires_at, ttl FROM sessions WHERE id = ?').get(hash(sid)) as { kind: string; user_id: string; expires_at: number; ttl: number | null } | undefined
  if (!s || s.expires_at < Date.now()) return null
  if (s.kind === 'family') return { kind: 'family', codes: s.user_id.split(',') }
  if (s.kind === 'teacher') {
    const t = db.prepare('SELECT t.id, t.name, t.email, t.provider, t.status, t.asked_school, t.school_id, s.name AS school FROM teachers t LEFT JOIN schools s ON s.id = t.school_id WHERE t.id = ?').get(s.user_id) as Record<string, string | null> | undefined
    if (!t) return null
    const admin = !!t.email && cfg.adminEmails.includes(t.email)
    return { kind: 'teacher', id: t.id!, name: t.name!, email: t.email, status: admin ? 'approved' : (t.status as TeacherWho['status']), admin, school: t.school ?? t.asked_school, schoolId: t.school_id }
  }
  const st = db.prepare('SELECT id, name, class_id FROM students WHERE id = ?').get(s.user_id) as { id: string; name: string; class_id: string } | undefined
  return st ? { kind: 'student', id: st.id, name: st.name, classId: st.class_id, shared: s.ttl === SHARED_TTL } : null
}
export function requireTeacher(who: Who | null): TeacherWho {
  if (who?.kind !== 'teacher') throw new HttpError(401, 'Teacher sign-in needed')
  if (who.status !== 'approved') throw new HttpError(403, 'Your account is waiting for approval')
  return who
}
export function requireAdmin(who: Who | null) {
  const t = requireTeacher(who)
  if (!t.admin) throw new HttpError(403, 'Only Glow Group can open this')
  return t
}
export function requireStudent(who: Who | null): StudentWho {
  if (who?.kind !== 'student') throw new HttpError(401, 'Join a class first')
  return who
}

// No I, O, 0 or 1, which are easy to mix up on a poster
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const randomCode = (len: number) => [...randomBytes(len)].map((x) => ALPHABET[x % ALPHABET.length]).join('')
export const normaliseCode = (c: unknown) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^GLOW/, '').slice(0, 12)

// ---------- Google and Microsoft (OpenID Connect, with PKCE) ----------
function provider(cfg: Config, p: Provider) {
  if (p === 'google' && cfg.google) return { ...cfg.google, auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token' }
  if (p === 'microsoft' && cfg.microsoft) {
    const base = `https://login.microsoftonline.com/${cfg.microsoft.tenant}/oauth2/v2.0`
    return { ...cfg.microsoft, auth: `${base}/authorize`, token: `${base}/token` }
  }
  throw new HttpError(404, 'That sign-in is not set up yet')
}
/** Who is signing in. A student also says which class, by its code. */
export type Intent = { as: 'teacher'; remember?: boolean } | { as: 'student'; code: string; own?: boolean }
export function startSignIn(db: Db, cfg: Config, p: Provider, intent: Intent = { as: 'teacher' }) {
  const pc = provider(cfg, p)
  const state = b64url(randomBytes(24)), verifier = b64url(randomBytes(32))
  db.prepare('INSERT INTO oauth_states (state, verifier, provider, intent, created_at) VALUES (?, ?, ?, ?, ?)').run(state, verifier, p, JSON.stringify(intent), Date.now())
  const q = new URLSearchParams({
    client_id: pc.clientId, redirect_uri: `${cfg.publicUrl}/auth/${p}/callback`, response_type: 'code', scope: 'openid email profile', state,
    code_challenge: b64url(createHash('sha256').update(verifier).digest()), code_challenge_method: 'S256', prompt: 'select_account',
  })
  return { url: `${pc.auth}?${q}`, state }
}
type Claims = { sub?: string; oid?: string; tid?: string; aud?: string; exp?: number; email?: string; preferred_username?: string; email_verified?: boolean; name?: string; given_name?: string; family_name?: string; hd?: string }
/** Microsoft puts every personal account (Hotmail, Outlook.com) under this one tenant. */
const PERSONAL = '9188040d-6c67-4c5b-b112-36a304b66dad'
export type SignedIn = { as: 'teacher'; id: string; remember: boolean } | { as: 'student'; own: boolean; code: string; account: string; first: string; initial: string }
/** The token comes straight from the provider over TLS, using our secret, so its signature needs no second check. */
function decode(t: string): Claims {
  try { return JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString('utf8')) as Claims } catch { throw new HttpError(502, 'Sign-in failed. Please try again.') }
}
export async function finishSignIn(db: Db, cfg: Config, p: Provider, code: string, state: string, fromCookie: string | undefined, fetchImpl: typeof fetch = fetch): Promise<SignedIn> {
  const row = db.prepare('SELECT verifier, provider, intent, created_at FROM oauth_states WHERE state = ?').get(state) as { intent: string | null; verifier: string; provider: string; created_at: number } | undefined
  db.prepare('DELETE FROM oauth_states WHERE state = ?').run(state)
  // The cookie proves that the browser finishing sign-in is the one that started it.
  if (!row || row.provider !== p || fromCookie !== state || Date.now() - row.created_at > 15 * 60_000) throw new HttpError(400, 'Sign-in ran out of time. Please try again.')
  const pc = provider(cfg, p)
  const r = await fetchImpl(pc.token, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({ client_id: pc.clientId, client_secret: pc.clientSecret, code, code_verifier: row.verifier, grant_type: 'authorization_code', redirect_uri: `${cfg.publicUrl}/auth/${p}/callback` }),
  })
  if (!r.ok) throw new HttpError(502, 'Sign-in failed. Please try again.')
  const c = decode(((await r.json()) as { id_token?: string }).id_token ?? '')
  if (c.aud !== pc.clientId || !c.sub || (c.exp ?? 0) * 1000 < Date.now()) throw new HttpError(502, 'Sign-in failed. Please try again.')
  if (p === 'google' && !c.email_verified) throw new HttpError(403, 'Verify your Google email first')
  const intent = JSON.parse(row.intent ?? '{"as":"teacher"}') as Intent, sub = p === 'microsoft' && c.oid ? `${c.tid}:${c.oid}` : c.sub
  if (intent.as === 'student') {
    // School accounts only, so a young person's own account is never linked to a class. The email is not kept, or even passed on.
    if (p === 'google' ? !c.hd : !c.tid || c.tid === PERSONAL) throw new HttpError(403, 'Use your school account, or type your first name instead.')
    return { as: 'student', own: intent.own === true, code: intent.code, account: createHmac('sha256', salt(db)).update(`${p}:${sub}`).digest('hex'), first: c.given_name ?? c.name ?? '', initial: c.family_name?.[0] ?? '' }
  }
  // Microsoft lets an organisation write any address into "email", so only the sign-in name is trusted there.
  const email = ((p === 'microsoft' ? c.preferred_username : c.email) ?? '').toLowerCase() || null
  return { as: 'teacher', remember: intent.as === 'teacher' && intent.remember === true, id: upsertTeacher(db, p, sub, email, c.name || email || 'Teacher') }
}
export function upsertTeacher(db: Db, p: string, sub: string, email: string | null, name: string) {
  const old = db.prepare('SELECT id FROM teachers WHERE provider = ? AND sub = ?').get(p, sub) as { id: string } | undefined
  const id = old?.id ?? newId()
  if (old) db.prepare('UPDATE teachers SET email = ?, name = ? WHERE id = ?').run(email, name.slice(0, 80), id)
  else db.prepare('INSERT INTO teachers (id, provider, sub, email, name, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, p, sub, email, name.slice(0, 80), Date.now())
  // Someone Glow Group is expecting goes straight in. The invitation is used once.
  const inv = email && (db.prepare('SELECT school_id FROM invites WHERE email = ?').get(email) as { school_id: string } | undefined)
  if (inv) {
    db.prepare("UPDATE teachers SET status = 'approved', school_id = ? WHERE id = ? AND status = 'pending'").run(inv.school_id, id)
    db.prepare('DELETE FROM invites WHERE email = ?').run(email)
  }
  return id
}

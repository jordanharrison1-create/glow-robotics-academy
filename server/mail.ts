import type { Config } from './config.ts'

// Short alerts to Glow Group and to teachers. Never a student's name or work.

export type Mail = { to?: string[]; subject: string; text: string }
export function mailer(cfg: Config, fetchImpl: typeof fetch = fetch) {
  return async (m: Mail): Promise<boolean> => {
    const c = cfg.mail, to = m.to ?? c?.to ?? []
    if (!c || !to.length) return false
    try {
      const r = await fetchImpl('https://api.brevo.com/v3/smtp/email', {
        method: 'POST', signal: AbortSignal.timeout(15_000), headers: { 'api-key': c.key, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ sender: { name: 'Robotics & Coding Academy', email: c.from }, to: to.map((email) => ({ email })), subject: m.subject.replace(/[\r\n]+/g, ' ').slice(0, 150), textContent: `${m.text}\n\nRobotics & Coding Academy\n${cfg.publicUrl}` }),
      })
      if (!r.ok) console.error('mail', r.status)
      return r.ok
    } catch (e) { console.error('mail', (e as Error).message); return false }
  }
}

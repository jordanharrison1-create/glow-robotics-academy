import { useEffect, useState } from 'react'
import { api, ApiError, student, useBackend } from './client.ts'

// Class matches, the class table and crews ask for everything through here. In the preview there is no server and no
// class, so a sample class answers instead, in the same words. Every page that uses it says so.

export const useSample = () => useBackend((b) => b.status === 'demo' && !b.me?.user)
/** Who these pages are for: a signed-in student, the sample class, or nobody yet. */
export const usePlayer = () => { const me = useBackend(student), sample = useSample(); return { me, sample, in: !!me || sample, id: me?.user?.id ?? '' } }
export async function ask<T>(sample: boolean, path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  if (!sample) return api<T>(path, init)
  const { answer } = await import('./sample.ts')
  const r = answer(path, init.method ?? (init.body !== undefined ? 'POST' : 'GET'), (init.body ?? {}) as Record<string, unknown>)
  if (typeof r === 'string') throw new ApiError(400, r)
  return r as T
}
/** Challenges to answer and results not yet seen. Nought until it is known, and nought if it can't be. */
export function useWaiting() {
  const { sample, in: on, id, me } = usePlayer(), [n, setN] = useState({ in: 0, out: 0 }), off = me?.class.settings.matches === 'off'
  useEffect(() => { let live = true; if (on && !off) ask<{ in: number; out: number }>(sample, '/api/matches/waiting').then((w) => live && setN(w), () => null); return () => { live = false } }, [on, sample, id, off])
  return n
}

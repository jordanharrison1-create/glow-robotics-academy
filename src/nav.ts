import { useSyncExternalStore } from 'react'
import { movePage } from './ui/motion.ts'
// Pages are plain #names, such as #m3-2 or #league, so any page can be bookmarked or sent.
// The public pages also have real addresses, such as /schools, for search engines and shared links. server/pages.ts lists the same ones.
const PATHS: Record<string, string> = { '/schools': 'schools', '/parents': 'family', '/robots': 'robots', '/privacy': 'privacy', '/privacy-students': 'privacy-students' }
const here = () => { const h = decodeURIComponent(location.hash.slice(1)); return h || (location.href.endsWith('#') ? '' : PATHS[location.pathname.replace(/\/+$/, '')] ?? '') }
if (typeof addEventListener === 'function') addEventListener('hashchange', () => { if (PATHS[location.pathname.replace(/\/+$/, '')]) history.replaceState(null, '', `/${location.hash}`) })
export const useHash = () => useSyncExternalStore((f) => { const g = () => movePage(f); addEventListener('hashchange', g); return () => removeEventListener('hashchange', g) }, here)
export const go = (h: string) => { location.hash = h }

import { useSyncExternalStore } from 'react'
import { movePage } from './ui/motion.ts'
// Pages are plain #names, such as #m3-2 or #league, so any page can be bookmarked or sent.
export const useHash = () => useSyncExternalStore((f) => { const g = () => movePage(f); addEventListener('hashchange', g); return () => removeEventListener('hashchange', g) }, () => decodeURIComponent(location.hash.slice(1)))
export const go = (h: string) => { location.hash = h }

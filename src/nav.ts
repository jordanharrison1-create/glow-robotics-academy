import { useSyncExternalStore } from 'react'
// Pages are plain #names, such as #m3-2 or #league, so any page can be bookmarked or sent.
export const useHash = () => useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, () => decodeURIComponent(location.hash.slice(1)))
export const go = (h: string) => { location.hash = h }

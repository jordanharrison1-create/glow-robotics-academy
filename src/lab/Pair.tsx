import { useEffect, useState } from 'react'
import { makeStore } from '../store.ts'
import { Icon } from '../ui/icons.tsx'

// Pair mode: one person holds the device, the other reads and plans. They swap every 5 minutes.
const SWAP = 5 * 60
const pair = makeStore({ start: 0, turn: 0 })
export function PairBar() {
  const p = pair.use((x) => x)
  const [, tick] = useState(0)
  useEffect(() => {
    if (!pair.get().start) pair.set({ start: Date.now(), turn: 0 })
    const t = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [])
  const left = Math.max(0, SWAP - Math.floor((Date.now() - p.start) / 1000))
  const names = p.turn % 2 ? ['Person B', 'Person A'] : ['Person A', 'Person B']
  return (
    <div className={left ? 'pair' : 'pair due'} role={left ? undefined : 'status'}>
      <Icon id="users" size={18} />
      <span><b>{names[0]}</b> drives, <b>{names[1]}</b> navigates</span>
      {left ? <span className="mono">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span> : <button className="btn sm main" onClick={() => pair.set({ start: Date.now(), turn: p.turn + 1 })}>Swap now</button>}
    </div>
  )
}

import { useId } from 'react'
import type { Fruit } from '../../content/learn.ts'

/** A fruit, drawn from its own skin colour, so that the printed cards and the screen match. */
export function FruitPic({ x, size = 72 }: { x: Fruit; size?: number }) {
  const id = useId().replace(/:/g, ''), stem = '#5b4126'
  const body = { apple: 'M50 30c-7-8-28-9-34 8-6 18 6 48 22 50 5 1 8-2 12-2s7 3 12 2c16-2 28-32 22-50-6-17-27-16-34-8Z', banana: 'M22 14c4-2 9-1 10 3 3 24 18 42 46 46 7 1 10 5 8 10-2 6-9 8-17 9C38 86 17 60 17 27c0-6 1-11 5-13Z', lemon: 'M12 52c3-3 5-6 8-12 7-12 20-18 32-18s24 6 31 17c3 5 5 8 7 12-2 5-4 8-7 13-7 11-19 17-31 17S27 75 20 64c-3-5-5-8-8-12Z', pear: 'M50 14c9 0 14 8 15 19 1 10 17 19 17 34 0 14-14 22-32 22s-32-8-32-22c0-15 16-24 17-34 1-11 6-19 15-19Z' }[x.shape]
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs><radialGradient id={`${id}l`} cx=".34" cy=".28" r=".85"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".35" stopColor="#fff" stopOpacity=".05" /><stop offset="1" stopColor="#000" stopOpacity=".42" /></radialGradient></defs>
      {x.shape !== 'banana' && x.shape !== 'lemon' && <path d={x.shape === 'apple' ? 'M50 33c-1-8 1-14 6-19' : 'M50 16c0-5 2-8 5-10'} fill="none" stroke={stem} strokeWidth="3.500" strokeLinecap="round" />}
      <path d={body} fill={x.skin} /><path d={body} fill={`url(#${id}l)`} />
      {x.shape === 'banana' && <><path d="M23 14l-4-8 8-2 5 12Z" fill={stem} /><path d="M83 66l7 3-3 7-7 1Z" fill="#3a2a1a" /><path d="M26 24c4 24 20 42 48 48" fill="none" stroke="#000" strokeOpacity=".16" strokeWidth="2" /></>}
      {/spotty|ripe b/i.test(x.name) && x.shape === 'banana' && [[24, 34, 2.4], [31, 50, 3], [43, 62, 2.2], [56, 72, 3.2], [36, 60, 1.6], [66, 75, 1.8]].map(([a, b, r]) => <circle key={a} cx={a} cy={b} r={r} fill="#4a3112" opacity={x.id === 'b2' ? 0.3 : 0.75} />)}
    </svg>
  )
}

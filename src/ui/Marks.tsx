// The small shapes from the Glow Group logo, redrawn as fine lit lines. Decoration only.

const D = {
  tri: 'M12 4 21 19H3Z', plus: 'M12 4v16M4 12h16', x: 'M5 5l14 14M19 5 5 19', wave: 'M2 12q2.5-6 5 0t5 0 5 0 5 0', dot: 'M12 8a4 4 0 1 0 .01 0Z', gem: 'M12 5l7 7-7 7-7-7Z', rays: 'M5 19 2 8M12 17V3M19 19l4-10',
} as const
export type MarkId = keyof typeof D
export type Tone = 'teal' | 'coral' | 'amber' | 'blue'
/** [shape, tone, left %, top %, size, tilt] */
export type MarkSpot = [MarkId, Tone, number, number, number, number?]
export function Marks({ at }: { at: MarkSpot[] }) {
  return (
    <span className="marks" aria-hidden="true">
      {at.map(([id, tone, x, y, size, r = 0], i) => (
        <svg key={i} viewBox="0 0 24 24" className={`mk c-${tone}`} style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, rotate: `${r}deg`, animationDelay: `${-i * 1.7}s` }}><path d={D[id]} /></svg>
      ))}
    </span>
  )
}
export const SET_A: MarkSpot[] = [['tri', 'teal', 91, 16, 30, 24], ['plus', 'coral', 84, 62, 20, 12], ['wave', 'amber', 72, 12, 34, -8], ['x', 'blue', 96, 78, 16], ['dot', 'amber', 78, 84, 9]]
export const SET_B: MarkSpot[] = [['wave', 'coral', 4, 12, 34, 6], ['gem', 'teal', 92, 20, 18, 10], ['plus', 'amber', 96, 74, 20], ['tri', 'blue', 2, 82, 22, -20]]
/** Each module and place keeps one of the four logo colours everywhere it appears. */
export const TONES: Tone[] = ['teal', 'coral', 'amber', 'blue']
export const toneOf = (n: number): Tone => TONES[((n % 4) + 4) % 4]

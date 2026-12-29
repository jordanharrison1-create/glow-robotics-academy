/** Each module and place keeps one of four quiet tones everywhere it appears. */
export type Tone = 'teal' | 'coral' | 'amber' | 'blue'
export const TONES: Tone[] = ['teal', 'coral', 'amber', 'blue']
export const toneOf = (n: number): Tone => TONES[((n % 4) + 4) % 4]

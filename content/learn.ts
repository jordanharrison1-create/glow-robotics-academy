// Rules or learning? The same sorting job done two ways: by rules a student writes, and by a small learner
// that copies its nearest examples. It is a real one (three nearest neighbours), it runs on this page, and
// nothing is sent anywhere. The two measurements for each fruit are made up but sensible.

export type Kind = 'banana' | 'apple'
export type Fruit = { id: string; name: string; /** Length divided by width. */ long: number; /** 0 is not yellow at all, 10 is as yellow as it gets. */ yellow: number; is: Kind | 'other'; shape: 'banana' | 'apple' | 'lemon' | 'pear'; skin: string }
const f = (id: string, name: string, shape: Fruit['shape'], long: number, yellow: number, skin: string, is: Fruit['is']): Fruit => ({ id, name, shape, long, yellow, skin, is })

/** Fruit with labels, to test rules on and to teach from. */
export const KNOWN: Fruit[] = [
  f('b1', 'Banana', 'banana', 3.6, 9, '#e8c22e', 'banana'), f('a1', 'Red apple', 'apple', 1, 1, '#a8242c', 'apple'), f('b2', 'Ripe banana', 'banana', 3.9, 8, '#dcae24', 'banana'), f('a2', 'Green apple', 'apple', 1.1, 3, '#7fa33c', 'apple'),
  f('b3', 'Short banana', 'banana', 2.7, 9, '#efcf47', 'banana'), f('a3', 'Pink apple', 'apple', 1.1, 2, '#c65a5e', 'apple'), f('a4', 'Small red apple', 'apple', 0.9, 1, '#8f1d2a', 'apple'), f('b4', 'Spotty banana', 'banana', 3.4, 6, '#b98a26', 'banana'),
]
/** Fruit nobody has shown either of them. */
export const STRANGE: Fruit[] = [
  f('s1', 'Yellow apple', 'apple', 1, 9, '#e6c23c', 'apple'), f('s2', 'Green banana', 'banana', 3.5, 2, '#7d9c3a', 'banana'), f('s3', 'Lemon', 'lemon', 1.5, 9, '#f0d648', 'other'), f('s4', 'Pear', 'pear', 1.6, 5, '#aeb04a', 'other'), f('s5', 'Very ripe banana', 'banana', 3.3, 2, '#4c3722', 'banana'),
]
export type Rule = { on: 'long' | 'yellow'; op: '>' | '<'; n: number; then: Kind }
export const SENSES = { long: { name: 'Length for its width', short: 'long', min: 0.5, max: 4, step: 0.1 }, yellow: { name: 'How yellow, out of 10', short: 'yellow', min: 0, max: 10, step: 1 } } as const
/** Reads the rules from the top. The first one that is true decides. */
export function byRules(x: Fruit, rules: Rule[], other: Kind): { say: Kind; line: number } {
  const i = rules.findIndex((r) => (r.op === '>' ? x[r.on] > r.n : x[r.on] < r.n))
  return { say: i < 0 ? other : rules[i].then, line: i }
}
const gap = (a: Pick<Fruit, 'long' | 'yellow'>, b: Fruit) => Math.hypot((a.long - b.long) / 3.5, (a.yellow - b.yellow) / 10)
/** Copies the nearest three examples it has been shown. It can say which ones, and nothing more than that. */
export function byExample(x: Pick<Fruit, 'long' | 'yellow'>, shown: Fruit[]): { say: Kind; near: Fruit[] } | null {
  if (!shown.length) return null
  const near = [...shown].sort((a, b) => gap(x, a) - gap(x, b)).slice(0, shown.length < 3 ? 1 : 3)
  return { say: near.filter((n) => n.is === 'banana').length * 2 > near.length ? 'banana' : 'apple', near }
}
export const right = (x: Fruit, say: Kind) => x.is === say

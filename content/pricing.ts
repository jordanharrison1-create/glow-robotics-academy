export const PRICE = { each: 12, min: 300, cap: 1250, workshopOff: 0.25 }
export function quote(students: number, workshop: boolean) {
  const n = Math.max(1, Math.min(2000, Math.round(students) || 1))
  const base = n * PRICE.each
  const list = Math.min(PRICE.cap, Math.max(PRICE.min, base))
  const off = workshop ? Math.round(list * PRICE.workshopOff * 100) / 100 : 0
  return { n, base, list, off, total: list - off, why: base < PRICE.min ? 'minimum' as const : base > PRICE.cap ? 'cap' as const : null }
}

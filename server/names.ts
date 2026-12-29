/** First name or nickname only: no emails, numbers or surnames, so we hold as little as possible. */
export function cleanName(raw: unknown) {
  const w = String(raw ?? '').normalize('NFC').replace(/\S+@\S+/g, '').replace(/[^\p{L}\p{M}' -]/gu, '').trim().split(/\s+/)
  const n = (w[0] ?? '').slice(0, 20), up = (s: string) => s[0].toLocaleUpperCase('en-IE') + s.slice(1)
  // "Aoife M" is allowed, so that two students called Aoife can be told apart.
  return n ? up(n) + (w.length === 2 && w[1].length === 1 ? ` ${up(w[1])}` : '') : ''
}
// A short list of words nobody should see on a class board. It can't catch everything, which is why
// teachers can rename anyone. Whole-word words are checked exactly, so names like Cassidy still work.
const ANYWHERE = ['fuck', 'shit', 'cunt', 'nigg', 'fagg', 'wank', 'bitch', 'whore', 'slut', 'retard', 'hitler', 'nazi', 'penis', 'vagina', 'pussy', 'porn', 'rapist', 'gobshite', 'knacker', 'paedo', 'pedo']
const EXACT = ['ass', 'arse', 'cock', 'dick', 'tit', 'tits', 'cum', 'sex', 'gay', 'fag', 'feck', 'gee', 'prick', 'admin', 'teacher']
const SWAP: Record<string, string> = { '@': 'a', '3': 'e', '1': 'i', '0': 'o', $: 's', '5': 's' }
export function nameAllowed(name: string) {
  const n = name.replace(/ \p{L}$/u, '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[@310$5]/g, (c) => SWAP[c]).replace(/[^a-z]/g, '')
  const flat = n.replace(/(.)\1{2,}/g, '$1')
  return !ANYWHERE.some((w) => n.includes(w) || flat.includes(w)) && !EXACT.includes(n)
}
/** The same check for a mission's name or brief, word by word, and with l e t t e r s spaced out. */
export function textAllowed(t: string) {
  const words = t.split(/\s+/), spaced = words.map((w) => (w.length === 1 ? w : ' ')).join('').split(' ')
  return [...words, ...spaced].every((w) => nameAllowed(w) || /^(teachers?|admin)\W*$/i.test(w))
}

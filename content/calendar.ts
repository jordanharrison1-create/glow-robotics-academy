// When schools are shut, so a class plan lands on real lesson days. Post-primary dates are from Department
// of Education circular 0018/2026, which covers 2026/27 to 2028/29. Schools can differ by a day or two.

const SHUT: [from: string, to: string, why: string][] = [
  ['2026-10-26', '2026-10-30', 'October mid-term'], ['2026-12-23', '2027-01-05', 'Christmas'], ['2027-02-01', '2027-02-01', "St Brigid's Day"], ['2027-02-15', '2027-02-19', 'February mid-term'], ['2027-03-17', '2027-03-17', "St Patrick's Day"], ['2027-03-20', '2027-04-04', 'Easter'], ['2027-05-03', '2027-05-03', 'May bank holiday'],
  ['2027-10-25', '2027-10-29', 'October mid-term'], ['2027-12-23', '2028-01-05', 'Christmas'], ['2028-02-07', '2028-02-07', "St Brigid's Day"], ['2028-02-21', '2028-02-25', 'February mid-term'], ['2028-03-17', '2028-03-17', "St Patrick's Day"], ['2028-04-08', '2028-04-23', 'Easter'], ['2028-05-01', '2028-05-01', 'May bank holiday'],
  ['2028-10-30', '2028-11-03', 'October mid-term'], ['2028-12-23', '2029-01-07', 'Christmas'], ['2029-02-05', '2029-02-05', "St Brigid's Day"], ['2029-02-12', '2029-02-16', 'February mid-term'], ['2029-03-24', '2029-04-08', 'Easter'], ['2029-05-07', '2029-05-07', 'May bank holiday'],
]
export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']
const at = (iso: string) => new Date(`${iso}T12:00:00Z`)
export const iso = (d: Date) => d.toISOString().slice(0, 10)
export const goodDate = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(+at(x)) && iso(at(x)) === x
export const shut = (day: string) => SHUT.find(([a, b]) => day >= a && day <= b)?.[2] ?? null
export const sayDate = (day: string, long = false) => at(day).toLocaleDateString('en-IE', { weekday: 'short', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC' }).replace(',', '')

export type Slot = { date: string; /** The break the class has just come back from. */ after?: string }
/** The dates of the next `n` lessons on the chosen weekdays (1 is Monday), missing out holidays. */
export function planDates(start: string, days: number[], n: number): Slot[] {
  if (!goodDate(start) || !days.length) return []
  const out: Slot[] = [], d = at(start)
  let missed: string | undefined
  for (let i = 0; i < 800 && out.length < n; i++, d.setUTCDate(d.getUTCDate() + 1)) {
    if (!days.includes(d.getUTCDay())) continue
    const why = shut(iso(d))
    if (why) { missed = why; continue }
    out.push(missed && out.length ? { date: iso(d), after: missed } : { date: iso(d) })
    missed = undefined
  }
  return out
}
/** Post-primary classes end about the last day of May. */
export const pastSummer = (slots: Slot[]) => { const a = slots[0]?.date, z = slots.at(-1)?.date; if (!a || !z) return false; const y = +a.slice(0, 4) + (a.slice(5, 7) >= '08' ? 1 : 0); return z > `${y}-05-31` }

const line = (s: string) => s.replace(/([\\,;])/g, '\\$1')
/** The plan as a calendar file, for Google Calendar, Outlook or a phone. */
export function calendarFile(name: string, items: { date: string; title: string; note: string }[], stamp: string) {
  const next = (x: string) => { const d = at(x); d.setUTCDate(d.getUTCDate() + 1); return iso(d) }, flat = (x: string) => x.replaceAll('-', '')
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Glow Group//Robotics and Coding Academy//EN', ...items.flatMap((x, i) => ['BEGIN:VEVENT', `UID:${flat(x.date)}-${i}-${name.replace(/\W/g, '')}@robotics-coding-academy`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${flat(x.date)}`, `DTEND;VALUE=DATE:${flat(next(x.date))}`, `SUMMARY:${line(`${name}: ${x.title}`)}`, `DESCRIPTION:${line(x.note)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n')
}

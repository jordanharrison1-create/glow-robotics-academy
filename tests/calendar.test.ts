import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calendarFile, goodDate, pastSummer, planDates, shut } from '../content/calendar.ts'

test('a weekly plan misses out holidays and says so', () => {
  const p = planDates('2027-01-11', [1], 12)
  assert.deepEqual(p.map((x) => x.date), ['2027-01-11', '2027-01-18', '2027-01-25', '2027-02-08', '2027-02-22', '2027-03-01', '2027-03-08', '2027-03-15', '2027-04-05', '2027-04-12', '2027-04-19', '2027-04-26'])
  assert.equal(p[8].after, 'Easter')
  assert.ok(!pastSummer(p))
  for (const d of p) assert.equal(shut(d.date), null)
})
test('more than one day a week, and bad input', () => {
  assert.deepEqual(planDates('2026-09-02', [2, 4], 3).map((x) => x.date), ['2026-09-03', '2026-09-08', '2026-09-10'])
  assert.deepEqual(planDates('2027-02-30', [1], 3), [])
  assert.deepEqual(planDates('2027-01-11', [], 3), [])
  assert.ok(!goodDate('2027-13-01') && goodDate('2027-01-01'))
  assert.ok(pastSummer(planDates('2027-04-12', [1], 12)))
})
test('the calendar file has one all-day event for each lesson', () => {
  const f = calendarFile('TY, A', [{ date: '2027-01-31', title: 'Sense', note: 'x; y' }], '20270101T000000Z')
  assert.match(f, /DTSTART;VALUE=DATE:20270131\r\nDTEND;VALUE=DATE:20270201\r\nSUMMARY:TY\\, A: Sense\r\nDESCRIPTION:x\\; y/)
})

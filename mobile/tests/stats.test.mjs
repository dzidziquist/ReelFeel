import './hooks.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { computeInsights, inYear, yearsOf } = await import('../lib/stats.js')

const e = (watched_on, id, media_type = 'film', rating = 4) => ({ watched_on, rating, emotions: [], media: { id, media_type, runtime: 100 } })
const diary = [e('2027-01-01', 'a'), e('2026-12-31', 'a', 'film', 2), e('2026-03-02', 'b'), e('2026-03-01', 't', 'tv'), e('2026-03-01', 't', 'tv'), e('2025-06-01', 'c')]

test('years are listed newest first', () => assert.deepEqual(yearsOf(diary), ['2027', '2026', '2025']))
test('films and shows are counted once, entries every time', () => {
  const s = computeInsights(diary)
  assert.deepEqual([s.totalMovies, s.totalTV, s.totalEntries], [3, 1, 6])
})
test('one year covers January 1 to December 31 only', () => {
  const s = computeInsights(inYear(diary, '2026'))
  assert.deepEqual([s.totalMovies, s.totalTV, s.totalEntries, s.avgRating, s.topMonth], [2, 1, 4, 3.5, 2])
  assert.equal(inYear(diary, null).length, 6)
})
test('an empty diary has no stats, and no error', () => {
  const s = computeInsights([])
  assert.deepEqual([s.totalMovies, s.avgRating, s.topMonth, s.streak], [0, null, null, 0])
})
test('the streak survives until the end of today', () => {
  assert.equal(computeInsights([e('2027-01-01', 'a'), e('2026-12-31', 'b')], new Date(2027, 0, 2, 9)).streak, 2)
})

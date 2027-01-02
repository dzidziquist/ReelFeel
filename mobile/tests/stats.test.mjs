import './hooks.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { computeInsights, earlierWatch, inYear, timesWatched, yearsOf } = await import('../lib/stats.js')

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

const w = (watched_on, tmdb_id, season_number, episode_number) => ({
  watched_on, season_number, episode_number,
  media: { id: `${season_number === undefined ? 'film' : 'tv'}:${tmdb_id}`, tmdb_id, media_type: season_number === undefined ? 'film' : 'tv' },
})
test('a film seen before, in any year, is a rewatch', () => {
  const seen = [w('2026-05-01', 7), w('2025-05-01', 7)]
  const film = { tmdb_id: '7', media_type: 'movie' }
  assert.equal(earlierWatch(seen, { ...film, watched_on: '2027-01-01' }).watched_on, '2026-05-01')
  assert.equal(earlierWatch(seen, { ...film, watched_on: '2024-01-01' }), undefined)   // filling in an older watch
  assert.equal(earlierWatch(seen, { tmdb_id: 7, media_type: 'tv', watched_on: '2027-01-01' }), undefined)
})
test('a new episode is not a rewatch, the same one is', () => {
  const seen = [w('2026-05-01', 7, 1, 2), w('2026-05-01', 7, null, null)]
  const show = { tmdb_id: 7, media_type: 'tv', watched_on: '2027-01-01' }
  assert.equal(earlierWatch(seen, { ...show, season_number: '1', episode_number: '3' }), undefined)
  assert.ok(earlierWatch(seen, { ...show, season_number: '1', episode_number: '2' }))
  assert.equal(earlierWatch(seen, { ...show, season_number: '', episode_number: '' }), undefined)
})
test('the badge counts film rewatches and repeated episodes, not episodes', () => {
  const t = timesWatched([w('2025-01-01', 1), w('2026-01-01', 1), w('2026-01-01', 2, 1, 1), w('2026-01-02', 2, 1, 2), w('2026-01-03', 3, 1, 1), w('2026-01-04', 3, 1, 1)])
  assert.deepEqual([...t], [['film:1', 2], ['tv:2', 1], ['tv:3', 2]])
})

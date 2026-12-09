// Web demo stand-in for lib/queries.js: same functions, backed by sample data
// kept in memory, so the demo on dzidziquist.com never touches Supabase.
import { CATALOG, EMOTIONS, DEMO_USER, DEMO_PROFILE, byTmdb, norm, mediaRow, seedState } from './catalog'
import { toLocalDateString, addDaysToDateString } from '../dates'

const state = seedState()
let profile = { ...DEMO_PROFILE }

const tick = () => new Promise(r => setTimeout(r, 120))
const mediaById = id => CATALOG.find(m => m.id === id)
const emotionsFor = ids => ids.map(id => EMOTIONS.find(e => e.id === id)).filter(Boolean)
const fullEntry = e => ({ ...e, media: mediaRow(mediaById(e.media_id)), emotions: emotionsFor(e.emotion_ids) })
const byDate = (a, b) => b.watched_on.localeCompare(a.watched_on) || b.id - a.id

export const watchKey = item => `${norm(item.media_type)}:${item.tmdb_id}`

export async function getEmotions() { await tick(); return EMOTIONS }

export async function getDiary() {
  await tick()
  return [...state.entries].sort(byDate).map(fullEntry)
}

export async function getOrCreateMedia(tmdbId, mediaType) {
  const m = byTmdb(tmdbId, mediaType)
  if (!m) throw new Error('That title is not in the demo.')
  return mediaRow(m)
}

export async function createEntry({ tmdb_id, media_type, rating, watched_on, review, rewatch, emotion_ids = [], season_number, episode_number }) {
  await tick()
  const media = await getOrCreateMedia(tmdb_id, media_type)
  const entry = {
    id: state.nextEntry++, media_id: media.id, rating, watched_on, review: review || '', rewatch: !!rewatch,
    season_number: season_number || null, episode_number: episode_number || null,
    created_at: new Date().toISOString(), emotion_ids,
  }
  state.entries.push(entry)
  state.watchlist = state.watchlist.filter(w => w.media_id !== media.id)
  return entry
}

export async function updateEntry(id, { rating, watched_on, review, rewatch, emotion_ids = [], season_number, episode_number }) {
  await tick()
  const e = state.entries.find(x => x.id === id)
  if (e) Object.assign(e, { rating, watched_on, review: review || '', rewatch: !!rewatch, emotion_ids, season_number: season_number || null, episode_number: episode_number || null })
}

export async function deleteEntry(id) {
  await tick()
  state.entries = state.entries.filter(e => e.id !== id)
}

export function invalidateInsightsCache() {}

export async function getInsights() {
  await tick()
  const now = new Date()
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  let totalMovies = 0, totalTV = 0, ratingSum = 0, ratingCount = 0, thisMonth = 0, totalRuntime = 0
  const emotionCount = {}
  for (const e of state.entries) {
    const m = mediaById(e.media_id)
    if (m.media_type === 'film') totalMovies++; else totalTV++
    if (e.rating) { ratingSum += Number(e.rating); ratingCount++ }
    if (e.watched_on.startsWith(month)) thisMonth++
    totalRuntime += m.runtime || 0
    for (const em of emotionsFor(e.emotion_ids)) {
      emotionCount[em.name] ??= { count: 0, name: em.name, icon: em.icon }
      emotionCount[em.name].count++
    }
  }
  const days = [...new Set(state.entries.map(e => e.watched_on))].sort((a, b) => b.localeCompare(a))
  const today = toLocalDateString(now)
  let streak = 0
  const latest = days.find(d => d <= today)
  if (latest === today || latest === addDaysToDateString(today, -1)) {
    let expected = latest
    for (const d of days) {
      if (d > today) continue
      if (d !== expected) break
      streak++
      expected = addDaysToDateString(expected, -1)
    }
  }
  const sorted = Object.values(emotionCount).sort((a, b) => b.count - a.count)
  return {
    totalMovies, totalTV, totalEntries: state.entries.length,
    avgRating: ratingCount ? ratingSum / ratingCount : null,
    thisMonth, totalRuntime, streak,
    topEmotion: sorted[0] ?? null, topEmotions: sorted.slice(0, 3),
  }
}

export async function getLibrary(type) {
  await tick()
  const ids = [...new Set(state.entries.map(e => e.media_id))]
  return ids.map(mediaById).filter(m => !type || m.media_type === type).map(mediaRow)
}

export async function getMedia(tmdbId, mediaType) {
  await tick()
  const m = byTmdb(tmdbId, mediaType)
  const row = mediaRow(m)
  const entries = state.entries.filter(e => e.media_id === m.id).sort(byDate)
    .map(e => ({ ...e, media: row, emotions: emotionsFor(e.emotion_ids) }))
  const avg = entries.length ? entries.reduce((s, e) => s + Number(e.rating), 0) / entries.length : null
  return { media: { ...row, cast: m.cast }, entries, avg_rating: avg }
}

export async function getWatchlist() {
  await tick()
  return [...state.watchlist].sort((a, b) => b.added_at.localeCompare(a.added_at))
    .map(w => ({ id: w.id, added_at: w.added_at, media: mediaRow(mediaById(w.media_id)) }))
}

export async function addToWatchlist(tmdbId, mediaType) {
  await tick()
  const media = await getOrCreateMedia(tmdbId, mediaType)
  if (!state.watchlist.some(w => w.media_id === media.id))
    state.watchlist.push({ id: state.nextWatch++, media_id: media.id, added_at: new Date().toISOString() })
}

export async function removeFromWatchlist(mediaId) {
  await tick()
  state.watchlist = state.watchlist.filter(w => w.media_id !== mediaId)
}

export async function isInWatchlist(mediaId) {
  return state.watchlist.some(w => w.media_id === mediaId)
}

export async function removeFromWatchlistByTmdbId(tmdbId, mediaType) {
  const m = byTmdb(tmdbId, mediaType)
  if (m) await removeFromWatchlist(m.id)
}

export async function getProfile() {
  await tick()
  return {
    id: DEMO_USER.id, email: DEMO_USER.email, username: DEMO_USER.user_metadata.username,
    display_name: profile.display_name, bio: profile.bio, avatar_url: null, created_at: DEMO_USER.created_at,
  }
}

export async function upsertProfile({ display_name, bio }) {
  await tick()
  profile = { display_name, bio }
}

export async function getWatchStates(items) {
  const result = new Map()
  for (const item of items ?? []) {
    const m = byTmdb(item.tmdb_id, item.media_type)
    if (!m) continue
    const ratings = state.entries.filter(e => e.media_id === m.id).map(e => Number(e.rating)).filter(Boolean)
    const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null
    const inWatchlist = state.watchlist.some(w => w.media_id === m.id)
    if (!ratings.length && !inWatchlist) continue
    result.set(watchKey(m), { watched: ratings.length > 0, liked: avg != null && avg >= 4, rated: ratings.length > 0, inWatchlist })
  }
  return result
}

export async function getRecommendationSeeds() {
  const seen = new Set()
  const seeds = []
  for (const e of [...state.entries].sort((a, b) => b.rating - a.rating || byDate(a, b))) {
    const m = mediaById(e.media_id)
    if (e.rating < 3.5 || seen.has(m.tmdb_id)) continue
    seen.add(m.tmdb_id)
    seeds.push({ tmdb_id: m.tmdb_id, media_type: m.media_type, title: m.title, rating: Number(e.rating), tier: 'entry', score: e.rating / 5 })
  }
  return seeds.slice(0, 6)
}

export async function getUserGenreAffinity() {
  const tally = {}
  for (const e of state.entries) {
    if (e.rating < 3.5) continue
    for (const g of mediaById(e.media_id).genres) tally[g] = (tally[g] ?? 0) + e.rating / 5
  }
  return Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([g]) => g)
}

export async function deleteAllMyData() {
  throw new Error('Deleting data is turned off in the demo.')
}

export async function deleteMyAccount() {
  throw new Error('Deleting the account is turned off in the demo.')
}

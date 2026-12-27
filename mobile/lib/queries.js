// The diary, watchlist and profile, read from and written to this phone.
import { fetchTMDBDetail, TMDB_IMG } from './tmdb'
import { toLocalDateString, addDaysToDateString } from './dates'
import { EMOTIONS } from '../constants/emotions'
import { loadStore, mediaKey, mutate, newId, resetTime } from './localStore'

const toURL      = p => p ? `${TMDB_IMG}/w500${p}`      : null
const toBackdrop = p => p ? `${TMDB_IMG}/original${p}`  : null

function fmtMedia(m) {
  return { ...m, poster_url: toURL(m.poster_path), backdrop_url: toBackdrop(m.backdrop_path) }
}

// 'movie' is an older name for 'film'. Stored rows always say 'film'.
const normType = t => (t === 'movie' ? 'film' : t)

// TMDB numbers films and TV shows separately, so a tmdb_id alone is ambiguous.
// Key for the Map returned by getWatchStates, and the id of a stored title.
export const watchKey = mediaKey

const findMedia = (store, tmdbId, mediaType) =>
  [...store.media.values()].find(m =>
    m.tmdb_id === Number(tmdbId) && (!mediaType || m.media_type === normType(mediaType)))

const newest = (a, b) => (a < b ? 1 : a > b ? -1 : 0)
const byDate = (a, b) => newest(a.watched_on, b.watched_on) || newest(a.created_at, b.created_at) || newest(a.id, b.id)

const allEmotions = store => [...EMOTIONS, ...store.emotion.values()]

function fmtEntry(store, e) {
  const { emotion_ids, ...rest } = e
  const emotions = allEmotions(store)
  return {
    ...rest,
    media:    fmtMedia(store.media.get(e.media_id)),
    emotions: emotion_ids.map(id => emotions.find(x => x.id === id)).filter(Boolean),
  }
}

// ── Emotions ──────────────────────────────────────────────────
export async function getEmotions() {
  return allEmotions(await loadStore()).sort((a, b) =>
    a.category.localeCompare(b.category) || a.sort_order - b.sort_order || a.name.localeCompare(b.name))
}

// ── Media ─────────────────────────────────────────────────────
// Details for a title that is about to be saved: the stored copy, or TMDB's.
async function mediaDetails(tmdbId, mediaType) {
  const existing = findMedia(await loadStore(), tmdbId, mediaType)
  if (existing) return existing
  const { cast, ...detail } = await fetchTMDBDetail(Number(tmdbId), normType(mediaType))
  return detail
}

// Inside a mutation: the stored row for `details`, plus the write that adds it if it is new.
function ensureMedia(store, details) {
  const existing = findMedia(store, details.tmdb_id, details.media_type)
  if (existing) return { media: existing, puts: [] }
  const media = { ...details, id: mediaKey(details) }
  return { media, puts: [['media', media.id, media]] }
}

export async function getMedia(tmdbId, mediaType) {
  const store = await loadStore()
  const media = findMedia(store, tmdbId, mediaType)
  if (!media) {
    // Not saved yet: fetch from TMDB and return without storing
    const detail = await fetchTMDBDetail(Number(tmdbId), mediaType || 'film')
    return { media: { ...fmtMedia(detail), id: null }, entries: [], avg_rating: null }
  }
  const entries = [...store.entry.values()]
    .filter(e => e.media_id === media.id).sort(byDate).map(e => fmtEntry(store, e))
  const avg = entries.length
    ? entries.reduce((s, e) => s + Number(e.rating), 0) / entries.length
    : null
  return { media: fmtMedia(media), entries, avg_rating: avg }
}

// ── Diary ─────────────────────────────────────────────────────
export async function getDiary() {
  const store = await loadStore()
  return [...store.entry.values()].sort(byDate).map(e => fmtEntry(store, e))
}

export async function createEntry({ tmdb_id, media_type, rating, watched_on, review, rewatch, emotion_ids = [], season_number, episode_number }) {
  const details = await mediaDetails(tmdb_id, media_type)
  return mutate(store => {
    const { media, puts } = ensureMedia(store, details)
    const entry = {
      id: newId(), media_id: media.id, watched_on, rating,
      review: review || '', rewatch: !!rewatch,
      season_number: season_number || null, episode_number: episode_number || null,
      created_at: new Date().toISOString(), emotion_ids: [...emotion_ids],
    }
    // Logging a title takes it off the watchlist
    const dels = [...store.watchlist.values()]
      .filter(w => w.media_id === media.id).map(w => ['watchlist', w.id])
    return { puts: [...puts, ['entry', entry.id, entry]], dels, result: entry }
  })
}

export async function updateEntry(id, { rating, watched_on, review, rewatch, emotion_ids = [], season_number, episode_number }) {
  return mutate(store => {
    const entry = store.entry.get(id)
    if (!entry) throw new Error('This entry no longer exists.')
    return { puts: [['entry', entry.id, {
      ...entry, rating, watched_on, review: review || '', rewatch: !!rewatch, emotion_ids: [...emotion_ids],
      season_number: season_number || null, episode_number: episode_number || null,
    }]] }
  })
}

export async function deleteEntry(id) {
  return mutate(() => ({ dels: [['entry', id]] }))
}

// ── Insights ──────────────────────────────────────────────────
export async function getInsights() {
  const store   = await loadStore()
  const entries = [...store.entry.values()].map(e => fmtEntry(store, e))
  const now     = new Date()
  const month   = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

  let totalMovies = 0, totalTV = 0, ratingSum = 0, ratingCount = 0
  let thisMonth = 0, totalRuntime = 0
  const emotionCount = {}

  for (const e of entries) {
    if (e.media.media_type === 'film') totalMovies++
    else totalTV++
    if (e.rating) { ratingSum += Number(e.rating); ratingCount++ }
    if (e.watched_on.startsWith(month)) thisMonth++
    totalRuntime += e.media.runtime || 0
    for (const em of e.emotions) {
      emotionCount[em.name] ??= { count: 0, name: em.name, icon: em.icon }
      emotionCount[em.name].count++
    }
  }

  // Streak: consecutive calendar days with at least one entry, ending today
  // (or yesterday, so the streak survives until the end of today).
  const uniqueDays = [...new Set(entries.map(e => e.watched_on).filter(Boolean))].sort((a, b) => b.localeCompare(a))
  const today      = toLocalDateString(now)
  const yesterday  = addDaysToDateString(today, -1)
  let streak = 0
  const latest = uniqueDays.find(d => d <= today)
  if (latest === today || latest === yesterday) {
    let expected = latest
    for (const day of uniqueDays) {
      if (day > today) continue
      if (day === expected) {
        streak++
        expected = addDaysToDateString(expected, -1)
      } else {
        break
      }
    }
  }

  const topEmotions = Object.values(emotionCount).sort((a, b) => b.count - a.count).slice(0, 3)
  return {
    totalMovies,
    totalTV,
    totalEntries: entries.length,
    avgRating:    ratingCount ? (ratingSum / ratingCount) : null,
    thisMonth,
    totalRuntime,
    streak,
    topEmotion:   topEmotions[0] ?? null,
    topEmotions,
  }
}

// ── Library ───────────────────────────────────────────────────
export async function getLibrary(type) {
  const store = await loadStore()
  const ids = new Set([...store.entry.values()].map(e => e.media_id))
  return [...ids].map(id => store.media.get(id))
    .filter(m => !type || m.media_type === normType(type))
    .map(fmtMedia)
}

// ── Watchlist ─────────────────────────────────────────────────
export async function getWatchlist() {
  const store = await loadStore()
  return [...store.watchlist.values()]
    .sort((a, b) => newest(a.added_at, b.added_at) || newest(a.id, b.id))
    .map(w => ({ id: w.id, added_at: w.added_at, media: fmtMedia(store.media.get(w.media_id)) }))
}

export async function addToWatchlist(tmdbId, mediaType) {
  const details = await mediaDetails(tmdbId, mediaType)
  return mutate(store => {
    const { media, puts } = ensureMedia(store, details)
    if ([...store.watchlist.values()].some(w => w.media_id === media.id)) return {}
    // One row per title, so adding it on two devices is still one row
    const row = { id: media.id, media_id: media.id, added_at: new Date().toISOString() }
    return { puts: [...puts, ['watchlist', row.id, row]] }
  })
}

export async function removeFromWatchlist(mediaId) {
  return mutate(store => ({
    dels: [...store.watchlist.values()].filter(w => w.media_id === mediaId).map(w => ['watchlist', w.id]),
  }))
}

export async function isInWatchlist(mediaId) {
  if (!mediaId) return false
  return [...(await loadStore()).watchlist.values()].some(w => w.media_id === mediaId)
}

export async function removeFromWatchlistByTmdbId(tmdbId, mediaType) {
  const media = findMedia(await loadStore(), tmdbId, mediaType)
  if (media) await removeFromWatchlist(media.id)
}

// ── Profile ───────────────────────────────────────────────────
export async function getProfile() {
  const profile = (await loadStore()).profile.get('me')
  return { display_name: profile?.display_name ?? '', created_at: profile?.created_at ?? null }
}

export async function upsertProfile({ display_name }) {
  return mutate(store => ({
    puts: [['profile', 'me', { created_at: new Date().toISOString(), ...store.profile.get('me'), display_name }]],
  }))
}

// ── Watch States (batch, for home feed badges) ────────────────
/**
 * For a list of { tmdb_id, media_type } items, return a
 * Map<watchKey(item), { watched, liked, rated, inWatchlist }>.
 * Used by the Home screen to decorate poster cards.
 */
export async function getWatchStates(items) {
  const store  = await loadStore()
  const wanted = new Set((items ?? []).map(watchKey))
  const saved  = new Set([...store.watchlist.values()].map(w => w.media_id))
  const byMedia = new Map()
  for (const e of store.entry.values()) {
    if (!byMedia.has(e.media_id)) byMedia.set(e.media_id, [])
    byMedia.get(e.media_id).push(e)
  }

  const result = new Map()
  for (const m of store.media.values()) {
    if (!wanted.has(watchKey(m))) continue
    const entries = byMedia.get(m.id) ?? []
    const ratings = entries.map(e => Number(e.rating)).filter(Boolean)
    const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null
    result.set(watchKey(m), {
      watched:     entries.length > 0,
      liked:       avg != null && avg >= 4,
      rated:       ratings.length > 0,
      inWatchlist: saved.has(m.id),
    })
  }
  return result
}

// ── Recommendation seeds ──────────────────────────────────────
/**
 * Returns up to 6 seeds (3 films + 3 TV) ranked by:
 *   score = (rating / 5) * recency * emotionBoost
 * where recency uses a 180-day half-life and emotionBoost = 1.1 if the
 * entry has any emotions tagged (signals engagement beyond the rating).
 * Watchlist items fill remaining slots scored by their own recency.
 */
export async function getRecommendationSeeds() {
  const entries = await topRated()
  const wl      = (await getWatchlist()).slice(0, 10)

  const today = new Date()
  const seen  = new Set()
  const films = []
  const shows = []

  for (const row of entries) {
    const m = row.media
    if (seen.has(watchKey(m))) continue
    const daysSince    = Math.max(0, (today - new Date(row.watched_on)) / 86400000)
    const recency      = 1 / (1 + daysSince / 180)
    const emotionBoost = row.emotions.length > 0 ? 1.1 : 1.0
    const seed = {
      tmdb_id:    m.tmdb_id,
      media_type: m.media_type,
      title:      m.title,
      rating:     Number(row.rating),
      tier:       'entry',
      score:      (Number(row.rating) / 5) * recency * emotionBoost,
    }
    seen.add(watchKey(m))
    if (m.media_type === 'film') films.push(seed)
    else                         shows.push(seed)
  }

  films.sort((a, b) => b.score - a.score)
  shows.sort((a, b) => b.score - a.score)

  // Up to 3 of each type for diversity, then backfill from the stronger pool
  const entrySeeds = []
  const filmSlots  = Math.min(films.length, 3)
  const tvSlots    = Math.min(shows.length, 3)
  entrySeeds.push(...films.slice(0, filmSlots), ...shows.slice(0, tvSlots))
  if (entrySeeds.length < 6) {
    const extra = [...films.slice(filmSlots), ...shows.slice(tvSlots)]
      .sort((a, b) => b.score - a.score)
    entrySeeds.push(...extra.slice(0, 6 - entrySeeds.length))
  }

  // Watchlist fills any remaining slots with recency-weighted scores
  const wlSeeds = []
  for (const row of wl) {
    if (entrySeeds.length + wlSeeds.length >= 6) break
    const m = row.media
    if (seen.has(watchKey(m))) continue
    const daysSince = Math.max(0, (today - new Date(row.added_at)) / 86400000)
    wlSeeds.push({
      tmdb_id:    m.tmdb_id,
      media_type: m.media_type,
      title:      m.title,
      rating:     null,
      tier:       'watchlist',
      score:      0.25 * (1 / (1 + daysSince / 60)),
    })
    seen.add(watchKey(m))
  }

  return [...entrySeeds, ...wlSeeds].slice(0, 6)
}

// The 30 best-rated entries the user liked (3.5 stars and up).
async function topRated() {
  return (await getDiary())
    .filter(e => Number(e.rating) >= 3.5)
    .sort((a, b) => Number(b.rating) - Number(a.rating))
    .slice(0, 30)
}

/**
 * Returns the user's top 7 preferred genres weighted by rating,
 * so a genre from a 5★ entry contributes more than one from a 3.5★ entry.
 */
export async function getUserGenreAffinity() {
  const tally = {}
  for (const e of await topRated()) {
    for (const genre of (e.media.genres ?? [])) {
      tally[genre] = (tally[genre] ?? 0) + Number(e.rating) / 5
    }
  }
  return Object.entries(tally)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([g]) => g)
}

// ── Delete everything ─────────────────────────────────────────
export async function deleteAllMyData() {
  return mutate(store => {
    const at = resetTime(store)
    const ids = kind => [...store[kind].keys()]
    return {
      raw: true,
      dels: ['entry', 'watchlist', 'media'].flatMap(kind => ids(kind).map(id => [kind, id])),
      puts: [
        // Also covers rows on other devices that have not reached this phone yet
        ['deleted', 'all', at],
        ...['entry', 'watchlist'].flatMap(kind => ids(kind).map(id => ['deleted', `${kind}:${id}`, at])),
        ['meta', 'clear_icloud', true],
      ],
    }
  })
}

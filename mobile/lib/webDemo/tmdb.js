// Web demo stand-in for lib/tmdb.js: the same functions, answered from the
// made-up catalogue so the demo never calls TMDB.
import { CATALOG, byTmdb, listItem } from './catalog'

export const TMDB_IMG = ''

const tick = () => new Promise(r => setTimeout(r, 150))
const films = () => CATALOG.filter(m => m.media_type === 'film')
const shows = () => CATALOG.filter(m => m.media_type === 'tv')
const rotate = (list, n) => [...list.slice(n), ...list.slice(0, n)]

export async function searchTMDB(query) {
  await tick()
  const q = query.trim().toLowerCase()
  if (!q) return []
  return CATALOG.filter(m => m.title.toLowerCase().includes(q) || m.genres.some(g => g.toLowerCase().includes(q))).map(listItem)
}

export async function getTrending() { await tick(); return rotate(CATALOG, 3).slice(0, 12).map(listItem) }
export async function getNowPlaying() { await tick(); return films().filter(m => !listItem(m).comingSoon).slice(0, 8).map(listItem) }
export async function getPopularTV() { await tick(); return rotate(shows(), 1).map(listItem) }
export async function getUpcoming() { await tick(); return films().filter(m => listItem(m).comingSoon).map(listItem) }
export async function getAiringToday() { await tick(); return shows().slice(0, 4).map(listItem) }

export async function fetchTMDBDetail(tmdbId, mediaType) {
  await tick()
  const m = byTmdb(tmdbId, mediaType)
  return { ...m, media_type: m.media_type }
}

export async function getTVSeasons(tmdbId) {
  await tick()
  const m = byTmdb(tmdbId, 'tv')
  const count = 2 + (m.id % 2)
  return Array.from({ length: count }, (_, i) => ({
    season_number: i + 1, name: `Season ${i + 1}`, episode_count: 8,
    poster_url: m.poster_url, air_date: `${m.year - count + i + 1}-03-01`,
  }))
}

const EPISODE_NAMES = ['Pilot', 'The Long Way Round', 'Signals', 'Open Water', 'What We Keep', 'Halfway', 'Night Shift', 'Homecoming']

export async function getTVEpisodes(tmdbId, seasonNumber) {
  await tick()
  const m = byTmdb(tmdbId, 'tv')
  return EPISODE_NAMES.map((name, i) => ({
    episode_number: i + 1, name, overview: `Episode ${i + 1} of season ${seasonNumber}.`,
    still_url: m.backdrop_url, runtime: m.runtime, vote_average: 7 + ((i * 3) % 20) / 10,
    air_date: `${m.year}-0${Math.min(9, i + 1)}-1${i % 9}`,
  }))
}

export async function discoverByGenre(genreIds, mediaType = 'movie') {
  await tick()
  const type = mediaType === 'tv' ? 'tv' : 'film'
  return CATALOG.filter(m => m.media_type === type && m.genre_ids.some(id => genreIds.includes(id))).map(listItem)
}

export async function getRecommendations(tmdbId) {
  await tick()
  const seed = byTmdb(tmdbId)
  if (!seed) return []
  return CATALOG.filter(m => m.tmdb_id !== seed.tmdb_id && m.genres.some(g => seed.genres.includes(g))).map(listItem)
}

export async function checkInTheatres(tmdbId) {
  const m = byTmdb(tmdbId, 'film')
  return !!m && m.year >= 2025 && !listItem(m).comingSoon
}

export async function checkReleaseStatus(tmdbId) {
  const m = byTmdb(tmdbId, 'film')
  const soon = !!m && listItem(m).comingSoon
  return {
    inTheatres: await checkInTheatres(tmdbId),
    comingSoonTheatres: soon, comingSoonStreaming: false,
    theatreDate: soon ? m.release_date : null, streamingDate: null,
  }
}

export async function getWatchProviders() {
  return { link: null, streaming: [], rent: [], buy: [] }
}

// Numbers worked out from diary entries, as returned by getDiary().
import { addDaysToDateString, toLocalDateString } from './dates'

/** The years that have entries, newest first: ['2027', '2026'] */
export const yearsOf = entries =>
  [...new Set(entries.map(e => e.watched_on?.slice(0, 4)).filter(Boolean))].sort().reverse()

export const inYear = (entries, year) =>
  year ? entries.filter(e => e.watched_on?.startsWith(year)) : entries

// What counts as the same thing watched again: the film, or the exact episode.
// Null for a show logged without an episode, as that could be any part of it.
function watchOf({ tmdb_id, media_type }, season, episode) {
  if (media_type !== 'tv') return `film:${Number(tmdb_id)}`
  return season && episode ? `tv:${Number(tmdb_id)}:${Number(season)}:${Number(episode)}` : null
}

/** The latest entry for the same film or episode, up to `watched_on`. Undefined if there is none. */
export function earlierWatch(entries, { tmdb_id, media_type, season_number, episode_number, watched_on }) {
  const same = watchOf({ tmdb_id, media_type }, season_number, episode_number)
  return same && entries
    .filter(e => e.watched_on <= watched_on && watchOf(e.media, e.season_number, e.episode_number) === same)
    .reduce((latest, e) => (latest && latest.watched_on >= e.watched_on ? latest : e), undefined) || undefined
}

/** How often each title was watched, by media id. For a show, its most watched episode. */
export function timesWatched(entries) {
  const watches = new Map(), times = new Map()
  for (const e of entries) {
    const watch = watchOf(e.media, e.season_number, e.episode_number)
    if (!watch) continue
    watches.set(watch, (watches.get(watch) ?? 0) + 1)
    times.set(e.media.id, Math.max(times.get(e.media.id) ?? 0, watches.get(watch)))
  }
  return times
}

/** Films and shows are counted once each, however many entries they have. */
export function computeInsights(entries, now = new Date()) {
  const month   = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`

  const films = new Set(), shows = new Set()
  let ratingSum = 0, ratingCount = 0
  let thisMonth = 0, totalRuntime = 0
  const emotionCount = {}
  const monthCount = Array(12).fill(0)

  for (const e of entries) {
    ;(e.media.media_type === 'film' ? films : shows).add(e.media.id)
    if (e.rating) { ratingSum += Number(e.rating); ratingCount++ }
    if (e.watched_on.startsWith(month)) thisMonth++
    monthCount[Number(e.watched_on.slice(5, 7)) - 1]++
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
    totalMovies:  films.size,
    totalTV:      shows.size,
    totalEntries: entries.length,
    avgRating:    ratingCount ? (ratingSum / ratingCount) : null,
    thisMonth,
    // 0 for January. Only means something for entries from one year
    topMonth:     entries.length ? monthCount.indexOf(Math.max(...monthCount)) : null,
    totalRuntime,
    streak,
    topEmotion:   topEmotions[0] ?? null,
    topEmotions,
  }
}

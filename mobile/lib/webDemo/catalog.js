// Made-up films and shows for the web demo on dzidziquist.com.
// Posters are drawn here as SVG, so the demo fetches nothing.

const GENRE_IDS = {
  Action: 28, Adventure: 12, Animation: 16, Comedy: 35, Crime: 80, Documentary: 99,
  Drama: 18, Fantasy: 14, History: 36, Horror: 27, Music: 10402, Mystery: 9648,
  Romance: 10749, 'Sci-Fi': 878, Thriller: 53, Family: 10751,
}

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
// base64, because react-native-web re-encodes "utf8," SVG data URIs and breaks them.
const svgUri = svg => `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`

function art({ bg, fg, shape }, w, h) {
  const cx = w / 2, cy = h * 0.42, r = Math.min(w, h) * 0.26
  const shapes = {
    sun:    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fg}"/><rect y="${cy}" width="${w}" height="${h - cy}" fill="${bg}" opacity=".88"/>`,
    ring:   `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${fg}" stroke-width="${r * 0.22}"/>`,
    wave:   `<path d="M0 ${cy} Q${w / 4} ${cy - r} ${w / 2} ${cy} T${w} ${cy} V${h} H0Z" fill="${fg}" opacity=".9"/>`,
    stripes:[0, 1, 2, 3, 4, 5].map(i => `<rect y="${h * 0.12 + i * h * 0.08}" width="${w}" height="${h * 0.035}" fill="${fg}" opacity="${0.35 + i * 0.1}"/>`).join(''),
    peaks:  `<path d="M0 ${h * 0.62} L${w * 0.3} ${h * 0.3} L${w * 0.5} ${h * 0.48} L${w * 0.72} ${h * 0.22} L${w} ${h * 0.6} V${h} H0Z" fill="${fg}"/>`,
    door:   `<path d="M${cx - r * 0.7} ${h * 0.7} V${cy} A${r * 0.7} ${r * 0.7} 0 0 1 ${cx + r * 0.7} ${cy} V${h * 0.7}Z" fill="${fg}"/>`,
    grid:   [0, 1, 2].flatMap(row => [0, 1, 2].map(col => `<rect x="${w * 0.14 + col * w * 0.25}" y="${h * 0.14 + row * h * 0.15}" width="${w * 0.2}" height="${h * 0.12}" rx="6" fill="${fg}" opacity="${0.3 + ((row + col) % 3) * 0.3}"/>`)).join(''),
  }
  return `<rect width="${w}" height="${h}" fill="${bg}"/>${shapes[shape]}`
}

function poster(title, a) {
  const w = 500, h = 750
  const words = title.toUpperCase().split(' ')
  const lines = []
  for (const word of words) {
    const last = lines[lines.length - 1]
    if (last && (last + ' ' + word).length <= 11) lines[lines.length - 1] = last + ' ' + word
    else lines.push(word)
  }
  // A poster can't load the app's fonts, so each line is squeezed to fit the width.
  const size = lines.length > 2 ? 64 : 76
  const text = lines.map((l, i) => {
    const fit = Math.min(428, l.length * size * 0.5)
    return `<text x="36" y="${h - 150 - (lines.length - 1 - i) * size * 1.05}" textLength="${fit}" lengthAdjust="spacingAndGlyphs" font-family="Anton, Impact, 'Arial Narrow', sans-serif" font-weight="700" font-size="${size}" fill="${a.text ?? '#fff'}">${esc(l)}</text>`
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${art(a, w, h)}${text}</svg>`
  return svgUri(svg)
}

function backdrop(a) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">${art(a, 1280, 720)}</svg>`
  return svgUri(svg)
}

const CAST = ['Ama Owusu', 'Theo Marsh', 'Lina Okafor', 'Kwesi Darko', 'Mara Lind', 'Jonah Reyes', 'Efua Hayford', 'Sol Bergman', 'Nia Asante', 'Rafael Kim', 'Abena Quaye', 'Hugo Ferro']
const castFor = n => [0, 1, 2, 3].map(i => {
  const name = CAST[(n * 3 + i) % CAST.length]
  return { id: 7000 + n * 10 + i, name, character: ['Lead', 'Partner', 'Rival', 'Friend'][i], profile_path: null }
})

// [title, type, year, genres, runtime, rating, art, overview, tagline]
const SEEDS = [
  ['The Glass Conductor', 'film', 2025, ['Drama', 'Music'], 118, 8.3, { bg: '#1b1f3b', fg: '#e8c468', shape: 'ring' }, 'A young conductor inherits an orchestra and the secrets of the man who built it.', 'Every note has a past.'],
  ['Drifting Parallel', 'film', 2025, ['Drama', 'Sci-Fi'], 112, 7.8, { bg: '#0f3b47', fg: '#7fd1c7', shape: 'wave' }, 'Two strangers find their lives running side by side in different timelines.', 'Same life. Different line.'],
  ['Before We Disappear', 'film', 2024, ['Drama', 'Romance'], 94, 8.1, { bg: '#3b1f2b', fg: '#f2a07b', shape: 'sun' }, 'Two old friends meet up the night before one of them leaves for good.', 'One last night.'],
  ['Hollow Signal', 'film', 2025, ['Thriller', 'Sci-Fi'], 105, 7.5, { bg: '#111', fg: '#ff5c5c', shape: 'ring' }, 'A radio operator picks up a message that should not exist.', 'Someone is listening.'],
  ['Velvet Undertow', 'film', 2024, ['Drama', 'History', 'Music'], 134, 8.2, { bg: '#2a0f1f', fg: '#d94f7a', shape: 'door' }, 'A jazz club in 1960s Havana ends up at the centre of a political storm.', 'The music never stopped.'],
  ['Salt & Shadow', 'film', 2024, ['Documentary'], 88, 7.9, { bg: '#20303a', fg: '#c9d6df', shape: 'wave' }, 'A film crew follows a deep-sea fisherman through a hard winter.', ''],
  ['Night Cartography', 'film', 2025, ['Fantasy', 'Adventure'], 102, 7.4, { bg: '#0b1026', fg: '#9db4ff', shape: 'grid' }, 'A mapmaker charts cities that only exist after midnight.', 'Some streets only appear in the dark.'],
  ['The Featherweight', 'film', 2024, ['Drama'], 107, 7.9, { bg: '#5a1e12', fg: '#f4d35e', shape: 'stripes' }, 'A retired boxer trains a teenager who reminds him of himself.', ''],
  ['Bloom Protocol', 'film', 2025, ['Sci-Fi', 'Thriller'], 116, 7.1, { bg: '#0f2a1c', fg: '#8be28b', shape: 'sun' }, 'Scientists race to contain a plant that is learning fast.', 'It is growing. It is learning.'],
  ['Last Known Position', 'film', 2024, ['Action', 'Thriller'], 109, 7.3, { bg: '#dfe7ee', fg: '#26435a', shape: 'peaks', text: '#14222e' }, 'A rescue pilot searches for a missing plane over frozen mountains.', ''],
  ['A Map of Quiet', 'film', 2024, ['Drama', 'Music'], 91, 7.7, { bg: '#e9dfcf', fg: '#9c6b4e', shape: 'ring', text: '#3a2a20' }, 'After losing her voice, a singer finds new ways to make music.', ''],
  ['The Amber Coast', 'film', 2023, ['Mystery', 'Drama'], 98, 7.2, { bg: '#c8741c', fg: '#fff0cf', shape: 'sun' }, 'A seaside town changes when a strange ship arrives at dawn.', ''],
  ['Jollof Wars', 'film', 2025, ['Comedy', 'Family'], 96, 7.0, { bg: '#d8431f', fg: '#ffd166', shape: 'grid' }, 'Two rival aunties turn a family wedding into a cooking contest.', 'May the best pot win.'],
  ['Paper Moons', 'film', 2025, ['Animation', 'Family'], 89, 8.0, { bg: '#24345c', fg: '#f6e7b4', shape: 'sun' }, 'A girl folds a paper moon that floats out of her window and across the city.', ''],
  ['Low Tide Heist', 'film', 2024, ['Crime', 'Comedy'], 101, 6.9, { bg: '#0d4d5c', fg: '#ffcf56', shape: 'stripes' }, 'Three retirees plan a robbery that only works at low tide.', ''],
  ['Under the Cellar', 'film', 2025, ['Horror'], 93, 6.8, { bg: '#0a0a0a', fg: '#7a1c1c', shape: 'door' }, 'A family finds a second staircase under their new house.', 'Do not go down twice.'],
  ['Fracture Season', 'tv', 2025, ['Thriller', 'Drama'], 45, 8.0, { bg: '#1c1c1c', fg: '#e0e0e0', shape: 'peaks' }, 'Six strangers must work together to get through a run of impossible choices.', ''],
  ['Meridian', 'tv', 2024, ['Drama', 'Adventure'], 52, 8.4, { bg: '#2b2340', fg: '#ffb347', shape: 'ring' }, 'A geologist finds evidence that rewrites human history.', ''],
  ['Kitchen Hours', 'tv', 2025, ['Comedy'], 28, 7.6, { bg: '#f3efe6', fg: '#e05a47', shape: 'grid', text: '#2a1d1a' }, 'Life in a tiny Accra restaurant, one service at a time.', ''],
  ['The Lighthouse Files', 'tv', 2024, ['Mystery', 'Crime'], 48, 7.9, { bg: '#13293d', fg: '#f9dc5c', shape: 'stripes' }, 'A small-town detective reopens cases her father never closed.', ''],
  ['Green Thumbs', 'tv', 2025, ['Documentary', 'Family'], 32, 7.4, { bg: '#28452f', fg: '#b6e3a6', shape: 'wave' }, 'Gardeners from around the world grow food in the smallest spaces.', ''],
  ['Orbit Kids', 'tv', 2025, ['Animation', 'Sci-Fi'], 22, 7.8, { bg: '#1f1147', fg: '#ff7bd5', shape: 'ring' }, 'Three friends run a space station while the grown-ups sleep.', ''],
]

const today = new Date()
const isoDaysFrom = n => new Date(today.getTime() + n * 86400000).toISOString().slice(0, 10)

export const CATALOG = SEEDS.map(([title, media_type, year, genres, runtime, rating, a, overview, tagline], i) => ({
  id:            i + 1,
  tmdb_id:       9001 + i,
  media_type,
  title,
  year,
  release_date:  media_type === 'film' ? `${year}-0${(i % 9) + 1}-1${i % 9}` : null,
  poster_path:   `/demo-${i + 1}.svg`,
  backdrop_path: `/demo-${i + 1}-b.svg`,
  poster_url:    poster(title, a),
  backdrop_url:  backdrop(a),
  overview,
  tagline,
  genres,
  genre_ids:     genres.map(g => GENRE_IDS[g]).filter(Boolean),
  runtime,
  tmdb_rating:   rating,
  vote_count:    200 + i * 37,
  cast:          castFor(i),
}))

// Two films "coming soon" so the Upcoming shelf has something in it.
for (const t of ['Bloom Protocol', 'Under the Cellar']) {
  const m = CATALOG.find(x => x.title === t)
  m.release_date = isoDaysFrom(t === 'Bloom Protocol' ? 18 : 40)
}

export const byTmdb = (tmdbId, type) => CATALOG.find(m => m.tmdb_id === Number(tmdbId) && (!type || norm(m.media_type) === norm(type)))
  ?? CATALOG.find(m => m.tmdb_id === Number(tmdbId))
export const norm = t => (t === 'movie' ? 'film' : t)

// The shape TMDB list endpoints return (genres as ids).
export function listItem(m) {
  const rd = m.release_date ? new Date(m.release_date) : null
  return {
    tmdb_id: m.tmdb_id, media_type: m.media_type, title: m.title, year: m.year,
    release_date: m.release_date,
    comingSoon: m.media_type !== 'tv' && rd != null && rd > today && rd <= new Date(today.getTime() + 120 * 86400000),
    poster_path: m.poster_path, poster_url: m.poster_url, backdrop_url: m.backdrop_url,
    overview: m.overview, tmdb_rating: m.tmdb_rating, vote_count: m.vote_count, genres: m.genre_ids,
  }
}

// The shape a stored media row has (genres as names).
export function mediaRow(m) {
  const { genre_ids, cast, ...row } = m
  return row
}

export const EMOTIONS = [
  ['Neutral', '😐', '#9ca3af', 'Neutral'], ['Meh', '😶', '#9ca3af', 'Neutral'], ['Fine', '🙂', '#9ca3af', 'Neutral'],
  ['Joyful', '😁', '#f59e0b', 'Happy'], ['Warm', '🤗', '#f59e0b', 'Happy'], ['Touched', '🥹', '#f59e0b', 'Happy'], ['Amused', '😂', '#f59e0b', 'Happy'], ['Hilarious', '🤣', '#f59e0b', 'Happy'], ['In love', '😍', '#f59e0b', 'Happy'],
  ['Curious', '🤔', '#3b82f6', 'Interested'], ['Puzzled', '😵', '#3b82f6', 'Interested'], ['Bored', '😑', '#3b82f6', 'Interested'], ['Mind-blown', '🤯', '#3b82f6', 'Interested'],
  ['Surprised', '😮', '#8b5cf6', 'Surprised'], ['Astonished', '😲', '#8b5cf6', 'Surprised'], ['Speechless', '🫢', '#8b5cf6', 'Surprised'], ['Shocked', '😱', '#8b5cf6', 'Surprised'],
  ['Disappointed', '🙁', '#6b7280', 'Sad'], ['Sad', '😔', '#6b7280', 'Sad'], ['Distressed', '😣', '#6b7280', 'Sad'], ['Tearful', '😢', '#6b7280', 'Sad'], ['Devastated', '😭', '#6b7280', 'Sad'],
  ['Indifferent', '😶', '#10b981', 'Disgusted'], ['Uncomfortable', '😬', '#10b981', 'Disgusted'], ['Disgusted', '🤢', '#10b981', 'Disgusted'], ['Revolted', '🤮', '#10b981', 'Disgusted'],
  ['Anxious', '😟', '#f97316', 'Afraid'], ['Afraid', '😰', '#f97316', 'Afraid'], ['Scared', '🫣', '#f97316', 'Afraid'], ['Horrified', '😱', '#f97316', 'Afraid'],
  ['Frustrated', '😤', '#ef4444', 'Angry'], ['Irritated', '😾', '#ef4444', 'Angry'], ['Angry', '😡', '#ef4444', 'Angry'], ['Furious', '🤬', '#ef4444', 'Angry'],
].map(([name, icon, color, category], i, all) => ({ id: i + 1, name, icon, color, category, sort_order: all.slice(0, i).filter(x => x[3] === category).length + 1 }))

const em = name => EMOTIONS.find(e => e.name === name).id

// [title, days ago, rating, emotions, review, rewatch, season, episode]
export const SEED_ENTRIES = [
  ['The Glass Conductor', 0, 5, ['Touched', 'Speechless'], 'The score alone deserves every award. I sat through the credits.'],
  ['Meridian', 1, 4.5, ['Mind-blown', 'Curious'], '', false, 2, 3],
  ['Before We Disappear', 2, 4.5, ['Tearful', 'Warm'], 'Even better the second time. The ending hits differently when you know it is coming.', true],
  ['Jollof Wars', 3, 4, ['Hilarious', 'Joyful'], 'Watched with my cousins. We argued about jollof for an hour after.'],
  ['Hollow Signal', 6, 4, ['Anxious', 'Puzzled'], ''],
  ['Velvet Undertow', 9, 5, ['In love', 'Touched'], 'Gorgeous. Every frame looks like a painting.'],
  ['Kitchen Hours', 12, 4, ['Amused', 'Warm'], '', false, 1, 5],
  ['Drifting Parallel', 15, 4, ['Mind-blown', 'Curious'], 'Slow start, but worth every minute.'],
  ['Salt & Shadow', 21, 4.5, ['Touched', 'Sad'], 'Quiet and devastating. Stayed with me for days.'],
  ['Paper Moons', 26, 4.5, ['Warm', 'Joyful'], ''],
  ['The Amber Coast', 34, 3.5, ['Curious'], 'Beautiful to look at. The story runs out of steam near the end.'],
  ['Low Tide Heist', 41, 3, ['Amused', 'Meh'], ''],
  ['Fracture Season', 48, 4, ['Anxious', 'Shocked'], '', false, 1, 8],
]

export const SEED_WATCHLIST = ['Night Cartography', 'The Lighthouse Files', 'Last Known Position', 'Green Thumbs', 'The Featherweight', 'A Map of Quiet', 'Orbit Kids']

export function seedState() {
  const t = name => CATALOG.find(m => m.title === name)
  const entries = SEED_ENTRIES.map(([title, ago, rating, emotions, review, rewatch = false, season, episode], i) => ({
    id: i + 1,
    media_id: t(title).id,
    watched_on: isoDaysFrom(-ago),
    rating,
    review: review || '',
    rewatch,
    season_number: season ?? null,
    episode_number: episode ?? null,
    created_at: new Date(today.getTime() - ago * 86400000).toISOString(),
    emotion_ids: emotions.map(em),
  }))
  const watchlist = SEED_WATCHLIST.map((title, i) => ({
    id: i + 1,
    media_id: t(title).id,
    added_at: new Date(today.getTime() - (i * 2 + 1) * 86400000).toISOString(),
  }))
  return { entries, watchlist, nextEntry: entries.length + 1, nextWatch: watchlist.length + 1 }
}

export const DEMO_USER = {
  id: 'demo-user',
  email: 'demo@reelfeel.me',
  created_at: '2025-01-12T10:00:00Z',
  user_metadata: { username: 'filmfriend' },
}
export const DEMO_PROFILE = { display_name: 'Film Friend', bio: 'Watching films and noticing how they make me feel.' }

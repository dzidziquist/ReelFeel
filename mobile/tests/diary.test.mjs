import './hooks.mjs'
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://proj.supabase.co'
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon'
process.env.EXPO_PUBLIC_TMDB_API_KEY = 'tmdb'
globalThis.secureStore = new Map()
globalThis.dbPath = join(mkdtempSync(join(tmpdir(), 'reelfeel-')), 'reelfeel.db')

const old = await import('../lib/oldAccount.js')
const q   = await import('../lib/queries.js')
const { mutate, loadStore } = await import('../lib/localStore.js')

// ── A stand-in for Supabase and TMDB ──────────────────────────
const USER  = { id: 'user-1', email: 'a@example.com', created_at: '2024-01-01T00:00:00Z', user_metadata: { username: 'filmfan' } }
const media = (id, tmdb_id, media_type, title, extra) =>
  ({ id, tmdb_id, media_type, title, poster_path: '/p.jpg', backdrop_path: '', genres: ['Drama'], runtime: 100, watch_providers: [], ...extra })
const emotion = (id, name) => ({ emotions: { id, name, icon: '?', color: '#000', category: 'Happy', sort_order: 1 } })
const entry = (id, m, extra) => ({
  id, watched_on: '2025-03-01', rating: 4.5, review: '', rewatch: false, season_number: null, episode_number: null,
  created_at: '2025-03-01T20:00:00Z', media: m, diary_entry_emotions: [], ...extra,
})
let server
const reply = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })

globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  server.requests.push(url.pathname)
  if (server.offline) throw new TypeError('Network request failed')
  if (url.hostname === 'api.themoviedb.org')
    return reply({ title: `TMDB ${url.pathname.split('/').pop()}`, release_date: '2020-01-01', genres: [{ name: 'Drama' }], runtime: 90, credits: { cast: [] } })
  if (url.pathname === '/auth/v1/token')
    return server.revoked
      ? reply({ code: 'refresh_token_not_found', message: 'Invalid Refresh Token' }, 400)
      : reply({ access_token: 'jwt', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, user: USER })
  if (url.pathname === '/auth/v1/logout') throw new TypeError('Network request failed')
  if (url.pathname === '/rest/v1/rpc/delete_my_account') { server.deleted = true; return reply(null) }
  if (url.pathname === '/rest/v1/profiles') return reply(server.profile ? [server.profile] : [])
  const rows = server[url.pathname.split('/').pop()]
  if (server.failOn === url.pathname) return reply({ message: 'boom' }, 500)
  assert.equal(url.searchParams.get('user_id'), 'eq.user-1')
  const from = Number(url.searchParams.get('offset') ?? 0)
  const page = rows.slice(from, from + Math.min(1000, Number(url.searchParams.get('limit') ?? 1000)))
  return reply(page, 200, { 'content-range': `${from}-${from + page.length - 1}/${rows.length}` })
}

const KEY = 'sb-proj-auth-token'
// Exactly how 2.0.2 saved a session: the default key, in chunks
function saveOldSession({ expired = false } = {}) {
  const value = JSON.stringify({ access_token: 'jwt', refresh_token: 'r', token_type: 'bearer', expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + (expired ? -100 : 3600), user: USER, padding: 'x'.repeat(4000) })
  const n = Math.ceil(value.length / 1800)
  secureStore.set(`${KEY}_n`, String(n))
  for (let i = 0; i < n; i++) secureStore.set(`${KEY}_${i}`, value.slice(i * 1800, (i + 1) * 1800))
}

beforeEach(async () => {
  secureStore.clear()
  globalThis.beforeWrite = null
  server = { requests: [], diary_entries: [], watchlist: [], profile: { id: USER.id, username: 'filmfan', display_name: 'Film Fan' } }
  await mutate(s => ({ raw: true, dels: Object.entries(s).flatMap(([kind, map]) => [...map.keys()].map(id => [kind, id])) }))
})

test('a new user works without any server but TMDB', async () => {
  assert.deepEqual(await old.getStatus(), { account: null, isNew: true })
  await old.finishWelcome()
  assert.equal((await old.getStatus()).isNew, false)

  await q.addToWatchlist(1, 'film')
  assert.equal((await q.getWatchlist()).length, 1)
  await q.createEntry({ tmdb_id: '1', media_type: 'film', rating: 5, watched_on: '2025-01-01', review: 'x', emotion_ids: [4] })
  assert.equal((await q.getWatchlist()).length, 0, 'logging takes it off the watchlist')
  await q.createEntry({ tmdb_id: 1, media_type: 'tv', rating: 2, watched_on: '2025-01-02' })
  const film = await q.getMedia(1, 'film')
  assert.equal(film.entries.length, 1, 'film 1 and show 1 stay separate')
  assert.equal(film.entries[0].emotions[0].name, 'Joyful')

  await q.updateEntry(film.entries[0].id, { rating: 3, watched_on: '2025-01-03', emotion_ids: [] })
  const [latest] = await q.getDiary()
  assert.equal(latest.rating, 3)
  assert.equal((await q.getInsights()).totalEntries, 2)
  assert.equal((await q.getLibrary('film')).length, 1)
  assert.equal((await q.getWatchStates([{ tmdb_id: 1, media_type: 'movie' }])).get('film:1').watched, true)
  assert.equal((await q.getRecommendationSeeds()).length, 0)
  await q.deleteEntry(latest.id)
  assert.equal((await q.getDiary()).length, 1)
  assert.ok(server.requests.every(p => p.startsWith('/3/')), 'only TMDB was called')
})

test('a whole old diary comes over, past the 1,000 row limit', async () => {
  const legacy = media(10, 7, 'movie', 'Seven'), film = media(11, 7, 'film', 'Seven'), show = media(12, 7, 'tv', 'Seven TV')
  server.diary_entries = Array.from({ length: 2350 }, (_, i) =>
    entry(i + 1, [legacy, film, show][i % 3], i ? {} : { review: 'first', diary_entry_emotions: [emotion(90, 'Joyful'), emotion(91, 'Nostalgic')] }))
  server.watchlist = [{ id: 5, added_at: '2025-02-01T00:00:00Z', media: media(13, 8, 'film', 'Eight') }]
  saveOldSession({ expired: true })

  assert.deepEqual(await old.getStatus(), { account: { id: 'user-1', email: 'a@example.com', imported: false }, isNew: false })
  assert.deepEqual(await old.importDiary(), { added: 2350 })
  assert.equal((await q.getDiary()).length, 2350)
  assert.equal((await q.getLibrary()).length, 2, 'the two rows for one film are merged')
  const first = (await q.getDiary()).find(e => e.review === 'first')
  assert.deepEqual(first.emotions.map(e => e.name), ['Joyful', 'Nostalgic'])
  assert.ok((await q.getEmotions()).some(e => e.name === 'Nostalgic'), 'an emotion the app does not know is kept')
  assert.equal((await q.getWatchlist())[0].media.title, 'Eight')
  assert.deepEqual(await q.getProfile(), { display_name: 'Film Fan', created_at: '2024-01-01T00:00:00.000Z' })
  assert.equal((await old.getStatus()).account.imported, true)

  const onDisk = new DatabaseSync(dbPath).prepare("SELECT count(*) n FROM records WHERE kind = 'entry'").get().n
  assert.equal(onDisk, 2350)
})

test('importing again adds only what is new and does not bring back deletions', async () => {
  server.diary_entries = [entry(1, media(1, 1, 'film', 'A')), entry(2, media(2, 2, 'film', 'B'))]
  saveOldSession()
  await old.importDiary()
  await q.deleteEntry((await q.getDiary()).find(e => e.media.title === 'A').id)
  server.diary_entries.push(entry(3, media(3, 3, 'film', 'C')))
  assert.deepEqual(await old.importDiary(), { added: 1 })
  assert.deepEqual((await q.getDiary()).map(e => e.media.title).sort(), ['B', 'C'])
})

test('entries logged here first are kept', async () => {
  await q.createEntry({ tmdb_id: 1, media_type: 'film', rating: 5, watched_on: '2025-01-01', review: 'mine' })
  server.diary_entries = [entry(1, media(77, 1, 'film', 'A'))]
  saveOldSession()
  await old.importDiary()
  assert.equal((await q.getMedia(1, 'film')).entries.length, 2)
})

for (const [name, setUp, message] of [
  ['offline',            () => { saveOldSession({ expired: true }); server.offline = true }, /Check your connection/],
  ['a server error',     () => { saveOldSession(); server.failOn = '/rest/v1/watchlist' }, /boom/],
  ['a failed disk write', () => { saveOldSession(); let n = 0; globalThis.beforeWrite = () => { if (++n === 3) throw new Error('disk full') } }, /disk full/],
]) test(`${name} imports nothing, and can be retried`, async () => {
  server.diary_entries = [entry(1, media(1, 1, 'film', 'A')), entry(2, media(2, 2, 'film', 'B'))]
  setUp()
  await assert.rejects(old.importDiary(), message)
  assert.equal((await loadStore()).entry.size, 0)
  assert.equal((await old.getStatus()).account.imported, false, 'still offered next launch')
  server.offline = false; server.failOn = null; globalThis.beforeWrite = null
  assert.deepEqual(await old.importDiary(), { added: 2 })
})

test('a revoked session asks for a sign-in instead of importing an empty diary', async () => {
  server.diary_entries = [entry(1, media(1, 1, 'film', 'A'))]
  server.revoked = true
  saveOldSession({ expired: true })
  await assert.rejects(old.importDiary(), /sign in again/)
  assert.deepEqual(await old.getStatus(), { account: null, isNew: true })
  server.revoked = false
  await old.signIn({ email: 'a@example.com', password: 'pw' })
  assert.deepEqual(await old.importDiary(), { added: 1 })
})

test('deleting the old account copies late entries first and keeps this phone\'s diary', async () => {
  server.diary_entries = [entry(1, media(1, 1, 'film', 'A'))]
  saveOldSession()
  await old.importDiary()
  server.diary_entries.push(entry(2, media(2, 2, 'film', 'B')))
  server.failOn = '/rest/v1/diary_entries'
  await assert.rejects(old.deleteOldAccount(), /boom/)
  assert.ok(!server.deleted, 'never deleted if the last copy failed')
  server.failOn = null
  await old.deleteOldAccount()
  assert.ok(server.deleted)
  assert.equal((await q.getDiary()).length, 2)
  assert.equal((await old.getStatus()).account, null)
})

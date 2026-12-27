// Runs one snippet as one phone. Used by icloudSync.test.mjs.
import './hooks.mjs'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [dir, icloud, code] = process.argv.slice(2)
mkdirSync(dir, { recursive: true })
globalThis.dbPath = join(dir, 'reelfeel.db')
const keychain = join(dir, 'keychain.json')
globalThis.secureStore = new Map(existsSync(keychain) ? JSON.parse(readFileSync(keychain, 'utf8')) : [])

const at = p => join(icloud, p)
const CloudStorage = {
  isCloudAvailable: async () => !process.env.NO_ICLOUD,
  exists:    async p => existsSync(at(p)),
  readdir:   async p => readdirSync(at(p)),
  readFile:  async p => { await new Promise(r => setTimeout(r, 30)); return readFileSync(at(p), 'utf8') },
  mkdir:     async p => mkdirSync(at(p), { recursive: true }),
  writeFile: async (p, text) => writeFileSync(at(p), text),
  unlink:    async p => unlinkSync(at(p)),
}
globalThis.require = name => name === 'react-native-cloud-storage'
  ? { CloudStorage, CloudStorageScope: { AppData: 'app_data' } } : createRequire(import.meta.url)(name)

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://proj.supabase.co'
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon'
process.env.EXPO_PUBLIC_TMDB_API_KEY = 'tmdb'

const USER = { id: 'u', email: 'a@example.com', created_at: '2024-01-01T00:00:00Z' }
const film = n => ({ id: n * 10, tmdb_id: n, media_type: 'film', title: `Film ${n}`, genres: [] })
const row = (n) => ({ id: n, watched_on: `2025-03-0${n}`, rating: 4, review: `old ${n}`, created_at: `2025-03-0${n}T00:00:00+00:00`, media: film(n), diary_entry_emotions: [] })
globalThis.fetch = async input => {
  const url = new URL(typeof input === 'string' ? input : input.url)
  const reply = (body, headers = {}) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', ...headers } })
  if (url.hostname === 'api.themoviedb.org') return reply({ title: 'T', genres: [], credits: { cast: [] } })
  if (url.pathname.endsWith('/diary_entries')) return reply([row(1), row(2)], { 'content-range': '0-1/2' })
  if (url.pathname.endsWith('/watchlist')) return reply([], { 'content-range': '*/0' })
  return reply([])
}

const q = await import('../lib/queries.js')
const old = await import('../lib/oldAccount.js')
const sync = await import('../lib/icloudSync.js')
async function importOld() {
  secureStore.set('sb-proj-auth-token_n', '1')
  secureStore.set('sb-proj-auth-token_0', JSON.stringify({ access_token: 'j', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: USER }))
  return old.importDiary()
}

const run = new (async () => {}).constructor('q', 'old', 'sync', 'importOld', code)
const result = await run(q, old, sync, importOld)
writeFileSync(keychain, JSON.stringify([...secureStore]))
if (sync.getSyncState().status === 'error') throw new Error(sync.getSyncState().error)
console.log(JSON.stringify(result ?? null))
process.exit(0)

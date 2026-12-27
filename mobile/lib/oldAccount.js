// Versions up to 2.0 kept diaries in Supabase behind a login. This file is the
// only code that still talks to it: it copies an old account's diary onto this
// phone, and can delete the account afterwards. Nothing new is ever sent there.
// Once everyone has moved, delete this file, lib/supabase.js and app/(auth).
import { supabase, readStoredUser, forgetSession } from './supabase'
import { loadStore, mutate, nextId } from './localStore'
import { EMOTIONS } from '../constants/emotions'

const PAGE = 1000
const importKey = userId => `import:${userId}`

const describe = (store, user) =>
  user ? { id: user.id, email: user.email, imported: store.meta.has(importKey(user.id)) } : null

/**
 * account: the old account this phone is still signed in to, or null.
 * isNew:   nothing recorded here yet, and the welcome screen not yet passed.
 */
export async function getStatus() {
  const store   = await loadStore()
  const account = describe(store, await readStoredUser())
  const isNew   = !account && !store.meta.has('welcomed') && !store.entry.size && !store.watchlist.size
  return { account, isNew }
}

export async function finishWelcome() {
  await mutate(store => ({ puts: [
    ['meta', 'welcomed', true],
    ...(store.meta.has('profile') ? [] : [['meta', 'profile', { display_name: '', created_at: new Date().toISOString() }]]),
  ] }))
}

const OFFLINE = 'Could not reach your old account. Check your connection and try again.'
const readable = error => new Error(/fetch|network/i.test(error?.message ?? 'network') ? OFFLINE : error.message)

async function requireUser() {
  const { data: { session }, error } = await supabase.auth.getSession()
  if (session) return session.user
  // Supabase forgets a session it knows is dead, but keeps one it could not check
  if (await readStoredUser()) throw readable(error)
  throw new Error('You have been signed out of your old account. Please sign in again.')
}

// Reads every row. The API returns at most 1,000 at a time, so an unpaged
// query would silently drop the rest of a long diary.
async function fetchAll(table, columns, userId) {
  const rows = []
  for (;;) {
    const { data, count, error } = await supabase
      .from(table).select(columns, { count: 'exact' })
      .eq('user_id', userId).order('id').range(rows.length, rows.length + PAGE - 1)
    if (error) throw readable(error)
    rows.push(...data)
    if (rows.length >= count) return rows
    if (!data.length) throw new Error('Your diary could not be read completely. Please try again.')
  }
}

/**
 * Copies the signed-in old account's diary, watchlist and name onto this phone.
 * All or nothing, and safe to repeat: rows brought over before are skipped,
 * even if they have since been deleted here.
 */
export async function importDiary() {
  const user = await requireUser()
  const [entries, watchlist, profileRes] = await Promise.all([
    fetchAll('diary_entries', 'id, watched_on, rating, review, rewatch, season_number, episode_number, created_at, media(*), diary_entry_emotions(emotions(*))', user.id),
    fetchAll('watchlist', 'id, added_at, media(*)', user.id),
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
  ])
  if (profileRes.error) throw readable(profileRes.error)
  // Signed out midway, the API answers with empty lists rather than an error
  if ((await requireUser()).id !== user.id) throw new Error('Your old account changed while copying. Please try again.')

  return mutate(store => {
    const before = store.meta.get(importKey(user.id)) ?? { entry_ids: [], watchlist_ids: [] }
    const seenEntries = new Set(before.entry_ids)
    const seenWatch   = new Set(before.watchlist_ids)
    const puts = []

    const keyOf   = m => `${m.media_type === 'movie' ? 'film' : m.media_type}:${m.tmdb_id}`
    const mediaId = new Map([...store.media.values()].map(m => [keyOf(m), m.id]))
    let newMedia  = nextId(store.media)
    const toMedia = row => {
      const key = keyOf(row)
      if (!mediaId.has(key)) {
        const { watch_providers, ...media } = row
        media.id = newMedia++
        media.media_type = key.split(':')[0]
        mediaId.set(key, media.id)
        puts.push(['media', media.id, media])
      }
      return mediaId.get(key)
    }

    // The database numbered emotions its own way, so match them by name
    const emotionId = new Map([...EMOTIONS, ...store.emotion.values()].map(e => [e.name, e.id]))
    let newEmotion  = Math.max(1000, nextId(store.emotion))
    const toEmotion = e => {
      if (!emotionId.has(e.name)) {
        emotionId.set(e.name, newEmotion)
        puts.push(['emotion', newEmotion, { ...e, id: newEmotion }])
        newEmotion++
      }
      return emotionId.get(e.name)
    }

    let newEntry = nextId(store.entry)
    let added = 0
    for (const { id, media, diary_entry_emotions, ...rest } of entries) {
      if (seenEntries.has(id)) continue
      seenEntries.add(id)
      const entry = {
        ...rest, id: newEntry++, media_id: toMedia(media),
        emotion_ids: diary_entry_emotions.map(x => x.emotions).filter(Boolean).map(toEmotion),
      }
      puts.push(['entry', entry.id, entry])
      added++
    }

    const listed = new Set([...store.watchlist.values()].map(w => w.media_id))
    let newWatch = nextId(store.watchlist)
    for (const { id, media, added_at } of watchlist) {
      if (seenWatch.has(id)) continue
      seenWatch.add(id)
      const media_id = toMedia(media)
      if (listed.has(media_id)) continue
      listed.add(media_id)
      puts.push(['watchlist', newWatch, { id: newWatch, media_id, added_at }])
      newWatch++
    }

    const here = store.meta.get('profile')
    const old  = profileRes.data
    puts.push(
      ['meta', 'profile', {
        display_name: here?.display_name || old?.display_name || old?.username || user.user_metadata?.username || '',
        created_at:   [here?.created_at, user.created_at].filter(Boolean).sort()[0] ?? null,
      }],
      ['meta', importKey(user.id), { entry_ids: [...seenEntries], watchlist_ids: [...seenWatch] }],
      ['meta', 'welcomed', true],
    )
    return { puts, result: { added } }
  })
}

export async function signIn({ email, password }) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export async function sendPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: 'reelfeel://reset-password' })
  if (error) throw error
}

/** Opens the code from an emailed link. Resolves to true if it was a password reset. */
export async function openEmailLink(code) {
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) throw error
  return data?.redirectType === 'PASSWORD_RECOVERY'
}

export async function setPassword(password) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}

/** Deletes the old account and its online copy. What is on this phone stays. */
export async function deleteOldAccount() {
  // Pick up anything another phone added since, before the only other copy goes
  await importDiary()
  const { error } = await supabase.rpc('delete_my_account')
  if (error) throw readable(error)
  await forgetSession()
}

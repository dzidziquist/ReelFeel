// Versions up to 2.0 kept diaries in Supabase behind a login. This file is the
// only code that still talks to it: it copies an old account's diary onto this
// phone, and can delete the account afterwards. Nothing new is ever sent there.
// Once everyone has moved, delete this file, lib/supabase.js and app/(auth).
import { supabase, readStoredUser, forgetSession } from './supabase'
import { loadStore, mediaKey, mutate } from './localStore'
import { EMOTIONS } from '../constants/emotions'

const PAGE = 1000
const LONG_AGO = new Date(0).toISOString()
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
  await mutate(store => ({ raw: true, puts: [
    ['meta', 'welcomed', true],
    // Dated long ago, so that a name set on another device replaces this blank one
    ...(store.profile.has('me') ? [] : [['profile', 'me', { display_name: '', created_at: new Date().toISOString(), updated_at: LONG_AGO }]]),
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
 * All or nothing, and safe to repeat, here or on another device: each row keeps
 * an id made from its old one and the date it was made. So a row already here is
 * left alone, and anything edited or deleted since stays that way after a sync.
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
    const puts = []
    const iso  = t => new Date(t).toISOString()
    const isNew = (kind, id, at) =>
      !store[kind].has(id) && !(store.deleted.get(`${kind}:${id}`) >= at)

    // Bringing over an old diary after deleting everything is a fresh start for
    // its rows, so date them after the deletion
    const reset = store.deleted.get('all')
    const stamp = at => (reset >= at ? new Date(Date.parse(reset) + 1).toISOString() : at)

    const added = new Set(store.media.keys())
    const toMedia = ({ watch_providers, ...row }) => {
      const id = mediaKey(row)
      if (!added.has(id)) {
        added.add(id)
        puts.push(['media', id, { ...row, id, media_type: id.split(':')[0], updated_at: LONG_AGO }])
      }
      return id
    }

    // The database numbered emotions its own way, so match them by name
    const emotionId = new Map([...EMOTIONS, ...store.emotion.values()].map(e => [e.name, e.id]))
    const toEmotion = e => {
      if (!emotionId.has(e.name)) {
        const id = `old:${e.name}`
        emotionId.set(e.name, id)
        puts.push(['emotion', id, { ...e, id, updated_at: LONG_AGO }])
      }
      return emotionId.get(e.name)
    }

    let count = 0
    for (const { id: oldId, media, diary_entry_emotions, ...rest } of entries) {
      const id = `old-${oldId}`
      const at = iso(rest.created_at)
      if (!isNew('entry', id, at)) continue
      puts.push(['entry', id, {
        ...rest, id, media_id: toMedia(media), created_at: at, updated_at: stamp(at),
        emotion_ids: diary_entry_emotions.map(x => x.emotions).filter(Boolean).map(toEmotion),
      }])
      count++
    }

    const listed = new Set()
    for (const { media, added_at } of watchlist) {
      const id = mediaKey(media)
      const at = iso(added_at)
      if (listed.has(id) || !isNew('watchlist', id, at)) continue
      listed.add(id)
      puts.push(['watchlist', id, { id, media_id: toMedia(media), added_at: at, updated_at: stamp(at) }])
    }

    const here = store.profile.get('me')
    const old  = profileRes.data
    const since = iso(user.created_at)
    puts.push(
      ['profile', 'me', {
        display_name: here?.display_name || old?.display_name || old?.username || user.user_metadata?.username || '',
        created_at:   here?.created_at < since ? here.created_at : since,
        updated_at:   here?.display_name ? here.updated_at : since,
      }],
      ['meta', importKey(user.id), true],
      ['meta', 'welcomed', true],
    )
    return { puts, raw: true, result: { added: count } }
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

// Everything the user records lives in one SQLite file on this phone. It is
// read into memory once; every change is written to the file first, in a
// transaction, and only then applied to memory.
//
// Diary data carries what iCloud sync needs: ids that mean the same thing on
// every device, the time of the last edit (updated_at), and a note of what was
// deleted and when (the 'deleted' kind, keyed 'entry:<id>' or 'watchlist:<id>',
// and 'all' for the last time everything was deleted).
// 'meta' is about this phone only and is never synced.
import * as SQLite from 'expo-sqlite'

const KINDS = ['media', 'entry', 'watchlist', 'emotion', 'profile', 'deleted', 'meta']

let opening = null
let queue = Promise.resolve()
const listeners = new Set()

async function open() {
  const db = await SQLite.openDatabaseAsync('reelfeel.db')
  await db.execAsync(
    'PRAGMA journal_mode = WAL;' +
    'CREATE TABLE IF NOT EXISTS records (kind TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (kind, id));'
  )
  const store = Object.fromEntries(KINDS.map(k => [k, new Map()]))
  for (const row of await db.getAllAsync('SELECT kind, id, json FROM records')) {
    store[row.kind]?.set(row.id, JSON.parse(row.json))
  }
  return { db, store }
}

function ready() {
  // A failed open is not remembered, so the next call tries again
  opening ??= open().catch(err => { opening = null; throw err })
  return opening
}

/** The in-memory copy: a Map per kind. Treat it as read-only. */
export async function loadStore() {
  return (await ready()).store
}

// Always later than what it replaces, even if another device's clock runs fast
function editTime(store, kind, id) {
  const before = [store[kind].get(id)?.updated_at, store.deleted.get(`${kind}:${id}`), store.deleted.get('all')]
    .filter(Boolean).map(t => Date.parse(t) + 1)
  return new Date(Math.max(Date.now(), ...before)).toISOString()
}

/**
 * Change stored data. `change(store)` runs with no other change in flight and
 * returns { puts: [[kind, id, value]], dels: [[kind, id]], result }.
 * All of it is saved, or none of it.
 *
 * Edit times and deletions are recorded automatically. `raw: true` turns that
 * off, for rows that bring their own; `fromSync: true` does not wake onChange.
 */
export function mutate(change) {
  const run = queue.then(async () => {
    const { db, store } = await ready()
    let { puts = [], dels = [], result, raw, fromSync } = change(store)
    if (!puts.length && !dels.length) return result
    if (!raw) {
      puts = puts.map(([kind, id, value]) =>
        [kind, id, kind === 'meta' ? value : { ...value, updated_at: editTime(store, kind, id) }])
      for (const [kind, id] of dels) {
        if ((kind === 'entry' || kind === 'watchlist') && store[kind].has(id))
          puts.push(['deleted', `${kind}:${id}`, editTime(store, kind, id)])
      }
    }
    await db.withTransactionAsync(async () => {
      for (const [kind, id] of dels)
        await db.runAsync('DELETE FROM records WHERE kind = ? AND id = ?', [kind, id])
      for (const [kind, id, value] of puts)
        await db.runAsync('INSERT OR REPLACE INTO records (kind, id, json) VALUES (?, ?, ?)', [kind, id, JSON.stringify(value)])
    })
    for (const [kind, id] of dels) store[kind].delete(id)
    for (const [kind, id, value] of puts) store[kind].set(id, value)
    if (!fromSync) listeners.forEach(l => l())
    return result
  })
  queue = run.catch(() => {})
  return run
}

/** The time to record for deleting everything: later than every edit this phone knows of. */
export function resetTime(store) {
  const known = [...store.entry.values(), ...store.watchlist.values()].map(r => r.updated_at)
  return [...known, ...store.deleted.values()]
    .reduce((latest, t) => (Date.parse(t) >= Date.parse(latest) ? new Date(Date.parse(t) + 1).toISOString() : latest),
      new Date().toISOString())
}

/** Calls back after every change made on this phone. Returns a function that stops it. */
export function onChange(listener) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 11)

/** A title's id, the same on every device: 'film:603'. */
export const mediaKey = m => `${m.media_type === 'movie' ? 'film' : m.media_type}:${m.tmdb_id}`

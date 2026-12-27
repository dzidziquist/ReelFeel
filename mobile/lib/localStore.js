// Everything the user records lives in one SQLite file on this phone. It is
// read into memory once; every change is written to the file first, in a
// transaction, and only then applied to memory.
import * as SQLite from 'expo-sqlite'

const KINDS = ['media', 'entry', 'watchlist', 'emotion', 'meta']

let opening = null
let queue = Promise.resolve()

async function open() {
  const db = await SQLite.openDatabaseAsync('reelfeel.db')
  await db.execAsync(
    'PRAGMA journal_mode = WAL;' +
    'CREATE TABLE IF NOT EXISTS records (kind TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (kind, id));'
  )
  const store = Object.fromEntries(KINDS.map(k => [k, new Map()]))
  for (const row of await db.getAllAsync('SELECT kind, id, json FROM records')) {
    store[row.kind]?.set(row.kind === 'meta' ? row.id : Number(row.id), JSON.parse(row.json))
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

/**
 * Change stored data. `change(store)` runs with no other change in flight and
 * returns { puts: [[kind, id, value]], dels: [[kind, id]], result }.
 * All of it is saved, or none of it.
 */
export function mutate(change) {
  const run = queue.then(async () => {
    const { db, store } = await ready()
    const { puts = [], dels = [], result } = change(store)
    if (puts.length || dels.length) {
      await db.withTransactionAsync(async () => {
        for (const [kind, id] of dels)
          await db.runAsync('DELETE FROM records WHERE kind = ? AND id = ?', [kind, String(id)])
        for (const [kind, id, value] of puts)
          await db.runAsync('INSERT OR REPLACE INTO records (kind, id, json) VALUES (?, ?, ?)', [kind, String(id), JSON.stringify(value)])
      })
      for (const [kind, id] of dels) store[kind].delete(id)
      for (const [kind, id, value] of puts) store[kind].set(id, value)
    }
    return result
  })
  queue = run.catch(() => {})
  return run
}

export function nextId(map) {
  let max = 0
  for (const id of map.keys()) if (id > max) max = id
  return max + 1
}

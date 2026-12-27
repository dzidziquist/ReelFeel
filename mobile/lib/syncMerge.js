// Works out what the diary should be, given several devices' copies of it.
// Every device reaches the same answer, whatever order it reads them in.

const KINDS = ['media', 'emotion', 'profile', 'entry', 'watchlist']

/** What this device shares: { version, records: { kind: { id: row } }, deleted: { 'kind:id': time } } */
export function snapshotOf(store) {
  const used = new Set([...store.entry.values(), ...store.watchlist.values()].map(r => r.media_id))
  const records = {}
  for (const kind of KINDS) {
    records[kind] = Object.fromEntries([...store[kind]].filter(([id]) => kind !== 'media' || used.has(id)))
  }
  return { version: 1, records, deleted: Object.fromEntries(store.deleted) }
}

export function isSnapshot(s) {
  return s?.version === 1 && !!s.deleted && KINDS.every(k => s.records?.[k])
}

// The latest edit wins. An exact tie is settled by content, so devices agree.
function newer(a, b) {
  if (a.updated_at !== b.updated_at) return a.updated_at > b.updated_at
  return JSON.stringify(a) > JSON.stringify(b)
}

export function mergeSnapshots(snapshots) {
  const deleted = {}
  const records = Object.fromEntries(KINDS.map(k => [k, {}]))
  let since = null
  for (const snap of snapshots) {
    for (const [key, at] of Object.entries(snap.deleted)) {
      if (!deleted[key] || at > deleted[key]) deleted[key] = at
    }
    for (const kind of KINDS) {
      for (const [id, row] of Object.entries(snap.records[kind])) {
        if (!records[kind][id] || newer(row, records[kind][id])) records[kind][id] = row
      }
    }
    const created = snap.records.profile.me?.created_at
    if (created && (!since || created < since)) since = created
  }
  // "Since" is the earliest date any device knows, whoever set the name last
  if (since) records.profile.me = { ...records.profile.me, created_at: since }

  for (const kind of ['entry', 'watchlist']) {
    for (const [id, row] of Object.entries(records[kind])) {
      // Deleting everything covers rows the device that did it had never seen.
      // Each gets its own note, so an import does not bring it back.
      if (deleted.all >= row.updated_at && !(deleted[`${kind}:${id}`] >= deleted.all)) deleted[`${kind}:${id}`] = deleted.all
      // A deletion beats every edit made before it
      if (deleted[`${kind}:${id}`] >= row.updated_at || !records.media[row.media_id]) delete records[kind][id]
    }
  }
  // Titles nothing refers to any more go too, so deleted ones do not linger in iCloud
  const used = new Set([...Object.values(records.entry), ...Object.values(records.watchlist)].map(r => r.media_id))
  for (const id of Object.keys(records.media)) if (!used.has(id)) delete records.media[id]
  return { version: 1, records, deleted }
}

/** The writes that turn `store` into `merged`. */
export function changesTo(store, merged) {
  const puts = [], dels = []
  const differs = (a, b) => JSON.stringify(a) !== JSON.stringify(b)
  for (const kind of KINDS) {
    for (const [id, row] of Object.entries(merged.records[kind]))
      if (differs(store[kind].get(id), row)) puts.push([kind, id, row])
  }
  for (const [key, at] of Object.entries(merged.deleted))
    if (store.deleted.get(key) !== at) puts.push(['deleted', key, at])
  for (const kind of ['entry', 'watchlist', 'media'])
    for (const id of store[kind].keys()) if (!merged.records[kind][id]) dels.push([kind, id])
  return { puts, dels }
}

/** Same data, ignoring the order it was written in. */
export function sameSnapshot(a, b) {
  const sorted = o => Object.entries(o).sort(([x], [y]) => (x < y ? -1 : 1))
  const flat = s => JSON.stringify([KINDS.map(k => sorted(s.records[k])), sorted(s.deleted)])
  return flat(a) === flat(b)
}

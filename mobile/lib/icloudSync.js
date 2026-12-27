// Keeps the diary the same on every device signed in to the same iCloud.
//
// In the app's hidden iCloud folder, each device has one file with its whole
// diary: /devices/<device>.json. A device only writes its own file and reads
// everyone's, so a new phone can never overwrite a diary it has not seen yet.
import { AppState, Platform } from 'react-native'
import * as SecureStore from 'expo-secure-store'
import { loadStore, mutate, newId, onChange } from './localStore'
import { changesTo, isSnapshot, mergeSnapshots, sameSnapshot, snapshotOf } from './syncMerge'

const DIR = '/devices'
const CHANGE_DELAY_MS = 2000
const DEVICE_KEY = 'icloud_device_id'

export const syncSupported = Platform.OS === 'ios'

// status: 'idle' | 'syncing' | 'off' (no iCloud on this phone) | 'error'
let state = { status: 'idle', error: null, lastSyncedAt: null }
const watchers = new Set()
function setState(next) {
  state = { ...state, ...next }
  watchers.forEach(w => w())
}
export const getSyncState = () => state
export function watchSyncState(watcher) {
  watchers.add(watcher)
  return () => { watchers.delete(watcher) }
}

// Loaded only on iPhone, so nothing else needs the native module
function cloud() {
  const { CloudStorage: c, CloudStorageScope } = require('react-native-cloud-storage')
  const hidden = CloudStorageScope.AppData   // not shown in the Files app
  return {
    available: () => c.isCloudAvailable(),
    exists:    path => c.exists(path, hidden),
    readdir:   path => c.readdir(path, hidden),
    readFile:  path => c.readFile(path, hidden),
    mkdir:     path => c.mkdir(path, hidden),
    writeFile: (path, text) => c.writeFile(path, text, hidden),
    unlink:    path => c.unlink(path, hidden),
  }
}

// This installation's file name. It is kept both in the diary's own storage and
// in this device's keychain. A backup restored to a second phone brings only the
// first, and a reinstall keeps only the second, so either way they no longer
// match and the installation gets a new file instead of sharing an old one.
async function deviceId() {
  const here  = (await loadStore()).meta.get('device_id')
  const chain = await SecureStore.getItemAsync(DEVICE_KEY)
  if (here && here === chain) return here
  const id = newId()
  await SecureStore.setItemAsync(DEVICE_KEY, id, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY })
  await mutate(() => ({ puts: [['meta', 'device_id', id]], fromSync: true }))
  return id
}

async function readSnapshots(c) {
  const found = new Map()
  let complete = true
  if (!(await c.exists(DIR))) return { found, complete }
  for (const name of await c.readdir(DIR)) {
    if (!name.endsWith('.json')) continue
    try {
      const snap = JSON.parse(await c.readFile(`${DIR}/${name}`))
      if (!isSnapshot(snap)) throw new Error('not a diary file this version can read')
      found.set(name, snap)
    } catch {
      // Still downloading, or half-written: the next sync picks it up
      complete = false
    }
  }
  return { found, complete }
}

async function syncOnce() {
  const c = cloud()
  if (!(await c.available())) return 'off'

  const mine = `${await deviceId()}.json`
  const { found, complete } = await readSnapshots(c)

  // Merged against the diary as it is at this moment, with no other change in
  // flight, so an edit made while the files were being read is never lost.
  const { merged, changed } = await mutate(store => {
    const merged = mergeSnapshots([snapshotOf(store), ...found.values()])
    const { puts, dels } = changesTo(store, merged)
    return { puts, dels, raw: true, fromSync: true, result: { merged, changed: puts.length + dels.length > 0 } }
  })
  if (changed) onMerged?.()

  if (!found.has(mine) || !sameSnapshot(found.get(mine), merged)) {
    if (!(await c.exists(DIR))) await c.mkdir(DIR)
    await c.writeFile(`${DIR}/${mine}`, JSON.stringify(merged))
  }

  // After "Delete All My Data", the other files still hold the old diary. Ours
  // now carries the deletions, and any device still in use writes its own again.
  if (complete && (await loadStore()).meta.get('clear_icloud')) {
    for (const name of found.keys()) if (name !== mine) await c.unlink(`${DIR}/${name}`)
    await mutate(() => ({ dels: [['meta', 'clear_icloud']], fromSync: true }))
  }
  return 'idle'
}

let onMerged = null
let running = null
let again = false

/** Syncs now. If a sync is already running, another follows it. */
export function syncNow() {
  if (!syncSupported) return Promise.resolve()
  if (running) { again = true; return running }
  running = (async () => {
    do {
      again = false
      setState({ status: 'syncing', error: null })
      try {
        const status = await syncOnce()
        setState(status === 'idle' ? { status, lastSyncedAt: new Date().toISOString() } : { status })
      } catch (err) {
        setState({ status: 'error', error: err?.message || 'Sync failed.' })
      }
    } while (again)
  })().finally(() => { running = null })
  return running
}

/**
 * Syncs at launch, on returning to the app, and shortly after each change.
 * `merged` is called when another device's changes arrive. Returns a stop function.
 */
export function startSync(merged) {
  if (!syncSupported) return () => {}
  onMerged = merged
  syncNow()
  let timer
  const stopWatching = onChange(() => {
    clearTimeout(timer)
    timer = setTimeout(syncNow, CHANGE_DELAY_MS)
  })
  const appState = AppState.addEventListener('change', s => {
    if (s === 'active') syncNow()
    // Leaving the app right after an edit: do not wait for the timer
    else if (s === 'background' && timer) { clearTimeout(timer); timer = null; syncNow() }
  })
  return () => { onMerged = null; clearTimeout(timer); stopWatching(); appState.remove() }
}

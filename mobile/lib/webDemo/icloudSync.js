// Web demo stand-in for lib/icloudSync.js: nothing to sync.
const state = { status: 'off', error: null, lastSyncedAt: null }
export const syncSupported = false
export const getSyncState = () => state
export const watchSyncState = () => () => {}
export const syncNow = () => Promise.resolve()
export const startSync = () => () => {}

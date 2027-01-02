// Several "phones", each a separate process with its own storage, sharing one
// folder that stands in for iCloud.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const worker = new URL('./phone.mjs', import.meta.url).pathname
function world() {
  const root = mkdtempSync(join(tmpdir(), 'reelfeel-sync-'))
  const icloud = join(root, 'icloud')
  const phone = name => (code, env = {}) => {
    const r = spawnSync(process.execPath, [worker, join(root, name), icloud, code], { encoding: 'utf8', env: { ...process.env, ...env } })
    assert.equal(r.status, 0, r.stderr)
    return JSON.parse(r.stdout.trim().split('\n').pop())
  }
  const files = () => { try { return readdirSync(join(icloud, 'devices')) } catch { return [] } }
  return { root, icloud, phone, files, read: f => readFileSync(join(icloud, 'devices', f), 'utf8') }
}
const log = (id, review) => `await q.createEntry({ tmdb_id: ${id}, media_type: 'film', rating: 4, watched_on: '2025-01-0${id}', review: '${review}' });`
const reviews = `return (await q.getDiary()).map(e => e.review)`
const SYNC = 'await sync.syncNow();'

test('a diary follows its owner to another phone, both ways', () => {
  const { phone, files } = world(), a = phone('a'), b = phone('b')
  a(`${log(1, 'one')} await q.addToWatchlist(5, 'film'); await q.upsertProfile({ display_name: 'Ama' }); ${SYNC}`)
  assert.deepEqual(b(`await old.finishWelcome(); ${log(2, 'two')} ${SYNC} ${reviews}`), ['two', 'one'])
  assert.deepEqual(a(`${SYNC} ${reviews}`), ['two', 'one'])
  assert.equal(b(`return (await q.getProfile()).display_name`), 'Ama')
  assert.equal(b(`return (await q.getWatchlist()).length`), 1)
  assert.equal(files().length, 2)
})

test('edits and deletions carry over, and deletions stay deleted', () => {
  const { phone } = world(), a = phone('a'), b = phone('b')
  a(`${log(1, 'one')} ${log(2, 'two')} ${SYNC}`)
  b(`${SYNC} const [two, one] = await q.getDiary();
     await q.deleteEntry(two.id); await q.updateEntry(one.id, { ...one, review: 'edited' }); ${SYNC}`)
  assert.deepEqual(a(`${SYNC} ${reviews}`), ['edited'])
  assert.deepEqual(b(`${SYNC} ${reviews}`), ['edited'])
})

test('quick logging marks a rewatch by itself, and a choice made by hand is kept', () => {
  const a = world().phone('a')
  assert.deepEqual(a(`${log(1, 'first')} await q.createEntry({ tmdb_id: 1, media_type: 'movie', rating: 4, watched_on: '2026-01-01' });
    await q.createEntry({ tmdb_id: 1, media_type: 'film', rating: 4, watched_on: '2026-02-01', rewatch: false });
    return (await q.getDiary()).map(e => e.rewatch)`), [false, true, false])
})

test('an edit made while files are being read is kept', () => {
  const { phone } = world(), a = phone('a'), b = phone('b')
  a(`${log(1, 'one')} ${SYNC}`)
  b(SYNC)
  assert.deepEqual(a(`const s = sync.syncNow(); const [e] = await q.getDiary();
    await q.updateEntry(e.id, { ...e, review: 'mid-sync' }); await s; ${SYNC} ${reviews}`), ['mid-sync'])
  assert.deepEqual(b(`${SYNC} ${reviews}`), ['mid-sync'])
})

test('a file that cannot be read yet is skipped, never overwritten', () => {
  const { phone, files, icloud, read } = world(), a = phone('a'), b = phone('b')
  a(`${log(1, 'one')} ${SYNC}`)
  const [f] = files(), good = read(f)
  writeFileSync(join(icloud, 'devices', f), good.slice(0, 40))
  assert.deepEqual(b(`${log(2, 'two')} ${SYNC} ${reviews}`), ['two'])
  assert.equal(read(f), good.slice(0, 40))
  writeFileSync(join(icloud, 'devices', f), good)
  assert.deepEqual(b(`${SYNC} ${reviews}`), ['two', 'one'])
})

test('a phone set up from a backup, and a reinstall, each get their own file', () => {
  const { phone, files, root } = world()
  phone('a')(`${log(1, 'one')} ${SYNC}`)
  cpSync(join(root, 'a', 'reelfeel.db'), join(root, 'backup.db'))
  phone('b')('return 1')
  cpSync(join(root, 'backup.db'), join(root, 'b', 'reelfeel.db'))   // the keychain id does not travel
  assert.deepEqual(phone('b')(`${SYNC} ${reviews}`), ['one'])
  assert.equal(files().length, 2)
  rmSync(join(root, 'a', 'reelfeel.db'))                            // reinstalled: keychain stays
  assert.deepEqual(phone('a')(`${SYNC} ${reviews}`), ['one'])
})

test('deleting everything clears iCloud and the other phone', () => {
  const { phone, files, read } = world(), a = phone('a'), b = phone('b')
  a(`${log(1, 'secret')} ${SYNC}`); b(SYNC)
  a(`await q.deleteAllMyData(); ${SYNC}`)
  assert.equal(files().length, 1)
  assert.ok(files().every(f => !read(f).includes('secret')))
  assert.deepEqual(b(`${SYNC} ${reviews}`), [])
  assert.ok(files().every(f => !read(f).includes('secret')))
})

test('deleting everything also covers entries this phone never received', () => {
  const { phone, files, read } = world(), a = phone('a'), b = phone('b')
  a(`${log(1, 'one')} ${SYNC}`); b(SYNC)
  b(`${log(2, 'unseen')} await q.addToWatchlist(5, 'film'); ${SYNC}`)
  assert.deepEqual(a(`await q.deleteAllMyData(); ${SYNC} ${reviews}`), [])
  assert.deepEqual(b(`${SYNC} return [(await q.getDiary()).length, (await q.getWatchlist()).length]`), [0, 0])
  assert.deepEqual(files().flatMap(f => Object.keys(JSON.parse(read(f)).records.media)), [])
  // and the diary can be started again, on either phone
  b(`${log(3, 'fresh')} ${SYNC}`)
  assert.deepEqual(a(`${SYNC} ${reviews}`), ['fresh'])
})

test('an old account can still be imported after deleting everything', () => {
  const { phone } = world(), a = phone('a'), b = phone('b')
  a(`${log(1, 'one')} await q.deleteAllMyData(); ${SYNC} await importOld(); ${SYNC}`)
  assert.deepEqual(b(`${SYNC} ${reviews}`), ['old 2', 'old 1'])
  a(`await q.deleteAllMyData(); ${SYNC}`)
  assert.deepEqual(b(`${SYNC} await importOld(); ${SYNC} ${reviews}`), [])
})

test('importing the same old account on two phones makes no duplicates, and keeps edits', () => {
  const { phone } = world(), a = phone('a'), b = phone('b')
  a(`await importOld(); const [e] = await q.getDiary(); await q.updateEntry(e.id, { ...e, review: 'edited' });
     await q.deleteEntry((await q.getDiary()).at(-1).id); ${SYNC}`)
  assert.deepEqual(b(`await importOld(); ${SYNC} ${reviews}`), ['edited'])
  assert.deepEqual(a(`${SYNC} ${reviews}`), ['edited'])
})

test('without iCloud the app keeps working and says so', () => {
  const a = world().phone('a')
  assert.deepEqual(a(`${log(1, 'one')} ${SYNC} return [sync.getSyncState().status, (await q.getDiary()).length]`, { NO_ICLOUD: '1' }), ['off', 1])
})

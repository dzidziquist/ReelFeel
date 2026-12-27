import './hooks.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
const { mergeSnapshots, sameSnapshot, snapshotOf, changesTo } = await import('../lib/syncMerge.js')

const KINDS = ['media', 'emotion', 'profile', 'entry', 'watchlist']
const snap = ({ deleted = {}, ...records } = {}) =>
  ({ version: 1, deleted, records: { ...Object.fromEntries(KINDS.map(k => [k, {}])), media: { 'film:1': { id: 'film:1', updated_at: '0' } }, ...records } })
const entry = (updated_at, review = '') => ({ id: 'a', media_id: 'film:1', updated_at, review })

test('the latest edit wins, in any order', () => {
  const a = snap({ entry: { a: entry('1', 'old') } }), b = snap({ entry: { a: entry('2', 'new') } })
  assert.equal(mergeSnapshots([a, b]).records.entry.a.review, 'new')
  assert.ok(sameSnapshot(mergeSnapshots([a, b]), mergeSnapshots([b, a])))
})
test('an exact tie comes out the same on every device', () => {
  const a = snap({ entry: { a: entry('1', 'x') } }), b = snap({ entry: { a: entry('1', 'y') } })
  assert.deepEqual(mergeSnapshots([a, b]).records.entry, mergeSnapshots([b, a]).records.entry)
})
test('a deletion beats earlier edits, and loses to later ones', () => {
  const live = snap({ entry: { a: entry('2') } })
  assert.deepEqual(mergeSnapshots([live, snap({ deleted: { 'entry:a': '3' } })]).records.entry, {})
  assert.ok(mergeSnapshots([live, snap({ deleted: { 'entry:a': '1' } })]).records.entry.a)
})
test('a blank profile on a new phone does not replace a name', () => {
  const named = snap({ profile: { me: { display_name: 'A', created_at: '2024', updated_at: '2024' } } })
  const blank = snap({ profile: { me: { display_name: '', created_at: '2026', updated_at: '1970' } } })
  const me = mergeSnapshots([blank, named]).records.profile.me
  assert.equal(me.display_name, 'A'); assert.equal(me.created_at, '2024')
})
test('merging again changes nothing', () => {
  const merged = mergeSnapshots([snap({ entry: { a: entry('1') } }), snap({ deleted: { 'entry:b': '1' } })])
  const store = Object.fromEntries(KINDS.map(k => [k, new Map(Object.entries(merged.records[k]))]))
  store.deleted = new Map(Object.entries(merged.deleted))
  assert.deepEqual(changesTo(store, mergeSnapshots([snapshotOf(store), merged])), { puts: [], dels: [] })
})

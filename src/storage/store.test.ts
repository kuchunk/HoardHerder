import 'fake-indexeddb/auto'
import { mk } from '../../tests/mk'
import { openStore } from './store'

let n = 0
const fresh = () => openStore(`store-test-${n++}`)

test('adds, edits and deletes albums', async () => {
  const store = await fresh()
  const a = mk({ artist: 'A', title: 'B' })
  await store.putAlbum(a)
  await store.putAlbum({ ...a, notes: 'edited' })
  expect(await store.listAlbums()).toEqual([{ ...a, notes: 'edited' }])
  await store.deleteAlbum(a.id)
  expect(await store.listAlbums()).toEqual([])
})

test('addAlbums keeps existing albums and records lastImport', async () => {
  const store = await fresh()
  await store.putAlbum(mk({ title: 'old' }))
  await store.addAlbums([mk({ title: 'new' })], '2026-12-27T00:00:00Z')
  expect((await store.listAlbums()).map(a => a.title).sort()).toEqual(['new', 'old'])
  expect(await store.getMeta('lastImport')).toBe('2026-12-27T00:00:00Z')
})

test('replaceAlbums swaps everything and records lastImport', async () => {
  const store = await fresh()
  await store.putAlbum(mk({ title: 'old' }))
  const next = [mk({ title: 'new' })]
  await store.replaceAlbums(next, '2026-12-27T00:00:00Z')
  expect(await store.listAlbums()).toEqual(next)
  expect(await store.getMeta('lastImport')).toBe('2026-12-27T00:00:00Z')
})

test('a failed replace leaves the old collection', async () => {
  const store = await fresh()
  const old = [mk({ title: 'old' })]
  await store.replaceAlbums(old, 'first')
  await expect(store.replaceAlbums([mk({ title: 'fine' }), mk({ extra: { bad: () => 1 } })], 'second')).rejects.toThrow()
  expect(await store.listAlbums()).toEqual(old)
  expect(await store.getMeta('lastImport')).toBe('first')
})

test('recovers when iOS drops the storage connection in the background', async () => {
  const store = await fresh()
  await store.putAlbum(mk({ title: 'kept' }))
  vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementationOnce(() => {
    throw new DOMException('The database connection is closing.', 'InvalidStateError')
  })
  expect((await store.listAlbums()).map(a => a.title)).toEqual(['kept'])
})

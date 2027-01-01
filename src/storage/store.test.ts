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

test('updating from the first version keeps the collection', async () => {
  const name = `store-test-${n++}`
  const kept = mk({ title: 'kept' })
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open(name, 1)
    request.onerror = () => reject(request.error)
    request.onupgradeneeded = () => {
      request.result.createObjectStore('albums', { keyPath: 'id' }).put(kept)
      request.result.createObjectStore('covers', { keyPath: 'url' })
      request.result.createObjectStore('meta').put('before', 'lastImport')
    }
    request.onsuccess = () => {
      request.result.close()
      resolve()
    }
  })
  const store = await openStore(name)
  expect(await store.listAlbums()).toEqual([kept])
  expect(await store.getMeta('lastImport')).toBe('before')
  expect(await store.listWishes()).toEqual([])
})

test('an old copy of the app that is still open gives an error, not a frozen screen', async () => {
  const name = `store-test-${n++}`
  const old = await new Promise<IDBDatabase>(resolve => {
    const request = indexedDB.open(name, 1)
    request.onsuccess = () => resolve(request.result)
  })
  await expect(openStore(name)).rejects.toThrow()
  old.close()
})

test('wishes are kept apart from albums, even when albums are replaced', async () => {
  const store = await fresh()
  const wish = mk({ title: 'wanted' })
  await store.putWish(wish)
  await store.replaceAlbums([mk({ title: 'owned' })], 'now')
  expect(await store.listWishes()).toEqual([wish])
  expect((await store.listAlbums()).map(a => a.title)).toEqual(['owned'])
  await store.deleteWish(wish.id)
  expect(await store.listWishes()).toEqual([])
})

test('a wish moves to the albums completely or not at all', async () => {
  const store = await fresh()
  const wish = mk({ title: 'wanted' })
  await store.putWish(wish)
  await expect(store.moveWish({ ...wish, extra: { bad: () => 1 } })).rejects.toThrow()
  expect(await store.listWishes()).toEqual([wish])
  expect(await store.listAlbums()).toEqual([])
  await store.moveWish(wish)
  expect(await store.listWishes()).toEqual([])
  expect(await store.listAlbums()).toEqual([wish])
})

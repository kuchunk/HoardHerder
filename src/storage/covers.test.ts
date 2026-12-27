import 'fake-indexeddb/auto'
import { mk } from '../../tests/mk'
import { syncCovers } from './covers'
import { openStore, type StoredCover } from './store'

let n = 0
const fresh = () => openStore(`covers-test-${n++}`)
const link = (name: string) => `https://covers.test/${name}.jpg`
const album = (name: string) => mk({ artist: 'A', title: name, image: link(name) })
const cover = (url: string): StoredCover => ({ url, type: 'image/jpeg', bytes: new Uint8Array([1, 2]).buffer })
const jpeg = () => new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } })

test('downloads only missing covers', async () => {
  const store = await fresh()
  await store.putCover(cover(link('a')))
  const fetchImpl = vi.fn(async () => jpeg())
  const result = await syncCovers(store, [album('a'), album('b')], { fetchImpl })
  expect(fetchImpl.mock.calls.map((c: unknown[]) => c[0])).toEqual([link('b')])
  expect(result).toEqual({ done: 1, total: 1, failed: 0 })
  expect((await store.getCover(link('b')))?.type).toBe('image/jpeg')
  expect((await store.getCover(link('b')))?.bytes.byteLength).toBe(3)
})

test('two albums sharing a link download once', async () => {
  const fetchImpl = vi.fn(async () => jpeg())
  await syncCovers(await fresh(), [album('a'), album('a')], { fetchImpl })
  expect(fetchImpl).toHaveBeenCalledTimes(1)
})

test('a failed cover does not stop the others', async () => {
  const store = await fresh()
  const fetchImpl = (async (url: string) => {
    if (url === link('gone')) return new Response('', { status: 404 })
    if (url === link('page')) return new Response('<html>', { headers: { 'content-type': 'text/html' } })
    if (url === link('offline')) throw new TypeError('Load failed')
    return jpeg()
  }) as unknown as typeof fetch
  const progress: number[] = []
  const result = await syncCovers(store, ['gone', 'page', 'offline', 'a', 'b'].map(album), {
    fetchImpl,
    onProgress: p => progress.push(p.done),
  })
  expect(result).toEqual({ done: 5, total: 5, failed: 3 })
  expect((await store.coverUrls()).sort()).toEqual([link('a'), link('b')])
  expect(progress.at(-1)).toBe(5)
})

test('a hanging request times out', async () => {
  const fetchImpl = ((_: string, init: RequestInit) =>
    new Promise((_resolve, reject) => init.signal!.addEventListener('abort', () => reject(init.signal!.reason)))) as unknown as typeof fetch
  expect(await syncCovers(await fresh(), [album('a')], { fetchImpl, timeoutMs: 20 })).toMatchObject({ failed: 1 })
})

test('an interrupted download keeps finished covers and resumes', async () => {
  const store = await fresh()
  const albums = Array.from({ length: 10 }, (_, i) => album(`n${i}`))
  const stop = new AbortController()
  await syncCovers(store, albums, { fetchImpl: async () => jpeg(), signal: stop.signal, onProgress: p => p.done >= 1 && stop.abort() })
  const kept = await store.coverUrls()
  expect(kept.length).toBeGreaterThan(0)
  expect(kept.length).toBeLessThan(10)
  const fetchImpl = vi.fn(async () => jpeg())
  await syncCovers(store, albums, { fetchImpl })
  expect(fetchImpl).toHaveBeenCalledTimes(10 - kept.length)
  expect(await store.coverUrls()).toHaveLength(10)
})

test('removes covers no album uses', async () => {
  const store = await fresh()
  await store.putCover(cover(link('old')))
  await store.putCover(cover(link('a')))
  await syncCovers(store, [album('a')], { fetchImpl: async () => jpeg() })
  expect(await store.coverUrls()).toEqual([link('a')])
})

test('an aborted run removes nothing', async () => {
  const store = await fresh()
  await store.putCover(cover(link('old')))
  await syncCovers(store, [], { signal: AbortSignal.abort() })
  expect(await store.coverUrls()).toEqual([link('old')])
})

test('ignores blank and non-web links', async () => {
  const fetchImpl = vi.fn(async () => jpeg())
  const result = await syncCovers(await fresh(), [mk(), mk({ image: 'javascript:x' }), mk({ image: 'nope' })], { fetchImpl })
  expect(fetchImpl).not.toHaveBeenCalled()
  expect(result.total).toBe(0)
})

test('running out of storage is reported, not counted as a bad link', async () => {
  const store = await fresh()
  const full = { ...store, putCover: async () => { throw new DOMException('full', 'QuotaExceededError') } }
  await expect(syncCovers(full, [album('a')], { fetchImpl: async () => jpeg() })).rejects.toThrow('full')
})

test('frees unused covers first, so a full phone can still save new ones', async () => {
  const store = await fresh()
  await store.putCover(cover(link('old')))
  const roomForOne: typeof store = {
    ...store,
    putCover: async c => {
      if ((await store.coverUrls()).length >= 1) throw new DOMException('full', 'QuotaExceededError')
      return store.putCover(c)
    },
  }
  await syncCovers(roomForOne, [album('new')], { fetchImpl: async () => jpeg() })
  expect(await store.coverUrls()).toEqual([link('new')])
})

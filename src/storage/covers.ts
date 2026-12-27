import type { Album } from '../domain/album'
import { isWebLink } from '../domain/validate'
import type { Store, StoredCover } from './store'

export interface CoverProgress {
  done: number
  total: number
  failed: number
}

interface SyncOptions {
  signal?: AbortSignal
  onProgress?: (p: CoverProgress) => void
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

const PARALLEL = 6

/** Returns undefined when the link does not give an image, for any reason. */
async function download(url: string, fetchImpl: typeof fetch, timeoutMs: number, signal?: AbortSignal): Promise<StoredCover | undefined> {
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort)
  const timer = setTimeout(abort, timeoutMs)
  try {
    const response = await fetchImpl(url, { signal: controller.signal, mode: 'cors', credentials: 'omit' })
    const type = response.headers.get('content-type') ?? ''
    if (!response.ok || !type.startsWith('image/')) return undefined
    return { url, type, bytes: await response.arrayBuffer() }
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

/** Downloads covers the phone lacks and removes ones no album uses. Rejects only if storage fails. */
export async function syncCovers(store: Store, albums: Album[], options: SyncOptions = {}): Promise<CoverProgress> {
  const { signal, onProgress, timeoutMs = 20_000 } = options
  const fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init))
  const wanted = new Set(albums.map(a => a.image).filter(isWebLink))
  const stored = new Set(await store.coverUrls())
  // Before downloading, so a full phone has room for the new ones.
  const unused = [...stored].filter(url => !wanted.has(url))
  if (!signal?.aborted && unused.length > 0) await store.deleteCovers(unused)

  const queue = [...wanted].filter(url => !stored.has(url))
  const progress: CoverProgress = { done: 0, total: queue.length, failed: 0 }
  let broken = false

  async function worker() {
    while (!signal?.aborted && !broken) {
      const url = queue.shift()
      if (url === undefined) return
      const cover = await download(url, fetchImpl, timeoutMs, signal)
      if (signal?.aborted) return
      if (cover) {
        try {
          await store.putCover(cover)
        } catch (error) {
          broken = true
          throw error
        }
      } else progress.failed++
      progress.done++
      onProgress?.({ ...progress })
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, worker))
  return progress
}

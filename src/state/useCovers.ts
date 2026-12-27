import { useCallback, useEffect, useRef, useState } from 'react'
import type { Album } from '../domain/album'
import { syncCovers, type CoverProgress } from '../storage/covers'
import type { Store } from '../storage/store'

export interface Covers {
  progress?: CoverProgress
  running: boolean
  /** Goes up when new covers are available to read. */
  revision: number
  error?: string
  retry(): void
}

const REVISION_EVERY_MS = 500

export function useCovers(store: Store, albums: Album[], ready: boolean): Covers {
  const [progress, setProgress] = useState<CoverProgress>()
  const [running, setRunning] = useState(false)
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt(n => n + 1), [])
  const latest = useRef(albums)
  latest.current = albums
  const links = albums.map(a => a.image).sort().join('\n')

  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && retry()
    window.addEventListener('online', retry)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', retry)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [retry])

  useEffect(() => {
    if (!ready) return
    const controller = new AbortController()
    let lastRevision = 0
    setRunning(true)
    setError(undefined)
    syncCovers(store, latest.current, {
      signal: controller.signal,
      onProgress(p) {
        if (controller.signal.aborted) return
        setProgress(p)
        if (Date.now() - lastRevision < REVISION_EVERY_MS) return
        lastRevision = Date.now()
        setRevision(n => n + 1)
      },
    })
      .then(
        p => !controller.signal.aborted && setProgress(p),
        () => !controller.signal.aborted && setError("Couldn't save covers. Your phone may be low on storage."),
      )
      .finally(() => {
        if (controller.signal.aborted) return
        setRunning(false)
        setRevision(n => n + 1)
      })
    return () => controller.abort()
  }, [store, links, ready, attempt])

  return { progress, running, revision, error, retry }
}

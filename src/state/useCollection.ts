import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Album, AlbumFields, ImportedAlbum } from '../domain/album'
import type { ParsedFile } from '../domain/importFile'
import type { Store } from '../storage/store'

export interface Collection {
  status: 'loading' | 'ready' | 'error'
  albums: Album[]
  lastImport?: string
  save(f: AlbumFields, id?: string): Promise<Album>
  remove(id: string): Promise<void>
  append(items: ImportedAlbum[]): Promise<void>
  overwrite(file: ParsedFile): Promise<void>
}

const fromFile = (item: ImportedAlbum): Album => ({ ...item, id: crypto.randomUUID(), changedOnPhone: false })

/** Asks the browser not to clear the collection when space runs low. */
function keepStorage() {
  void navigator.storage?.persist?.().catch(() => false)
}

/** Every change is stored before it is shown. Failures reject and leave the screen as it was. */
export function useCollection(store: Store): Collection {
  const [status, setStatus] = useState<Collection['status']>('loading')
  const [albums, setAlbums] = useState<Album[]>([])
  const [lastImport, setLastImport] = useState<string>()
  const latest = useRef(albums)
  latest.current = albums

  useEffect(() => {
    let current = true
    Promise.all([store.listAlbums(), store.getMeta<string>('lastImport')]).then(
      ([stored, importedAt]) => {
        if (!current) return
        setAlbums(stored)
        setLastImport(importedAt)
        setStatus('ready')
      },
      () => current && setStatus('error'),
    )
    return () => {
      current = false
    }
  }, [store])

  const save = useCallback(
    async (fields: AlbumFields, id?: string) => {
      const existing = latest.current.find(a => a.id === id)
      const album: Album = { extra: {}, ...existing, ...fields, id: existing?.id ?? crypto.randomUUID(), changedOnPhone: true }
      await store.putAlbum(album)
      setAlbums(all => [...all.filter(a => a.id !== album.id), album])
      keepStorage()
      return album
    },
    [store],
  )

  const remove = useCallback(
    async (id: string) => {
      await store.deleteAlbum(id)
      setAlbums(all => all.filter(a => a.id !== id))
    },
    [store],
  )

  const append = useCallback(
    async (items: ImportedAlbum[]) => {
      const added = items.map(fromFile)
      const importedAt = new Date().toISOString()
      await store.addAlbums(added, importedAt)
      setAlbums(all => [...all, ...added])
      setLastImport(importedAt)
      keepStorage()
    },
    [store],
  )

  const overwrite = useCallback(
    async (file: ParsedFile) => {
      const next = file.albums.map(fromFile)
      const importedAt = new Date().toISOString()
      await store.replaceAlbums(next, importedAt)
      setAlbums(next)
      setLastImport(importedAt)
      keepStorage()
    },
    [store],
  )

  return useMemo(
    () => ({ status, albums, lastImport, save, remove, append, overwrite }),
    [status, albums, lastImport, save, remove, append, overwrite],
  )
}

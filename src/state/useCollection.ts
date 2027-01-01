import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Album, AlbumFields, ImportedAlbum } from '../domain/album'
import type { ParsedFile } from '../domain/importFile'
import type { Store } from '../storage/store'

export interface Collection {
  status: 'loading' | 'ready' | 'error'
  albums: Album[]
  wishes: Album[]
  lastImport?: string
  save(f: AlbumFields, id?: string): Promise<Album>
  remove(id: string): Promise<void>
  append(items: ImportedAlbum[]): Promise<void>
  overwrite(file: ParsedFile): Promise<void>
  saveWish(f: AlbumFields, id?: string): Promise<Album>
  removeWish(id: string): Promise<void>
  /** Moves a wish into the collection. */
  purchase(wish: Album): Promise<void>
}

const edited = (list: Album[], fields: AlbumFields, id?: string): Album => {
  const existing = list.find(a => a.id === id)
  return { extra: {}, ...existing, ...fields, id: existing?.id ?? crypto.randomUUID(), changedOnPhone: true }
}

const without = (list: Album[], id: string) => list.filter(a => a.id !== id)

const fromFile = (item: ImportedAlbum): Album => ({ ...item, id: crypto.randomUUID(), changedOnPhone: false })

/** Asks the browser not to clear the collection when space runs low. */
function keepStorage() {
  void navigator.storage?.persist?.().catch(() => false)
}

/** Every change is stored before it is shown. Failures reject and leave the screen as it was. */
export function useCollection(store: Store): Collection {
  const [status, setStatus] = useState<Collection['status']>('loading')
  const [albums, setAlbums] = useState<Album[]>([])
  const [wishes, setWishes] = useState<Album[]>([])
  const [lastImport, setLastImport] = useState<string>()
  const latest = useRef({ albums, wishes })
  latest.current = { albums, wishes }

  useEffect(() => {
    let current = true
    Promise.all([store.listAlbums(), store.listWishes(), store.getMeta<string>('lastImport')]).then(
      ([stored, wished, importedAt]) => {
        if (!current) return
        setAlbums(stored)
        setWishes(wished)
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
      const album = edited(latest.current.albums, fields, id)
      await store.putAlbum(album)
      setAlbums(all => [...without(all, album.id), album])
      keepStorage()
      return album
    },
    [store],
  )

  const remove = useCallback(
    async (id: string) => {
      await store.deleteAlbum(id)
      setAlbums(all => without(all, id))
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

  const saveWish = useCallback(
    async (fields: AlbumFields, id?: string) => {
      const wish = edited(latest.current.wishes, fields, id)
      await store.putWish(wish)
      setWishes(all => [...without(all, wish.id), wish])
      keepStorage()
      return wish
    },
    [store],
  )

  const removeWish = useCallback(
    async (id: string) => {
      await store.deleteWish(id)
      setWishes(all => without(all, id))
    },
    [store],
  )

  const purchase = useCallback(
    async (wish: Album) => {
      const album = { ...wish, changedOnPhone: true }
      await store.moveWish(album)
      setAlbums(all => [...without(all, album.id), album])
      setWishes(all => without(all, album.id))
    },
    [store],
  )

  return useMemo(
    () => ({ status, albums, wishes, lastImport, save, remove, append, overwrite, saveWish, removeWish, purchase }),
    [status, albums, wishes, lastImport, save, remove, append, overwrite, saveWish, removeWish, purchase],
  )
}

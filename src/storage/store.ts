import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb'
import type { Album } from '../domain/album'

export interface StoredCover {
  url: string
  type: string
  bytes: ArrayBuffer
}

export interface Store {
  listAlbums(): Promise<Album[]>
  putAlbum(a: Album): Promise<void>
  deleteAlbum(id: string): Promise<void>
  addAlbums(albums: Album[], importedAt: string): Promise<void>
  replaceAlbums(albums: Album[], importedAt: string): Promise<void>
  listWishes(): Promise<Album[]>
  putWish(a: Album): Promise<void>
  deleteWish(id: string): Promise<void>
  /** Stores the album and removes the wish with the same id, together or not at all. */
  moveWish(a: Album): Promise<void>
  getMeta<T>(key: string): Promise<T | undefined>
  setMeta(key: string, value: unknown): Promise<void>
  getCover(url: string): Promise<StoredCover | undefined>
  putCover(c: StoredCover): Promise<void>
  coverUrls(): Promise<string[]>
  deleteCovers(urls: string[]): Promise<void>
}

interface Schema extends DBSchema {
  albums: { key: string; value: Album }
  wishes: { key: string; value: Album }
  covers: { key: string; value: StoredCover }
  meta: { key: string; value: unknown }
}

type Db = IDBPDatabase<Schema>

export async function openStore(name = 'hoard-herder'): Promise<Store> {
  const open = () =>
    new Promise<Db>((resolve, reject) => {
      let gaveUp = false
      openDB<Schema>(name, 2, {
        upgrade(db, from) {
          if (from < 1) {
            db.createObjectStore('albums', { keyPath: 'id' })
            db.createObjectStore('covers', { keyPath: 'url' })
            db.createObjectStore('meta')
          }
          if (from < 2) db.createObjectStore('wishes', { keyPath: 'id' })
        },
        // An older copy of the app is open in another tab and would keep this waiting forever.
        blocked() {
          gaveUp = true
          reject(new Error('Another copy of the app is open.'))
        },
        // Lets a newer copy of the app update the storage.
        blocking: (_current, _blocked, event) => (event.target as IDBDatabase).close(),
      }).then(db => (gaveUp ? db.close() : resolve(db)), reject)
    })
  let db = await open()

  /** iOS can drop the connection while the app is in the background, so reconnect once. */
  async function run<T>(work: (db: Db) => Promise<T>): Promise<T> {
    try {
      return await work(db)
    } catch (error) {
      const lost = error instanceof DOMException && ['InvalidStateError', 'UnknownError'].includes(error.name)
      if (!lost) throw error
      db.close()
      db = await open()
      return work(db)
    }
  }

  type WriteTx<Names extends ('albums' | 'wishes' | 'meta')[]> = IDBPTransaction<Schema, Names, 'readwrite'>

  /** Every write in `work` happens, or none do. */
  const allOrNothing = <Names extends ('albums' | 'wishes' | 'meta')[]>(
    names: Names,
    work: (tx: WriteTx<Names>, writes: Promise<unknown>[]) => void,
  ) =>
    run(async db => {
      const tx = db.transaction(names, 'readwrite')
      const writes: Promise<unknown>[] = []
      try {
        work(tx, writes)
        await Promise.all([...writes, tx.done])
      } catch (error) {
        // Aborting rejects every pending write too; only the first error matters.
        for (const pending of [...writes, tx.done]) pending.catch(() => {})
        try {
          tx.abort()
        } catch {
          // Already aborted by the browser.
        }
        throw error
      }
    })

  const writeAlbums = (albums: Album[], importedAt: string, clearFirst: boolean) =>
    allOrNothing(['albums', 'meta'], (tx, writes) => {
      if (clearFirst) writes.push(tx.objectStore('albums').clear())
      for (const album of albums) writes.push(tx.objectStore('albums').put(album))
      writes.push(tx.objectStore('meta').put(importedAt, 'lastImport'))
    })

  return {
    listAlbums: () => run(db => db.getAll('albums')),
    putAlbum: album => run(async db => void (await db.put('albums', album))),
    deleteAlbum: id => run(db => db.delete('albums', id)),
    addAlbums: (albums, importedAt) => writeAlbums(albums, importedAt, false),
    replaceAlbums: (albums, importedAt) => writeAlbums(albums, importedAt, true),
    listWishes: () => run(db => db.getAll('wishes')),
    putWish: wish => run(async db => void (await db.put('wishes', wish))),
    deleteWish: id => run(db => db.delete('wishes', id)),
    moveWish: album =>
      allOrNothing(['albums', 'wishes'], (tx, writes) => {
        writes.push(tx.objectStore('albums').put(album), tx.objectStore('wishes').delete(album.id))
      }),
    getMeta: <T>(key: string) => run(db => db.get('meta', key) as Promise<T | undefined>),
    setMeta: (key, value) => run(async db => void (await db.put('meta', value, key))),
    getCover: url => run(db => db.get('covers', url)),
    putCover: cover => run(async db => void (await db.put('covers', cover))),
    coverUrls: () => run(db => db.getAllKeys('covers')),
    deleteCovers: urls =>
      run(async db => {
        const tx = db.transaction('covers', 'readwrite')
        await Promise.all([...urls.map(url => tx.store.delete(url)), tx.done])
      }),
  }
}

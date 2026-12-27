import { albumKey, FIELDS, type Album, type AlbumFields, type ImportedAlbum } from './album'

export interface ParsedFile {
  albums: ImportedAlbum[]
  /** Entries without an artist or title. Positions count from 1. */
  skipped: { position: number; label: string }[]
  repeats: { artist: string; title: string }[]
}

export type ParseResult = { ok: true; file: ParsedFile } | { ok: false; message: string }

const known = new Set<string>(FIELDS)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Returns undefined when a known field holds something other than text or a number. */
function readAlbum(entry: Record<string, unknown>): ImportedAlbum | undefined {
  const fields = {} as AlbumFields
  for (const name of FIELDS) {
    const value = entry[name] ?? ''
    if (typeof value !== 'string' && typeof value !== 'number') return undefined
    fields[name] = String(value).trim()
  }
  return { ...fields, extra: Object.fromEntries(Object.entries(entry).filter(([name]) => !known.has(name))) }
}

export function parseImport(text: string): ParseResult {
  let data: unknown
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return { ok: false, message: "This file isn't valid JSON." }
  }
  if (!Array.isArray(data) || !data.every(isRecord)) {
    return { ok: false, message: "This file isn't a list of albums." }
  }

  const file: ParsedFile = { albums: [], skipped: [], repeats: [] }
  const seen = new Set<string>()
  for (const [index, entry] of data.entries()) {
    const album = readAlbum(entry)
    if (!album) return { ok: false, message: `Entry ${index + 1} in this file has a field that isn't text or a number.` }
    if (!album.artist || !album.title) {
      file.skipped.push({ position: index + 1, label: album.artist || album.title })
      continue
    }
    const key = albumKey(album)
    if (seen.has(key)) {
      file.repeats.push({ artist: album.artist, title: album.title })
      continue
    }
    seen.add(key)
    file.albums.push(album)
  }
  if (file.albums.length === 0) return { ok: false, message: 'This file has no albums to import.' }
  return { ok: true, file }
}

export function planAppend(current: Album[], file: ParsedFile): { toAdd: ImportedAlbum[]; alreadyOwned: number } {
  const owned = new Set(current.map(albumKey))
  const toAdd = file.albums.filter(a => !owned.has(albumKey(a)))
  return { toAdd, alreadyOwned: file.albums.length - toAdd.length }
}

export function planOverwrite(current: Album[], file: ParsedFile): { onlyOnPhone: Album[]; editedOnPhone: Album[] } {
  const incoming = new Map(file.albums.map(a => [albumKey(a), a]))
  const onlyOnPhone: Album[] = []
  const editedOnPhone: Album[] = []
  for (const album of current) {
    const match = incoming.get(albumKey(album))
    if (!match) onlyOnPhone.push(album)
    else if (album.changedOnPhone && FIELDS.some(name => album[name] !== match[name])) editedOnPhone.push(album)
  }
  return { onlyOnPhone, editedOnPhone }
}

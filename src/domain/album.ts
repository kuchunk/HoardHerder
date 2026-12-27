export const FIELDS = ['artist', 'title', 'year', 'genre', 'image', 'notes', 'rating'] as const

export type AlbumFields = Record<(typeof FIELDS)[number], string>

export interface ImportedAlbum extends AlbumFields {
  /** Fields this app does not know about, kept so an export loses nothing. */
  extra: Record<string, unknown>
}

export interface Album extends ImportedAlbum {
  id: string
  changedOnPhone: boolean
}

export interface ArtistGroup {
  key: string
  artist: string
  albums: Album[]
}

const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true })

function normalize(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
}

export function artistKey(artist: string): string {
  return normalize(artist)
}

export function albumKey(a: Pick<AlbumFields, 'artist' | 'title'>): string {
  return `${normalize(a.artist)}\u0000${normalize(a.title)}`
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

export function sortAlbums(albums: Album[]): Album[] {
  return [...albums].sort(
    (a, b) =>
      collator.compare(artistKey(a.artist), artistKey(b.artist)) ||
      // Keeps "Beyoncé" and "Beyonce" from interleaving.
      compareText(artistKey(a.artist), artistKey(b.artist)) ||
      collator.compare(a.title.trim(), b.title.trim()),
  )
}

export function groupByArtist(albums: Album[]): ArtistGroup[] {
  const groups: ArtistGroup[] = []
  for (const album of sortAlbums(albums)) {
    const key = artistKey(album.artist)
    const last = groups[groups.length - 1]
    if (last?.key === key) last.albums.push(album)
    else groups.push({ key, artist: album.artist, albums: [album] })
  }
  return groups
}

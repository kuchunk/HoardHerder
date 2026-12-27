import { FIELDS, sortAlbums, type Album } from './album'

export function exportJson(albums: Album[]): string {
  const rows = sortAlbums(albums).map(album => ({
    ...Object.fromEntries(FIELDS.map(name => [name, album[name]])),
    ...album.extra,
  }))
  return JSON.stringify(rows, null, 2)
}

export function exportFileName(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `Vinyl_Record_Collection_${date.getFullYear()}-${month}-${day}.json`
}

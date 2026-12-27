import type { Album } from './album'

function reduce(text: string): string {
  return text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
}

export function searchAlbums(albums: Album[], query: string): Album[] {
  const words = query.split(/\s+/).map(reduce).filter(Boolean)
  if (words.length === 0) return albums
  return albums.filter(album => {
    const artist = reduce(album.artist)
    const title = reduce(album.title)
    return words.every(word => artist.includes(word) || title.includes(word))
  })
}

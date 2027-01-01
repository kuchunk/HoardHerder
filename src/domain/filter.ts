import type { Album } from './album'

export interface Filters {
  /** Keys from genreOptions. '' stands for albums without a genre. */
  genres: string[]
  /** Four-digit years, or '' for no limit. */
  from: string
  to: string
  /** The lowest rating to show, or '' for any. */
  rating: string
}

export interface GenreOption {
  key: string
  label: string
  count: number
}

export const NO_FILTERS: Filters = { genres: [], from: '', to: '', rating: '' }

export function isFiltering(f: Filters): boolean {
  return f.genres.length > 0 || f.from !== '' || f.to !== '' || f.rating !== ''
}

const genreKey = (genre: string) => genre.trim().replace(/\s+/g, ' ').toLowerCase()
const genreLabel = (key: string) => (key ? key[0].toUpperCase() + key.slice(1) : 'No genre')
const hasYear = (album: Album) => /^\d{4}$/.test(album.year)

/** Puts a range typed backwards the right way round. */
function yearRange({ from, to }: Filters): [string, string] {
  return from && to && from > to ? [to, from] : [from, to]
}

export function filterAlbums(albums: Album[], f: Filters): Album[] {
  if (!isFiltering(f)) return albums
  const [from, to] = yearRange(f)
  return albums.filter(album => {
    if (f.genres.length > 0 && !f.genres.includes(genreKey(album.genre))) return false
    if ((from || to) && !hasYear(album)) return false
    if (from && album.year < from) return false
    if (to && album.year > to) return false
    return !f.rating || (album.rating !== '' && Number(album.rating) >= Number(f.rating))
  })
}

/** Most common first, blank last. Chosen genres are always included, so they can be undone. */
export function genreOptions(albums: Album[], chosen: string[]): GenreOption[] {
  const counts = new Map<string, number>(chosen.map(key => [key, 0]))
  for (const album of albums) {
    const key = genreKey(album.genre)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts]
    .map(([key, count]) => ({ key, label: genreLabel(key), count }))
    .sort((a, b) => Number(a.key === '') - Number(b.key === '') || b.count - a.count || a.label.localeCompare(b.label))
}

export function decadesOf(albums: Album[]): number[] {
  return [...new Set(albums.filter(hasYear).map(a => Math.floor(Number(a.year) / 10) * 10))].sort((a, b) => a - b)
}

export function describeFilters(f: Filters): string[] {
  const parts: string[] = []
  if (f.genres.length > 0) parts.push(f.genres.map(genreLabel).join(', '))
  const [from, to] = yearRange(f)
  if (from && to) parts.push(from === to ? from : `${from}–${to}`)
  else if (from) parts.push(`${from} or later`)
  else if (to) parts.push(`${to} or earlier`)
  if (f.rating) parts.push(f.rating === '5' ? '5 stars' : `${f.rating}+ stars`)
  return parts
}

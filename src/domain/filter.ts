import type { Album } from './album'

/** '' means the filter is off. */
export interface Filters {
  /** A value from genreOptions. */
  genre: string
  /** The first year of the decade, such as '1980'. */
  decade: string
  /** The lowest rating to show. */
  rating: string
}

export interface Option {
  value: string
  label: string
}

export const NO_FILTERS: Filters = { genre: '', decade: '', rating: '' }

/** Stands for albums without a genre. Real values are trimmed, so it can't clash with one. */
export const NO_GENRE = ' '

export function isFiltering(f: Filters): boolean {
  return f.genre !== '' || f.decade !== '' || f.rating !== ''
}

const genreOf = (album: Album) => album.genre.trim().replace(/\s+/g, ' ').toLowerCase() || NO_GENRE
const decadeOf = (album: Album) => (/^\d{4}$/.test(album.year) ? `${album.year.slice(0, 3)}0` : undefined)

export function filterAlbums(albums: Album[], f: Filters): Album[] {
  return albums.filter(
    album =>
      (!f.genre || genreOf(album) === f.genre) &&
      (!f.decade || decadeOf(album) === f.decade) &&
      (!f.rating || (album.rating !== '' && Number(album.rating) >= Number(f.rating))),
  )
}

/** Most common first, blank last. The current choice is always included, so the dropdown can show it. */
export function genreOptions(albums: Album[], current: string): Option[] {
  const counts = new Map<string, number>(current ? [[current, 0]] : [])
  for (const album of albums) counts.set(genreOf(album), (counts.get(genreOf(album)) ?? 0) + 1)
  return [...counts]
    .sort(([a, m], [b, n]) => Number(a === NO_GENRE) - Number(b === NO_GENRE) || n - m || a.localeCompare(b))
    .map(([value, count]) => ({
      value,
      label: `${value === NO_GENRE ? 'No genre' : value[0].toUpperCase() + value.slice(1)} (${count})`,
    }))
}

export function decadeOptions(albums: Album[], current: string): Option[] {
  const decades = new Set(albums.map(decadeOf).filter(d => d !== undefined))
  if (current) decades.add(current)
  return [...decades].sort().map(value => ({ value, label: `${value}s` }))
}

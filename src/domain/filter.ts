import type { Album } from './album'

/** '' means the filter is off. */
export interface Filters {
  /** A value from genreOptions. */
  genre: string
  /** The first year of the decade, such as '1980'. */
  decade: string
  /** A value from ratingOptions. */
  rating: string
}

export interface Option {
  value: string
  label: string
}

export const NO_FILTERS: Filters = { genre: '', decade: '', rating: '' }

/** Stands for albums without a genre. Real values are trimmed, so it can't clash with one. */
export const NO_GENRE = ' '

/** Stands for albums without a rating. */
export const UNRATED = 'none'

export function isFiltering(f: Filters): boolean {
  return f.genre !== '' || f.decade !== '' || f.rating !== ''
}

const genreOf = (album: Album) => album.genre.trim().replace(/\s+/g, ' ').toLowerCase() || NO_GENRE
const decadeOf = (album: Album) => (/^\d{4}$/.test(album.year) ? `${album.year.slice(0, 3)}0` : undefined)

// Through Number, so '5' and '5.0' are the same rating.
const ratingOf = (album: Album) => (album.rating === '' ? UNRATED : String(Number(album.rating)))

const genreLabel = (genre: string) => (genre === NO_GENRE ? 'No genre' : genre[0].toUpperCase() + genre.slice(1))
const decadeLabel = (decade: string) => `${decade}s`
const ratingLabel = (rating: string) => (rating === UNRATED ? 'Not rated' : `${rating} ${rating === '1' ? 'star' : 'stars'}`)

export function filterAlbums(albums: Album[], f: Filters): Album[] {
  return albums.filter(
    album =>
      (!f.genre || genreOf(album) === f.genre) &&
      (!f.decade || decadeOf(album) === f.decade) &&
      (!f.rating || ratingOf(album) === f.rating),
  )
}

/** Most common first, blank last. The current choice is always included, so the dropdown can show it. */
export function genreOptions(albums: Album[], current: string): Option[] {
  const counts = new Map<string, number>(current ? [[current, 0]] : [])
  for (const album of albums) counts.set(genreOf(album), (counts.get(genreOf(album)) ?? 0) + 1)
  return [...counts]
    .sort(([a, m], [b, n]) => Number(a === NO_GENRE) - Number(b === NO_GENRE) || n - m || a.localeCompare(b))
    .map(([value, count]) => ({ value, label: `${genreLabel(value)} (${count})` }))
}

export function decadeOptions(albums: Album[], current: string): Option[] {
  const decades = new Set(albums.map(decadeOf).filter(d => d !== undefined))
  if (current) decades.add(current)
  return [...decades].sort().map(value => ({ value, label: decadeLabel(value) }))
}

/** Best first, unrated last. */
export function ratingOptions(albums: Album[], current: string): Option[] {
  const ratings = new Set(albums.map(ratingOf).filter(r => r !== 'NaN'))
  if (current) ratings.add(current)
  return [...ratings]
    .sort((a, b) => Number(a === UNRATED) - Number(b === UNRATED) || Number(b) - Number(a))
    .map(value => ({ value, label: ratingLabel(value) }))
}

export function describeFilters(f: Filters): string {
  return [f.genre && genreLabel(f.genre), f.decade && decadeLabel(f.decade), f.rating && ratingLabel(f.rating)].filter(Boolean).join(' · ')
}

import { useMemo } from 'react'
import type { Album } from '../domain/album'
import { decadeOptions, genreOptions, type Filters, type Option } from '../domain/filter'

interface Props {
  filters: Filters
  /** Everything in the list being viewed, for the choices. */
  albums: Album[]
  onChange(f: Filters): void
}

const RATINGS: Option[] = ['3', '3.5', '4', '4.5', '5'].map(value => ({ value, label: value === '5' ? '5 stars' : `${value}+ stars` }))

export function FilterRow({ filters, albums, onChange }: Props) {
  const genres = useMemo(() => genreOptions(albums, filters.genre), [albums, filters.genre])
  const decades = useMemo(() => decadeOptions(albums, filters.decade), [albums, filters.decade])

  const dropdown = (name: keyof Filters, label: string, all: string, options: Option[]) => (
    <select
      aria-label={label}
      value={filters[name]}
      data-on={filters[name] !== '' || undefined}
      onChange={e => onChange({ ...filters, [name]: e.target.value })}
    >
      <option value="">{all}</option>
      {options.map(o => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )

  return (
    <div className="filters" role="group" aria-label="Filters">
      {dropdown('genre', 'Filter by genre', 'All genres', genres)}
      {dropdown('decade', 'Filter by decade', 'All decades', decades)}
      {dropdown('rating', 'Filter by rating', 'Any rating', RATINGS)}
    </div>
  )
}

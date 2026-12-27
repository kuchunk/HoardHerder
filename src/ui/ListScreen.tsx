import { memo } from 'react'
import type { Album, ArtistGroup } from '../domain/album'
import { countLabel } from './CoversScreen'

interface Props {
  groups: ArtistGroup[]
  isOpen(key: string): boolean
  onToggle(key: string): void
  onOpen(album: Album): void
}

export const ListScreen = memo(function ListScreen({ groups, isOpen, onToggle, onOpen }: Props) {
  return groups.map((group, index) => {
    const open = isOpen(group.key)
    const panel = `artist-${index}`
    return (
      <section key={group.key} className="artist">
        <h2 className="accordion">
          <button aria-expanded={open} aria-controls={panel} onClick={() => onToggle(group.key)}>
            <span className="chevron" aria-hidden="true" />
            <span>{group.artist}</span>
            <span className="count" aria-label={countLabel(group.albums.length)}>
              {group.albums.length}
            </span>
          </button>
        </h2>
        <ul id={panel} className="rows" hidden={!open}>
          {open &&
            group.albums.map(album => (
              <li key={album.id}>
                <button aria-label={`${album.title} by ${album.artist}`} onClick={() => onOpen(album)}>
                  <span>{album.title}</span>
                  <span className="year">{album.year}</span>
                </button>
              </li>
            ))}
        </ul>
      </section>
    )
  })
})

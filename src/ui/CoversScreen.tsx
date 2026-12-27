import { memo } from 'react'
import type { Album, ArtistGroup } from '../domain/album'
import type { Store } from '../storage/store'
import { Cover } from './Cover'

interface Props {
  groups: ArtistGroup[]
  store: Store
  revision: number
  onOpen(album: Album): void
}

export function countLabel(n: number): string {
  return `${n} ${n === 1 ? 'album' : 'albums'}`
}

export const CoversScreen = memo(function CoversScreen({ groups, store, revision, onOpen }: Props) {
  return groups.map(group => (
    <section key={group.key} className="artist">
      <h2 className="artist-header">
        <span>{group.artist}</span>
        <span className="count" aria-label={countLabel(group.albums.length)}>
          {group.albums.length}
        </span>
      </h2>
      <ul className="covers">
        {group.albums.map(album => (
          <li key={album.id}>
            <button className="cover-button" aria-label={`${album.title} by ${album.artist}`} onClick={() => onOpen(album)}>
              <Cover store={store} album={album} revision={revision} />
              <span className="cover-title">{album.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  ))
})

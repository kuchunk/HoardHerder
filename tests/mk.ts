import type { Album } from '../src/domain/album'

let next = 0

export function mk(partial: Partial<Album> = {}): Album {
  return {
    id: `test-${next++}`,
    artist: '',
    title: '',
    year: '',
    genre: '',
    image: '',
    notes: '',
    rating: '',
    extra: {},
    changedOnPhone: false,
    ...partial,
  }
}

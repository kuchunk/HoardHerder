import { mk } from '../../tests/mk'
import { decadeOptions, filterAlbums, genreOptions, isFiltering, NO_FILTERS, NO_GENRE, type Filters } from './filter'

const list = [
  mk({ title: 'a', genre: 'rock', year: '1979', rating: '5' }),
  mk({ title: 'b', genre: 'Rock ', year: '1980', rating: '4.5' }),
  mk({ title: 'c', genre: 'rock', year: '1989', rating: '3' }),
  mk({ title: 'd', genre: 'new wave', year: '1984', rating: '' }),
  mk({ title: 'e', genre: '', year: 'c. 1984', rating: '4' }),
]
const titles = (f: Partial<Filters>) => filterAlbums(list, { ...NO_FILTERS, ...f }).map(a => a.title).join('')

test.each<[string, Partial<Filters>, string]>([
  ['nothing set', {}, 'abcde'],
  ['a genre, whatever its capitals', { genre: 'rock' }, 'abc'],
  ['no genre', { genre: NO_GENRE }, 'e'],
  ['a decade, both ends included', { decade: '1980' }, 'bcd'],
  ['a rating or higher', { rating: '4' }, 'abe'],
  ['everything together', { genre: 'rock', decade: '1980', rating: '4' }, 'b'],
])('filters by %s', (_, f, expected) => expect(titles(f)).toBe(expected))

test('knows when a filter is on', () => {
  expect(isFiltering(NO_FILTERS)).toBe(false)
  for (const f of [{ genre: NO_GENRE }, { decade: '1980' }, { rating: '3' }]) expect(isFiltering({ ...NO_FILTERS, ...f })).toBe(true)
})

test('genre choices join spellings, most common first, blank last', () => {
  expect(genreOptions(list, '')).toEqual([
    { value: 'rock', label: 'Rock (3)' },
    { value: 'new wave', label: 'New wave (1)' },
    { value: NO_GENRE, label: 'No genre (1)' },
  ])
})

test('decade choices come from the albums, in order', () =>
  expect(decadeOptions(list, '')).toEqual([
    { value: '1970', label: '1970s' },
    { value: '1980', label: '1980s' },
  ]))

test('the current choice stays available when this list has none', () => {
  expect(genreOptions([], 'rap')).toEqual([{ value: 'rap', label: 'Rap (0)' }])
  expect(decadeOptions([], '1960')).toEqual([{ value: '1960', label: '1960s' }])
})

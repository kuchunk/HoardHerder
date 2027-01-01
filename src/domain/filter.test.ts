import { mk } from '../../tests/mk'
import { decadesOf, describeFilters, filterAlbums, genreOptions, isFiltering, NO_FILTERS, type Filters } from './filter'

const list = [
  mk({ title: 'a', genre: 'rock', year: '1979', rating: '5' }),
  mk({ title: 'b', genre: 'Rock ', year: '1984', rating: '4.5' }),
  mk({ title: 'c', genre: 'rock', year: '1989', rating: '3' }),
  mk({ title: 'd', genre: 'new wave', year: '1984', rating: '' }),
  mk({ title: 'e', genre: '', year: 'c. 1984', rating: '4' }),
]
const titles = (f: Partial<Filters>) => filterAlbums(list, { ...NO_FILTERS, ...f }).map(a => a.title).join('')

test.each<[string, Partial<Filters>, string]>([
  ['nothing set', {}, 'abcde'],
  ['a genre, whatever its capitals', { genres: ['rock'] }, 'abc'],
  ['several genres', { genres: ['rock', 'new wave'] }, 'abcd'],
  ['no genre', { genres: [''] }, 'e'],
  ['a range, ends included', { from: '1979', to: '1984' }, 'abd'],
  ['a single year', { from: '1984', to: '1984' }, 'bd'],
  ['from only', { from: '1985' }, 'c'],
  ['to only', { to: '1980' }, 'a'],
  ['a reversed range', { from: '1989', to: '1984' }, 'bcd'],
  ['a rating or higher', { rating: '4' }, 'abe'],
  ['everything together', { genres: ['rock'], from: '1980', to: '1989', rating: '4' }, 'b'],
])('filters by %s', (_, f, expected) => expect(titles(f)).toBe(expected))

test('knows when a filter is on', () => {
  expect(isFiltering(NO_FILTERS)).toBe(false)
  for (const f of [{ genres: [''] }, { from: '1980' }, { to: '1980' }, { rating: '3' }]) expect(isFiltering({ ...NO_FILTERS, ...f })).toBe(true)
})

test('genre choices join spellings, most common first, blank last', () => {
  expect(genreOptions(list, [])).toEqual([
    { key: 'rock', label: 'Rock', count: 3 },
    { key: 'new wave', label: 'New wave', count: 1 },
    { key: '', label: 'No genre', count: 1 },
  ])
})

test('a chosen genre stays available when this list has none', () =>
  expect(genreOptions([], ['rap'])).toEqual([{ key: 'rap', label: 'Rap', count: 0 }]))

test('decades come from the albums', () => expect(decadesOf(list)).toEqual([1970, 1980]))

test.each<[Partial<Filters>, string[]]>([
  [{ genres: ['rock', ''], rating: '4' }, ['Rock, No genre', '4+ stars']],
  [{ from: '1980', to: '1989' }, ['1980–1989']],
  [{ from: '1989', to: '1980' }, ['1980–1989']],
  [{ from: '1984', to: '1984' }, ['1984']],
  [{ from: '1984' }, ['1984 or later']],
  [{ to: '1984' }, ['1984 or earlier']],
  [{ rating: '5' }, ['5 stars']],
])('describes %j', (f, expected) => expect(describeFilters({ ...NO_FILTERS, ...f })).toEqual(expected))

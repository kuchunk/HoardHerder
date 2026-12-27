import { mk } from '../../tests/mk'
import { searchAlbums } from './search'

test.each([
  ['acdc', 'AC/DC', 'Back in Black'],
  ['beyonce', 'Beyoncé', 'Lemonade'],
  ['cure wish', 'The Cure', 'Wish'],
  ['dont', 'X', 'Don’t'],
])('search %s finds %s', (q, artist, title) => expect(searchAlbums([mk({ artist, title })], q)).toHaveLength(1))

test('blank search returns everything; no match returns nothing', () => {
  expect(searchAlbums([mk({ artist: 'Muse' })], '  ')).toHaveLength(1)
  expect(searchAlbums([mk({ artist: 'Muse' })], 'zzz')).toHaveLength(0)
})

import { mk } from '../../tests/mk'
import { findDuplicate, validateAlbum } from './validate'

test('form rules', () => {
  const ok = mk({ artist: 'A', title: 'B', year: '1977', rating: '4.5', image: 'https://x.test/a.jpg' })
  expect(validateAlbum(ok)).toEqual({})
  expect(validateAlbum({ ...ok, year: '', rating: '', image: '' })).toEqual({})
  expect(
    Object.keys(validateAlbum({ ...ok, artist: ' ', title: '', year: '77', rating: '4.2', image: 'javascript:x' })).sort(),
  ).toEqual(['artist', 'image', 'rating', 'title', 'year'])
  expect(validateAlbum({ ...ok, rating: '5.5' })).toHaveProperty('rating')
})

test('duplicate check ignores the album being edited', () => {
  const a = mk({ artist: 'Muse', title: 'The Resistance' })
  expect(findDuplicate([a], a)).toBe(a)
  expect(findDuplicate([a], a, a.id)).toBeUndefined()
})

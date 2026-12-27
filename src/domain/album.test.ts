import { mk } from '../../tests/mk'
import { albumKey, artistKey, groupByArtist } from './album'

test('same album despite case, spacing and apostrophe style', () => {
  expect(albumKey({ artist: 'Queen ', title: 'Greatest  Hits' })).toBe(albumKey({ artist: 'queen', title: 'greatest hits' }))
  expect(albumKey({ artist: 'Face to face', title: 'Don’t turn away' })).toBe(
    albumKey({ artist: 'Face to face', title: "Don't turn away" }),
  )
})

test('different spellings stay separate', () => expect(artistKey('Led Zepelin')).not.toBe(artistKey('Led Zeppelin')))

test('key does not confuse artist and title boundaries', () =>
  expect(albumKey({ artist: 'a b', title: 'c' })).not.toBe(albumKey({ artist: 'a', title: 'b c' })))

test('groups by artist then title, with The under T', () => {
  const g = groupByArtist([
    mk({ artist: 'The Cure', title: 'Wish' }),
    mk({ artist: 'Weezer', title: 'Spring' }),
    mk({ artist: 'the cure', title: 'Faith' }),
    mk({ artist: 'Sting', title: '57th & 9th' }),
  ])
  expect(g.map(x => x.albums.map(a => a.title))).toEqual([['57th & 9th'], ['Faith', 'Wish'], ['Spring']])
})

test('artists that differ only by accent stay in whole, separate groups', () => {
  const g = groupByArtist([
    mk({ artist: 'Beyoncé', title: 'A' }),
    mk({ artist: 'Beyonce', title: 'B' }),
    mk({ artist: 'Beyoncé', title: 'C' }),
  ])
  expect(g.map(x => x.albums.length).sort()).toEqual([1, 2])
})

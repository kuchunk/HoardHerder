import sample from '../../tests/fixtures/sample-collection.json?raw'
import { mk } from '../../tests/mk'
import { parseImport, planAppend, planOverwrite } from './importFile'

const parse = (v: unknown) => {
  const r = parseImport(JSON.stringify(v))
  if (!r.ok) throw new Error(r.message)
  return r.file
}

test('accepts numbers, trims, keeps unknown fields', () => {
  const [a] = parse([{ artist: 'Queen ', title: 'Hits', year: 1983, rating: 4.5, notes: 'x\n\n', label: 'EMI' }]).albums
  expect(a).toEqual({
    artist: 'Queen', title: 'Hits', year: '1983', rating: '4.5', notes: 'x', genre: '', image: '', extra: { label: 'EMI' },
  })
})

test.each([
  ['not json', "This file isn't valid JSON."],
  ['{}', "This file isn't a list of albums."],
  ['[1]', "This file isn't a list of albums."],
  ['[null]', "This file isn't a list of albums."],
  ['[[]]', "This file isn't a list of albums."],
  ['[]', 'This file has no albums to import.'],
  ['[{"artist":"A"}]', 'This file has no albums to import.'],
])('rejects %s', (text, message) => expect(parseImport(text)).toEqual({ ok: false, message }))

test('rejects a field of the wrong kind and names its position', () => {
  const r = parseImport('[{"artist":"A","title":"B"},{"artist":"A","title":{}}]')
  expect(r.ok).toBe(false)
  expect(!r.ok && r.message).toMatch(/entry 2/i)
})

test('accepts a byte-order mark', () => expect(parseImport('\uFEFF[{"artist":"A","title":"B"}]').ok).toBe(true))

test('reads the sample collection', () => {
  const r = parseImport(sample)
  expect(r.ok && r.file.albums).toHaveLength(12)
})

test('reports skipped and repeated entries; first copy wins', () => {
  const f = parse([{ artist: 'A', title: 'B', year: '1' }, { artist: 'a', title: 'b', year: '2' }, { artist: 'A' }])
  expect(f.albums.map(a => a.year)).toEqual(['1'])
  expect(f.repeats).toHaveLength(1)
  expect(f.skipped).toEqual([{ position: 3, label: 'A' }])
})

test('append adds only new albums', () => {
  const p = planAppend([mk({ artist: 'A', title: 'B' })], parse([{ artist: 'a ', title: 'B' }, { artist: 'A', title: 'C' }]))
  expect(p.toAdd.map(a => a.title)).toEqual(['C'])
  expect(p.alreadyOwned).toBe(1)
})

test('overwrite warns about phone-only albums and real phone edits', () => {
  const only = mk({ artist: 'A', title: 'Shop find', changedOnPhone: true })
  const edited = mk({ artist: 'A', title: 'B', notes: 'mine', changedOnPhone: true })
  const desktopEdit = mk({ artist: 'A', title: 'C', notes: 'old' })
  const p = planOverwrite([only, edited, desktopEdit], parse([{ artist: 'A', title: 'B' }, { artist: 'A', title: 'C', notes: 'new' }]))
  expect(p).toEqual({ onlyOnPhone: [only], editedOnPhone: [edited] })
})

test('a phone edit already present in the file gives no warning', () =>
  expect(
    planOverwrite([mk({ artist: 'A', title: 'B', notes: 'n', changedOnPhone: true })], parse([{ artist: 'A', title: 'B', notes: 'n' }]))
      .editedOnPhone,
  ).toEqual([]))

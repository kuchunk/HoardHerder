import { mk } from '../../tests/mk'
import { exportFileName, exportJson } from './exportFile'

test('export round-trips without bookkeeping', () => {
  const out = JSON.parse(exportJson([mk({ artist: 'A', title: 'B', extra: { label: 'EMI' } })]))
  expect(out).toEqual([{ artist: 'A', title: 'B', year: '', genre: '', image: '', notes: '', rating: '', label: 'EMI' }])
})

test('export is in display order', () => {
  const out = JSON.parse(exportJson([mk({ artist: 'B', title: '1' }), mk({ artist: 'A', title: '2' }), mk({ artist: 'A', title: '1' })]))
  expect(out.map((a: { artist: string; title: string }) => a.artist + a.title)).toEqual(['A1', 'A2', 'B1'])
})

test('an unknown field named like bookkeeping survives', () => {
  const out = JSON.parse(exportJson([mk({ artist: 'A', title: 'B', id: 'phone', extra: { id: 'desktop' } })]))
  expect(out[0].id).toBe('desktop')
})

test('file name', () => expect(exportFileName(new Date(2027, 0, 5))).toBe('Vinyl_Record_Collection_2027-01-05.json'))

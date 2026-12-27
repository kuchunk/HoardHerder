import { readdirSync, readFileSync } from 'node:fs'
import { mk } from '../../tests/mk'
import { exportJson } from './exportFile'
import { parseImport } from './importFile'

// The owner's collection is never committed, so this only runs where it exists.
const files = readdirSync('.').filter(name => /^Vinyl_Record_Collection_.*\.json$/.test(name))

test.skipIf(files.length === 0)('the real collection survives import, export and re-import', () => {
  for (const name of files) {
    const text = readFileSync(name, 'utf8')
    const first = parseImport(text)
    if (!first.ok) throw new Error(first.message)
    expect(first.file.albums.length).toBe(JSON.parse(text).length)
    expect(first.file.skipped.length + first.file.repeats.length).toBe(0)

    const exported = exportJson(first.file.albums.map(a => mk(a)))
    const second = parseImport(exported)
    if (!second.ok) throw new Error(second.message)
    const lines = (albums: unknown[]) => albums.map(a => JSON.stringify(a)).sort()
    // A boolean comparison, so a failure never prints the owner's data.
    expect(lines(second.file.albums).join() === lines(first.file.albums).join()).toBe(true)
  }
})

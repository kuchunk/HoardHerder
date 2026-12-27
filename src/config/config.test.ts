import 'fake-indexeddb/auto'
import { openStore } from '../storage/store'
import { cachedConfig, DEFAULT_CONFIG, parseConfig, refreshConfig } from './config'
import { applyTheme } from './theme'

let n = 0
const fresh = () => openStore(`config-test-${n++}`)
const reply = (body: string, status = 200) => (async () => new Response(body, { status })) as unknown as typeof fetch

test.each([[null], ['text'], [[]], [{}]])('%j gives the defaults', raw => expect(parseConfig(raw)).toEqual(DEFAULT_CONFIG))

test('one bad value does not spoil the rest', () => {
  const c = parseConfig({ header: 'Vinyl', colors: { primary: 'nvay', secondary: '#112233' } })
  expect(c.header).toBe('Vinyl')
  expect(c.colors).toEqual({ primary: DEFAULT_CONFIG.colors.primary, secondary: '#112233' })
})

test('a font must be offered and bundled', () => {
  expect(parseConfig({ fontOptions: ['Inter'], fonts: { primary: 'Merriweather' } }).fonts.primary).toBe('Inter')
  expect(parseConfig({ fontOptions: ['Papyrus'], fonts: { secondary: 'Papyrus' } }).fonts.secondary).toBe('Oswald')
  expect(parseConfig({ fonts: { primary: 'Merriweather' } }).fonts.primary).toBe('Merriweather')
})

test('blank text stays blank', () => expect(parseConfig({ subHeader: '' }).subHeader).toBe(''))

test('a valid refresh is returned and cached', async () => {
  const store = await fresh()
  expect(await cachedConfig(store)).toEqual(DEFAULT_CONFIG)
  const c = await refreshConfig(store, reply('{"header":"New"}'))
  expect(c?.header).toBe('New')
  expect((await cachedConfig(store)).header).toBe('New')
})

test.each([
  ['invalid JSON', reply('{"header": oops')],
  ['a JSON value that is not an object', reply('[]')],
  ['a 404', reply('{}', 404)],
  ['no signal', (async () => { throw new TypeError('Load failed') }) as unknown as typeof fetch],
])('%s keeps the last good copy', async (_, fetchImpl) => {
  const store = await fresh()
  await refreshConfig(store, reply('{"header":"Good"}'))
  expect(await refreshConfig(store, fetchImpl)).toBeUndefined()
  expect((await cachedConfig(store)).header).toBe('Good')
})

test('applies the theme as CSS variables', () => {
  const root = document.createElement('div')
  applyTheme(DEFAULT_CONFIG, root)
  const get = (name: string) => root.style.getPropertyValue(name)
  expect(get('--color-primary')).toBe('#1F2A44')
  expect(get('--color-secondary')).toBe('#D9822B')
  expect(get('--text-primary')).toBe('#1A1A1A')
  expect(get('--text-secondary')).toBe('#FFFFFF')
  expect(get('--font-primary')).toContain('Inter')
  expect(get('--font-secondary')).toContain('Oswald')
})

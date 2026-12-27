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
  expect(c.colors).toEqual({ ...DEFAULT_CONFIG.colors, secondary: '#112233' })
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
  expect(get('--color-primary')).toBe(DEFAULT_CONFIG.colors.primary)
  expect(get('--color-secondary')).toBe(DEFAULT_CONFIG.colors.secondary)
  expect(get('--text-primary')).toBe(DEFAULT_CONFIG.fontColors.primary)
  expect(get('--text-secondary')).toBe(DEFAULT_CONFIG.fontColors.secondary)
  expect(get('--font-primary')).toContain('Inter')
  expect(get('--font-secondary')).toContain('Oswald')
})

test.each(['Righteous', 'DM Sans', 'Anton', 'Work Sans', 'Abril Fatface', 'Lora', 'Nunito', 'Shrikhand'])('%s can be chosen', font => {
  expect(DEFAULT_CONFIG.fontOptions).toContain(font)
  expect(parseConfig({ fonts: { primary: font, secondary: font } }).fonts).toEqual({ primary: font, secondary: font })
})

test('the background color can be set, and a bad one uses the default', () => {
  expect(parseConfig({}).colors.background).toBe(DEFAULT_CONFIG.colors.background)
  expect(parseConfig({ colors: { background: '#101020' } }).colors.background).toBe('#101020')
  expect(parseConfig({ colors: { background: 'black' } }).colors.background).toBe(DEFAULT_CONFIG.colors.background)
})

test('the background reaches the page and the phone status bar', () => {
  document.head.innerHTML = '<meta name="theme-color" content="#FAF8F5">'
  const root = document.createElement('div')
  applyTheme(parseConfig({ colors: { background: '#101020' } }), root)
  expect(root.style.getPropertyValue('--page')).toBe('#101020')
  expect(document.querySelector('meta[name=theme-color]')).toHaveAttribute('content', '#101020')
})

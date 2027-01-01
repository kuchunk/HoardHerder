import { screen, waitFor, within } from '@testing-library/react'
import { mk } from '../../tests/mk'
import { renderApp } from '../../tests/renderApp'

const owned = () => [
  mk({ artist: 'The Cure', title: 'Wish', genre: 'rock', year: '1992', rating: '5' }),
  mk({ artist: 'The Cure', title: 'The Top', genre: 'rock', year: '1984', rating: '3.5' }),
  mk({ artist: 'Kneecap', title: 'Fine Art', genre: 'rap', year: '2024', rating: '5' }),
]
const wanted = () => [mk({ artist: 'The Cure', title: 'Pornography', genre: 'rock', year: '1982', rating: '5' })]

const shown = () => screen.queryAllByRole('button', { name: / by / }).map(b => b.getAttribute('aria-label')!.split(' by ')[0])
const choices = (name: string) => within(screen.getByRole('combobox', { name: `Filter by ${name.toLowerCase()}` })).getAllByRole('option').map(o => o.textContent)

async function start(...lists: Parameters<typeof renderApp>) {
  const app = await renderApp(...lists)
  await app.user.click(await screen.findByRole('button', { name: 'Filters' }))
  return { ...app, choose: (name: string, option: string) => app.user.selectOptions(screen.getByRole('combobox', { name: `Filter by ${name.toLowerCase()}` }), option) }
}

test('the three dropdowns offer what the collection holds', async () => {
  await start(owned())
  expect(choices('Genre')).toEqual(['Any genre', 'Rock (2)', 'Rap (1)'])
  expect(choices('Decade')).toEqual(['Any decade', '1980s', '1990s', '2020s'])
  expect(choices('Rating')).toEqual(['Any rating', '5 stars', '3.5 stars'])
  expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
})

test('each choice applies at once, and they work together', async () => {
  const { user, choose } = await start(owned())
  await choose('Genre', 'Rock (2)')
  expect(shown()).toEqual(['The Top', 'Wish'])
  expect(screen.getByText('Rock: 2 albums')).toBeVisible()
  await choose('Rating', '5 stars')
  expect(shown()).toEqual(['Wish'])
  await choose('Decade', '1990s')
  expect(shown()).toEqual(['Wish'])
  await user.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(shown()).toHaveLength(3)
  expect(screen.getByRole('combobox', { name: 'Filter by genre' })).toHaveDisplayValue('Any genre')
})

test('one filter can be turned off by itself', async () => {
  const { choose } = await start(owned())
  await choose('Genre', 'Rap (1)')
  await choose('Genre', 'Any genre')
  expect(shown()).toHaveLength(3)
})

test('filters apply to List and Wish List too', async () => {
  const { user, choose } = await start(owned(), wanted())
  await choose('Decade', '1980s')
  await user.click(screen.getByRole('tab', { name: 'List' }))
  expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent)).toEqual(['The Cure1'])
  await user.click(screen.getByRole('tab', { name: 'Wish List' }))
  expect(shown()).toEqual(['Pornography'])
  expect(choices('Genre')).toEqual(['Any genre', 'Rock (1)'])
})

test('an owned album hidden by a filter is never called missing', async () => {
  const { user, choose } = await start(owned())
  await choose('Genre', 'Rap (1)')
  await user.type(screen.getByRole('searchbox'), 'the top')
  expect(screen.queryByText('Not in your collection')).toBeNull()
  expect(screen.getByText('Hidden by your filters')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Add to wish list' })).toBeNull()
  await user.click(within(screen.getByRole('main')).getByRole('button', { name: 'Clear filters' }))
  expect(shown()).toEqual(['The Top'])
})

test('a search says how many more matches are hidden, on either list', async () => {
  const { user, choose } = await start(owned(), wanted())
  await choose('Decade', '1990s')
  await user.type(screen.getByRole('searchbox'), 'cure')
  expect(shown()).toEqual(['Wish'])
  expect(screen.getByText('2 more matches are hidden by your filters.')).toBeVisible()
})

test('a search for something in neither list still says so while filtering', async () => {
  const { user, choose } = await start(owned())
  await choose('Genre', 'Rap (1)')
  await user.type(screen.getByRole('searchbox'), 'zzz')
  expect(screen.getByText('Not in your collection')).toBeVisible()
})

test('filters nothing matches are explained', async () => {
  const { choose } = await start(owned())
  await choose('Genre', 'Rap (1)')
  await choose('Decade', '1980s')
  expect(screen.getByText('No albums match your filters')).toBeVisible()
})

test('adding an album the filters would hide clears them', async () => {
  const { user, choose } = await start(owned())
  await choose('Genre', 'Rap (1)')
  await user.click(screen.getByRole('button', { name: 'Add album' }))
  await user.type(screen.getByLabelText('Artist'), 'Muse')
  await user.type(screen.getByLabelText('Album title'), 'Drones')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(shown()).toContain('Drones'))
})

test('export ignores filters', async () => {
  const share = vi.fn(async (_: { files: File[] }) => {})
  Object.assign(navigator, { canShare: () => true, share })
  const { user, choose } = await start(owned())
  await choose('Genre', 'Rap (1)')
  await user.click(screen.getByRole('button', { name: 'Menu' }))
  await user.click(screen.getByRole('button', { name: 'Export' }))
  expect(JSON.parse(await share.mock.calls[0][0].files[0].text())).toHaveLength(3)
  Object.assign(navigator, { canShare: undefined, share: undefined })
})

test('an empty app shows no filters', async () => {
  await renderApp()
  await screen.findByRole('button', { name: 'Import collection' })
  expect(screen.queryByRole('combobox')).toBeNull()
})

test('filters start hidden, and the button shows and hides them', async () => {
  const { user } = await renderApp(owned())
  const button = await screen.findByRole('button', { name: 'Filters' })
  expect(button).toHaveAttribute('aria-expanded', 'false')
  expect(screen.queryByRole('combobox')).toBeNull()
  await user.click(button)
  expect(button).toHaveAttribute('aria-expanded', 'true')
  expect(screen.getAllByRole('combobox')).toHaveLength(3)
  await user.click(button)
  expect(screen.queryByRole('combobox')).toBeNull()
})

test('hiding the dropdowns keeps the filters on and says so', async () => {
  const { user, choose } = await start(owned())
  await choose('Genre', 'Rock (2)')
  await choose('Rating', '5 stars')
  await user.click(screen.getByRole('button', { name: /^Filters/ }))
  expect(shown()).toEqual(['Wish'])
  expect(screen.getByText('Rock · 5 stars: 1 album')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Filters (on)' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Clear filters' }))
  expect(shown()).toHaveLength(3)
})

test('the dropdowns sit above the tabs', async () => {
  await start(owned())
  const before = screen.getByRole('combobox', { name: 'Filter by genre' }).compareDocumentPosition(screen.getByRole('tablist'))
  expect(before & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
})

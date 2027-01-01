import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { importSample, serveCovers, SAMPLE } from './helpers'

test.beforeEach(async ({ context, page }) => {
  await serveCovers(context)
  await page.goto('')
  await importSample(page)
})

test('search, add, edit and delete, and keep it all after a reload', async ({ page }) => {
  await page.getByRole('searchbox').fill('ember')
  await expect(page.getByRole('button', { name: / by / })).toHaveCount(1)
  await page.getByRole('searchbox').fill('')

  await page.getByRole('button', { name: 'Add album' }).click()
  await page.getByLabel('Artist', { exact: true }).fill('Night Bus')
  await page.getByLabel('Album title').fill('Depot')
  await page.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('button', { name: 'Depot by Night Bus' }).click()
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.getByLabel('Notes').fill('Shop find')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('dialog').getByText('Shop find')).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()

  await page.getByRole('button', { name: 'Salt by Copper & Salt', exact: true }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('button', { name: 'Delete album' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()

  await page.reload()
  await page.getByRole('button', { name: 'Depot by Night Bus' }).click()
  await expect(page.getByRole('dialog').getByText('Shop find')).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('button', { name: 'Salt by Copper & Salt', exact: true })).toHaveCount(0)
  await expect(page.locator('img.cover')).toHaveCount(11)
})

test('export matches the imported file', async ({ page }) => {
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined }))
  await page.getByRole('button', { name: 'Menu' }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export' }).click()])
  expect(download.suggestedFilename()).toMatch(/^Vinyl_Record_Collection_\d{4}-\d\d-\d\d\.json$/)
  type Row = Record<string, string | number>
  const rows = (text: string) =>
    (JSON.parse(text) as Row[])
      .map(row => JSON.stringify(Object.entries(row).map(([k, v]) => [k, String(v)]).sort()))
      .sort()
  expect(rows(await readFile(await download.path(), 'utf8'))).toEqual(rows(await readFile(SAMPLE, 'utf8')))
})

test('closing an album returns to the same place', async ({ page }) => {
  const last = page.getByRole('button', { name: 'Terminal by Night Bus' })
  await last.scrollIntoViewIfNeeded()
  // Read at the moment of the tap, because Playwright may scroll the button clear of the toolbar first.
  await page.evaluate(() => addEventListener('pointerdown', () => (document.body.dataset.tapped = String(scrollY)), { once: true }))
  await last.click()
  const before = Number(await page.evaluate(() => document.body.dataset.tapped))
  expect(before).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Close' }).click()
  expect(await page.evaluate(() => scrollY)).toBe(before)
})

test('nothing is wider than the screen and controls are easy to tap', async ({ page }) => {
  for (const tab of ['Covers', 'List', 'Wish List']) {
    await page.getByRole('tab', { name: tab, exact: true }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const small = await page.getByRole('button').evaluateAll(all =>
      all.filter(b => b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44).map(b => b.outerHTML),
    )
    expect(small).toEqual([])
  }
})

test('form controls are easy to tap, and opening a dialog does not highlight Close', async ({ page }) => {
  await page.getByRole('button', { name: 'Add album' }).click()
  await expect(page.getByRole('heading', { name: 'Add album' })).toBeFocused()
  const heights = await page.locator('.field input, .field select').evaluateAll(all => all.map(e => e.getBoundingClientRect().height))
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44)
})

test('every cover appears while scrolling to the end', async ({ page }) => {
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  const last = page.getByRole('button', { name: 'Quiet Harbor by The Paper Lanterns' })
  await expect(last).toBeInViewport()
  await expect.poll(() => last.locator('img').evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true)
})

test('a wish survives a reload, then moves to the collection when purchased', async ({ page }) => {
  await page.getByRole('tab', { name: 'Wish List' }).click()
  await page.getByRole('button', { name: 'Add to wish list' }).first().click()
  await page.getByLabel('Artist', { exact: true }).fill('Night Bus')
  await page.getByLabel('Album title').fill('Depot')
  await page.getByLabel('Cover link').fill('https://covers.test/depot.jpg')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByRole('button', { name: 'Depot by Night Bus' }).locator('img.cover')).toBeVisible()

  await page.reload()
  await page.getByRole('searchbox').fill('depot')
  await expect(page.getByRole('heading', { name: 'On your wish list' })).toBeVisible()
  await page.getByRole('button', { name: 'Depot by Night Bus' }).click()
  await page.getByRole('button', { name: 'Purchased' }).click()
  await expect(page.getByText('Moved to your collection.')).toBeVisible()
  await page.getByRole('button', { name: 'Close' }).click()
  await expect(page.getByRole('heading', { name: 'On your wish list' })).toBeHidden()

  await page.reload()
  await expect(page.getByRole('button', { name: 'Depot by Night Bus' }).locator('img.cover')).toBeVisible()
  await page.getByRole('tab', { name: 'Wish List' }).click()
  await expect(page.getByText('Your wish list is empty.')).toBeVisible()
})

test('the tabs fit on the smallest iPhone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  const tops = await page.locator('.toolbar-row button').evaluateAll(all => all.map(b => b.getBoundingClientRect().top))
  expect(new Set(tops.map(Math.round)).size).toBe(1)
  const clipped = await page.getByRole('tab').evaluateAll(all => all.filter(t => t.scrollWidth > t.clientWidth).length)
  expect(clipped).toBe(0)
})

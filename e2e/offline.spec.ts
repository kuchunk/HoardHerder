import { expect, test } from '@playwright/test'
import { importSample, serveCovers } from './helpers'

test('opens and works with no signal', async ({ context, page }) => {
  await serveCovers(context)
  await page.goto('')
  await importSample(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.close()
  await context.unroute('https://covers.test/**')
  await context.setOffline(true)

  const again = await context.newPage()
  await again.goto('')
  await expect(again.getByRole('heading', { level: 1 })).toHaveText('Hoard Herder')
  await expect(again.locator('img.cover')).toHaveCount(12)
  await again.getByRole('button', { name: 'Add album' }).click()
  await again.getByLabel('Artist', { exact: true }).fill('Night Bus')
  await again.getByLabel('Album title').fill('Depot')
  await again.getByRole('button', { name: 'Save' }).click()
  await expect(again.getByRole('button', { name: 'Depot by Night Bus' })).toBeVisible()
})

test('can be installed', async ({ page, request }) => {
  await page.goto('')
  const href = await page.locator('link[rel=manifest]').getAttribute('href', { timeout: 3000 })
  const manifest = await (await request.get(href!)).json()
  expect(manifest).toMatchObject({
    name: 'Hoard Herder', short_name: 'Hoard Herder', display: 'standalone', start_url: '/HoardHerder/', scope: '/HoardHerder/',
  })
  for (const icon of manifest.icons) expect((await request.get(new URL(icon.src, page.url()).href)).headers()['content-type']).toBe('image/png')
  const touch = await page.locator('link[rel=apple-touch-icon]').getAttribute('href', { timeout: 3000 })
  expect((await request.get(new URL(touch!, page.url()).href)).headers()['content-type']).toBe('image/png')
})

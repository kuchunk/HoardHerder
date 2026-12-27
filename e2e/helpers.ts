import { expect, type BrowserContext, type Page } from '@playwright/test'

export const SAMPLE = 'tests/fixtures/sample-collection.json'

const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
)

export function serveCovers(context: BrowserContext) {
  return context.route('https://covers.test/**', route =>
    route.fulfill({ body: PIXEL, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }),
  )
}

export async function importSample(page: Page) {
  await page.getByRole('button', { name: 'Import collection' }).click()
  await page.getByLabel('Choose a file').setInputFiles(SAMPLE)
  await page.getByRole('button', { name: 'Append 12 new' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.locator('img.cover')).toHaveCount(12)
}

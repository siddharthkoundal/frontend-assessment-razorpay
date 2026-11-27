import { expect, test } from '@playwright/test'

test('loads the application', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))

  await page.goto('/')
  await expect(page).toHaveTitle('Payment Links Manager')
  await expect(page.locator('#root')).toBeAttached()
  expect(errors).toEqual([])
})

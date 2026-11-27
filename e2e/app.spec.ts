import { expect, test } from '@playwright/test'

test('loads the application', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))

  await page.goto('/')
  await expect(page).toHaveTitle('Payment Links Manager')
  await expect(page.locator('#root')).toBeAttached()
  expect(errors).toEqual([])
})

test('creates and marks a mock link paid on a mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/')
  await page.getByLabel('Amount').fill('0.01')
  await page.getByLabel('Description').fill('Mobile order')
  await expect(page.getByText('+91', { exact: true })).toBeVisible()
  await page.getByLabel('Phone number').fill('9876543210')
  await page.getByRole('button', { name: 'Create payment link' }).click()
  await page.getByRole('button', { name: 'Mark Mobile order as paid' }).click()
  const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Mobile order' }) })
  await expect(card).toContainText('Paid')
  await expect(card).toContainText('₹0.01')
  await expect(card).toContainText('+91 9876543210')
  const overflows = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  expect(overflows).toBe(false)
})

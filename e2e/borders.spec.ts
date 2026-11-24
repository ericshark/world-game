import { expect, test } from '@playwright/test'
import { openGame, pinTarget, startPinpoint } from './helpers'

test('country borders are on by default, can be toggled off in Settings, and persist across reload', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))

  const loaded = page.waitForResponse((r) => r.url().includes('data/borders.json'))
  await openGame(page)
  expect((await loaded).ok()).toBe(true)

  await page.getByRole('button', { name: /Settings/ }).click()
  const borders = page.getByRole('switch', { name: 'Country borders' })
  await expect(borders).toBeChecked()

  // Toggle off and confirm the preference persists across a reload.
  await page.locator('label.switch', { hasText: 'Country borders' }).click()
  await expect(borders).not.toBeChecked()

  await page.reload()
  errors.length = 0
  await openGame(page, page.url())
  await expect(page.getByRole('switch', { name: 'Country borders' })).not.toBeChecked()
  expect(errors).toEqual([])
})

test('borders can be toggled from the game bar mid-game, and the game still plays', async ({
  page,
}) => {
  await openGame(page)
  await startPinpoint(page)
  const toggle = page.getByRole('button', { name: 'Country borders' })
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')

  await pinTarget(page)
  await page.getByRole('button', { name: 'Confirm' }).click()
  await expect(page.getByRole('button', { name: /^(Next|See results)$/ })).toBeVisible()
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
})

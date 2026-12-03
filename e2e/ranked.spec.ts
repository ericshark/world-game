import { expect, test } from '@playwright/test'
import { openGame } from './helpers'

test.skip(({ isMobile }) => isMobile, 'The desktop project covers the ranked flow.')

async function answer(page: import('@playwright/test').Page, name: string) {
  const input = page.getByRole('combobox')
  await input.fill(name)
  await input.press('Enter')
}

async function playMystery(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: /^Mystery Country/ }).click()
  await page.waitForFunction(() => window.__worldGame !== undefined)
  const gotIt = page.getByRole('button', { name: 'Got it' })
  if (await gotIt.isVisible()) await gotIt.click()
  await answer(page, 'Japan')
  await page.getByRole('button', { name: 'Give up' }).click()
  await page.getByRole('button', { name: 'See results' }).click()
}

test('a ranked daily is played once, even when the browser forgets its progress', async ({
  page,
}) => {
  await openGame(page, '/#/daily')
  await playMystery(page)
  await expect(page.locator('.daily-share__text')).toContainText('Mystery country')
  await expect(page.locator('.practice-tag')).toHaveCount(0)

  // Wipe everything the browser remembers except the server's cookie: the server still knows.
  await page.evaluate(() => localStorage.clear())
  await page.goto('/#/daily/mystery')
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'You’ve played this one' })).toBeVisible()
})

test('a ranked retry clears its alert and a finished daily does not count as a new launch', async ({
  page,
}) => {
  let launches = 0
  page.on('request', (request) => {
    if (request.url().endsWith('/api/usage') && request.postDataJSON()?.event === 'mode:daily') {
      launches++
    }
  })
  await page.route('**/api/daily/mystery/send', (route) => route.abort(), { times: 1 })
  await openGame(page, '/#/daily/mystery')
  await answer(page, 'Japan')
  await expect(page.locator('.daily-problem')).toContainText('Your move was not saved')
  await answer(page, 'France')
  await expect(page.locator('.daily-problem')).toHaveCount(0)
  await page.getByRole('button', { name: 'Give up' }).click()
  await page.getByRole('button', { name: 'See results' }).click()
  await expect(page.locator('.daily-share__text')).toBeVisible()
  expect(launches).toBe(1)

  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'You’ve played this one' })).toBeVisible()
  expect(launches).toBe(1)
})

test('without a server the daily is offline practice, and says so', async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort())
  await openGame(page, '/#/daily')
  await expect(page.getByText('dailies run as offline practice and are not ranked')).toBeVisible()
  await playMystery(page)
  await expect(page.locator('.daily-share__text')).toContainText('Mystery country')
})

test('the server never sends tomorrow’s answers to the browser', async ({ page }) => {
  const bodies: string[] = []
  page.on('response', async (response) => {
    if (!response.url().includes('/api/daily/')) return
    // The page may close while a body is still arriving; that is not what this test checks.
    await response.text().then(
      (text) => bodies.push(text),
      () => {},
    )
  })
  await openGame(page, '/#/daily')
  await page.getByRole('button', { name: /^Daily Five/ }).click()
  await expect.poll(() => bodies.length).toBeGreaterThan(0)
  const view = JSON.parse(bodies[0]).view
  expect(view.seed).toBe('')
  expect(view.rounds.challenges.slice(1).every((c: { countryId?: string }) => !c.countryId)).toBe(
    true,
  )
})

test('a finished ranked daily shows up on the leaderboard', async ({ page }) => {
  await openGame(page, '/#/daily')
  await page.getByRole('button', { name: /^Daily Route/ }).click()
  await page.waitForFunction(() => window.__worldGame !== undefined)
  const gotIt = page.getByRole('button', { name: 'Got it' })
  if (await gotIt.isVisible()) await gotIt.click()
  await page.getByRole('button', { name: 'Give up' }).click()
  await page.getByRole('button', { name: 'See results' }).click()
  await expect(page.getByTestId('rank-line')).toContainText(/Ranked #\d+ of \d+/)

  await page.goto('/#/leaderboards')
  await page.getByRole('radio', { name: 'Route' }).click()
  await expect(page.getByTestId('leaderboard-me')).toContainText(/You are #\d+ of \d+/)
  await expect(page.getByTestId('leaderboard').getByText('(you)')).toBeVisible()
  await page.getByRole('radio', { name: 'Duel ladder' }).click()
  await expect(
    page.getByText(/rated duels to be ranked|Nobody has been ranked/).first(),
  ).toBeVisible()
})

test('without a server the leaderboards explain themselves and show nothing made up', async ({
  page,
}) => {
  await page.route('**/api/**', (route) => route.abort())
  await openGame(page, '/#/leaderboards')
  await expect(page.getByText('Leaderboards need the game server')).toBeVisible()
  await expect(page.getByTestId('leaderboard')).toHaveCount(0)
})

import { expect, test, type Page } from '@playwright/test'
import { openGame, pinTarget } from './helpers'

/** Dismisses the first-time rules card, then waits for the quiz to be on screen. */
async function waitForQuiz(page: Page) {
  const gotIt = page.getByRole('button', { name: 'Got it' })
  await page.waitForFunction(
    () => window.__worldGame !== undefined || document.body.innerText.includes('Got it'),
  )
  if (await gotIt.isVisible()) await gotIt.click()
  await page.waitForFunction(() => window.__worldGame !== undefined)
}

type SessionStep = { kind: 'done' } | { kind: 'next' | 'choose' | 'type' | 'pin'; seen: string }

/** Answers whatever comes up until the results screen: right where it can be done, else a guess. */
async function finishSession(page: Page) {
  // On CI the globe renders in software and starves the page, so every Playwright call can take a
  // second or more. Each step therefore asks the page once what to do next, waiting in the page
  // until the round or phase has moved on from the last one acted on, then does exactly that.
  let seen = ''
  // Each round takes two steps (answer, then Next), so the cap must allow well over 2 × rounds.
  for (let step = 0; step < 200; step++) {
    const next = await page
      .waitForFunction(
        (lastSeen): SessionStep | false => {
          if (document.querySelector('[data-testid="summary-total"]')) return { kind: 'done' }
          const state = window.__worldGame?.snapshot()
          if (!state) return false
          const key = `${state.round}:${state.phase}`
          if (key === lastSeen) return false
          if (state.phase === 'revealed') return { kind: 'next', seen: key }
          if (state.phase !== 'open') return false
          if (document.querySelector('.choice-grid button')) return { kind: 'choose', seen: key }
          if (document.querySelector('[role="combobox"]')) return { kind: 'type', seen: key }
          return { kind: 'pin', seen: key }
        },
        seen,
        { polling: 100, timeout: 60_000 },
      )
      .then((handle) => handle.jsonValue() as Promise<SessionStep>)
    if (next.kind === 'done') return
    seen = next.seen
    if (next.kind === 'next') {
      await page.getByRole('button', { name: /^(Next|See results)$/ }).click()
    } else if (next.kind === 'choose') {
      await page.locator('.choice-grid button').first().click()
    } else if (next.kind === 'type') {
      // A typed naming question: an unknown answer counts as a miss, which is fine here.
      await page.getByRole('combobox').fill('Atlantis')
      await page.getByRole('combobox').press('Enter')
    } else {
      await pinTarget(page)
      await page.getByRole('button', { name: 'Confirm' }).click()
    }
  }
  throw new Error('The session did not finish')
}

test('a lesson: study each country, then the quiz, and the course remembers it', async ({
  page,
}) => {
  // A lesson quiz runs about 26 to 31 rounds. In software WebGL each round's camera flight and
  // reveal take several seconds, so CI runs took 2.3 to 3 minutes and hit the old 3-minute limit.
  test.setTimeout(360_000)
  await openGame(page)
  await page.getByRole('button', { name: /Learn the world/ }).click()
  await expect(page.getByRole('heading', { name: 'Learn the world' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'No reviews due' })).toBeDisabled()

  await page.getByRole('button', { name: /^Next lesson:/ }).click()
  // Study: each country in turn, with its capital and neighbours.
  await expect(page.getByText('Meet the countries')).toBeVisible()
  const total = Number((await page.locator('.hud__progress').innerText()).match(/of (\d+)/)![1])
  for (let i = 1; i < total; i++) {
    await page.getByRole('button', { name: 'Next country' }).click()
  }
  await page.getByRole('button', { name: 'Start the quiz' }).click()

  await waitForQuiz(page)
  await finishSession(page)
  await expect(page.getByTestId('summary-total')).toBeVisible()
  await page.locator('.results').getByRole('button', { name: 'Done', exact: true }).click()

  // Back in the course, the lesson shows what was learned.
  await expect(page.getByRole('heading', { name: 'Learn the world' })).toBeVisible()
  await expect(page.locator('.lesson').first().locator('.lesson__progress')).not.toHaveText(/^0 \//)
})

test('reviews that are due are listed on Home and can be played', async ({ page }) => {
  test.setTimeout(180_000)
  await page.addInitScript(() => {
    if (localStorage.getItem('world-game:profile:v2')) return
    const overdue = { attempts: 2, hits: 2, totalKm: 0, recent: [true, true], box: 2, dueAt: 1 }
    localStorage.setItem(
      'world-game:profile:v2',
      JSON.stringify({
        version: 2,
        countries: { FRA: { locate: overdue }, BRA: { locate: overdue }, JPN: { locate: overdue } },
      }),
    )
  })
  await openGame(page)
  await expect(page.getByText('3 reviews due')).toBeVisible()

  await page.getByRole('button', { name: /Continue learning/ }).click()
  await page.getByRole('button', { name: 'Review 3 due' }).click()
  await waitForQuiz(page)
  await finishSession(page)
  await page.locator('.results').getByRole('button', { name: 'Done', exact: true }).click()

  // Answered right, so they move to tomorrow and nothing is due now.
  await expect(page.getByRole('button', { name: 'No reviews due' })).toBeVisible()
})

test('the atlas names a country, its capital and its neighbours', async ({ page }) => {
  await openGame(page, '/#/atlas')
  await expect(page.getByRole('heading', { name: 'Atlas' })).toBeVisible()
  await page.getByRole('button', { name: 'France', exact: true }).click()
  await expect(page.locator('.country-card__name')).toHaveText('France')
  await expect(page.locator('.country-card')).toContainText('Paris')
  await page.locator('.country-card').getByRole('button', { name: 'Spain' }).click()
  await expect(page.locator('.country-card__name')).toHaveText('Spain')
})

test('passing a regional exam earns its certificate', async ({ page }) => {
  test.setTimeout(240_000)
  await openGame(page, '/#/learn')
  await page.getByRole('button', { name: /Oceania.*Take exam/ }).click()
  await waitForQuiz(page)
  // Every question is a find-it, answered on the spot, so this passes.
  await finishSession(page)
  await expect(page.locator('.results')).toContainText('Passed')
  await page.locator('.results').getByRole('button', { name: 'Done', exact: true }).click()
  await expect(page.getByRole('button', { name: /Oceania.*Certificate/ })).toBeVisible()
})

test('mix-ups you have made can be drilled side by side', async ({ page }) => {
  test.setTimeout(180_000)
  await page.addInitScript(() => {
    if (localStorage.getItem('world-game:profile:v2')) return
    localStorage.setItem(
      'world-game:profile:v2',
      JSON.stringify({ version: 2, confusions: { 'SVK>SVN': 2, 'SVN>SVK': 1 } }),
    )
  })
  await openGame(page, '/#/learn')
  await expect(page.getByText('Slovakia / Slovenia')).toBeVisible()
  await page.getByRole('button', { name: 'Drill your mix-ups' }).click()
  await waitForQuiz(page)
  await finishSession(page)
  await expect(page.locator('.results')).toBeVisible()
})

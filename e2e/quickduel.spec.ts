import { expect, test, type Browser, type BrowserContext } from '@playwright/test'
import { openGame } from './helpers'
import { battle, battleViewFor } from '../src/game/modes/battle'
import { DEFAULT_ROOM_SETTINGS, type ClientMessage, type RoomView } from '../src/net/protocol'
import { loadTestGeoData } from '../src/test/loadTestCountries'

test.skip(({ isMobile }) => isMobile, 'Two WebGL pages at once is enough for one project.')
test.describe.configure({ mode: 'serial' })

const contexts: BrowserContext[] = []
test.afterEach(async () => {
  await Promise.all(contexts.splice(0).map((context) => context.close()))
})

async function queuedPlayer(browser: Browser, name: string) {
  const context = await browser.newContext()
  contexts.push(context)
  const page = await context.newPage()
  await openGame(page, '/#/online')
  await page.getByPlaceholder('Your name').fill(name)
  await page.getByRole('button', { name: /Quick Duel/ }).click()
  return page
}

test('two players are matched and start a duel', async ({ browser }) => {
  test.setTimeout(120_000)
  const ana = await queuedPlayer(browser, 'Ana')
  await expect(ana.getByRole('heading', { name: 'Looking for an opponent…' })).toBeVisible()
  const ben = await queuedPlayer(browser, 'Ben')

  for (const page of [ana, ben]) {
    await expect(page).toHaveURL(/#\/room\/[A-Z]{5}$/)
    // Both are in the same running game, with no lobby in between.
    const gotIt = page.getByRole('button', { name: 'Got it' })
    await expect(page.locator('.prompt__text').or(gotIt).first()).toBeVisible()
  }
  const code = new URL(ana.url()).hash
  expect(new URL(ben.url()).hash).toBe(code)
})

test('a waiting player can cancel', async ({ browser }) => {
  const ana = await queuedPlayer(browser, 'Ana')
  await expect(ana.getByRole('heading', { name: 'Looking for an opponent…' })).toBeVisible()
  await ana.getByRole('button', { name: 'Cancel search' }).click()
  await expect(ana).toHaveURL(/#\/$/)
})

test('the room address keeps Quick Duel results after matchmaking and reload', async ({ page }) => {
  const code = 'ABCDE'
  const playerId = 'p1'
  const token = 'saved-seat'
  const settings = { ...DEFAULT_ROOM_SETTINGS, format: 'duel' as const }
  const roster = [
    { id: playerId, name: 'Ana', color: '#ff6b6b' },
    { id: 'p2', name: 'Ben', color: '#5ad1ff' },
  ]
  const serverTime = Date.now()
  const game = battle.start({
    config: { ...settings, roster },
    seed: 'finished-quick-duel',
    now: serverTime,
    geo: loadTestGeoData(),
    players: [],
  })
  game.rounds.phase = 'finished'
  const room: RoomView = {
    kind: 'quick-duel',
    phase: 'finished',
    code,
    hostId: playerId,
    members: roster.map((member) => ({ ...member, ready: true, connected: true })),
    battle: battleViewFor(game, playerId),
    settings,
  }

  const joins: ClientMessage[] = []
  await page.routeWebSocket(/[/]ws$/, (ws) => {
    ws.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as ClientMessage
      if (message.t !== 'queue' && message.t !== 'join') return
      if (message.t === 'join') joins.push(message)
      ws.send(JSON.stringify({ t: 'welcome', code, playerId, token }))
      ws.send(JSON.stringify({ t: 'room', room, serverTime }))
      ws.send(JSON.stringify({ t: 'rating', note: { rated: true, before: 1500, after: 1520 } }))
    })
  })

  await openGame(page, '/#/room/QUICK')
  await page.getByPlaceholder('Your name').fill('Ana')
  await page.getByRole('button', { name: 'Quick Duel' }).click()
  await expect(page).toHaveURL(new RegExp(`#/room/${code}$`))
  await expect(page.getByTestId('rating-note')).toContainText(/1,?520/)
  await expect(page.getByRole('button', { name: 'Play again' })).toHaveCount(0)

  await page.reload()
  await expect(page.getByTestId('rating-note')).toContainText(/1,?520/)
  await expect(page.getByRole('button', { name: 'Play again' })).toHaveCount(0)
  expect(joins).toMatchObject([{ t: 'join', code, token }])
})

import { expect, test, type Page } from '@playwright/test'

async function openGateLegion(page: Page) {
  const images = new Set<string>()
  page.on('requestfinished', request => {
    if (/\/minigames\/gate-legion\/[^/]+\.webp$/.test(request.url())) images.add(request.url())
  })
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.goto('/#minigames/gate-legion')
  const game = page.getByTestId('gate-legion')
  await expect(game).toHaveAttribute('data-phase', 'ready')
  await expect.poll(() => images.size).toBe(11)
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'))
  return game
}

test('keyboard gates and pause work offline, a perfect march wins and replay starts at twelve', async ({ page, context }) => {
  const game = await openGateLegion(page)
  await context.setOffline(true)
  await game.getByRole('button', { name: '带队出发' }).click()
  const road = game.locator('canvas')
  const directions = ['ArrowLeft', 'd', 'ArrowRight', 'a', 'ArrowLeft', 'd', 'ArrowRight', 'a']
  const army = [22, 44, 62, 124, 146, 292, 308, 616]
  for (const [i, direction] of directions.entries()) {
    await road.press(direction)
    await page.clock.runFor(i ? 4456 : 7008)
    await expect(game).toHaveAttribute('data-gates', String(i + 1))
    await expect(game).toHaveAttribute('data-army', String(army[i]))
    if (i === 0) {
      await game.getByRole('button', { name: '暂停', exact: true }).click()
      await page.clock.runFor(6000)
      await expect(game).toHaveAttribute('data-phase', 'paused')
      await expect(game).toHaveAttribute('data-gates', '1')
      await game.getByRole('button', { name: '继续行军' }).click()
    }
  }
  await page.clock.runFor(5200)
  await expect(game).toHaveAttribute('data-phase', 'won')
  await expect(game).toHaveAttribute('data-army', '173')
  await game.getByRole('button', { name: '再来一局' }).click()
  await expect(game).toHaveAttribute('data-army', '12')
  await expect(game).toHaveAttribute('data-gates', '0')
})

test('touch dragging moves the army across the road, a depleted army stops before camp', async ({ browser, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'Uses Chromium’s native multi-touch input.')
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    const game = await openGateLegion(page)
    const canvas = game.locator('canvas')
    await canvas.scrollIntoViewIfNeeded()
    const box = (await canvas.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(390)
    const session = await context.newCDPSession(page)
    const points = (lane: number) => [{ x: box.x + box.width * lane, y: box.y + box.height * .65 }]
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(.77) })
    await expect(game).toHaveAttribute('data-phase', 'march')
    await page.clock.runFor(7008)
    await expect(game).toHaveAttribute('data-army', '7')
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(.22) })
    await expect(game).toHaveAttribute('data-lane', 'left')
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.clock.runFor(9000)
    await expect(game).toHaveAttribute('data-phase', 'lost')
    await expect(game).toHaveAttribute('data-gates', '3')
    await expect(game.getByRole('status')).toHaveText('军团耗尽')
  } finally { await context.close() }
})

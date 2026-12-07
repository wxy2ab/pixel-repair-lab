import { expect, test, type Locator, type Page } from '@playwright/test'

async function openTouchFlight(page: Page) {
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/#challenge-zone')
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await routes.locator('[data-challenge-route="flight"]').tap({ timeout: 45_000 })
  await routes.getByRole('button', { name: '晨港试飞', exact: true }).tap()
  const game = page.getByTestId('flight-game')
  await game.getByRole('button', { name: '全屏飞行' }).tap()
  await expect(game).toHaveAttribute('data-flight-fullscreen', 'true')
  return game
}

async function checkInViewport(game: Locator) {
  const clipped = await game.locator('button:visible').evaluateAll(buttons => buttons.filter(button => {
    const box = button.getBoundingClientRect()
    return box.left < 0 || box.right > innerWidth + 1 || box.top < -1 || box.bottom > innerHeight + 1
      || box.width < 44 || box.height < 44
  }).map(button => button.getAttribute('aria-label') || button.textContent))
  expect(clipped).toEqual([])
}

test.describe('touch flight controls', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('the flight controls stay within reach on a phone and tablet in fullscreen', async ({ page }) => {
    const game = await openTouchFlight(page)
    await game.getByRole('button', { name: '起飞', exact: true }).tap()
    await game.getByRole('button', { name: '暂停', exact: true }).tap()
    await expect(game.getByRole('heading', { name: '飞行已暂停' })).toBeVisible()
    for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 820, height: 1180 }]) {
      await page.setViewportSize(viewport)
      await checkInViewport(game)
    }
    await game.getByRole('button', { name: '继续飞行' }).tap()
    await game.getByRole('button', { name: '清弹脉冲' }).tap()
    await expect(game.getByRole('button', { name: /清弹脉冲/ })).toBeDisabled()
    await game.getByRole('button', { name: '退出全屏' }).tap()
    await expect(game).not.toHaveAttribute('data-flight-fullscreen')
  })

  test('a second finger can fire a pulse while the first is steering', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'CDP provides native multi-touch contacts in Chromium.')
    const game = await openTouchFlight(page)
    await game.getByRole('button', { name: '起飞', exact: true }).tap()
    const field = game.getByRole('group', { name: '飞行战场' })
    const bounds = (await field.boundingBox())!
    const start = { id: 1, x: Math.round(bounds.x + bounds.width / 2), y: Math.round(bounds.y + bounds.height / 2) }
    const steering = { ...start, x: start.x + 55 }
    const pulse = game.getByRole('button', { name: /清弹脉冲/ })
    const action = (await pulse.boundingBox())!
    const thumb = { id: 2, x: Math.round(action.x + action.width / 2), y: Math.round(action.y + action.height / 2) }
    const touch = await context.newCDPSession(page)
    try {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [steering] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [steering, thumb] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [thumb] })
      await expect(pulse).toBeDisabled()
      await expect(game).toHaveAttribute('data-phase', 'playing')
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } finally {
      await touch.detach()
    }
  })
})

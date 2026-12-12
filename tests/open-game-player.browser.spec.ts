import { expect, test } from '@playwright/test'
import { openGameShelf } from '../src/web/minigames/openGameShelf'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

for (const game of openGameShelf) {
  test(`${game.en} opens locally and keeps its session across toolbar actions`, async ({ page }) => {
    if (game.id === 'cinderwatch') test.slow() // Software WebGL compiles the 3D scene on first load.
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    const requests: URL[] = []
    page.on('request', request => {
      if (/^https?:/.test(request.url())) requests.push(new URL(request.url()))
    })
    await page.goto('/#minigames/' + game.id)
    const player = page.locator('.open-game-player')
    const document = player.frameLocator('iframe').locator('html')
    await expect(player).toHaveAttribute('data-phase', 'ready', game.id === 'cinderwatch' ? { timeout: 20_000 } : {})
    await expect(document).toHaveAttribute('lang', /^zh/)
    await player.locator('[data-game-action=start]').click()
    await expect(player).toHaveAttribute('data-phase', 'playing')
    await player.locator('[data-game-action=pause]').click()
    await expect(player).toHaveAttribute('data-phase', 'paused')

    await page.getByRole('group', { name: '语言', exact: true }).getByRole('button', { name: 'EN' }).click()
    await expect(document).toHaveAttribute('lang', 'en')
    await expect(player).toHaveAttribute('data-phase', 'paused')
    await player.getByRole('button', { name: 'Full screen', exact: true }).click()
    await expect(player).toHaveAttribute('data-fullscreen', 'true')
    await player.getByRole('button', { name: 'Exit full screen', exact: true }).click()

    await player.getByRole('button', { name: 'Resume game', exact: true }).click()
    await expect(player).toHaveAttribute('data-phase', 'playing')
    await player.locator('[data-game-action=restart]').click()
    if (game.id === 'cinderwatch') {
      await expect(player).toHaveAttribute('data-phase', 'paused')
      await document.getByRole('button', { name: 'Keep playing' }).click()
    }
    await expect(player).toHaveAttribute('data-phase', 'playing')
    await page.getByRole('link', { name: 'All mini games' }).click()
    await expect(player).toHaveCount(0)
    const origin = new URL(page.url()).origin
    expect(requests.some(url => url.pathname.endsWith('/' + game.id + '/index.html'))).toBe(true)
    expect(requests.filter(url => url.origin !== origin).map(url => url.href)).toEqual([])
    expect(errors).toEqual([])
  })
}

test('keyboard play keeps focus and Escape exits viewport fullscreen in an embedded browser', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }))
  await page.goto('/#minigames/sort-stack')
  const player = page.locator('.open-game-player')
  await player.locator('[data-game-action=start]').click()
  await player.getByRole('button', { name: '全屏', exact: true }).click()
  await expect(player).toHaveAttribute('data-fullscreen', 'true')
  await expect(player.locator('iframe')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(player).not.toHaveAttribute('data-fullscreen')
  await expect(player).toHaveAttribute('data-phase', 'playing')
})

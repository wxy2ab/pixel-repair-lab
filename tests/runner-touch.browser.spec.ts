import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'
import { recordGameAudio } from './helpers/gameAudio'

async function swipe(page: Page, touch: CDPSession, scene: Locator, direction: 'up' | 'down') {
  await scene.scrollIntoViewIfNeeded()
  const bounds = await scene.boundingBox()
  if (!bounds) throw new Error('The track must be visible for touch input.')
  const x = Math.round(bounds.x + bounds.width / 2)
  const y = Math.round(bounds.y + bounds.height / 2)
  const delta = direction === 'up' ? -1 : 1
  const point = (offset: number) => [{ x, y: y + delta * offset, id: 1 }]
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) })
  for (const offset of [10, 24, 45]) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(offset) })
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await page.clock.runFor(80)
}

for (const [device, viewport, minimumHeight] of [
  ['narrow phone', { width: 320, height: 740 }, 370],
  ['landscape phone', { width: 667, height: 320 }, 190],
  ['portrait tablet', { width: 820, height: 1180 }, 480],
] as const) {
  test.describe(device, () => {
    test.use({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })

    test('browse the runner and finish Shutter Shift with swipes and touch buttons', async ({ page, context }, testInfo) => {
      test.setTimeout(90_000)
      const voices = await recordGameAudio(page)
      await page.goto('/#challenge-zone')
      const browse = page.getByRole('region', { name: '自由选关', exact: true })
      await expect(browse).toBeVisible({ timeout: 25_000 })
      await browse.getByRole('combobox', { name: '类型', exact: true }).selectOption('runner')
      await browse.getByRole('combobox', { name: '赛道玩法', exact: true }).selectOption('horizontal')
      await expect(browse.locator('[data-challenge-level]').first()).toBeVisible()
      await browse.getByRole('button', { name: '升降仓门', exact: true }).tap()
      const game = page.getByTestId('runner-game')
      const scene = page.getByTestId('runner-scene')
      const jump = page.getByTestId('runner-jump')
      const slide = page.getByTestId('runner-slide')
      await expect(scene).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width)
      const board = await scene.boundingBox()
      expect(board!.width).toBeGreaterThan(viewport.width === 320 ? 230 : 480)
      expect(board!.height).toBeGreaterThanOrEqual(minimumHeight)

      // Use the browser clock to stop at the same sensor readings on slow and fast test devices.
      await page.clock.install({ time: new Date('2026-01-01T11:00:00Z') })
      await page.clock.pauseAt(new Date('2026-01-01T11:00:01Z'))
      await page.getByTestId('runner-start').tap()
      const playArea = await game.locator('.runner-play-area').boundingBox()
      expect(playArea!.y).toBeGreaterThanOrEqual(-1)
      expect(playArea!.y + playArea!.height).toBeLessThanOrEqual(viewport.height + 1)
      const touch = await context.newCDPSession(page)
      await page.clock.runFor(600)
      await expect(game).toHaveAttribute('data-high-blocked', 'false')
      const approachImage = testInfo.outputPath('approaching-first-beam.png')
      await scene.screenshot({ path: approachImage })
      await testInfo.attach('approaching-first-beam', { path: approachImage, contentType: 'image/png' })
      async function approach(sensor: 'high' | 'low') {
        const key = 'data-' + sensor + '-blocked'
        for (let i = 0; i < 40; i++) {
          await page.clock.runFor(120)
          if (await game.getAttribute(key) === 'true' && await game.getAttribute('data-grounded') === 'true') return
        }
        throw new Error('The robot never reached the next ' + sensor + ' obstacle on the ground.')
      }
      await approach('high')
      await swipe(page, touch, scene, 'down')
      await approach('low')
      await swipe(page, touch, scene, 'up')
      await approach('low')
      await jump.tap()
      await approach('high')
      await slide.tap()
      await approach('low')
      await jump.tap()
      await page.clock.runFor(2_100)
      await expect(game).toHaveAttribute('data-status', 'finished')
      await expect(game).toHaveAttribute('data-mode', 'manual')
      await expect(game).toHaveAttribute('data-hits', '0')
      await expect(game).toHaveAttribute('data-cells', '4')
      expect(await voices()).toEqual(expect.arrayContaining(['noise', 'triangle', 'sine']))
      await expect(game.getByTestId('runner-result')).toHaveText('手动 · 9.76 s · 电芯 4/4')
      const summary = page.getByRole('region', { name: '通关总结' })
      await expect(summary).toContainText('手动')
      await expect(summary.locator('[data-score-metric="seconds"] td').first()).toHaveText('9.76')
      await expect(summary.locator('[data-score-metric="cells"] td').first()).toHaveText('4')
      await touch.detach()
    })
  })
}

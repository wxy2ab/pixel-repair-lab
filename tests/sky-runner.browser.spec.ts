import { test, expect } from '@playwright/test'

test('Sky Runner free play supports keyboard controls, pauses and records a completed run', async ({ page }) => {
  await page.goto('/#minigames/sky-runner')
  const game = page.getByTestId('sky-runner')
  await expect(game).toHaveAttribute('data-phase', 'ready')
  await page.evaluate(() => { Math.random = () => .4 }) // Central barriers; one repeatable crash course.
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
  await game.getByRole('button', { name: '开始滑行' }).click()
  const field = game.locator('canvas')
  await expect(field).toBeFocused()
  await page.keyboard.press('ArrowLeft'); await expect(game).toHaveAttribute('data-lane', '0')
  await page.keyboard.press('d'); await expect(game).toHaveAttribute('data-lane', '1')
  const rect = (await field.boundingBox())!
  const dragY = rect.y + rect.height * .65
  await page.mouse.move(rect.x + rect.width * .75, dragY); await page.mouse.down()
  await expect(game).toHaveAttribute('data-lane', '2')
  await page.mouse.move(rect.x + rect.width * .5, dragY); await page.mouse.up()
  await expect(game).toHaveAttribute('data-lane', '1')
  await page.clock.runFor(3200)
  await page.keyboard.press('p')
  await expect(game).toHaveAttribute('data-phase', 'paused')
  const distance = await game.locator('.sr-readout strong').first().innerText()
  await page.clock.runFor(2000)
  await expect(game.locator('.sr-readout strong').first()).toHaveText(distance)
  await game.getByRole('button', { name: '继续', exact: true }).click()
  await page.clock.runFor(15000)
  await expect(game).toHaveAttribute('data-phase', 'lost')
  const best = await game.locator('.sr-readout strong').last().innerText()
  expect(Number(best)).toBeGreaterThan(0)
  await game.getByRole('button', { name: '再跑一局' }).click()
  await expect(game).toHaveAttribute('data-phase', 'running')
  await expect(game.locator('.sr-readout strong').last()).toHaveText(best)
  await page.clock.resume()
  await page.reload()
  await expect(game).toHaveAttribute('data-phase', 'ready')
  await expect(game.locator('.sr-readout strong').last()).toHaveText(best)
})

test.describe('Sky Runner touch controls', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, isMobile: true })
  test('loads local original artwork and switches among all three lanes by touch', async ({ page }) => {
    const sprites = new Set<string>()
    page.on('response', res => {
      if (res.ok() && new URL(res.url()).pathname.includes('/minigames/sky-runner/') && res.url().endsWith('.webp')) sprites.add(res.url())
    })
    await page.goto('/#minigames/sky-runner')
    const game = page.getByTestId('sky-runner')
    await game.getByRole('button', { name: '开始滑行' }).tap()
    await expect.poll(() => sprites.size).toBe(10)
    const board = game.locator('canvas'), bounds = (await board.boundingBox())!
    for (const lane of [0, 2, 1]) {
      await board.tap({ position: { x: bounds.width * (lane + .5) / 3, y: bounds.height * .75 } })
      await expect(game).toHaveAttribute('data-lane', String(lane))
    }
    await game.getByRole('button', { name: '暂停', exact: true }).tap()
    await expect(game).toHaveAttribute('data-phase', 'paused')
    await page.getByRole('button', { name: 'EN', exact: true }).tap()
    await expect(game.getByRole('button', { name: 'Resume', exact: true })).toBeVisible()
    await expect(game).toContainText('Lightning boosts speed for four seconds.')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
})

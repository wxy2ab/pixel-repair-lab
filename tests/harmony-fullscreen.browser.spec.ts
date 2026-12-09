import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.pixelRepairFullscreen = {
      setActive(active) { document.documentElement.dataset.immersive = String(active) },
    }
  })
})

test('Harmony system back exits an embedded mini game fullscreen without leaving its level', async ({ page }) => {
  await page.goto('/#minigames/sort-stack/1')
  const player = page.locator('.open-game-player')
  const enter = player.getByRole('button', { name: '全屏', exact: true })
  await enter.click()
  await expect(page.locator('html')).toHaveAttribute('data-immersive', 'true')
  expect(await page.evaluate(() => document.fullscreenElement === null)).toBe(true)
  await page.evaluate(() => window.dispatchEvent(new Event('pixel-repair-exit-fullscreen')))
  await expect(enter).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-immersive', 'false')
  await expect(page).toHaveURL(/#minigames\/sort-stack\/1$/)

  await enter.click()
  await page.evaluate(() => { location.hash = '#minigames' })
  await expect(player).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('data-immersive', 'false')
})

test('entering and exiting a challenge map updates the Harmony window', async ({ page }) => {
  await page.goto('/#challenge-browse')
  await page.locator('[data-challenge-level="challenge-neon-pinball-cup"]').click()
  await page.getByRole('button', { name: '全屏地图', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-immersive', 'true')
  await page.getByRole('button', { name: '退出全屏', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-immersive', 'false')
  await expect(page.getByTestId('arena-turn')).toHaveText('回合 0/42')
})

test('Harmony provides a fullscreen control for a challenge without a map', async ({ page }) => {
  await page.goto('/#challenge-browse')
  await page.locator('[data-challenge-level="pin-rescue-bullion-lock"]').click()
  const screen = page.locator('.harmony-challenge')
  await screen.getByRole('button', { name: '全屏', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-immersive', 'true')
  const size = await page.evaluate(() => ({ x: 0, y: 0, width: innerWidth, height: innerHeight }))
  expect(await screen.boundingBox()).toEqual(size)
  await screen.getByRole('button', { name: '退出全屏', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-immersive', 'false')
  await expect(page.getByTestId('pin-rescue')).toBeVisible()
})

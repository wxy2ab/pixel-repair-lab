import { expect, test } from '@playwright/test'

for (const viewport of [{ width: 1366, height: 900 }, { width: 390, height: 844 }]) {
  test(`P0NIC loads and returns to the gallery at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(120_000)
    await page.setViewportSize(viewport)
    await page.goto('/#minigames', { waitUntil: 'domcontentloaded' })
    const game = page.getByRole('link', { name: '公司修罗场生存', exact: true })
    await expect(game).toContainText('自由模式')
    await game.click()
    const frame = page.frameLocator('.p0nic-screen iframe')
    await expect(frame.locator('#mirui')).toBeVisible()
    await expect(frame.locator('#boot-overlay')).toHaveCount(0, { timeout: 90_000 })
    const iframe = await page.locator('.p0nic-screen iframe').elementHandle()
    await frame.locator('#mirui').click()
    await frame.locator('#mirui').press('Enter')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width)
    await page.getByRole('button', { name: '全屏', exact: true }).click()
    await expect(page.locator('.mini-game-screen')).toHaveAttribute('data-fullscreen')
    expect(await iframe?.evaluate(element => element.isConnected)).toBe(true)
    await page.getByRole('button', { name: '退出全屏' }).click()
    await page.getByRole('link', { name: '返回小游戏' }).click()
    await expect(page.locator('.p0nic-screen iframe')).toHaveCount(0)
  })
}

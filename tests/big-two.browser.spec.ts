import { expect, test } from '@playwright/test'

for (const viewport of [{ width: 390, height: 844 }, { width: 1024, height: 768 }]) {
  test.describe('Big Two touch table at ' + viewport.width + 'px', () => {
    test.use({ viewport, hasTouch: true, isMobile: true })

    test('touch plays win the opening deal and the level stays cleared after reload', async ({ page }) => {
      test.setTimeout(90_000)
      await page.goto('/#minigames/big-two/1', { waitUntil: 'domcontentloaded' })
      const table = page.getByTestId('card-table')
      await expect(table).toHaveAttribute('data-turn', '0', { timeout: 45_000 })
      await page.clock.install()
      const play = table.locator('[data-action=play]')
      const face = (id: number) => table.locator('[data-card-id="' + id + '"]')
      // Try a high club before the compulsory opening card.
      await face(46).tap()
      await play.tap()
      await expect(table.locator('.ct-notice')).toBeVisible()
      await table.locator('[data-action=clear]').tap()
      // Against this deal the three rivals answer or pass between each play.
      for (const id of [3, 4, 38, 46]) {
        await expect(table).toHaveAttribute('data-turn', '0')
        await face(id).tap()
        await play.tap()
        for (let turn = 0; turn < 3 && await table.getAttribute('data-turn') !== '0'; turn++) {
          await page.clock.runFor(800)
        }
      }
      await expect(table).toHaveAttribute('data-phase', 'finished')
      await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
      await page.reload()
      await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
    })
  })
}

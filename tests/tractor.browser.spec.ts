import { expect, test } from '@playwright/test'

test.use({ hasTouch: true, isMobile: true })

test('the dealer can declare and bury eight cards by touch on a tablet', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.goto('/#minigames/tractor/41')
  const table = page.getByTestId('card-table')
  await expect(table).toHaveAttribute('data-phase','bid')
  await page.clock.install()
  for (let step=0;step<15 && await table.getAttribute('data-phase') === 'bid';step++) {
    if (await table.getAttribute('data-turn') === '0') {
      const action = table.locator('[data-action^="declare-"]')
      await (await action.count() ? action.first() : table.locator('[data-action=decline]')).tap()
    } else await page.clock.runFor(750)
  }
  await expect(table).toHaveAttribute('data-phase','exchange')
  const cards = table.locator('button[data-card-id]')
  await expect(cards).toHaveCount(33)
  await cards.nth(0).tap()
  await cards.nth(1).tap()
  await expect(table.locator('[data-card-id][aria-pressed=true]')).toHaveCount(2)
  await expect(table.locator('[data-action=bury]')).toBeDisabled()
  await table.locator('[data-action=hint]').tap()
  await expect(table.locator('[data-card-id][aria-pressed=true]')).toHaveCount(8)
  await table.locator('[data-action=bury]').tap()
  await expect(table).toHaveAttribute('data-phase','play')
  await expect(cards).toHaveCount(25)
  await expect(table.locator('[data-action=pass]')).toHaveCount(0)
})

test('a phone can play a Tractor endgame by tapping hints and record its victory', async ({ page }) => {
  await page.setViewportSize({ width:390, height:844 })
  await page.goto('/#minigames/tractor/1')
  const table = page.getByTestId('card-table')
  await expect(table).toHaveAttribute('data-phase','play')
  await page.clock.install()
  let leads = 0
  for (let step=0;step<30 && await table.getAttribute('data-phase') !== 'finished';step++) {
    if (await table.getAttribute('data-turn') === '0') {
      await table.locator('[data-action=hint]').tap()
      await table.locator('[data-action=play]').tap()
      leads++
    } else await page.clock.runFor(750)
  }
  expect(leads).toBeGreaterThan(0)
  await expect(table).toHaveAttribute('data-phase','finished')
  await expect(page.locator('.mini-stage-count')).toHaveText('已通关 1 / 50')
  await page.reload()
  await expect(page.locator('.mini-stage-count')).toHaveText('已通关 1 / 50')
})

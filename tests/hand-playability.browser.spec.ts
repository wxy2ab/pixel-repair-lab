import { expect, test } from '@playwright/test'
import { layoutModes } from '../src/web/minigames/cards/handLayout'

test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })

for (const game of ['doudizhu', 'shuangkou', 'guandan', 'big-two', 'tractor'] as const) {
  test(game + ' cycles layouts without changing a physical selection or clipping the hand', async ({ page }) => {
    await page.goto('/#minigames/' + game + (game === 'tractor' ? '/41' : '/49'))
    const table = page.getByTestId('card-table')
    const panel = table.locator('.ct-hand-panel')
    const modes = layoutModes(game)
    await expect(panel).toHaveAttribute('data-layout', modes[0])
    const cards = table.locator('.ct-card')
    const ids = () => cards.evaluateAll(items => items.map(c => c.getAttribute('data-card-id')).sort())
    const original = await ids()
    const first = await cards.first().getAttribute('data-card-id')
    await cards.first().tap()
    const cycle = table.locator('[data-action=cycle-sort]')
    for (const mode of [...modes.slice(1), modes[game === 'tractor' ? 1 : 0]]) {
      await cycle.tap()
      await expect(panel).toHaveAttribute('data-layout', mode)
      expect(await ids()).toEqual(original)
      await expect(table.locator('.ct-card[aria-pressed=true]')).toHaveAttribute('data-card-id', first!)
      expect(await cards.evaluateAll(items => items.every(c => c.getBoundingClientRect().right <= innerWidth + 1))).toBe(true)
    }
    if (game === 'tractor') {
      await table.locator('[data-sort=trump]').tap()
      await expect(panel).toHaveAttribute('data-layout', 'trump')
      await expect(table.locator('.ct-contract')).toContainText('打 3')
      await table.locator('[data-action^=declare-H]').first().tap()
      await expect(table.locator('.ct-contract')).toContainText('♥红桃')
    }
  })
}

test('the Guandan straight flush can be chosen explicitly and the declaration survives a reload', async ({ page }) => {
  await page.goto('/#minigames/guandan/49')
  const table = page.getByTestId('card-table')
  const group = table.locator('[data-pattern]').filter({ hasText: '同花顺' }).first()
  await group.tap()
  await expect(table.locator('.ct-hand-caption')).toContainText('2 种出法')
  await expect(table.locator('.ct-card[aria-pressed=true]')).toHaveCount(5)
  await table.locator('[data-interpretation]').filter({ hasText: '出同花顺' }).tap()
  await page.reload()
  await expect(table.locator('[data-action=continue-deal]')).toBeVisible()
  await expect(table.locator('.ct-to-beat')).toContainText('同花顺')
  await table.locator('[data-action=review]').tap()
  await expect(table.locator('.ct-review-step')).toContainText('同花顺')
  await table.locator('[data-action=retry-turn]').tap()
  await expect(table.locator('[data-action=auto]')).toHaveAttribute('aria-pressed', 'false')
  await expect(table.locator('.ct-card')).toHaveCount(26)
})

test('manual groups and the chosen layout are restored with the actual selection', async ({ page }) => {
  await page.goto('/#minigames/shuangkou/49')
  const table = page.getByTestId('card-table')
  const picked = table.locator('.ct-card[aria-pressed=true]')
  const selected = () => picked.evaluateAll(items => items.map(c => c.getAttribute('data-card-id')).sort())
  await table.locator('[data-pattern]').first().tap()
  const first = await selected()
  expect(first.length).toBeGreaterThan(1)
  await table.locator('[data-action=group]').tap()
  await table.locator('[data-sort=suit]').tap()
  await page.reload()
  await expect(table.locator('.ct-hand-panel')).toHaveAttribute('data-layout', 'suit')
  expect(await selected()).toEqual(first)
  await table.locator('[data-group="1"]').tap()
  await expect(picked).toHaveCount(0)
  await table.locator('[data-group="1"]').tap()
  expect(await selected()).toEqual(first)
})

test('a complete Shuangkou response replaces an incompatible group and keeps the target in reach', async ({ page }) => {
  await page.goto('/#minigames/shuangkou/12')
  const table = page.getByTestId('card-table')
  await expect(table).toHaveAttribute('data-turn', '0')
  await table.locator('[data-pattern]').filter({ hasText: '三张' }).first().tap()
  await expect(table.locator('.ct-hand-caption [data-valid=false]')).toBeVisible()
  await table.locator('[data-pattern]').filter({ hasText: '对子' }).filter({ has: page.locator('.ct-playable') }).first().tap()
  await expect(table.locator('.ct-card[aria-pressed=true]')).toHaveCount(2)
  await expect(table.locator('.ct-hand-caption [data-valid=true]')).toBeVisible()
  await table.locator('.ct-card').last().scrollIntoViewIfNeeded()
  await expect(table.locator('.ct-to-beat')).toBeInViewport()
})

test('returning from another game opens the same free deal, not a new numbered level', async ({ page }) => {
  await page.goto('/#minigames')
  await page.locator('.mini-card').first().waitFor()
  await page.evaluate(() => {
    let seed = 1
    Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32 }
  })
  await page.goto('/#minigames/doudizhu')
  const hand = page.locator('.ct-card')
  await expect(hand.first()).toBeVisible()
  const ids = () => hand.evaluateAll(items => items.map(item => item.getAttribute('data-card-id')).sort())
  const original = await ids()
  await page.goto('/#minigames/1024')
  await expect(page.locator('.number-merge')).toBeVisible()
  await page.goto('/#minigames')
  await page.reload()
  await page.getByRole('link', { name: '斗地主', exact: true }).tap()
  await expect(page).toHaveURL(/#minigames\/doudizhu$/)
  await expect(hand.first()).toBeVisible()
  expect(await ids()).toEqual(original)
})

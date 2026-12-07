import { expect, test } from '@playwright/test'
import { settleGarden, startGarden, swapFlowers, useGardenItem } from '../src/web/minigames/glyph-garden-rules'

test.use({ isMobile: true, hasTouch: true, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } })

// Each fixed opening earns exactly one tool, through normal swaps and refills.
for (const [item, level, from, to] of [
  ['bomb', 3, 16, 17], ['laser', 1, 21, 28], ['vortex', 5, 38, 45], ['steps', 18, 18, 19],
] as const) {
  test(`earn and use ${item} on the touchscreen`, async ({ page }) => {
    await page.goto('/#minigames/glyph-garden/' + level)
    const game = page.getByTestId('glyph-garden')
    await expect(game).toHaveAttribute('data-phase', 'ready')
    const tile = (i: number) => game.locator('[data-flower-cell="' + i + '"]')
    const tool = game.locator('button[data-item="' + item + '"]')
    if (item === 'vortex') {
      await page.getByRole('button', { name: '全屏', exact: true }).tap()
      await expect(page.locator('.mini-game-screen')).toHaveAttribute('data-fullscreen', 'true')
    }
    const now = new Date('2026-01-01T12:00:00Z')
    await page.clock.install({ time: now })
    await page.clock.pauseAt(new Date(now.valueOf() + 1000))
    await game.getByRole('button', { name: '开始游戏', exact: true }).tap()
    await expect(tool).toBeDisabled()
    await tile(from).tap()
    await tile(to).tap()
    let state = swapFlowers(startGarden(Math.random, level), from, to)
    async function settle() {
      while (state.matched.length) {
        state = settleGarden(state)
        await page.clock.runFor(120)
      }
    }
    await settle()
    await expect(tool).toHaveAttribute('data-count', '1')
    await expect(tool).toBeEnabled()
    const ordersBefore = state.ordersFilled
    await tool.tap()
    if (item === 'steps') {
      state = useGardenItem(state, item)
    } else {
      await expect(tool).toHaveAttribute('aria-pressed', 'true')
      await tool.tap()
      await expect(tool).toHaveAttribute('aria-pressed', 'false')
      await expect(tool).toHaveAttribute('data-count', '1')
      await tool.tap()
      const target = item === 'bomb' ? 0 : 24
      await tile(target).tap()
      state = useGardenItem(state, item, target)
      const affected = game.locator('[data-item-effect="' + item + '"]')
      await expect(affected).toHaveCount(state.matched.length)
      await expect(tool).toHaveAttribute('data-count', '0')
      await settle()
    }
    await expect(game.locator('[data-stat="moves"]')).toHaveText(String(state.moves))
    await expect(game.locator('[data-stat="score"]')).toHaveText(state.score.toLocaleString('zh'))
    await expect(game.locator('[data-stat="orders"]')).toHaveText(ordersBefore + ' / ' + state.course.orders)
    await expect(tool).toHaveAttribute('data-count', String(state.inventory[item]))
    const board = await game.locator('[data-flower-cell]').evaluateAll(cells => cells.map(cell => Number(cell.getAttribute('data-kind'))))
    expect(board).toEqual(state.board)
  })
}

test('a keyboard player can preview the laser, cancel, and use it on a different flower', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('/#minigames/glyph-garden/1')
  const game = page.getByTestId('glyph-garden')
  const tile = (i: number) => game.locator('[data-flower-cell="' + i + '"]')
  const laser = game.locator('button[data-item="laser"]')
  await game.getByRole('button', { name: '开始游戏', exact: true }).press('Enter')
  await tile(21).press('Space')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(laser).toBeEnabled()
  await laser.press('Enter')
  await expect(tile(28)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(tile(29)).toHaveAttribute('data-item-target', 'true')
  await expect(game.locator('[data-item-preview="laser"]')).toHaveCount(13)
  await page.keyboard.press('Escape')
  await expect(game.locator('[data-item-preview]')).toHaveCount(0)
  await expect(laser).toHaveAttribute('data-count', '1')
  await laser.press('Enter')
  await page.keyboard.press('ArrowUp')
  await expect(tile(22)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(laser).toHaveAttribute('data-count', '0')
  await expect(game.locator('[data-stat="moves"]')).toHaveText('19')
  await expect(game.locator('[data-stat="orders"]')).toHaveText('0 / 12')
})

import { expect, test } from '@playwright/test'
import { gardenSpecies, settleGarden, startGarden, swapFlowers, useGardenItem } from '../src/web/minigames/glyph-garden-rules'

test.use({ hasTouch: true, isMobile: true, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } })

test('a touchscreen run adds both flower sprites, freezes tiles and lets the player thaw one with a laser', async ({ page }) => {
  await page.goto('/#minigames/glyph-garden/50')
  const game = page.getByTestId('glyph-garden')
  await expect(game).toHaveAttribute('data-phase', 'ready')
  const stat = (name: string) => game.locator('[data-stat="' + name + '"]')
  const tile = (i: number) => game.locator('[data-flower-cell="' + i + '"]')
  const now = new Date('2026-01-01T12:00:00Z')
  await page.clock.install({ time: now })
  await page.clock.pauseAt(new Date(now.valueOf() + 1000))
  await game.getByRole('button', { name: '开始游戏', exact: true }).tap()

  let state = startGarden(Math.random, 50)
  async function settle() {
    while (state.matched.length) {
      state = settleGarden(state)
      await page.clock.runFor(120)
    }
    await expect(stat('score')).toHaveText(state.score.toLocaleString('zh'))
    await expect(stat('turns')).toHaveText(String(state.turnsPlayed))
    await expect(stat('species')).toHaveText(String(gardenSpecies(state)))
  }
  const opening = [
    [30, 31], [15, 22], [22, 29], [23, 30], [24, 25], [38, 39], [22, 23], [17, 18],
    [22, 29], [13, 20], [21, 28], [1, 8], [2, 3], [24, 31], [36, 37], [40, 47],
  ]
  for (const [from, to] of opening) {
    await tile(from).tap()
    await tile(to).tap()
    state = swapFlowers(state, from, to)
    await settle()
    if (state.turnsPlayed === 6) {
      await expect(tile(24)).toHaveAttribute('data-frost', '1')
      await tile(24).tap()
      await expect(game.getByRole('status')).toContainText('霜格里的花无法交换')
      await expect(stat('moves')).toHaveText(String(state.moves))
      await game.getByRole('button', { name: '提示一步' }).tap()
      await expect(game.locator('[data-hint]')).toHaveCount(2)
      await expect(game.locator('[data-hint][data-frost]')).toHaveCount(0)
    }
    if (state.turnsPlayed === 7) await expect(tile(24)).not.toHaveAttribute('data-frost')
    if (state.turnsPlayed === 14) await expect(game.locator('[data-frost="2"]')).toHaveCount(1)
    if (state.turnsPlayed === 8 || state.turnsPlayed === 16) {
      const kind = gardenSpecies(state) - 1
      const petal = game.locator('[data-kind="' + kind + '"] .glyph-petal').first()
      await expect(petal).toBeVisible()
      await expect(petal).toHaveCSS('background-image', /late-blooms\.webp/)
    }
  }

  const frozenCell = state.frost.findIndex(layers => layers === 1)
  expect(frozenCell).toBeGreaterThanOrEqual(0)
  await game.locator('button[data-item="laser"]').tap()
  await tile(frozenCell).tap()
  state = useGardenItem(state, 'laser', frozenCell)
  await settle()
  await expect(tile(frozenCell)).not.toHaveAttribute('data-frost')
  await expect(stat('turns')).toHaveText('16')
})

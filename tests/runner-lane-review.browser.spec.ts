import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { RunnerLevel } from '../src/shared/types'
import { runnerActions, runRunnerProgram } from '../src/shared/runner'

test('Night Freight steers with both arrow keys, reviews a crate and a missing lane, and grades both layouts', async ({ page }) => {
  test.setTimeout(90_000)
  const level: RunnerLevel = JSON.parse(await readFile(new URL('../levels/7906-runner-night-freight.json', import.meta.url), 'utf8'))
  const track = level.tracks[0]
  await page.goto('/#challenge-zone')
  await page.locator('[data-challenge-route="runner"]').click({ timeout: 30_000 })
  await page.locator(`[data-route-step="${level.id}"] .challenge-route-step-open`).click()
  const game = page.getByTestId('runner-game')
  await game.getByRole('button', { name: '2D', exact: true }).click()
  await expect(game).toHaveAttribute('data-orientation', 'vertical')
  await game.getByTestId('runner-start').click()
  // Drive in real time from the same ticks at which the front probe sees an obstacle.
  const clean = runRunnerProgram(track, level.solutionCode)
  for (const { tick, action } of runnerActions(clean.frames)) {
    await page.waitForFunction(t => Number(document.querySelector('[data-testid="runner-game"]')?.getAttribute('data-tick')) >= t, tick)
    await page.keyboard.press(action === 'right' ? 'ArrowRight' : 'ArrowLeft')
  }
  await expect(game).toHaveAttribute('data-status', 'finished')
  await expect(game).toHaveAttribute('data-hits', '0')
  await expect(game.getByTestId('runner-result')).toContainText('手动')

  await game.getByTestId('runner-python').click()
  const code = game.getByTestId('runner-code')
  const missed = 'def decide(state):\n    return "run"'
  const broken = runRunnerProgram(track, missed)
  expect(broken.state.reason).toBe('gap')
  await code.fill(missed)
  await game.getByTestId('runner-start').click()
  await expect(game).toHaveAttribute('data-status', 'failed', { timeout: 14_000 })
  await game.getByTestId('runner-review').click()
  const review = game.getByRole('region', { name: '关键时刻回放' })
  for (const frame of broken.frames.filter(f => f.collision)) {
    const name = frame.collision === 'gap' ? '桥面缺口' : '货箱'
    await review.getByRole('button', { name: new RegExp(name) }).first().click()
    await expect(game.getByTestId('runner-review-tick')).toHaveValue(String(frame.before.tick))
    await review.getByRole('button', { name: '上一拍' }).click()
    await expect(game.locator('[data-sensor="front_blocked"]')).toHaveAttribute('data-value', 'true')
    await expect(game.locator('[data-sensor="front_blocked"]')).toContainText(name)
    await expect(game.getByTestId('runner-review-action')).toContainText('run')
    await expect(game.getByTestId('runner-review-line')).toHaveText(/L2\s*return "run"/)
  }
  await code.fill(level.solutionCode)
  await game.getByTestId('runner-verify').click()
  for (const layout of level.tracks) {
    const row = game.locator(`[data-testid="runner-verification"][data-track="${layout.id}"]`)
    await expect(row).toHaveAttribute('data-finished', 'true')
    await expect(row).toContainText(layout.label.zh)
  }
})

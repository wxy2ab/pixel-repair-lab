import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { runRunnerProgram } from '../src/shared/runner'
import type { RunnerLevel } from '../src/shared/types'

test('a live Python race can inspect an earlier beam impact, edit its decision and clear Shutter Shift', async ({ page }, testInfo) => {
  test.setTimeout(90_000)
  const level: RunnerLevel = JSON.parse(await readFile(new URL('../levels/7902-runner-shutter-shift.json', import.meta.url), 'utf8'))
  const track = level.tracks[0]
  const run = runRunnerProgram(track, level.starterCode)
  const firstImpact = run.frames.find(frame => frame.collision === 'beam')!
  expect(run.state.status).toBe('failed')
  expect(firstImpact.after.status).toBe('running')

  await page.goto('/#challenge-zone')
  const route = page.locator('[data-challenge-route="runner"]')
  await expect(route).toBeVisible({ timeout: 30_000 })
  await route.click()
  await page.locator('[data-route-step="runner-shutter-shift"] .challenge-route-step-open').click()
  const game = page.getByTestId('runner-game')
  const code = page.getByTestId('runner-code')
  await page.getByTestId('runner-python').click()
  await expect(code).toHaveValue(level.starterCode)
  await page.getByTestId('runner-start').click()
  await expect(game).toHaveAttribute('data-status', 'failed', { timeout: 20_000 })
  await expect(game).toHaveAttribute('data-hits', '2')
  await page.getByTestId('runner-review').click()
  const timeline = page.getByTestId('runner-review-tick')
  await expect(timeline).toBeVisible()
  const events = game.getByRole('region', { name: '关键时刻回放' })
  const beamHits = events.getByRole('button', { name: /横梁/ })
  await expect(beamHits).toHaveCount(2)
  await beamHits.first().click()
  await expect(timeline).toHaveValue(String(firstImpact.before.tick))
  // Wind back four decisions from the first impact. The race lasted several seconds longer.
  const inspectTick = firstImpact.before.tick - 4
  const inspect = run.frames[inspectTick]
  expect(inspect.sensors.state.high_blocked).toBe(true)
  expect(inspect.sensors.state.low_blocked).toBe(false)
  for (let i = 0; i < 4; i++) await events.getByRole('button', { name: '上一拍' }).click()
  await expect(timeline).toHaveValue(String(inspectTick))
  await expect(page.getByTestId('runner-review-action')).toContainText('run')
  await expect(page.getByTestId('runner-review-line')).toContainText(String(inspect.decision.line))
  await expect(page.getByTestId('runner-review-line')).toContainText('return "run"')
  const high = game.locator('[data-sensor="high_blocked"]')
  await expect(high).toHaveAttribute('data-value', 'true')
  await expect(high).toContainText('横梁')
  await expect(game.locator('[data-sensor="low_blocked"]')).toHaveAttribute('data-value', 'false')
  await game.screenshot({ path: testInfo.outputPath('beam-before.png') })

  await code.fill(level.solutionCode)
  await page.getByTestId('runner-start').click()
  await expect(game).toHaveAttribute('data-status', 'finished', { timeout: 22_000 })
  await expect(game).toHaveAttribute('data-hits', '0')
  await expect(game).toHaveAttribute('data-cells', String(track.cells.length))
  await expect(page.getByRole('region', { name: '通关总结' })).toContainText('Python')
})

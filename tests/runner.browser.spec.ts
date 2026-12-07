import { recordGameAudio } from './helpers/gameAudio'
import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import type { RunnerLevel } from '../src/shared/types'
import { runnerActions, runRunnerProgram, RUNNER_TICK_MS } from '../src/shared/runner'

async function levelFromFile(file: string): Promise<RunnerLevel> {
  return JSON.parse(await readFile(new URL('../levels/' + file, import.meta.url), 'utf8'))
}

async function openRoute(page: Page, level: RunnerLevel) {
  await page.goto('/#challenge-zone')
  const route = page.locator('[data-challenge-route="runner"]')
  await expect(route).toBeVisible({ timeout: 30_000 })
  await route.click()
  await page.locator(`[data-route-step="${level.id}"] .challenge-route-step-open`).click()
  await expect(page.getByTestId('runner-game')).toHaveAttribute('data-status', 'ready', { timeout: 25_000 })
}

async function freezeClock(page: Page) {
  const start = new Date('2026-01-05T12:00:00Z')
  await page.clock.install({ time: start })
  await page.clock.pauseAt(new Date(start.getTime() + 1000))
}

async function runToTick(page: Page, target: number) {
  const game = page.getByTestId('runner-game')
  const tick = async () => Number(await game.getAttribute('data-tick'))
  const current = await tick()
  if (current < target) await page.clock.runFor((target - current) * RUNNER_TICK_MS)
  // A display frame can fall just before the fixed-step boundary.
  for (let i = 0; i < 4 && await tick() < target; i++) await page.clock.runFor(16)
  expect(await tick()).toBe(target)
}

test('the rooftop course can start directly in Python with English controls', async ({ page }) => {
  test.setTimeout(60_000)
  const voices = await recordGameAudio(page)
  const level = await levelFromFile('7901-runner-rooftop-delivery.json')
  await openRoute(page, level)
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await page.getByTestId('runner-python').click()
  const game = page.getByRole('region', { name: 'Robot Runner', exact: true })
  await game.getByRole('textbox', { name: 'Driving program' }).fill(level.solutionCode)
  await freezeClock(page)
  await game.getByRole('button', { name: 'Run Python', exact: true }).click()
  const race = runRunnerProgram(level.tracks[0], level.solutionCode)
  await runToTick(page, race.frames.find(frame => frame.collected.length)!.after.tick)
  await expect(game.locator('[data-pixel-effect="pickup"]')).toBeVisible()
  await runToTick(page, race.state.tick)
  await expect(game).toHaveAttribute('data-status', 'finished')
  await expect(game).toHaveAttribute('data-hits', '0')
  expect(await voices()).toEqual(expect.arrayContaining(['triangle', 'sine']))
  await expect(page.getByTestId('runner-result')).toContainText('Python')
  await expect(page.getByRole('region', { name: 'Challenge summary' })).toContainText('Time (seconds)')
})

test('keyboard race exports its exact running times, saves a matching shadow and keeps independent score records', async ({ page }) => {
  test.setTimeout(120_000)
  const level = await levelFromFile('7903-runner-skybridge-relay.json')
  const [track, alternate] = level.tracks
  const reference = runRunnerProgram(track, level.solutionCode)
  await openRoute(page, level)
  const game = page.getByTestId('runner-game')
  const code = page.getByTestId('runner-code')
  await page.getByTestId('runner-python').click()
  const myCode = 'def decide(state):\n    return "run"  # my draft'
  await code.fill(myCode)
  await page.getByTestId('runner-manual').click()
  await freezeClock(page)
  await page.getByTestId('runner-start').click()
  await runToTick(page, 10)
  await page.getByTestId('runner-pause').click()
  await page.clock.runFor(400)
  await expect(game).toHaveAttribute('data-tick', '10')
  await page.getByTestId('runner-pause').click()
  let jumps = 0
  for (const input of runnerActions(reference.frames)) {
    await runToTick(page, input.tick)
    await page.keyboard.press(input.action === 'slide' ? 'ArrowDown' : jumps++ % 2 === 0 ? 'Space' : 'ArrowUp')
  }
  await runToTick(page, reference.state.tick)
  await expect(game).toHaveAttribute('data-status', 'finished')
  await expect(game).toHaveAttribute('data-hits', '0')
  await expect(game).toHaveAttribute('data-cells', String(reference.state.cells.length))
  const summary = page.getByRole('region', { name: '通关总结' })
  await expect(summary).toContainText('手动')
  const save = page.getByRole('button', { name: '保存步骤到代码', exact: true })
  page.once('dialog', dialog => dialog.dismiss())
  await save.click()
  const viewCode = page.getByRole('button', { name: '查看代码', exact: true })
  await expect(viewCode).toBeHidden()
  await page.getByTestId('runner-python').click()
  await expect(code).toHaveValue(myCode)
  await page.getByTestId('runner-manual').click()
  page.once('dialog', dialog => dialog.accept())
  await save.click()
  await expect(game).toHaveAttribute('data-mode', 'manual')
  await expect(code).toBeHidden()
  await viewCode.click()
  await expect(code).toHaveValue(/tick/)
  const exported = await code.inputValue()
  expect(runnerActions(runRunnerProgram(track, exported).frames)).toEqual(runnerActions(reference.frames))
  const ghost = page.getByTestId('runner-ghost')
  await ghost.check()
  await game.getByRole('button', { name: '运行 Python', exact: true }).click()
  await expect(game).toHaveAttribute('data-ghost', 'true')
  await runToTick(page, reference.state.tick)
  await expect(game).toHaveAttribute('data-status', 'finished')
  await expect(game).toHaveAttribute('data-hits', '0')
  await expect(game).toHaveAttribute('data-cells', String(reference.state.cells.length))
  await expect(summary).toContainText('Python')
  await expect(page.getByTestId('runner-ghost-result')).toContainText('同时冲线')
  await summary.getByRole('button', { name: '成绩记录' }).click()
  const modes = page.getByRole('combobox', { name: '操控方式与赛道' })
  await expect(modes.locator('option')).toHaveCount(2)
  await modes.selectOption({ label: '手动 · ' + track.label.zh })
  await page.getByRole('button', { name: '重玩这关' }).click()
  await expect(game).toHaveAttribute('data-mode', 'manual')
  await page.getByTestId('runner-track').selectOption(alternate.id)
  await expect(ghost).not.toBeEnabled()
  await page.getByTestId('runner-track').selectOption(track.id)
  await expect(ghost).toBeEnabled()
  await page.getByTestId('runner-python').click()
  await expect(code).toHaveValue(exported)
})

test('a failed Python run shows the actual decision line before impact, and edited sensors clear both layouts', async ({ page }) => {
  test.setTimeout(100_000)
  const level = await levelFromFile('7903-runner-skybridge-relay.json')
  const game = page.getByTestId('runner-game')
  const [track, alternate] = level.tracks
  const wrong = 'def decide(state):\n    if state["high_blocked"]:\n        return "slide"\n    return "run"'
  await openRoute(page, level)
  await page.getByTestId('runner-python').click()
  await page.getByTestId('runner-code').fill(wrong)
  await page.getByTestId('runner-sensors').check()
  await freezeClock(page)
  await page.getByTestId('runner-start').click()
  const failed = runRunnerProgram(track, wrong)
  await runToTick(page, failed.state.tick)
  await expect(game).toHaveAttribute('data-status', 'failed')
  const burst = game.getByTestId('runner-scene').locator('[data-pixel-effect="impact"]')
  await expect(burst).toBeVisible()
  await page.getByTestId('runner-review').click()
  await expect(burst).toHaveCount(0)
  const timeline = page.getByTestId('runner-review-tick')
  await expect(timeline).toBeVisible()
  await timeline.focus()
  await page.keyboard.press('End')
  await expect(page.getByTestId('runner-review-action')).toContainText('run')
  await expect(page.getByTestId('runner-review-line')).toContainText('4')
  await page.getByTestId('runner-code').fill(level.solutionCode)
  await page.getByTestId('runner-verify').click()
  await expect(page.locator('[data-testid="runner-verification"][data-finished="true"]')).toHaveCount(2)
  for (const variant of [track, alternate]) {
    await page.getByTestId('runner-track').selectOption(variant.id)
    await page.getByTestId('runner-start').click()
    await runToTick(page, runRunnerProgram(variant, level.solutionCode).state.tick)
    await expect(game).toHaveAttribute('data-status', 'finished')
    await expect(game).toHaveAttribute('data-hits', '0')
    await expect(game).toHaveAttribute('data-mode', 'python')
    await expect(page.getByTestId('runner-ghost')).not.toBeEnabled()
  }
})

test('a manual racer can race the previous finish, even after an unsuccessful retry', async ({ page }) => {
  test.setTimeout(90_000)
  const level = await levelFromFile('7901-runner-rooftop-delivery.json')
  const track = level.tracks[0]
  const fast = runRunnerProgram(track, level.solutionCode)
  const slow = runRunnerProgram(track, 'def decide(state):\n    if state["tick"] > 82 and state["low_blocked"]:\n        return "jump"\n    return "run"')
  const failed = runRunnerProgram(track, 'def decide(state):\n    return "run"')
  expect(slow.state.status).toBe('finished')
  expect(slow.state.hits).toBe(1)
  await openRoute(page, level)
  await freezeClock(page)
  async function race(result: typeof fast) {
    await page.getByTestId('runner-start').click()
    for (const input of runnerActions(result.frames)) {
      await runToTick(page, input.tick)
      await page.keyboard.press('ArrowUp')
    }
    await runToTick(page, result.state.tick)
    await expect(page.getByTestId('runner-game')).toHaveAttribute('data-status', result.state.status)
  }
  await race(fast)
  await page.getByTestId('runner-ghost').check()
  await race(failed)
  await race(slow)
  await expect(page.getByTestId('runner-ghost-result')).toContainText('落后')
  await race(fast)
  await expect(page.getByTestId('runner-ghost-result')).toContainText('领先')
})

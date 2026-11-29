import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { runnerActions, runRunnerProgram, RUNNER_TICK_MS } from '../src/shared/runner'
import type { RunnerLevel } from '../src/shared/types'

test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

async function enterCourse(page: Page, file: string) {
  const level: RunnerLevel = JSON.parse(await readFile(new URL('../levels/' + file, import.meta.url), 'utf8'))
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/#challenge-zone')
  await page.locator('[data-challenge-route="runner"]').click({ timeout: 30_000 })
  await page.locator(`[data-route-step="${level.id}"] .challenge-route-step-open`).click()
  const game = page.getByTestId('runner-game')
  await expect(game).toHaveAttribute('data-status', 'ready')
  const start = new Date('2026-02-13T12:00:00Z')
  await page.clock.install({ time: start })
  await page.clock.pauseAt(new Date(start.getTime() + 1000))
  return { game, level, scene: game.getByTestId('runner-scene'), toggle: game.getByTestId('runner-fullscreen-toggle') }
}

async function reachTick(page: Page, game: Locator, tick: number) {
  const read = async () => Number(await game.getAttribute('data-tick'))
  const remaining = tick - await read()
  // The simulation consumes every fixed tick. Only draw the last frame between deliberate inputs.
  if (remaining > 0) await page.clock.fastForward(remaining * RUNNER_TICK_MS)
  for (let i = 0; i < 4 && await read() < tick; i++) await page.clock.runFor(16)
  expect(await read()).toBe(tick)
}

async function expectPlayfield(page: Page, game: Locator) {
  await expect(game).toHaveAttribute('data-runner-fullscreen', 'true')
  await expect(game.getByTestId('runner-fullscreen-toggle')).toHaveAccessibleName('退出全屏')
  for (const id of ['runner-fullscreen-toggle', 'runner-start', 'runner-fullscreen-console']) {
    await expect(game.getByTestId(id)).toBeInViewport({ ratio: .99 })
  }
  const viewport = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
  const bounds = (await game.getByTestId('runner-scene').boundingBox())!
  expect(bounds.width).toBeGreaterThan(viewport.w * .9)
  expect(bounds.height).toBeGreaterThan(viewport.h * .5)
}

async function swipe(touch: CDPSession, scene: Locator, dx: number, dy: number) {
  const bounds = (await scene.boundingBox())!
  const x = Math.round(bounds.x + bounds.width / 2), y = Math.round(bounds.y + bounds.height / 2)
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y: y + dy, id: 1 }] })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test('a desktop runner keeps its jump and paused tick through native fullscreen and advances to the next course', async ({ page }) => {
  test.setTimeout(90_000)
  const { game, level, scene, toggle } = await enterCourse(page, '7901-runner-rooftop-delivery.json')
  const reference = runRunnerProgram(level.tracks[0], level.solutionCode)
  const [first, ...rest] = runnerActions(reference.frames)
  await expect(toggle).toHaveAccessibleName('全屏跑酷')
  await game.getByTestId('runner-start').click()
  await reachTick(page, game, first.tick)
  await page.keyboard.press('ArrowUp')
  await reachTick(page, game, first.tick + 2)
  await toggle.click()
  await expectPlayfield(page, game)
  await expect.poll(() => scene.evaluate(node => document.fullscreenElement?.contains(node))).toBe(true)
  await expect(game).toHaveAttribute('data-status', 'running')
  await expect(game).toHaveAttribute('data-tick', String(first.tick + 2))
  await expect(game).toHaveAttribute('data-grounded', 'false')
  const pause = game.getByTestId('runner-pause')
  await pause.click()
  const view = game.getByRole('group', { name: '赛道视图' })
  await view.getByRole('button', { name: '3D' }).click()
  await expect(scene).toHaveAttribute('data-view', '3d', { timeout: 20_000 })
  await page.clock.runFor(400)
  await expect(game).toHaveAttribute('data-status', 'paused')
  await expect(game).toHaveAttribute('data-tick', String(first.tick + 2))
  await view.getByRole('button', { name: '2D' }).click()
  await pause.click()
  for (const move of rest) {
    await reachTick(page, game, move.tick)
    await page.keyboard.press('Space')
  }
  await reachTick(page, game, reference.state.tick)
  await expect(game).toHaveAttribute('data-hits', '0')
  await expect(game).toHaveAttribute('data-status', 'finished')
  const next = game.getByRole('button', { name: '下一关', exact: true })
  await expect(next).toBeInViewport()
  await next.click()
  await expect(game).toHaveAttribute('data-orientation', 'vertical')
  await expect(game).toHaveAttribute('data-status', 'ready')
  await expectPlayfield(page, game)
  expect(await scene.evaluate(node => document.fullscreenElement?.contains(node))).toBe(true)
  await game.getByTestId('runner-start').click()
  await reachTick(page, game, 7)
  await pause.click()
  await page.evaluate(() => document.exitFullscreen())
  await expect(game).not.toHaveAttribute('data-runner-fullscreen', 'true')
  await expect(toggle).toHaveAccessibleName('全屏跑酷')
  await page.clock.runFor(400)
  await expect(game).toHaveAttribute('data-status', 'paused')
  await expect(game).toHaveAttribute('data-tick', '7')
})

test.describe('touch fullscreen', () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })

  test('a rejected fullscreen request still allows swipe racing, a Python shadow finish and Escape', async ({ page, context }) => {
    test.setTimeout(90_000)
    await page.addInitScript(() => {
      Element.prototype.requestFullscreen = () => Promise.reject(new DOMException('Embedded', 'NotAllowedError'))
    })
    const { game, level, scene, toggle } = await enterCourse(page, '7904-runner-switchyard.json')
    const reference = runRunnerProgram(level.tracks[0], level.solutionCode)
    await toggle.tap()
    await expectPlayfield(page, game)
    expect(await page.evaluate(() => document.fullscreenElement)).toBe(null)
    await game.getByTestId('runner-start').tap()
    const touch = await context.newCDPSession(page)
    for (const move of runnerActions(reference.frames)) {
      await reachTick(page, game, move.tick)
      await swipe(touch, scene, move.action === 'left' ? -50 : 50, 0)
    }
    await reachTick(page, game, reference.state.tick)
    await expect(game).toHaveAttribute('data-status', 'finished')
    await expect(game).toHaveAttribute('data-hits', '0')
    const consoleToggle = game.getByTestId('runner-fullscreen-console')
    await consoleToggle.tap()
    await expect(consoleToggle).toHaveAttribute('aria-expanded', 'true')
    await game.getByTestId('runner-python').tap()
    const code = game.getByTestId('runner-code')
    await code.fill(level.solutionCode)
    await game.getByTestId('runner-ghost').check()
    await consoleToggle.tap()
    await game.getByTestId('runner-start').tap()
    await expect(game).toHaveAttribute('data-ghost', 'true')
    await reachTick(page, game, reference.state.tick)
    await expect(game).toHaveAttribute('data-status', 'finished')
    await page.keyboard.press('Escape')
    await expect(game).not.toHaveAttribute('data-runner-fullscreen', 'true')
    await expect(game.getByTestId('runner-ghost-result')).toContainText('同时冲线')
    await expect(code).toHaveValue(level.solutionCode)
    await touch.detach()
  })

  test('a short landscape screen fits jump, slide and exit with the native API unavailable', async ({ page, context }) => {
    test.setTimeout(60_000)
    await page.setViewportSize({ width: 667, height: 320 })
    await page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }))
    const { game, scene, toggle } = await enterCourse(page, '7901-runner-rooftop-delivery.json')
    await toggle.tap()
    await expectPlayfield(page, game)
    for (const id of ['runner-jump', 'runner-slide']) await expect(game.getByTestId(id)).toBeInViewport({ ratio: .99 })
    await game.getByTestId('runner-start').tap()
    const touch = await context.newCDPSession(page)
    await swipe(touch, scene, 0, -45)
    await reachTick(page, game, 3)
    await expect(game).toHaveAttribute('data-grounded', 'false')
    await reachTick(page, game, 26)
    await swipe(touch, scene, 0, 45)
    await reachTick(page, game, 29)
    await expect(game).toHaveAttribute('data-sliding', 'true')
    await toggle.tap()
    await expect(game).not.toHaveAttribute('data-runner-fullscreen', 'true')
    await expect(game).toHaveAttribute('data-tick', '29')
    await expect(game).toHaveAttribute('data-status', 'running')
    await touch.detach()
  })
})

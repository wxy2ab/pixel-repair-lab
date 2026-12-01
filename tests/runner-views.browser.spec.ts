import { expect, test, type Page } from '@playwright/test'
import type { Catalog, RunnerLevel } from '../src/shared/types'
import { runnerActions, runRunnerProgram, RUNNER_TICK_MS } from '../src/shared/runner'

test.use({ launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

async function enter(page: Page, id: string) {
  const route = page.locator('[data-challenge-route="runner"]')
  await page.goto('/#challenge-zone')
  await expect(route).toBeVisible({ timeout: 30_000 })
  await route.click()
  await page.locator(`[data-route-step="${id}"] .challenge-route-step-open`).click()
  await expect(page.getByTestId('runner-game')).toHaveAttribute('data-status', 'ready')
}

async function freeze(page: Page) {
  await page.clock.install({ time: new Date('2026-02-03T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-02-03T12:00:01Z'))
}

async function toTick(page: Page, tick: number) {
  const read = async () => Number(await page.getByTestId('runner-game').getAttribute('data-tick'))
  const distance = tick - await read()
  if (distance > 0) await page.clock.runFor(distance * RUNNER_TICK_MS)
  for (let i = 0; i < 4 && await read() < tick; i++) await page.clock.runFor(16)
  expect(await read()).toBe(tick)
}

test('the runner waits at the start in 3D and rests under reduced motion', async ({ page }) => {
  test.slow()
  await enter(page, 'runner-rooftop-delivery')
  const game = page.getByTestId('runner-game'), scene = page.getByTestId('runner-scene')
  await game.getByRole('button', { name: '3D', exact: true }).click()
  await expect(scene).toHaveAttribute('data-view', '3d')
  const canvas = scene.getByTestId('runner-3d-canvas')
  await canvas.scrollIntoViewIfNeeded()
  const original = await canvas.screenshot()
  await expect.poll(async () => !(await canvas.screenshot()).equals(original)).toBe(true)
  await expect(game).toHaveAttribute('data-tick', '0')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const still = await canvas.screenshot()
  await page.waitForTimeout(500)
  expect((await canvas.screenshot()).equals(still)).toBe(true)
  await expect(game).toHaveAttribute('data-status', 'ready')
})

test('the desktop view switch preserves a running horizontal race and falls back after WebGL context loss', async ({ page }, info) => {
  test.setTimeout(90_000)
  await enter(page, 'runner-rooftop-delivery')
  const game = page.getByTestId('runner-game')
  const scene = page.getByTestId('runner-scene')
  const view = game.getByRole('group', { name: '赛道视图' })
  await expect(scene).toHaveAttribute('data-view', '3d', { timeout: 20_000 })
  await freeze(page)
  await page.getByTestId('runner-start').click()
  await toTick(page, 12)
  await page.keyboard.press('Space')
  await toTick(page, 15)
  await expect(game).toHaveAttribute('data-grounded', 'false')
  await scene.screenshot({ path: info.outputPath('horizontal-jump-3d.png') })
  await view.getByRole('button', { name: '2D' }).click()
  await expect(scene).toHaveAttribute('data-view', '2d')
  await expect(game).toHaveAttribute('data-tick', '15')
  await view.getByRole('button', { name: '3D' }).click()
  await expect(scene).toHaveAttribute('data-view', '3d')
  const lost = await page.getByTestId('runner-3d-canvas').evaluate((canvas: HTMLCanvasElement) => {
    const extension = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')
    extension?.loseContext()
    return Boolean(extension)
  })
  expect(lost).toBe(true)
  await expect(scene).toHaveAttribute('data-view', '2d')
  await expect(game.getByRole('status').filter({ hasText: '已切到 2D' })).toBeVisible()
  await toTick(page, 22)
  await expect(game).toHaveAttribute('data-status', 'running')
  await view.getByRole('button', { name: '2D' }).click()
  await page.getByRole('button', { name: '返回闯关路线', exact: true }).click()
  await page.locator('[data-route-step="runner-switchyard"] .challenge-route-step-open').click()
  await expect(page.getByRole('button', { name: '2D', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test.describe('portrait lane runner', () => {
  test.use({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })
  test('switches lanes with real swipes and buttons, exports its run and races the shadow across views', async ({ page, context }, info) => {
    test.setTimeout(120_000)
    await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
    await page.goto('/#challenge-zone')
    const catalog: Catalog = await (await page.request.get('/api/levels')).json()
    const vertical = catalog.levels.filter((level): level is RunnerLevel => level.kind === 'runner'
      && level.tracks.some(track => track.orientation === 'vertical'))
    const level = vertical.find(level => level.id === 'runner-switchyard')!
    const reference = runRunnerProgram(level.tracks[0], level.solutionCode)
    const browse = page.getByRole('region', { name: '自由选关', exact: true })
    await browse.getByRole('combobox', { name: '类型', exact: true }).selectOption('runner')
    await browse.getByRole('combobox', { name: '赛道玩法' }).selectOption('vertical')
    await expect(browse.locator('[data-challenge-level]')).toHaveCount(vertical.length)
    await browse.getByRole('button', { name: level.title.zh, exact: true }).tap()
    const game = page.getByTestId('runner-game')
    const scene = page.getByTestId('runner-scene')
    const view = game.getByRole('group', { name: '赛道视图' })
    await expect(game).toHaveAttribute('data-orientation', 'vertical')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    await freeze(page)
    await page.getByTestId('runner-start').tap()
    const touch = await context.newCDPSession(page)
    const swiped = new Set<string>()
    for (const input of runnerActions(reference.frames)) {
      await toTick(page, input.tick)
      if (!swiped.has(input.action)) {
        await scene.scrollIntoViewIfNeeded()
        const bounds = (await scene.boundingBox())!
        const x = Math.round(bounds.x + bounds.width / 2), y = Math.round(bounds.y + bounds.height / 2)
        const sign = input.action === 'left' ? -1 : 1
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] })
        for (const n of [10, 24, 43]) {
          await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + n * sign, y: y + 2, id: 1 }] })
        }
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        swiped.add(input.action)
      } else {
        await page.getByTestId('runner-' + input.action).tap()
      }
    }
    expect([...swiped].sort()).toEqual(['left', 'right'])
    await toTick(page, reference.state.tick)
    await expect(game).toHaveAttribute('data-status', 'finished')
    await expect(game).toHaveAttribute('data-hits', '0')
    await expect(game).toHaveAttribute('data-cells', String(reference.state.cells.length))
    await game.getByRole('button', { name: '保存步骤到代码' }).tap()
    const exported = await page.getByTestId('runner-code').inputValue()
    expect(runnerActions(runRunnerProgram(level.tracks[0], exported).frames)).toEqual(runnerActions(reference.frames))
    await page.getByTestId('runner-ghost').check()
    await page.getByTestId('runner-sensors').check()
    await view.getByRole('button', { name: '3D' }).tap()
    await expect(scene).toHaveAttribute('data-view', '3d', { timeout: 20_000 })
    await page.getByTestId('runner-start').tap()
    const firstChange = runnerActions(reference.frames)[0].tick
    await toTick(page, firstChange + 2)
    await expect(game).toHaveAttribute('data-changing', 'true')
    await expect(game).toHaveAttribute('data-ghost', 'true')
    await scene.screenshot({ path: info.outputPath('vertical-lanes-3d.png') })
    await view.getByRole('button', { name: '2D' }).tap()
    await expect(game).toHaveAttribute('data-tick', String(firstChange + 2))
    await scene.screenshot({ path: info.outputPath('vertical-lanes-2d.png') })
    await toTick(page, reference.state.tick)
    await expect(page.getByTestId('runner-ghost-result')).toContainText('同时冲线')
    await touch.detach()
  })
})

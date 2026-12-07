import { expect, test, type Page } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
test.setTimeout(90_000)

async function openWarehouse(page: Page, route: string, level: string, view: '2d' | '3d') {
  await page.addInitScript(view => localStorage.setItem('pixel-repair-lab:board-view', view), view)
  await page.clock.install()
  await page.goto('/#challenge-routes')
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await routes.locator(`[data-challenge-route="${route}"]`).click()
  await routes.locator(`[data-route-step="${level}"] .challenge-route-step-open`).click()
  const game = page.locator('.warehouse-challenge')
  await expect(game.getByTestId('warehouse-readout')).toContainText('步数 0', { timeout: 45_000 })
  return game
}

async function pauseBeforeWin(page: Page) {
  await page.clock.pauseAt(await page.evaluate(() => new Date(Date.now() + 1000).toISOString()))
}

test('Sprout jumps on the last delivery and can celebrate a second win after restarting', async ({ page }) => {
  const game = await openWarehouse(page, 'warehouse', 'challenge-sokoban-twin-service-bays', '2d')
  const jump = game.locator('.station-flat-board [data-robot-action="celebrate"] .sprout-figure')
  const move = (direction: string) => game.locator(`[data-push-direction="${direction}"]`).click({ force: true })
  await pauseBeforeWin(page)
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const direction of ['right', 'up', 'up']) await move(direction)
    await expect(game.getByTestId('warehouse-readout')).toContainText('1/2')
    await expect(game.locator('.tilemap [data-pixel-effect="lock"]')).toBeVisible()
    await expect(jump).toHaveCount(0)
    for (const direction of ['down', 'down', 'left', 'left', 'up']) await move(direction)
    const lastPush = game.locator('.station-flat-board .tile[data-x="2"][data-y="2"]')
    await lastPush.evaluate(tile => tile.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await expect(lastPush).toBeInViewport({ ratio: .9 })
    await page.keyboard.press('ArrowUp')
    await page.clock.runFor(250)
    await expect(game.getByTestId('warehouse-receipt')).toContainText('2 箱全部就位')
    await expect(page.getByRole('region', { name: '通关总结', exact: true })).toBeVisible()
    await expect(lastPush).toBeInViewport({ ratio: .9 })
    await expect(jump).toBeVisible()
    await expect(game.locator('.tilemap [data-pixel-effect="lock"]')).toBeVisible()
    await expect(jump).toHaveCSS('animation-name', 'sprout-victory-hop')
    if (attempt === 0) {
      const lift = await jump.evaluate(figure => {
        const animation = figure.getAnimations()[0]
        const timing = animation.effect!.getTiming()
        animation.pause()
        animation.currentTime = (timing.delay ?? 0) + Number(timing.duration) * .4
        return -new DOMMatrixReadOnly(getComputedStyle(figure).transform).m42 / (figure as HTMLElement).offsetHeight
      })
      expect(lift).toBeGreaterThan(.35)
      await game.getByRole('button', { name: '再推一次', exact: true }).click({ force: true })
      await expect(jump).toHaveCount(0)
      await expect(game.locator('.tilemap [data-pixel-effect]')).toHaveCount(0)
      await expect(game.getByTestId('warehouse-readout')).toContainText('步数 0')
    }
  }
  await page.clock.runFor(2000)
  await expect(jump).toHaveCount(0)
})

test('pressure and blocked moves mark the right cells and undo clears the feedback', async ({ page }) => {
  const game = await openWarehouse(page, 'warehouse-enhanced', 'challenge-enhanced-pressure-relay', '2d')
  await pauseBeforeWin(page)
  const move = (direction: string) => game.locator(`[data-push-direction="${direction}"]`).click({ force: true })
  for (const [direction, kind, x] of [['left', 'impact', 0], ['right', 'spark', 2]] as const) {
    await move(direction)
    const sprite = game.locator(`.tilemap [data-pixel-effect="${kind}"]`)
    await expect(sprite).toBeVisible()
    const tile = await game.locator(`.tile[data-x="${x}"][data-y="1"]`).boundingBox()
    const effect = await sprite.boundingBox()
    expect(Math.abs((effect!.x + effect!.width / 2) - (tile!.x + tile!.width / 2))).toBeLessThan(1)
    expect(Math.abs((effect!.y + effect!.height / 2) - (tile!.y + tile!.height / 2))).toBeLessThan(1)
  }
  await game.getByRole('button', { name: '撤销一步' }).click({ force: true })
  await expect(game.locator('.tilemap [data-pixel-effect]')).toHaveCount(0)
  await move('right')
  await expect(game.locator('.tilemap [data-pixel-effect="spark"]')).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(game.locator('.tilemap [data-pixel-effect]')).not.toBeVisible()
})

test('both enhanced workers hold a still victory pose for a program win with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const game = await openWarehouse(page, 'warehouse-enhanced', 'challenge-enhanced-pressure-relay', '2d')
  await game.getByRole('button', { name: '指令卡 / Python', exact: true }).click()
  await game.getByRole('tab', { name: 'Python', exact: true }).click()
  await game.getByRole('textbox', { name: '编写 Python' }).fill('move("right")\nmove("swap")\nmove("right")\nmove("right")')
  await game.getByTestId('grid-single-step').click()
  const board = game.locator('.station-flat-board')
  const pose = board.locator('[data-robot-action="celebrate"]')
  await expect(game.getByRole('button', { name: '查看结果', exact: true })).toBeEnabled()
  await expect(pose).toHaveCount(0)
  await pauseBeforeWin(page)
  await game.getByRole('button', { name: '查看结果', exact: true }).click({ force: true })
  await expect(game.getByTestId('warehouse-receipt')).toContainText('3 步 · 推箱 2 次')
  await expect(pose).toHaveCount(2)
  for (const worker of await pose.all()) {
    await expect(worker.locator('.robot-victory-sparks')).toBeVisible()
    await expect(worker.locator('.robot-victory-sparks')).toHaveCSS('animation-name', 'none')
    await expect(worker.locator('.sprout-figure')).toHaveCSS('animation-name', 'none')
    await expect(worker.locator('.sprout-figure')).not.toHaveCSS('transform', 'none')
  }
  await page.clock.runFor(2000)
  await expect(pose).toHaveCount(0)
})

test('the 3D enhanced board celebrates the live delivery once across view changes', async ({ page }) => {
  const game = await openWarehouse(page, 'warehouse-enhanced', 'challenge-enhanced-pressure-relay', '3d')
  const viewport = game.locator('.station-viewport')
  const canvas = game.getByTestId('station-3d-canvas')
  await expect(viewport).toHaveAttribute('data-ready', 'true', { timeout: 25000 })
  const right = game.locator('[data-push-direction="right"]')
  await right.click()
  await game.getByRole('button', { name: /换人/ }).click()
  await right.click()
  await expect(canvas).not.toHaveAttribute('data-robot-victory', /.+/)
  await canvas.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await expect(canvas).toBeInViewport({ ratio: .75 })
  await pauseBeforeWin(page)
  await page.keyboard.press('ArrowRight')
  await page.clock.runFor(450)
  await expect(game.getByTestId('warehouse-receipt')).toContainText('3 步 · 推箱 2 次')
  await expect(canvas).toHaveAttribute('data-robot-victory', 'jump')
  const delivery = viewport.locator('.station-stage [data-pixel-effect="lock"]')
  await expect(delivery).toBeVisible()
  const beforeRotation = await delivery.boundingBox()
  await viewport.getByRole('button', { name: '向右旋转', exact: true }).click({ force: true })
  expect((await delivery.boundingBox())!.x).not.toBeCloseTo(beforeRotation!.x, 0)
  await page.clock.runFor(1800)
  await expect(canvas).not.toHaveAttribute('data-robot-victory', /.+/)
  await viewport.getByRole('button', { name: '2D', exact: true }).click({ force: true })
  await expect(viewport).toHaveAttribute('data-view', '2d')
  await expect(viewport.locator('[data-robot-action="celebrate"]')).toHaveCount(0)
  await viewport.getByRole('button', { name: '3D', exact: true }).click({ force: true })
  await page.clock.runFor(100)
  await expect(viewport).toHaveAttribute('data-ready', 'true')
  await expect(canvas).not.toHaveAttribute('data-robot-victory', /.+/)
})

test.describe('warehouse celebration on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  test('the last direction-pad tap brings the offscreen workers back into view', async ({ page }) => {
    const game = await openWarehouse(page, 'warehouse-enhanced', 'challenge-enhanced-pressure-relay', '2d')
    const right = game.locator('[data-push-direction="right"]')
    await right.tap()
    await game.getByRole('button', { name: /换人/ }).tap()
    await right.tap()
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
    const player = game.locator('.station-flat-board [data-player="1"]')
    await expect(player).not.toBeInViewport()
    await expect(right).toBeInViewport()
    await pauseBeforeWin(page)
    await right.tap({ force: true })
    await page.clock.runFor(250)
    await expect(game.getByTestId('warehouse-receipt')).toBeVisible()
    for (const id of [1, 2]) {
      await expect(game.locator(`.station-flat-board [data-player="${id}"] [data-robot-action="celebrate"]`)).toBeInViewport({ ratio: .9 })
    }
  })
})

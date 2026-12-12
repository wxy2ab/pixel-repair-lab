import { expect, test, type Locator, type Page } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

async function openRoom(page: Page, room: 3 | 73, view: '2d' | '3d') {
  await page.addInitScript(view => localStorage.setItem('pixel-repair-lab:board-view', view), view)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#challenge-routes')
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await routes.locator('[data-challenge-route="warehouse-enhanced"]').click()
  await expect(routes.locator('[data-route-step]').first()).toBeVisible()
  const step = routes.locator(`[data-route-step="sokoban-online-${135543 + room}"] .challenge-route-step-open`)
  // Rooms are interleaved with workshop puzzles when sorted by difficulty.
  const range = routes.getByRole('combobox', { name: '关卡范围' })
  for (let i = 0, count = await range.locator('option').count(); i < count && !await step.count(); i++) {
    await range.selectOption(String(i))
  }
  await expect(step).toBeVisible()
  await step.click()
  const board = page.getByTestId('arena-map-workspace')
  await expect(board.getByTestId('warehouse-readout')).toContainText('步数 0', { timeout: 45_000 })
  return board
}

function tile(board: Locator, x: number, y: number) {
  return board.locator(`.tilemap .tile[data-x="${x}"][data-y="${y}"]`)
}

for (const view of ['2d', '3d'] as const) {
  test(`clicking distant floor walks around both crates in ${view}`, async ({ page }) => {
    test.slow()
    const board = await openRoom(page, 3, view)
    const grid = board.locator('.tilemap')
    await expect(grid).toHaveAttribute('aria-label', '机器人位于 4，1')
    if (view === '3d') {
      await board.getByRole('button', { name: '全屏地图', exact: true }).click()
      await expect(board.locator('.station-viewport')).toHaveAttribute('data-ready', 'true')
      const point = await board.getByTestId('minimap-surface').evaluate(node => {
        const pixel = new DOMPoint(1.5, 2.5).matrixTransform((node as SVGSVGElement).getScreenCTM()!)
        return { x: pixel.x, y: pixel.y }
      })
      await page.mouse.click(point.x, point.y)
      const canvas = board.getByTestId('station-3d-canvas')
      await expect(canvas).toHaveAttribute('data-camera-center', '1.00,2.00')
      await canvas.click()
    } else {
      await tile(board, 1, 2).click()
    }

    await expect(grid).toHaveAttribute('aria-label', '机器人位于 1，2')
    const readout = board.getByTestId('warehouse-readout')
    await expect(readout).toContainText('步数 6')
    await expect(readout).toContainText('推箱 0')
    await expect(tile(board, 2, 2)).toHaveAttribute('data-crate', 'loose')
    await expect(tile(board, 3, 2)).toHaveAttribute('data-crate', 'loose')
  })
}

test('a second floor click replaces the remaining walk', async ({ page }) => {
  test.slow()
  const board = await openRoom(page, 3, '2d')
  const destination = tile(board, 1, 2), replacement = tile(board, 4, 1)
  await destination.scrollIntoViewIfNeeded()
  const first = await destination.boundingBox(), back = await replacement.boundingBox()
  if (!first || !back) throw new Error('Both floor squares must be visible')
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  await page.mouse.click(first.x + first.width / 2, first.y + first.height / 2)
  const grid = board.locator('.tilemap')
  await expect(grid).toHaveAttribute('aria-label', '机器人位于 4，2')
  await page.mouse.click(back.x + back.width / 2, back.y + back.height / 2)
  await page.clock.runFor(2000)
  await expect(grid).toHaveAttribute('aria-label', '机器人位于 4，1')
  await expect(board.getByTestId('warehouse-readout')).toContainText('步数 2')
})

test.describe('enhanced warehouse touch controls', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  test('tapping a distant square walks the selected partner', async ({ page }) => {
    test.slow()
    const board = await openRoom(page, 73, '2d')
    await board.getByRole('button', { name: '移动角色', exact: true }).tap()
    await tile(board, 4, 4).tap()
    const readout = board.getByTestId('warehouse-readout')
    await expect(readout).toContainText('搭档机器人')
    await tile(board, 1, 3).tap()
    await expect(board.locator('.tilemap')).toHaveAttribute('aria-label', '机器人位于 1，3')
    await expect(tile(board, 4, 1).locator('[data-player="1"]')).toHaveCount(1)
    await expect(tile(board, 1, 3).locator('[data-player="2"]')).toHaveCount(1)
    await expect(readout).toContainText('步数 4')
    await expect(readout).toContainText('推箱 0')
  })
})

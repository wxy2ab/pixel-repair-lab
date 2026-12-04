import { expect, test, type Page } from '@playwright/test'
import { forceWarehouseSearchLimit } from './helpers/warehouseSearch'

const platformLoop = 'challenge-sokoban-platform-loop'
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

async function openWarehouse(page: Page, view: '2d' | '3d') {
  await page.addInitScript(view => localStorage.setItem('pixel-repair-lab:board-view', view), view)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#challenge-zone')
  await page.locator('[data-challenge-route="warehouse"]').click()
  await page.locator(`[data-route-step="${platformLoop}"] .challenge-route-step-open`).click()
  const board = page.getByTestId('arena-map-workspace')
  await expect(board.getByTestId('warehouse-readout')).toContainText('步数 0', { timeout: 30_000 })
  return board
}

test('a limited search can be expanded on the current board and is reset by a legal move', async ({ page }) => {
  test.slow()
  await forceWarehouseSearchLimit(page, ['hold', 'limit'])
  const board = await openWarehouse(page, '2d')
  const corner = board.locator('.tile[data-x="0"][data-y="0"]')
  for (let i = 0; i < 11; i++) await corner.click()
  const solve = board.getByRole('button', { name: '自动求解', exact: true })
  const expand = board.getByRole('button', { name: '扩大搜索范围', exact: true })
  await solve.click()
  await expand.click()
  await board.getByRole('button', { name: '停止求解', exact: true }).click()
  await expand.click()
  await expect(board.getByText(/扩大范围后仍未找到路线/)).toBeVisible()
  await expect(expand).toHaveCount(0)
  await expect(solve).toHaveCount(0)
  await expect(board.getByTestId('warehouse-readout')).toContainText('步数 0')

  await board.locator('[data-push-direction="up"]').click()
  await expect(board.getByTestId('warehouse-readout')).toContainText('步数 1')
  await solve.click()
  await expand.click()
  await expect(board.getByTestId('warehouse-receipt')).toContainText('6 步 · 推箱 2 次', { timeout: 15_000 })
})

test('eleven corner clicks unlock solving the current board, including after undo', async ({ page }) => {
  test.slow()
  const board = await openWarehouse(page, '2d')
  const corner = board.locator('.tile[data-x="0"][data-y="0"]')
  const solve = board.getByTestId('warehouse-auto-solve')
  const readout = board.getByTestId('warehouse-readout')

  // Two pushes into the left corner create a deadlock. The solver must respect it.
  const left = board.locator('[data-push-direction="left"]')
  await corner.click()
  await left.click()
  await left.click()
  await expect(readout).toContainText('推箱 2')
  for (let i = 0; i < 10; i++) await corner.click()
  await expect(solve).toBeHidden()
  await board.locator('.tile[data-x="1"][data-y="0"]').click()
  for (let i = 0; i < 10; i++) await corner.click()
  await expect(solve).toBeHidden()
  await corner.scrollIntoViewIfNeeded()
  const center = await corner.evaluate(node => {
    const rect = node.getBoundingClientRect()
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
  })
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + 36, center.y, { steps: 4 })
  await page.mouse.move(center.x, center.y, { steps: 4 })
  await page.mouse.up()
  for (let i = 0; i < 10; i++) await corner.click()
  await expect(solve).toBeHidden()
  await page.keyboard.press('Shift')
  for (let i = 0; i < 10; i++) await corner.click()
  await expect(solve).toBeHidden()
  await corner.click()
  await expect(solve).toBeVisible()
  await solve.click()
  await expect(board.getByText('当前局面无解，可以撤销或重新开始。')).toBeVisible()
  await expect(readout).toContainText('步数 2')

  await board.getByRole('button', { name: '撤销一步' }).click()
  await expect(readout).toContainText('步数 1')
  await solve.click()
  await expect(readout).not.toContainText('步数 1')
  await board.getByRole('button', { name: '停止求解', exact: true }).click()
  const stopped = await readout.innerText()
  // Allow two 220 ms walk ticks to pass before checking that the route stayed stopped.
  await page.waitForTimeout(500)
  expect(await readout.innerText()).toBe(stopped)
  await solve.click()
  const receipt = board.getByTestId('warehouse-receipt')
  await expect(receipt).toContainText('8 步 · 推箱 4 次', { timeout: 15_000 })
  await receipt.getByRole('button', { name: '下一关', exact: true }).click()
  await expect(readout).toContainText('步数 0')
  await expect(solve).toBeHidden()
})

test.describe('touch and mouse share one unlock count', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  test('changing controls or entering fullscreen interrupts the streak, while alternating taps and clicks does not', async ({ page }) => {
    test.slow()
    const board = await openWarehouse(page, '2d')
    const corner = board.locator('.tile[data-x="0"][data-y="0"]')
    const solve = board.getByTestId('warehouse-auto-solve')
    for (let i = 0; i < 5; i++) await corner.tap()
    await board.getByRole('button', { name: '移动芽芽', exact: true }).tap()
    for (let i = 0; i < 10; i++) await corner.tap()
    await expect(solve).toBeHidden()
    await board.getByRole('button', { name: '全屏地图', exact: true }).tap()
    for (let i = 0; i < 5; i++) {
      await corner.click()
      await corner.tap()
    }
    await expect(solve).toBeHidden()
    await corner.tap()
    await expect(solve).toBeVisible()
    await expect(board.getByTestId('warehouse-readout')).toContainText('步数 0')
  })
})

test.describe('3D warehouse corner', () => {
  test('clicking the physical wall in fullscreen also unlocks the solver', async ({ page }) => {
    test.slow()
    const board = await openWarehouse(page, '3d')
    await board.getByRole('button', { name: '全屏地图', exact: true }).click()
    await expect(board.locator('.station-viewport')).toHaveAttribute('data-ready', 'true')
    const canvas = board.getByTestId('station-3d-canvas')
    const corner = await board.getByTestId('minimap-surface').evaluate(node => {
      const matrix = (node as SVGSVGElement).getScreenCTM()!
      const point = new DOMPoint(.5, .5).matrixTransform(matrix)
      return { x: point.x, y: point.y }
    })
    await page.mouse.click(corner.x, corner.y)
    await expect(canvas).toHaveAttribute('data-camera-center', '0.00,0.00')
    const solve = board.getByTestId('warehouse-auto-solve')
    for (let i = 0; i < 10; i++) await canvas.click()
    await expect(solve).toBeHidden()
    await canvas.click()
    await expect(solve).toBeVisible()
    await expect(board.getByTestId('warehouse-readout')).toContainText('步数 0')
    await board.getByRole('button', { name: '指令卡 / Python', exact: true }).click()
    await solve.click()
    await expect(board.getByTestId('warehouse-receipt')).toContainText('6 步 · 推箱 2 次', { timeout: 15_000 })
  })
})

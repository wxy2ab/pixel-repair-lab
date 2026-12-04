import { expect, test, type Locator, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { checkGameReference } from '../src/server/challengeReference'
import type { GridLevel } from '../src/shared/types'
import { forceWarehouseSearchLimit } from './helpers/warehouseSearch'

test.use({ hasTouch: true })
test.setTimeout(100_000)

async function openEditor(page: Page) {
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/')
  await page.getByRole('button', { name: '关卡预览', exact: true }).click()
  await page.getByRole('button', { name: '创作关卡', exact: true }).click()
  await page.getByRole('button', { name: '手绘地图', exact: true }).click()
  const editor = page.getByTestId('manual-warehouse-editor')
  await expect(editor).toBeVisible()
  return editor
}

function cell(editor: Locator, x: number, y: number) {
  return editor.locator(`[data-x="${x}"][data-y="${y}"]`)
}

async function center(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Expected a visible editor square')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

function enabledOutputs(page: Page) {
  return page.getByRole('button', { name: /^(保存作品|保留并保存|导出 JSON|一键试玩)$/ }).and(page.locator(':enabled'))
}

test('an editor search can be expanded once, cancelled, and started afresh after a map edit', async ({ page }) => {
  await forceWarehouseSearchLimit(page, ['hold', 'limit'])
  const editor = await openEditor(page)
  const verify = editor.getByRole('button', { name: '自动求解并验关', exact: true })
  const expand = editor.getByRole('button', { name: '扩大搜索范围', exact: true })
  await verify.click()
  await expand.click()
  await editor.getByRole('button', { name: '取消求解', exact: true }).click()
  await expand.click()
  await expect(editor.getByTestId('warehouse-editor-status')).toHaveAttribute('data-result', 'expanded-limit')
  await expect(expand).toHaveCount(0)
  await expect(verify).toBeDisabled()
  await expect(enabledOutputs(page)).toHaveCount(0)

  await editor.locator('[data-tool="wall"]').click()
  await cell(editor, 1, 1).click()
  await verify.click()
  await expand.click()
  await expect(editor.getByTestId('warehouse-editor-status')).toHaveAttribute('data-result', 'solved', { timeout: 30_000 })
  await expect(page.getByRole('button', { name: '导出 JSON', exact: true })).toBeEnabled()
})

test('draw a warehouse, solve and play it, then export and reload the saved proof', async ({ page }) => {
  const editor = await openEditor(page)
  await editor.getByTestId('warehouse-clear').click()
  await expect(editor.getByTestId('warehouse-verify')).toBeDisabled()
  for (const [tool, x] of [['start', 1], ['box', 2], ['target', 4]] as const) {
    await editor.locator(`[data-tool="${tool}"]`).click()
    await cell(editor, x, 3).click()
  }
  await editor.locator('[data-tool="wall"]').click()
  await cell(editor, 2, 1).scrollIntoViewIfNeeded()
  const from = await center(cell(editor, 2, 1)), to = await center(cell(editor, 4, 1))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 10 })
  await page.mouse.up()
  for (const x of [2, 3, 4]) await expect(cell(editor, x, 1)).toHaveAttribute('data-tile', '#')

  const checked = page.waitForResponse(r => r.url().endsWith('/api/ai/levels/validate'))
  await editor.getByTestId('warehouse-verify').click()
  expect((await checked).ok()).toBe(true)
  await expect(editor.getByTestId('warehouse-editor-status')).toContainText('找到解法')
  await page.getByLabel('作品名称').fill('门廊运箱')
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 JSON', exact: true }).click()
  const level: GridLevel = JSON.parse(await readFile((await (await downloaded).path())!, 'utf8'))
  expect(level.title.zh).toBe('门廊运箱')
  expect(level.tiles[1].slice(2, 5)).toBe('###')
  expect(level.start).toEqual({ x: 1, y: 3 })
  expect(level.warehouse).toEqual({ boxes: [{ x: 2, y: 3 }], targets: [{ x: 4, y: 3 }] })
  expect(level.solutionCards.length).toBeGreaterThan(0)
  expect(checkGameReference(level, { path: '' }, [])).toEqual([])
  await page.getByRole('button', { name: /^(保存作品|保留并保存)$/ }).click()
  await expect(page.getByRole('button', { name: '已保存', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: '一键试玩', exact: true }).click()
  for (let push = 0; push < 2; push++) await page.locator('[data-push-direction="right"]').click()
  await expect(page.getByText('试玩成功', { exact: true })).toBeVisible()

  await page.reload()
  await page.getByRole('button', { name: '关卡预览', exact: true }).click()
  await page.getByRole('button', { name: '我的作品', exact: true }).click()
  const row = page.locator('.creator-shelf li').filter({ hasText: '门廊运箱' })
  await row.getByRole('button', { name: '打开作品' }).click()
  await expect(page.getByLabel('作品名称')).toHaveValue('门廊运箱')
  await page.getByRole('button', { name: '编辑这张地图', exact: true }).click()
  await expect(cell(editor, 2, 3)).toHaveAttribute('data-tile', '$')
  await expect(cell(editor, 3, 1)).toHaveAttribute('data-tile', '#')
  await editor.locator('[data-tool="start"]').click()
  await cell(editor, 1, 2).click()
  await expect(enabledOutputs(page)).toHaveCount(0)
  const rechecked = page.waitForResponse(r => r.url().endsWith('/api/ai/levels/validate'))
  await editor.getByTestId('warehouse-verify').click()
  const revised = await (await rechecked).json()
  expect(revised.level.id).toBe(level.id)
  expect(revised.level.start).toEqual({ x: 1, y: 2 })
  await page.getByRole('button', { name: /^(保存作品|保留并保存)$/ }).click()
  await expect(page.getByRole('button', { name: '已保存', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: '我的作品', exact: true }).click()
  await expect(page.locator('.creator-shelf li')).toHaveCount(1)
})

test('a touch edit locks away the old solution, protects the border and blocks a corner deadlock', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const editor = await openEditor(page)
  const verify = editor.getByTestId('warehouse-verify')
  const status = editor.getByTestId('warehouse-editor-status')
  const bounds = await editor.boundingBox()
  expect(bounds).toBeTruthy()
  expect(bounds!.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390)
  await editor.locator('[data-tool="floor"]').tap()
  const border = cell(editor, 0, 1)
  await border.scrollIntoViewIfNeeded()
  const point = await center(border)
  await page.touchscreen.tap(point.x, point.y)
  await expect(border).toHaveAttribute('data-tile', '#')
  await verify.tap()
  await expect(status).toContainText('找到解法', { timeout: 30_000 })
  await expect(page.getByRole('button', { name: '导出 JSON', exact: true })).toBeEnabled()

  await editor.locator('[data-tool="erase"]').tap()
  await cell(editor, 3, 2).tap()
  await expect(verify).toBeDisabled()
  await expect(enabledOutputs(page)).toHaveCount(0)
  await editor.locator('[data-tool="box"]').tap()
  await cell(editor, 1, 1).tap()
  await expect(cell(editor, 1, 1)).toHaveAttribute('data-tile', '$')
  await verify.tap()
  await expect(status).toContainText('没有解')
  await expect(enabledOutputs(page)).toHaveCount(0)
  await page.getByRole('button', { name: '我的作品', exact: true }).tap()
  await expect(page.locator('.creator-shelf li')).toHaveCount(0)
})

test('an earlier playcheck cannot make the edited drawing savable', async ({ page }) => {
  const editor = await openEditor(page)
  let ready = false
  let release!: () => void
  const held = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/ai/levels/validate', async route => {
    const response = await route.fetch()
    ready = response.ok()
    await held
    // Editing may already have aborted the original HTTP request.
    await route.fulfill({ response }).catch(() => {})
  })
  try {
    await editor.getByTestId('warehouse-verify').click()
    await expect.poll(() => ready, { timeout: 35_000 }).toBe(true)
    await editor.locator('[data-tool="erase"]').click()
    await cell(editor, 3, 2).click()
  } finally {
    release()
    await page.unrouteAll({ behavior: 'wait' })
  }
  await expect(cell(editor, 3, 2)).toHaveAttribute('data-tile', ' ')
  await expect(editor.getByTestId('warehouse-verify')).toBeDisabled()
  await expect(enabledOutputs(page)).toHaveCount(0)
})

test('a one-wall change in a new hand-drawn work keeps the author’s similarity choice', async ({ page }) => {
  let editor = await openEditor(page)
  await editor.getByTestId('warehouse-verify').click()
  await page.getByLabel('作品名称').fill('原稿仓')
  await page.getByRole('button', { name: '保存作品', exact: true }).click()
  await expect(page.getByRole('button', { name: '已保存', exact: true })).toBeDisabled()

  editor = await openEditor(page)
  await editor.locator('[data-tool="wall"]').click()
  await cell(editor, 1, 1).click()
  await editor.getByTestId('warehouse-verify').click()
  const comparison = page.getByTestId('warehouse-comparison')
  await expect(comparison).toContainText('原稿仓', { timeout: 25_000 })
  await expect(comparison.locator('[data-board="draft"] [data-changed="true"]')).toHaveCount(1)
  await page.getByRole('button', { name: '暂不保存', exact: true }).click()
  await expect(comparison).toBeHidden()
  await page.getByRole('button', { name: '查看相似地图', exact: true }).click()
  await page.getByRole('button', { name: '保留并保存', exact: true }).click()
  await expect(page.getByRole('button', { name: '已保存', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: '我的作品', exact: true }).click()
  await expect(page.locator('.creator-shelf li')).toHaveCount(2)
})

test('touch authors can paint colors, playcheck the pairs, export and deliver both marked crates', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const editor = await openEditor(page)
  await editor.getByRole('button', { name: '载入红蓝配对示例' }).tap()
  await editor.locator('[data-tool="box"]').tap()
  await editor.locator('[data-paint="blue"]').tap()
  await cell(editor, 2, 3).tap()
  await expect(editor.getByTestId('warehouse-editor-status')).toContainText('每种颜色')
  await expect(editor.getByTestId('warehouse-verify')).toBeDisabled()
  await editor.locator('[data-paint="red"]').tap()
  await cell(editor, 2, 3).tap()
  await editor.getByTestId('warehouse-verify').tap()
  await expect(editor.getByTestId('warehouse-editor-status')).toContainText('找到解法', { timeout: 30_000 })
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 JSON', exact: true }).tap()
  const level: GridLevel = JSON.parse(await readFile((await (await downloaded).path())!, 'utf8'))
  expect(level.warehouse!.boxes.map(box => box.color)).toEqual(['red', 'blue'])
  expect(level.warehouse!.targets.map(pad => pad.color)).toEqual(['red', 'blue'])
  await page.getByRole('button', { name: '一键试玩', exact: true }).tap()
  for (const move of ['left', 'up', 'down', 'right', 'right', 'up']) {
    await page.locator('[data-push-direction="' + move + '"]').tap()
  }
  await expect(page.getByText('试玩成功', { exact: true })).toBeVisible()
})

test('a touch-drawn blocker can be pushed off a bay after exporting and importing the puzzle', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const editor = await openEditor(page)
  await editor.locator('[data-tool="floor"]').tap()
  await cell(editor, 4, 3).tap()
  await editor.getByRole('button', { name: '灰色障碍箱', exact: true }).tap()
  const bay = cell(editor, 4, 2)
  await bay.tap()
  await expect(bay).toHaveAttribute('data-tile', '!')
  await expect(bay.locator('svg[data-blocker]')).toBeVisible()
  await editor.getByTestId('warehouse-undo').tap()
  await expect(bay).toHaveAttribute('data-tile', '.')
  await bay.tap()
  await expect(editor).toContainText('1 货箱 · 1 货位 · 1 障碍箱')
  await editor.getByTestId('warehouse-verify').tap()
  await expect(editor.getByTestId('warehouse-editor-status')).toHaveAttribute('data-result', 'solved', { timeout: 30_000 })
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出 JSON', exact: true }).tap()
  const contents = await readFile((await (await downloaded).path())!)
  const level: GridLevel = JSON.parse(contents.toString('utf8'))
  expect(level.warehouse).toEqual({ boxes: [{ x: 3, y: 2 }, { x: 4, y: 2, type: 'blocker' }], targets: [{ x: 4, y: 2 }] })
  expect(checkGameReference(level, { path: '' }, [])).toEqual([])

  await page.getByRole('button', { name: '导入 JSON', exact: true }).tap()
  await page.getByLabel('关卡 JSON 文件').setInputFiles({ name: 'gray-warehouse.json', mimeType: 'application/json', buffer: contents })
  await expect(page.getByText('配置校验通过', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: '一键试玩', exact: true }).tap()
  await expect(page.locator('.station-flat-board [data-box-type="blocker"]')).toHaveAttribute('data-crate', 'loose')
  await expect(page.getByTestId('warehouse-readout')).toContainText('0/1')
  for (const direction of ['up', 'right', 'right', 'down', 'up', 'left', 'left', 'down', 'right']) {
    await page.locator(`[data-push-direction="${direction}"]`).tap()
  }
  await expect(page.getByText('试玩成功', { exact: true })).toBeVisible()
})

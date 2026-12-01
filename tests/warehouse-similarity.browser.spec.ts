import { expect, test, type Page } from '@playwright/test'
import firstCrate from '../levels/2161-sokoban-first-nut-crate.json' with { type: 'json' }

test.use({ hasTouch: true })

test.beforeEach(async ({ page }) => {
  test.setTimeout(100_000)
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/')
  await page.getByRole('button', { name: '关卡预览', exact: true }).click()
  await page.getByRole('button', { name: '创作关卡', exact: true }).click()
})

async function generate(page: Page) {
  const verified = page.waitForResponse(response => response.url().endsWith('/api/ai/levels/validate'))
  await page.getByRole('button', { name: '生成并验关' }).click()
  const response = await verified
  expect(response.ok(), await response.text()).toBe(true)
  await expect(page.getByLabel('作品名称')).toHaveValue((await response.json()).level.title.zh, { timeout: 20_000 })
}

test('compare a wall edit from the real starter template, defer saving, then keep and reopen it', async ({ page }) => {
  await page.getByLabel('地图改动').selectOption('wall')
  await generate(page)
  const comparison = page.getByTestId('warehouse-comparison')
  await expect(comparison).toContainText('第一箱螺母')
  const original = comparison.locator('[data-board="original"] [data-changed="true"]')
  const draft = comparison.locator('[data-board="draft"] [data-changed="true"]')
  await expect(original).toHaveCount(1)
  await expect(draft).toHaveCount(1)
  await expect(original).toHaveAttribute('data-tile', '#')
  await expect(draft).toHaveAttribute('data-tile', ' ')
  for (const axis of ['data-x', 'data-y']) {
    await expect(draft).toHaveAttribute(axis, (await original.getAttribute(axis))!)
  }

  await page.getByRole('button', { name: '暂不保存', exact: true }).click()
  await expect(comparison).toBeHidden()
  await page.getByLabel('作品名称').fill('窗边的小仓库')
  await page.getByRole('button', { name: '我的作品', exact: true }).click()
  await expect(page.getByText('还没有保存的作品。', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: '创作关卡', exact: true }).click()
  await expect(page.getByLabel('作品名称')).toHaveValue('窗边的小仓库')
  await page.getByRole('button', { name: '查看相似地图', exact: true }).click()
  await expect(comparison).toBeVisible()
  await page.getByRole('button', { name: '保留并保存', exact: true }).click()
  await expect(page.getByRole('button', { name: '已保存', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: '我的作品', exact: true }).click()
  await expect(page.locator('.creator-shelf li')).toHaveCount(1)
  await page.getByRole('button', { name: '打开作品' }).click()
  await expect(page.getByLabel('作品名称')).toHaveValue('窗边的小仓库')

  await generate(page)
  await expect(page.getByRole('status').filter({ hasText: '与我的作品《窗边的小仓库》相同' })).toBeVisible()
  await expect(comparison).toHaveCount(0)
  await page.getByRole('button', { name: '重新检查并保存' }).click()
  await page.getByRole('button', { name: '我的作品', exact: true }).click()
  await expect(page.locator('.creator-shelf li')).toHaveCount(1)
})

test('an original warehouse saves normally, then the closest of two shelf layouts wins the comparison', async ({ page }) => {
  const comparison = page.getByTestId('warehouse-comparison')
  let boxX = 3
  // A long, open loading hall makes these layouts distinct from the built-in single-crate maps.
  // Send each edit to the real playcheck endpoint using the ID allocated by the creator.
  await page.route('**/api/ai/levels/validate', route => {
    const level = {
      ...firstCrate, id: route.request().postDataJSON().level.id, title: { zh: '风道仓' + boxX, en: 'Loading hall ' + boxX },
      tiles: ['#############', '#...........#', '#...........#', '#...........#', '#############'],
      start: { x: 2, y: 1 }, warehouse: { boxes: [{ x: boxX, y: 1 }], targets: [{ x: 6, y: 1 }] },
      solutionCards: Array.from({ length: 3 }, () => ({ cardId: 'right' })),
    }
    return route.continue({ postData: JSON.stringify({ level }) })
  })
  await generate(page)
  await expect(comparison).toHaveCount(0)
  await page.getByRole('button', { name: '保存作品', exact: true }).click()
  await expect(page.getByRole('button', { name: '已保存', exact: true })).toBeDisabled()

  boxX = 4
  await generate(page)
  await expect(comparison).toContainText('风道仓3')
  await page.getByRole('button', { name: '保留并保存', exact: true }).click()
  await expect(page.getByRole('button', { name: '已保存', exact: true })).toBeDisabled()

  boxX = 5
  await generate(page)
  await expect(comparison).toContainText('风道仓4')
  await expect(comparison.locator('[data-board="original"] [data-changed="true"]')).toHaveCount(2)
  await expect(comparison.locator('[data-board="draft"] [data-changed="true"]')).toHaveCount(2)
  await page.getByRole('button', { name: '暂不保存', exact: true }).click()
  await page.getByRole('button', { name: '我的作品', exact: true }).click()
  const works = page.locator('.creator-shelf li')
  await expect(works).toHaveCount(2)
  await expect(works.filter({ hasText: '风道仓3' })).toBeVisible()
  await expect(works.filter({ hasText: '风道仓4' })).toBeVisible()
})

test('a mobile JSON import shows aligned maps side by side in English and still plays to victory', async ({ page }) => {
  await page.getByRole('button', { name: '导入 JSON', exact: true }).click()
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  const level = { ...firstCrate, id: 'work-window-demo', tiles: ['##.##', '#...#', '#####'] }
  await page.locator('input[type=file]').setInputFiles({ name: 'window.json',
    mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(level)) })
  const comparison = page.getByTestId('warehouse-comparison')
  await expect(comparison).toContainText('The First Nut Crate')
  const original = await comparison.locator('[data-board="original"]').boundingBox()
  const draft = await comparison.locator('[data-board="draft"]').boundingBox()
  expect(original).toBeTruthy()
  expect(draft).toBeTruthy()
  expect(draft!.x).toBeGreaterThanOrEqual(original!.x + original!.width - 1)
  expect(draft!.x + draft!.width).toBeLessThanOrEqual(390)
  expect(draft!.y).toBeLessThan(original!.y + original!.height)
  await page.getByRole('button', { name: 'Playtest level' }).tap()
  await page.locator('[data-push-direction="right"]').tap()
  await expect(page.getByText('Playtest complete', { exact: true })).toBeVisible()
})

test('keeping a reviewed map rechecks the shelf when another tab has just saved the same layout', async ({ page, context }) => {
  const second = await context.newPage()
  await second.goto('/')
  await second.getByRole('button', { name: '关卡预览', exact: true }).click()
  await second.getByRole('button', { name: '创作关卡', exact: true }).click()
  for (const tab of [page, second]) {
    await tab.getByLabel('地图改动').selectOption('wall')
    await generate(tab)
    await expect(tab.getByTestId('warehouse-comparison')).toContainText('第一箱螺母')
  }
  await page.getByLabel('作品名称').fill('先保存的小仓库')
  await page.getByRole('button', { name: '保留并保存', exact: true }).click()
  await expect(page.getByRole('button', { name: '已保存', exact: true })).toBeDisabled()
  await second.getByRole('button', { name: '保留并保存', exact: true }).click()
  await expect(second.getByRole('status').filter({ hasText: '与我的作品《先保存的小仓库》相同' })).toBeVisible()
  await expect(second.getByTestId('warehouse-comparison')).toHaveCount(0)
  await second.getByRole('button', { name: '我的作品', exact: true }).click()
  await expect(second.locator('.creator-shelf li')).toHaveCount(1)
  await expect(second.locator('.creator-shelf li')).toContainText('先保存的小仓库')
})

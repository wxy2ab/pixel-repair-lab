import { test, expect } from '@playwright/test'

test('all Factory I rooms and the original enhanced puzzle are reachable across both pages', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/#challenge-browse')
  const group = page.locator('section[aria-labelledby="challenge-type-warehouse-enhanced"]')
  await page.getByRole('combobox', { name: '类型', exact: true }).selectOption('warehouse-enhanced')
  const range = group.getByRole('combobox', { name: '关卡范围' })
  const cards = group.locator('[data-challenge-level]')
  const listIds = () => cards.evaluateAll(els => els.map(el => el.getAttribute('data-challenge-level')!))
  await expect(range.locator('option')).toHaveCount(2)
  await expect(cards).toHaveCount(50)
  const firstPage = await listIds()
  await range.selectOption('1')
  await expect(cards).toHaveCount(31)
  const lastPage = await listIds()
  const allIds = [...firstPage, ...lastPage]
  const expected = ['challenge-enhanced-pressure-relay', ...Array.from({ length: 80 }, (_, index) => 'sokoban-online-' + (135544 + index))]
  expect([...allIds].sort()).toEqual(expected.sort())
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await routes.locator('[data-challenge-route="warehouse-enhanced"]').click()
  const steps = routes.locator('[data-route-step]')
  const stepIds = () => steps.evaluateAll(els => els.map(el => el.getAttribute('data-route-step')!))
  await expect.poll(stepIds).toEqual(firstPage)
  await routes.getByRole('combobox', { name: '关卡范围' }).selectOption('1')
  await expect.poll(stepIds).toEqual(lastPage)
  await routes.locator('[data-route-step="sokoban-online-135623"] .challenge-route-step-open').click()
  await expect(page.locator('.enh-game')).toBeVisible()
  const side = page.getByRole('complementary', { name: '学习进度与任务列表' })
  await expect(side.getByRole('combobox', { name: '增强型推箱子 · 关卡范围' })).toHaveValue('1')
  await expect(side.locator('[aria-current="step"]')).toContainText('房间 1-80')

  await page.evaluate(ids => localStorage.setItem('pixel-repair-lab:completed', JSON.stringify(ids)), firstPage.slice(0, -1))
  await page.goto('/#challenge-routes')
  await page.reload()
  await routes.locator('[data-challenge-route="warehouse-enhanced"]').click()
  await routes.locator('[data-route-skip="' + firstPage[49] + '"]').click()
  await expect(routes.getByRole('combobox', { name: '关卡范围' })).toHaveValue('1')
  await expect(routes.locator('[data-route-step="' + lastPage[0] + '"]')).toHaveAttribute('data-route-status', 'next')
})

test('an imported two-player puzzle survives reload and can be solved after a switch and undo', async ({ page }) => {
  test.setTimeout(100000)
  const id = 'sokoban-online-700001'
  await page.goto('/#challenge-browse')
  await page.getByRole('combobox', { name: '类型', exact: true }).selectOption('warehouse-enhanced')
  const section = page.locator('section[aria-labelledby="challenge-type-warehouse-enhanced"]')
  await section.getByText('导入 Sokoban Online 关卡', { exact: true }).click()
  await section.locator('textarea').fill(JSON.stringify({ data: { puzzleid: 700001, name: 'Shift test', design: [
    '##__##__##__##__##__##__', '##____@1bH__##__##__##__', '##__##__##__##__##__##__',
    '##____@2__$HdH__.H__##__', '##__##__##__##__##__##__',
  ].join('\n') } }))
  await section.getByRole('button', { name: '导入粘贴的布局' }).click()
  await expect(section.getByRole('status')).toContainText('已导入 1 关')
  await page.reload()
  await page.getByRole('combobox', { name: '类型', exact: true }).selectOption('warehouse-enhanced')
  const available = section.getByRole('combobox', { name: '关卡范围' })
  await expect(available).toBeVisible()
  const imported = section.locator('[data-challenge-level="' + id + '"]')
  for (let i = 0; i < await available.locator('option').count(); i++) {
    await available.selectOption(String(i))
    if (await imported.count()) break
  }
  await imported.click()
  const game = page.locator('.enh-game')
  await game.getByRole('button', { name: '→', exact: true }).click()
  await expect(game.locator('[data-terrain=open]')).toHaveCount(1)
  await game.getByRole('button', { name: /换人/ }).click()
  await expect(game.locator('.enh-game__stats')).toContainText('当前角色 2')
  await game.getByRole('button', { name: '撤销一步' }).click()
  await expect(game.locator('.enh-game__stats')).toContainText('当前角色 1')
  await game.getByRole('button', { name: '自动求解' }).click()
  await expect.poll(() => page.evaluate(id => localStorage.getItem('pixel-repair-lab:completed')?.includes(id), id)).toBeTruthy()
})

import { test, expect } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

test('the enhanced catalog and route expose every Factory I room and workshop puzzle', async ({ page }) => {
  test.setTimeout(90_000)
  await page.goto('/#challenge-browse')
  const group = page.locator('section[aria-labelledby="challenge-type-warehouse-enhanced"]')
  await page.getByRole('combobox', { name: '类型', exact: true }).selectOption('warehouse-enhanced')
  const range = group.getByRole('combobox', { name: '关卡范围' })
  const cards = group.locator('[data-challenge-level]')
  const listIds = () => cards.evaluateAll(els => els.map(el => el.getAttribute('data-challenge-level')!))
  const expected = ['challenge-enhanced-pressure-relay',
    ...Array.from({ length: 80 }, (_, index) => 'sokoban-online-' + (135544 + index)),
    ...['switchyard', 'gatehouse', 'fieldworks', 'transfer-quay'].flatMap(series =>
      Array.from({ length: 75 }, (_, index) => 'challenge-' + series + '-' + String(index + 1).padStart(2, '0'))),
  ]
  const pages: string[][] = []
  const pageCount = Math.ceil(expected.length / 50)
  await expect(range.locator('option')).toHaveCount(pageCount)
  for (let index = 0; index < pageCount; index++) {
    await range.selectOption(String(index))
    await expect(cards).toHaveCount(Math.min(50, expected.length - index * 50))
    pages.push(await listIds())
  }
  expect(pages.flat().sort()).toEqual(expected.sort())
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await routes.locator('[data-challenge-route="warehouse-enhanced"]').click()
  const steps = routes.locator('[data-route-step]')
  const stepIds = () => steps.evaluateAll(els => els.map(el => el.getAttribute('data-route-step')!))
  const routeRange = routes.getByRole('combobox', { name: '关卡范围' })
  for (const [index, ids] of pages.entries()) {
    await routeRange.selectOption(String(index))
    await expect.poll(stepIds).toEqual(ids)
  }
  const factoryPage = String(pages.findIndex(ids => ids.includes('sokoban-online-135623')))
  await routeRange.selectOption(factoryPage)
  await routes.locator('[data-route-step="sokoban-online-135623"] .challenge-route-step-open').click()
  await expect(page.locator('.enh-game')).toBeVisible()
  const side = page.getByRole('complementary', { name: '学习进度与任务列表' })
  await expect(side.getByRole('combobox', { name: '增强型推箱子 · 关卡范围' })).toHaveValue(factoryPage)
  await expect(side.locator('[aria-current="step"]')).toContainText('房间 1-80')

  const [firstPage, secondPage] = pages
  await page.evaluate(ids => localStorage.setItem('pixel-repair-lab:completed', JSON.stringify(ids)), firstPage.slice(0, -1))
  await page.goto('/#challenge-routes')
  await page.reload()
  await routes.locator('[data-challenge-route="warehouse-enhanced"]').click()
  await routes.locator('[data-route-skip="' + firstPage[49] + '"]').click()
  await expect(routes.getByRole('combobox', { name: '关卡范围' })).toHaveValue('1')
  await expect(routes.locator('[data-route-step="' + secondPage[0] + '"]')).toHaveAttribute('data-route-status', 'next')
})

test('an imported two-player puzzle survives reload and can be solved after a switch and undo', async ({ page }) => {
  test.setTimeout(100000)
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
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
  const readout = game.getByTestId('warehouse-readout')
  const solve = game.getByTestId('warehouse-auto-solve')
  const cell = (x: number, y: number) => game.locator(`.station-flat-board .tile[data-x="${x}"][data-y="${y}"]`)
  await expect(solve).toHaveCount(0)
  await expect(cell(0, 0)).toHaveClass(/tile--wall/)
  await expect(cell(2, 3)).toHaveAttribute('data-crate', 'loose')
  await expect(game.locator('.station-flat-board .cargo-overlay .cargo-glyph')).toBeVisible()
  await expect(cell(4, 3).locator('.loading-pad')).toBeVisible()
  await game.locator('[data-push-direction="right"]').click()
  await expect(cell(3, 3)).toHaveAttribute('title', /开启/)
  await cell(1, 3).click()
  await expect(readout).toContainText('搭档机器人')
  await game.getByRole('button', { name: '撤销一步' }).click()
  await expect(readout).toContainText('芽芽')
  for (let i = 0; i < 10; i++) await cell(0, 0).click()
  await expect(solve).toHaveCount(0)
  await cell(1, 0).click()
  for (let i = 0; i < 10; i++) await cell(0, 0).click()
  await expect(solve).toHaveCount(0)
  await cell(0, 0).click()
  await solve.click()
  await expect.poll(() => page.evaluate(id => localStorage.getItem('pixel-repair-lab:completed')?.includes(id), id)).toBeTruthy()
})

test('the 3D enhanced board unlocks at its physical corner and keeps the unlock in program mode', async ({ page }) => {
  test.setTimeout(100000)
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '3d'))
  await page.goto('/#challenge-routes')
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await routes.locator('[data-challenge-route="warehouse-enhanced"]').click()
  await routes.locator('[data-route-step="challenge-enhanced-pressure-relay"] .challenge-route-step-open').click()
  const game = page.locator('.enh-game')
  await game.getByRole('button', { name: '全屏地图', exact: true }).click()
  const viewport = game.locator('.station-viewport')
  await expect(viewport).toHaveAttribute('data-view', '3d')
  await expect(viewport).toHaveAttribute('data-ready', 'true', { timeout: 25000 })
  const corner = await game.getByTestId('minimap-surface').evaluate(node => {
    const p = new DOMPoint(.5, .5).matrixTransform((node as SVGSVGElement).getScreenCTM()!)
    return { x: p.x, y: p.y }
  })
  await page.mouse.click(corner.x, corner.y)
  const canvas = game.getByTestId('station-3d-canvas')
  await expect(canvas).toHaveAttribute('data-camera-center', '0.00,0.00')
  const solve = game.getByTestId('warehouse-auto-solve')
  for (let i = 0; i < 10; i++) await canvas.click()
  await expect(solve).toHaveCount(0)
  await canvas.click()
  await expect(solve).toBeVisible()
  await game.getByTestId('arena-map-workspace').getByRole('button', { name: '指令卡 / Python', exact: true }).click()
  await solve.click()
  await expect(game.getByTestId('warehouse-receipt')).toContainText('3 步 · 推箱 2 次', { timeout: 15000 })
})

test.describe('enhanced warehouse on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })

  test('the eleventh physical corner tap reveals auto-solve without moving a worker', async ({ page }) => {
    test.setTimeout(90000)
    await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
    await page.goto('/#challenge-routes')
    const routes = page.getByRole('region', { name: '闯关路线', exact: true })
    await routes.locator('[data-challenge-route="warehouse-enhanced"]').tap()
    await routes.locator('[data-route-step="sokoban-online-135544"] .challenge-route-step-open').tap()
    const game = page.locator('.enh-game')
    const corner = game.locator('.station-flat-board .tile[data-x="0"][data-y="0"]')
    const solve = game.getByTestId('warehouse-auto-solve')
    await expect(corner).toBeVisible()
    await expect(solve).toHaveCount(0)
    for (let i = 0; i < 10; i++) await corner.tap()
    await expect(solve).toHaveCount(0)
    await corner.tap()
    await expect(solve).toBeVisible()
    await expect(game.getByTestId('warehouse-readout')).toContainText('步数 0')
  })
})

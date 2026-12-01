import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'

test.use({
  viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
})

async function prepareTouchView(page: Page, view: '2d' | '3d') {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(view => {
    localStorage.setItem('pixel-repair-lab:board-view', view)
    if (view === '2d') Element.prototype.requestFullscreen = () => Promise.reject(new DOMException('Unavailable', 'NotAllowedError'))
  }, view)
}

async function openInlineLevel(page: Page, levelId: string, view: '2d' | '3d') {
  await prepareTouchView(page, view)
  await page.goto('/#challenge-browse')
  await page.locator(`[data-challenge-level="${levelId}"]`).tap()
  return page.getByTestId('arena-map-workspace')
}

async function openLevel(page: Page, levelId: string, view: '2d' | '3d') {
  await openInlineLevel(page, levelId, view)
  await page.getByRole('button', { name: '全屏地图', exact: true }).tap()
  return page.getByRole('dialog')
}

async function gestureOrigin(surface: Locator) {
  return surface.evaluate(node => {
    const rect = node.getBoundingClientRect()
    const x = Math.round(rect.left + rect.width * .35)
    const y = Math.round(rect.top + rect.height / 2)
    if (!node.contains(document.elementFromPoint(x, y))) throw new Error('The touch point is outside the playable surface')
    return { x, y }
  })
}

type Point = { x: number; y: number }

const flatCell = (board: Locator, x: number, y: number) => board.locator(`.tile[data-x="${x}"][data-y="${y}"]`)

test('on a phone Sprout breathes after switching to 2D and travels between the tapped squares', async ({ page }) => {
  test.slow()
  const board = await openInlineLevel(page, 'challenge-sokoban-lift-delivery', '3d')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const viewport = board.locator('.station-viewport')
  await expect(viewport).toHaveAttribute('data-ready', 'true')
  await viewport.getByRole('button', { name: '2D', exact: true }).tap()
  await viewport.getByRole('button', { name: '移动芽芽', exact: true }).tap()
  const field = viewport.locator('.tilemap')
  const sprout = field.locator('.sprout-figure')
  await field.scrollIntoViewIfNeeded()
  let highest = Infinity
  let lowest = -Infinity
  await expect.poll(async () => {
    const centerY = await sprout.evaluate(node => {
      const box = node.getBoundingClientRect()
      return box.top + box.height / 2 - node.closest('.tilemap')!.getBoundingClientRect().top
    })
    highest = Math.min(highest, centerY)
    lowest = Math.max(lowest, centerY)
    return lowest - highest
  }, { intervals: [80], timeout: 6000 }).toBeGreaterThan(1.5)

  await expectTappedStepRight(board, { x: 1, y: 4 })
  await expect(board.getByTestId('warehouse-readout')).toContainText('步数 1')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await flatCell(board, 2, 3).tap()
  await expect(board.getByTestId('warehouse-readout')).toContainText('推箱 1')
  await expect(sprout).toHaveCSS('animation-name', 'none')
  expect(await flatCell(board, 2, 3).locator('.pixel-bot').evaluate(node => node.getAnimations().length)).toBe(0)
})

test('a winning push on a fullscreen phone 2D board carries Sprout between squares and parks the crate', async ({ page }) => {
  const board = await openLevel(page, 'challenge-sokoban-first-nut-crate', '2d')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await board.getByRole('button', { name: '移动芽芽', exact: true }).tap()
  await expect(flatCell(board, 2, 1)).toHaveAttribute('data-crate', 'loose')
  await expectTappedStepRight(board, { x: 1, y: 1 }, 1)
  await expect(board.locator('.tilemap')).toHaveAttribute('aria-label', '机器人位于 2，1')
  await expect(flatCell(board, 3, 1)).toHaveAttribute('data-crate', 'parked')
  await expect(board.getByTestId('warehouse-receipt')).toContainText('1 步 · 推箱 1 次')
})

async function expectTappedStepRight(board: Locator, origin: Point, playbackRate = .3) {
  // Watch the painted figure relative to the tile centers, even if the camera moves.
  // Slow the ordinary step for sampling; the winning push must stay visible at game speed.
  const page = board.page()
  const animationClock = await page.context().newCDPSession(page)
  await animationClock.send('Animation.enable')
  await animationClock.send('Animation.setPlaybackRate', { playbackRate })
  const samples = await board.locator('.tilemap').evaluateHandle((map, origin) => {
    const center = (node: Element) => {
      const box = node.getBoundingClientRect()
      return box.left + box.width / 2
    }
    const from = map.querySelector(`.tile[data-x="${origin.x}"][data-y="${origin.y}"]`)!
    const to = map.querySelector(`.tile[data-x="${origin.x + 1}"][data-y="${origin.y}"]`)!
    const progress = new Promise<number[]>(resolve => {
      map.addEventListener('touchstart', () => {
        const values: number[] = []
        const start = performance.now()
        function sample() {
          const figure = map.querySelector('.sprout-figure')!
          const x = (center(figure) - center(from)) / (center(to) - center(from))
          values.push(x)
          if (x >= .97 || performance.now() - start > 1500) resolve(values)
          else requestAnimationFrame(sample)
        }
        sample()
      }, { once: true, passive: true })
    })
    return { progress }
  }, origin)
  await flatCell(board, origin.x + 1, origin.y).tap()
  const path = await samples.evaluate(record => record.progress)
  await samples.dispose()
  await animationClock.send('Animation.setPlaybackRate', { playbackRate: 1 })
  await animationClock.detach()
  expect(path[0]).toBeLessThan(.1)
  expect(path.some(x => x > .1 && x < .9), `Fraction of a square across frames: ${path}`).toBe(true)
  expect(path.at(-1)).toBeGreaterThan(.95)
}

async function tapWarehouseCell(board: Locator, view: '2d' | '3d', x: number, y: number) {
  if (view === '2d') return flatCell(board, x, y).tap()
  // Aim the real camera using the minimap, then touch the actual 3D scene.
  const minimap = board.getByTestId('minimap-surface')
  const point = await minimap.evaluate((node, cell) => {
    const matrix = (node as SVGSVGElement).getScreenCTM()
    if (!matrix) throw new Error('Minimap has no screen transform')
    const point = new DOMPoint(cell.x + .5, cell.y + .5).matrixTransform(matrix)
    return { x: point.x, y: point.y }
  }, { x, y })
  await board.page().touchscreen.tap(point.x, point.y)
  const canvas = board.getByTestId('station-3d-canvas')
  await expect(canvas).toHaveAttribute('data-camera-center', `${x.toFixed(2)},${y.toFixed(2)}`)
  await canvas.tap()
}

async function swipe(touch: CDPSession, from: Point, dx: number, dy: number, cancel = false) {
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 1 }] })
  for (const fraction of [.3, .6, 1]) {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove',
      touchPoints: [{ x: from.x + dx * fraction, y: from.y + dy * fraction, id: 1 }] })
  }
  await touch.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] })
}

for (const view of ['2d', '3d'] as const) {
  test(`an inline ${view} map supports touch zoom, pan and reset on a program-only grid`, async ({ page }) => {
    const board = await openInlineLevel(page, 'challenge-six-step-detour', view)
    const surface = view === '2d' ? board.locator('.station-flat-board:visible') : board.getByTestId('station-3d-canvas')
    if (view === '3d') await expect(board.locator('.station-viewport')).toHaveAttribute('data-ready', 'true')
    const camera = (setting: 'zoom' | 'center') => surface.evaluate((node, { view, setting }) => {
      if (view === '3d') return node.getAttribute(`data-camera-${setting}`)
      const style = getComputedStyle(node)
      return style.getPropertyValue(setting === 'zoom' ? '--map-zoom' : '--map-shift-x')
    }, { view, setting })
    await surface.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
    const touch = await page.context().newCDPSession(page)
    const from = await gestureOrigin(surface)
    const contacts = (gap: number) => [
      { id: 1, x: from.x - gap, y: from.y }, { id: 2, x: from.x + gap, y: from.y },
    ]
    const initialZoom = await camera('zoom')
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: contacts(15) })
    for (const gap of [23, 32, 45]) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: contacts(gap) })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect.poll(() => camera('zoom')).not.toBe(initialZoom)
    const panStart = await camera('center')
    await swipe(touch, from, 55, 0)
    await expect.poll(() => camera('center')).not.toBe(panStart)
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1)
    await board.getByRole('button', { name: '地图工具', exact: true }).tap()
    await board.getByRole('button', { name: '复位镜头', exact: true }).tap()
    await expect.poll(() => camera('zoom')).toBe(initialZoom)
    await expect(board.getByTestId('grid-turn-budget')).toContainText('0 / 6')
    await touch.detach()
  })
}

test('inline touch preference follows fullscreen, the next warehouse and a page reload', async ({ page }) => {
  test.slow()
  await prepareTouchView(page, '2d')
  await page.goto('/#challenge-zone')
  await page.locator('[data-challenge-route="warehouse"]').tap()
  await page.locator('[data-route-step="challenge-sokoban-first-nut-crate"] .challenge-route-step-open').tap()
  const board = page.getByTestId('arena-map-workspace')
  const controls = board.getByRole('group', { name: '触控操作', exact: true })
  const map = controls.getByRole('button', { name: '操作地图', exact: true })
  const player = controls.getByRole('button', { name: '移动芽芽', exact: true })
  const readout = board.getByTestId('warehouse-readout')
  await expect(map).toHaveAttribute('aria-pressed', 'true')
  await flatCell(board, 2, 1).tap()
  await expect(board.getByTestId('station-cell-inspection')).toContainText('(2, 1)')
  await expect(readout).toContainText('步数 0')

  await player.tap()
  await board.getByRole('button', { name: '全屏地图', exact: true }).tap()
  await expect(player).toHaveAttribute('aria-pressed', 'true')
  await flatCell(board, 2, 1).tap()
  await board.getByRole('button', { name: '下一关', exact: true }).tap()
  await expect(page.getByRole('dialog', { name: '升降台送件' })).toBeVisible()
  await expect(player).toHaveAttribute('aria-pressed', 'true')
  await board.getByRole('button', { name: '退出全屏', exact: true }).tap()
  await expect(player).toHaveAttribute('aria-pressed', 'true')
  await flatCell(board, 2, 4).tap()
  await expect(readout).toContainText('步数 1')

  const resume = page.locator('[data-continue-challenge="challenge-sokoban-lift-delivery"]')
  await page.reload()
  await resume.tap()
  await expect(player).toHaveAttribute('aria-pressed', 'true')
  await flatCell(board, 2, 3).tap()
  await expect(readout).toContainText('推箱 1')
  await map.tap()
  await page.reload()
  await resume.tap()
  await expect(map).toHaveAttribute('aria-pressed', 'true')
  await flatCell(board, 2, 2).tap()
  await expect(readout).toContainText('步数 2')
})

for (const viewport of [{ width: 390, height: 844 }, { width: 820, height: 1180 }]) {
  test(`save a partial or winning warehouse route as editable Python at ${viewport.width}px`, async ({ page }) => {
    test.slow()
    await page.setViewportSize(viewport)
    await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:grid-console', 'hidden'))
    const board = await openInlineLevel(page, 'challenge-sokoban-lift-delivery', '2d')
    const save = board.getByRole('button', { name: '保存步骤到代码' })
    const viewCode = board.getByRole('button', { name: '查看代码', exact: true })
    const editor = board.getByRole('textbox', { name: '编写 Python' })
    const move = (direction: string) => board.locator(`[data-push-direction="${direction}"]`)
    const partialCode = 'move("right")\nmove("up")'
    async function expectFirstPush() {
      await expect(board.getByTestId('warehouse-readout')).toContainText('步数 2')
      await expect(board.getByTestId('warehouse-readout')).toContainText('推箱 1')
      await expect(board.locator('.tilemap')).toHaveAttribute('aria-label', '机器人位于 2，3')
      await expect(flatCell(board, 2, 2)).toHaveAttribute('data-crate', 'loose')
      await expect(flatCell(board, 1, 4).locator('[data-trail="history"][data-direction="right"]')).toBeVisible()
      await expect(flatCell(board, 2, 3).locator('[data-trail="recent"][data-direction="down"]')).toBeVisible()
    }
    await expect(save).toBeDisabled()
    await move('up').tap() // Wall
    await expect(save).toBeDisabled()
    await board.getByRole('button', { name: '移动芽芽', exact: true }).tap()
    await flatCell(board, 2, 4).tap()
    await move('up').tap()
    await board.getByRole('button', { name: '撤销一步' }).tap()
    await flatCell(board, 2, 3).tap()
    await expectFirstPush()
    await save.tap()
    await expect(editor).toBeHidden()
    await expectFirstPush()
    await expect(board.getByRole('button', { name: '全屏地图', exact: true })).toBeVisible()
    // Walk while the saved-code hint is still up. The export keeps its original two steps.
    await flatCell(board, 2, 4).tap()
    await expect(board.getByTestId('warehouse-readout')).toContainText('步数 3')
    await viewCode.tap()
    await expect(editor).toHaveValue(partialCode)
    await editor.fill('# 我的草稿')
    await board.getByTestId('arena-console-toggle').tap()
    await expect(editor).toBeHidden()
    await expect(board.locator('.tilemap')).toHaveAttribute('aria-label', '机器人位于 2，4')
    await expect(flatCell(board, 2, 2)).toHaveAttribute('data-crate', 'loose')
    await expect(flatCell(board, 2, 4).locator('[data-trail="recent"][data-direction="up"]')).toBeVisible()
    await board.getByRole('button', { name: '撤销一步' }).tap()
    await expectFirstPush()
    await page.reload()
    await page.locator('[data-continue-challenge="challenge-sokoban-lift-delivery"]').tap()
    await expectFirstPush()
    await board.getByRole('button', { name: '全屏地图', exact: true }).tap()
    const fullscreen = page.getByRole('dialog', { name: '升降台送件' })
    await expect(fullscreen).toBeVisible()
    expect(await page.evaluate(() => document.fullscreenElement === null)).toBe(true)
    page.once('dialog', dialog => dialog.dismiss())
    await save.tap()
    await expect(editor).toBeHidden()
    await expectFirstPush()
    await flatCell(fullscreen, 2, 2).tap()
    await expect(fullscreen.getByTestId('warehouse-receipt')).toContainText('3 步 · 推箱 2 次')
    page.once('dialog', dialog => dialog.accept())
    await save.tap()
    await expect(editor).toBeHidden()
    await expect(fullscreen.getByTestId('warehouse-receipt')).toContainText('3 步 · 推箱 2 次')
    await expect(flatCell(fullscreen, 2, 1)).toHaveAttribute('data-crate', 'parked')
    await expect(flatCell(fullscreen, 2, 2).locator('[data-trail="recent"][data-direction="down"]')).toBeVisible()
    await viewCode.tap()
    const source = partialCode + '\nmove("up")'
    await expect(editor).toHaveValue(source)
    const longerRoute = 'move("right")\nmove("left")\n' + source
    await editor.fill(longerRoute)
    await fullscreen.getByRole('button', { name: '运行', exact: true }).tap()
    await expect(fullscreen.getByTestId('warehouse-receipt')).toContainText('5 步 · 推箱 2 次')
    await fullscreen.getByRole('button', { name: '退出全屏', exact: true }).tap()
    await expect(board.getByRole('button', { name: '全屏地图', exact: true })).toBeVisible()
    await page.reload()
    await page.locator('[data-challenge-level="challenge-sokoban-lift-delivery"]').tap()
    const consoleToggle = board.getByTestId('arena-console-toggle')
    if (await consoleToggle.getAttribute('aria-expanded') === 'false') await consoleToggle.tap()
    await expect(editor).toHaveValue(longerRoute)
  })
}

test('an inline 3D swipe walks and pushes without scrolling the page', async ({ page }) => {
  const board = await openInlineLevel(page, 'challenge-sokoban-lift-delivery', '3d')
  await expect(board.locator('.station-viewport')).toHaveAttribute('data-ready', 'true')
  await board.getByRole('button', { name: '移动芽芽', exact: true }).tap()
  const surface = board.getByTestId('station-3d-canvas')
  await surface.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const from = await gestureOrigin(surface)
  const scrollY = await page.evaluate(() => window.scrollY)
  const touch = await page.context().newCDPSession(page)
  await swipe(touch, from, 70, 0)
  await expect(board.locator('.tilemap')).toHaveAttribute('aria-label', '机器人位于 2，4')
  await swipe(touch, from, 0, -70)
  await expect(board.getByTestId('warehouse-readout')).toContainText('推箱 1')
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollY)
  await touch.detach()
})

for (const view of ['2d', '3d'] as const) {
  test(`fullscreen ${view} switches the same finger drag from moving the map to walking and pushing`, async ({ page }) => {
    test.slow()
    const board = await openLevel(page, 'challenge-sokoban-lift-delivery', view)
    const touch = await page.context().newCDPSession(page)
    const surface = view === '2d' ? board.locator('.station-flat-board:visible') : board.getByTestId('station-3d-canvas')
    if (view === '3d') await expect(board.locator('.station-viewport')).toHaveAttribute('data-ready', 'true')
    const controls = board.getByRole('group', { name: '触控操作', exact: true })
    const map = controls.getByRole('button', { name: '操作地图', exact: true })
    const player = controls.getByRole('button', { name: '移动芽芽', exact: true })
    const readout = board.getByTestId('warehouse-readout')
    const camera = () => view === '3d' ? surface.getAttribute('data-camera-center')
      : surface.locator('.map-well').evaluate(grid => getComputedStyle(grid).transform)
    await expect(map).toHaveAttribute('aria-pressed', 'true')
    const cameraTools = board.getByRole('button', { name: '镜头', exact: true })
    await cameraTools.tap()
    await board.getByRole('button', { name: '拉近', exact: true }).tap()
    await cameraTools.tap()
    const from = await gestureOrigin(surface)
    const initialCamera = await camera()

    await swipe(touch, from, 70, 0)
    await expect.poll(camera).not.toBe(initialCamera)
    await expect(readout).toContainText('步数 0')
    if (view === '3d') {
      await cameraTools.tap()
      const rotate = board.getByRole('button', { name: '向右旋转', exact: true })
      for (let i = 0; i < 3; i++) await rotate.tap()
      await cameraTools.tap()
    }
    await player.tap()
    await expect(player).toHaveAttribute('aria-pressed', 'true')
    const playerCamera = await camera()
    // At a quarter turn, the next cell to the east projects down the screen.
    if (view === '3d') await swipe(touch, from, 0, 70)
    else await swipe(touch, from, 70, 0)
    await expect(readout).toContainText('步数 1')
    if (view === '3d') await swipe(touch, from, 75, 0)
    else await swipe(touch, from, 0, -75)
    await expect(readout).toContainText('步数 2')
    await expect(readout).toContainText('推箱 1')
    expect(await camera()).toBe(playerCamera)

    await map.tap()
    await expect(map).toHaveAttribute('aria-pressed', 'true')
    await swipe(touch, await gestureOrigin(surface), -70, 0)
    await expect.poll(camera).not.toBe(playerCamera)
    await expect(readout).toContainText('步数 2')
    await touch.detach()
  })
}

for (const view of ['2d', '3d'] as const) {
  test(`fullscreen ${view} walks around a crate, tap-pushes it once and finishes with a swipe`, async ({ page }) => {
    test.slow()
    const board = await openLevel(page, 'challenge-sokoban-platform-loop', view)
    if (view === '3d') {
      await expect(board.locator('.station-viewport')).toHaveAttribute('data-ready', 'true')
      const camera = board.getByRole('button', { name: '镜头', exact: true })
      await camera.tap()
      const rotate = board.getByRole('button', { name: '向右旋转', exact: true })
      for (let i = 0; i < 6; i++) await rotate.tap()
      await camera.tap()
    }
    const readout = board.getByTestId('warehouse-readout')
    await tapWarehouseCell(board, view, 2, 2)
    await expect(board.getByTestId('station-cell-inspection')).toContainText('(2, 2)')
    await expect(readout).toContainText('步数 0')

    await board.getByRole('button', { name: '移动芽芽', exact: true }).tap()
    const grid = board.locator('.tilemap')
    const visited = await grid.evaluateHandle(node => {
      const positions: string[] = []
      const observer = new MutationObserver(() => positions.push(node.getAttribute('aria-label')!))
      observer.observe(node, { attributes: true, attributeFilter: ['aria-label'] })
      return positions
    })
    await tapWarehouseCell(board, view, 2, 2)
    await expect(grid).toHaveAttribute('aria-label', '机器人位于 2，2')
    expect(await visited.jsonValue()).toEqual(['机器人位于 4，1', '机器人位于 3，1', '机器人位于 2，1', '机器人位于 2，2'])
    await visited.dispose()
    await expect(readout).toContainText('步数 4')
    await expect(readout).toContainText('推箱 0')

    await tapWarehouseCell(board, view, 3, 2)
    await expect(grid).toHaveAttribute('aria-label', '机器人位于 3，2')
    await expect(readout).toContainText('推箱 1')
    const touch = await page.context().newCDPSession(page)
    const surface = view === '3d' ? board.getByTestId('station-3d-canvas') : board.locator('.station-flat-board:visible')
    await swipe(touch, await gestureOrigin(surface), view === '2d' ? 65 : -65, 0)
    await expect(board.getByTestId('warehouse-receipt')).toContainText('6 步 · 推箱 2 次')
    await touch.detach()
  })
}

test('tapping a blocked floor leaves the crate in place and undo restores a single tapped step', async ({ page }) => {
  const board = await openLevel(page, 'challenge-sokoban-lift-delivery', '2d')
  const readout = board.getByTestId('warehouse-readout')
  await board.getByRole('button', { name: '移动芽芽', exact: true }).tap()
  await flatCell(board, 2, 1).tap()
  await expect(readout).toContainText('走不到这一格')
  await expect(readout).toContainText('步数 0')
  await flatCell(board, 2, 4).tap()
  await expect(readout).toContainText('步数 1')
  await expect(readout).toContainText('推箱 0')
  await board.getByRole('button', { name: '撤销一步', exact: true }).tap()
  await expect(board.locator('.tilemap')).toHaveAttribute('aria-label', '机器人位于 1，4')
  await expect(readout).toContainText('步数 0')
})

test('switching to map controls during a walk stops at the current square', async ({ page }) => {
  const board = await openLevel(page, 'challenge-sokoban-platform-loop', '2d')
  const map = board.getByRole('button', { name: '操作地图', exact: true })
  await board.getByRole('button', { name: '移动芽芽', exact: true }).tap()
  // Freeze the time between steps so both taps land before the next scheduled move.
  const destination = await flatCell(board, 2, 2).boundingBox()
  const toggle = await map.boundingBox()
  if (!destination || !toggle) throw new Error('The square and mode switch must be visible')
  await page.clock.install({ time: new Date('2026-01-01T10:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T10:01:00Z'))
  await page.touchscreen.tap(destination.x + destination.width / 2, destination.y + destination.height / 2)
  const grid = board.locator('.tilemap')
  await expect(grid).toHaveAttribute('aria-label', '机器人位于 4，1')
  await page.touchscreen.tap(toggle.x + toggle.width / 2, toggle.y + toggle.height / 2)
  await expect(map).toHaveAttribute('aria-pressed', 'true')
  await page.clock.runFor(1500)
  await expect(board.getByTestId('warehouse-readout')).toContainText('步数 1')
  await expect(grid).toHaveAttribute('aria-label', '机器人位于 4，1')
})

test('short drags, cancelled and multi-finger gestures in character mode leave the warehouse untouched', async ({ page }) => {
  const board = await openLevel(page, 'challenge-sokoban-lift-delivery', '2d')
  const controls = board.getByRole('group', { name: '触控操作', exact: true })
  await controls.getByRole('button', { name: '移动芽芽', exact: true }).tap()
  const from = await gestureOrigin(board.locator('.station-flat-board:visible'))
  const touch = await page.context().newCDPSession(page)
  await swipe(touch, from, 14, 0)
  await swipe(touch, from, 70, 0, true)
  const first = { ...from, id: 1 }
  const second = { x: from.x + 20, y: from.y + 25, id: 2 }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first] })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [first, second] })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove',
    touchPoints: [{ ...first, x: first.x + 65 }, { ...second, x: second.x + 65 }] })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(board.getByTestId('warehouse-readout')).toContainText('步数 0')
  await swipe(touch, from, 70, 0)
  await expect(board.getByTestId('warehouse-readout')).toContainText('步数 1')
  await page.setViewportSize({ width: 844, height: 390 })
  for (const button of [controls.getByRole('button', { name: '操作地图' }), controls.getByRole('button', { name: '移动芽芽' }),
    board.locator('[data-push-direction="up"]'), board.getByRole('button', { name: '退出全屏' })]) {
    await expect(button).toBeInViewport({ ratio: 1 })
    await button.tap({ trial: true })
  }
  await touch.detach()
})

test('swipes can inspect another arena map without taking a turn', async ({ page }) => {
  const workspace = await openInlineLevel(page, 'challenge-freight-carousel', '2d')
  await workspace.getByRole('button', { name: '移动芽芽', exact: true }).tap()
  await expect(page.getByRole('button', { name: '紧张', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await workspace.getByRole('button', { name: '地图 2', exact: true }).tap()
  await expect(workspace.getByRole('button', { name: '移动芽芽', exact: true })).toBeDisabled()
  await workspace.getByRole('button', { name: '全屏地图', exact: true }).tap()
  const board = page.getByRole('dialog')
  const controls = board.getByRole('group', { name: '触控操作', exact: true })
  await expect(controls.getByRole('button', { name: '操作地图' })).toHaveAttribute('aria-pressed', 'true')
  await expect(controls.getByRole('button', { name: '移动芽芽' })).toBeDisabled()
  const touch = await page.context().newCDPSession(page)
  const surface = board.locator('.station-flat-board:visible')
  const position = await board.locator('.tilemap').getAttribute('aria-label')
  await swipe(touch, await gestureOrigin(surface), 70, 0)
  await expect(board.locator('.tilemap')).toHaveAttribute('aria-label', position!)
  await expect(board.getByTestId('arena-turn')).toContainText('回合 0/')
  await touch.detach()
  await board.getByRole('button', { name: '退出全屏', exact: true }).tap()
  await workspace.getByRole('button', { name: '地图 1', exact: true }).tap()
  await expect(workspace.getByRole('button', { name: '移动芽芽', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('swipes can play a practice duel without resuming a paused match or earning a Python clear', async ({ page }) => {
  test.slow()
  const level = 'challenge-brass-bell-lane'
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:arena-console', 'hidden'))
  const workspace = await openInlineLevel(page, 'challenge-sokoban-lift-delivery', '2d')
  await workspace.getByRole('button', { name: '移动芽芽', exact: true }).tap()
  await page.reload()
  await page.locator(`[data-challenge-level="${level}"]`).tap()
  await expect(page.getByRole('button', { name: '紧张', exact: true })).toHaveAttribute('aria-pressed', 'true')
  const player = workspace.getByRole('button', { name: '移动芽芽', exact: true })
  await expect(player).toHaveAttribute('aria-pressed', 'true')
  const touch = await page.context().newCDPSession(page)
  const surface = workspace.locator('.station-flat-board:visible')
  await surface.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const toolbar = workspace.getByTestId('play-toolbar')
  await swipe(touch, await gestureOrigin(surface), 70, 0)
  await expect(workspace.locator('.tilemap')).toHaveAttribute('aria-label', '机器人位于 2，3')
  await toolbar.getByRole('button', { name: '保存步骤到代码', exact: true }).tap()
  await expect(workspace.locator('#realtime-python')).toBeHidden()
  await expect(toolbar.getByRole('button', { name: '暂停对局', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: '查看代码', exact: true }).tap()
  await expect(workspace.locator('#realtime-python')).toHaveValue(/actions = \[\s*"right",\s*\]/)
  await workspace.getByRole('button', { name: '收起程序控制台', exact: true }).tap()
  await expect(workspace.locator('#realtime-python')).toBeHidden()
  const resume = toolbar.getByRole('button', { name: '继续对局', exact: true })
  await expect(resume).toBeEnabled()
  const turn = workspace.getByTestId('arena-turn')
  const pausedTurn = await turn.innerText()
  await workspace.getByRole('button', { name: '全屏地图', exact: true }).tap()
  const board = page.getByRole('dialog')
  await expect(player).toHaveAttribute('aria-pressed', 'true')
  const from = await gestureOrigin(surface)
  await swipe(touch, from, -70, 0)
  await expect(resume).toBeEnabled()
  await expect(turn).toHaveText(pausedTurn)
  await resume.tap()
  await toolbar.locator('[data-arena-action="pick"]').tap()
  await expect(board.locator('[data-robot-id="player"]')).toContainText('强化 +1')
  await swipe(touch, from, 70, 0)
  await expect(board.locator('.tilemap')).toHaveAttribute('aria-label', '机器人位于 3，3')
  await toolbar.locator('[data-arena-action="shoot-right"]').tap()
  await expect(board.getByText(/练习结束/).first()).toBeAttached()
  await expect(player).toBeDisabled()
  await expect(board.getByRole('button', { name: '操作地图', exact: true })).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(id => JSON.parse(localStorage.getItem('pixel-repair-lab:completed') ?? '[]').includes(id), level)).toBe(false)
  await toolbar.getByRole('button', { name: '重新准备', exact: true }).tap()
  await expect(player).toHaveAttribute('aria-pressed', 'true')
  await touch.detach()
})

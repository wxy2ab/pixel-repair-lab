import { expect, test, type Locator, type Page } from '@playwright/test'

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

async function touch(page: Page, surface: Locator, action: { x: number; y: number } | (() => Promise<void>)) {
  const box = (await surface.boundingBox())!
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  const cdp = await page.context().newCDPSession(page)
  try {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
    if (typeof action === 'function') await action()
    else await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove',
      touchPoints: [{ x: point.x + action.x, y: point.y + action.y }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } finally { await cdp.detach() }
}
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function fullscreen(page: Page, game: string) {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
    Object.defineProperty(screen, 'orientation', { value: undefined })
  })
  await page.goto('/#minigames/' + game)
  await page.locator('.grid-arcade').waitFor()
  await button(page, '全屏').tap()
  await expect(page.locator('.mini-game-screen')).toHaveAttribute('data-fullscreen', 'true')
}

test('a long press flags exactly once and the same field can be finished in landscape 3D', async ({ page }) => {
  await fullscreen(page, 'minesweeper/1')
  const cell = (i: number) => page.locator('.mine-cell').nth(i)
  await cell(0).tap()
  await touch(page, cell(4), () => expect(cell(4)).toHaveAttribute('data-flag', 'true'))
  await expect(cell(4)).toHaveAttribute('data-flag', 'true')
  await expect(page.locator('.mine-cell[data-open]')).toHaveCount(29)
  await button(page, '3D').tap()
  await expect(page.locator('.grid-board')).toHaveAttribute('data-view', '3d')
  await button(page, '横屏').tap()
  await expect(cell(4)).toHaveAttribute('data-flag', 'true')
  await cell(11).tap()
  await expect(cell(5)).toHaveAttribute('data-open', 'true')
  await cell(31).tap()
  await expect(page.locator('.grid-arcade')).toHaveAttribute('data-phase', 'won')
  await button(page, '退出全屏').tap()
  await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
  await page.getByRole('link', { name: '继续闯关' }).click()
  await expect(page).toHaveURL(/minesweeper\/2$/)
  await page.reload()
  await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
  await expect(page.locator('.grid-board')).toHaveAttribute('data-view', '3d')
})

test('mines distinguish right-click, flag mode, keyboard, a loss and a fresh field', async ({ page }) => {
  await page.goto('/#minigames/minesweeper/1')
  const cells = page.locator('.mine-cell')
  await cells.first().press('Enter')
  await cells.nth(2).click({ button: 'right' })
  await expect(cells.nth(2)).toHaveAttribute('data-flag', 'true')
  await cells.nth(2).press('f')
  await expect(cells.nth(2)).not.toHaveAttribute('data-flag')
  await button(page, '插旗').tap()
  await cells.nth(5).tap()
  await button(page, '翻开').tap()
  await button(page, '3D').tap()
  await expect(page.locator('.grid-board')).toHaveAttribute('data-view', '3d')
  await cells.nth(2).tap()
  await expect(cells.nth(2)).toHaveAttribute('data-hit', 'true')
  await expect(cells.nth(5)).toHaveAttribute('data-wrong', 'true')
  await expect.poll(() => cells.nth(5).evaluate(el => getComputedStyle(el, '::after').display)).not.toBe('none')
  await expect(page.locator('.mini-stage-count')).toContainText('0 / 50')
  await button(page, '再玩一次').tap()
  await expect(page.locator('.mine-cell[data-open], .mine-cell[data-flag]')).toHaveCount(0)
  await page.getByRole('link', { name: '自由模式' }).tap()
  await page.getByRole('combobox', { name: '雷区大小' }).selectOption('50')
  await expect(cells).toHaveCount(144)
  await cells.last().tap()
  await expect(cells.last()).toHaveAttribute('data-count', '0')
})

test('crystal drags follow the rotated board, pause freezes gravity and a swipe finishes the level', async ({ page }) => {
  await fullscreen(page, 'crystal-cascade/1')
  const board = page.locator('.grid-board'), active = board.locator('[data-active]')
  await button(page, '3D').tap()
  await expect(board).toHaveAttribute('data-view', '3d')
  await button(page, '横屏').tap()
  await touch(page, board, { x: 0, y: -45 })
  const columns = () => active.evaluateAll(cells => cells.map(el =>
    Array.from(el.parentElement!.querySelectorAll('.crystal-slot')).indexOf(el) % 8))
  await expect.poll(columns).not.toEqual([3, 4])
  await button(page, '暂停').tap()
  await expect(button(page, '速降')).toBeDisabled()
  await button(page, '2D').tap()
  const row = await active.first().boundingBox()
  await page.waitForTimeout(1100)
  expect(await active.first().boundingBox()).toEqual(row)
  await button(page, '重新开始').tap()
  await board.tap()
  await expect.poll(columns).toEqual([3, 3])
  await button(page, '旋转').tap()
  await expect.poll(columns).toEqual([3, 4])
  await touch(page, board, { x: -80, y: 0 })
  await expect(page.locator('.grid-arcade')).toHaveAttribute('data-phase', 'won')
  await expect(page.locator('.mini-play-heading').getByRole('link', { name: '下一关' })).toBeVisible()
})

test('crystal controls move, pause, resume and score a real drop from the keyboard', async ({ page }) => {
  await page.goto('/#minigames/crystal-cascade/1')
  const board = page.locator('.grid-board')
  await board.press('ArrowLeft')
  await expect(board.locator('.crystal-slot').nth(2)).toHaveAttribute('data-active', 'true')
  await board.press('ArrowRight')
  await board.press('ArrowDown')
  await board.press('p')
  await expect(page.locator('.grid-arcade')).toHaveAttribute('data-phase', 'paused')
  await board.press('p')
  await board.press('Space')
  await expect(page.locator('.grid-arcade')).toHaveAttribute('data-phase', 'won')
  await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
  await page.getByRole('link', { name: '自由模式' }).click()
  await expect(page.locator('.grid-arcade')).toHaveAttribute('data-phase', 'ready')
  await button(page, '速降').tap()
  await expect(page.locator('.grid-stats b').first()).not.toHaveText('0')
  await expect(page.locator('.grid-arcade')).toHaveAttribute('data-phase', 'playing')
})

test('the same drop keeps a gap in Classic and clears a second row in Cascade', async ({ page }) => {
  await fullscreen(page, 'crystal-cascade/15')
  const classic = button(page, '经典模式'), cascade = button(page, '连锁模式')
  const rows = page.locator('.grid-stats b').last()
  const bottom = () => page.locator('.crystal-slot').evaluateAll(slots => slots.slice(-24)
    .map(slot => slot.querySelector('i') ? '#' : '.').join('').match(/.{8}/g))
  await expect(cascade).toHaveAttribute('aria-pressed', 'true')
  await classic.tap()
  await button(page, '3D').tap()
  await expect(page.locator('.grid-board')).toHaveAttribute('data-view', '3d')
  await button(page, '速降').tap()
  await button(page, '暂停').tap()
  await expect(rows).toHaveText('1 / 5')
  const intact = ['...##...', '####..##', '####.###']
  expect(await bottom()).toEqual(intact)
  await button(page, '横屏').tap()
  await cascade.tap()
  await expect(page.locator('.grid-arcade')).toHaveAttribute('data-phase', 'paused')
  expect(await bottom()).toEqual(intact)
  await button(page, '重新开始').tap()
  await button(page, '2D').tap()
  await button(page, '速降').tap()
  await expect(rows).toHaveText('2 / 5')
  expect(await bottom()).toEqual(['........', '...#....', '####..##'])
  await classic.tap()
  await button(page, '重新开始').tap()
  await expect(classic).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/#minigames/crystal-cascade')
  await page.reload()
  await expect(classic).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.grid-stats b').last()).toHaveText('0')
})

test('a fullscreen drop or a held down button cannot tap through to Play again', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 760 })
  await page.goto('/#minigames/crystal-cascade/1')
  await button(page, '全屏').tap()
  await button(page, '3D').tap()
  await expect(page.locator('.grid-board')).toHaveAttribute('data-view', '3d')
  await button(page, '速降').tap()
  await expect(page.locator('.mini-play-heading').getByRole('link', { name: '下一关' })).toBeVisible()
  await expect(page.locator('.grid-arcade')).toHaveAttribute('data-phase', 'won')
  await button(page, '再玩一次').tap()
  await expect(page.locator('.grid-arcade')).toHaveAttribute('data-phase', 'ready')
  await touch(page, button(page, '下移'), () => expect(page.locator('.grid-arcade')).toHaveAttribute('data-phase', 'won'))
  await expect(button(page, '再玩一次')).toBeVisible()
  await expect(page.locator('.grid-arcade')).toHaveAttribute('data-phase', 'won')
})

test('starting in a small window reveals the controls and the next piece keeps falling in 3D', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/#minigames/crystal-cascade/2')
  await button(page, '3D').tap()
  await expect(page.locator('.grid-board')).toHaveAttribute('data-view', '3d')
  await button(page, '开始').tap()
  for (const selector of ['.grid-tools', '.grid-board', '.grid-controls', '.mini-view-toggle']) {
    await expect(page.locator(selector)).toBeInViewport({ ratio: .99 })
  }
  const height = () => page.locator('.crystal-slot[data-active]').first().evaluate(el => el.getBoundingClientRect().top)
  const initial = await height()
  await expect.poll(height).toBeGreaterThan(initial)
  await button(page, '左移').tap()
  await button(page, '左移').tap()
  await button(page, '速降').tap()
  await expect(page.locator('.grid-stats b').last()).toHaveText('1 / 2')
  await expect.poll(height).toBeGreaterThan(initial)
})

for (const game of ['minesweeper', 'crystal-cascade']) {
  test(game + ' gives the board its own row on phones without container query lists', async ({ page }) => {
    await page.setViewportSize({ width: 374, height: 777 })
    await page.goto('/#minigames/' + game + '/1')
    const board = page.locator('.grid-board')
    await board.waitFor()
    // Older WebViews discard comma-separated @container queries, even when they support size queries.
    await page.evaluate(() => {
      for (const sheet of document.styleSheets) {
        for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
          const rule = sheet.cssRules[i]
          if (rule instanceof CSSContainerRule && rule.conditionText.includes(',')) sheet.deleteRule(i)
        }
      }
    })
    const stats = (await page.locator('.grid-stats').boundingBox())!
    const field = (await board.boundingBox())!
    const controls = (await page.locator('.grid-controls').boundingBox())!
    expect(field.width).toBeGreaterThanOrEqual(game === 'minesweeper' ? 300 : 200)
    expect(field.y).toBeGreaterThanOrEqual(stats.y + stats.height)
    expect(field.y + field.height).toBeLessThanOrEqual(controls.y)
  })

  test(game + ' keeps all controls and the board in view at small and large sizes', async ({ page }) => {
    await fullscreen(page, game + '/50')
    for (const [width, height] of [[320, 568], [568, 320], [390, 844], [720, 420], [844, 390], [768, 1024], [1366, 768]]) {
      await page.setViewportSize({ width, height })
      for (const selector of ['.grid-board', '.grid-controls', '.grid-tools', '.mini-view-toggle']) {
        await expect(page.locator(selector)).toBeInViewport({ ratio: .99 })
      }
      if (game === 'crystal-cascade') {
        const modes = await page.locator('.crystal-modes').boundingBox()
        const stats = await page.locator('.grid-stats').boundingBox()
        expect(modes!.y + modes!.height).toBeLessThanOrEqual(stats!.y)
      }
      expect(await page.locator('.mini-play-content').evaluate(el =>
        Math.max(el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight))).toBeLessThanOrEqual(1)
    }
    await button(page, '退出全屏').tap()
    await expect(page.locator('.grid-arcade')).toHaveAttribute('data-phase', 'ready')
  })
}

test('WebGL failure leaves the same playable 2D field in place', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('pixel-repair-lab:locale', 'en')
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, options?: object) {
      return type === 'webgl2' ? null : getContext.call(this, type, options)
    } as typeof getContext
  })
  await page.goto('/#minigames/minesweeper/1')
  await page.locator('.mine-cell').first().tap()
  await button(page, '3D').tap()
  await expect(page.locator('.grid-notes [role=alert]')).toContainText('2D')
  await expect(page.locator('.mine-cell[data-open]')).toHaveCount(29)
  await expect(button(page, '2D')).toHaveAttribute('aria-pressed', 'true')
})

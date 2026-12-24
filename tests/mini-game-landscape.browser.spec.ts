import { expect, test, type Locator, type Page } from '@playwright/test'

const phone = { width: 390, height: 844 }
test.use({ viewport: phone, hasTouch: true, isMobile: true })

async function openFullscreen(page: Page, game: string) {
  await page.goto('/#minigames/' + game)
  const player = page.locator('.mini-game-screen, .open-game-player')
  const landscape = player.locator('.mini-landscape-toggle')
  await expect(player).toBeVisible()
  await expect(landscape).toHaveCount(0)
  await player.getByRole('button', { name: /^(全屏|Full screen)$/ }).tap()
  await expect(player).toHaveAttribute('data-fullscreen', 'true')
  await expect(player).not.toHaveAttribute('data-landscape')
  return { player, landscape }
}

async function checkStage(player: Locator) {
  await expect(player).toHaveAttribute('data-landscape', 'true')
  await expect(player.locator('.mini-landscape-toggle')).toBeInViewport({ ratio: .99 })
  await expect(player.getByRole('button', { name: /^(退出全屏|Exit full screen)$/ })).toBeInViewport({ ratio: .99 })
  const bounds = await player.locator('.mini-view-stage').evaluate(stage => {
    const rect = stage.getBoundingClientRect()
    return [Math.abs(rect.left), Math.abs(rect.top), Math.abs(rect.width - innerWidth), Math.abs(rect.height - innerHeight),
      stage.clientHeight - stage.clientWidth, stage.scrollWidth - stage.clientWidth]
  })
  expect(Math.max(...bounds)).toBeLessThanOrEqual(1)
}

test('only a manual tap requests landscape, and leaving fullscreen resets the choice', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
    Object.assign(screen.orientation, {
      async lock(mode: string) { document.documentElement.dataset.orientationLog += mode + ' ' },
      unlock() { document.documentElement.dataset.orientationLog += 'unlock ' },
    })
    document.addEventListener('DOMContentLoaded', () => { document.documentElement.dataset.orientationLog = '' })
  })
  const { player, landscape } = await openFullscreen(page, 'doudizhu/1')
  const log = page.locator('html')
  await expect(landscape).toHaveText('横屏')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.setViewportSize(phone)
  await expect(log).toHaveAttribute('data-orientation-log', '')
  await expect(landscape).toHaveAttribute('aria-pressed', 'false')
  await landscape.tap()
  await checkStage(player)
  await expect(log).toHaveAttribute('data-orientation-log', 'landscape ')
  const cards = player.locator('.ct-card')
  await expect(cards).toHaveCount(7)
  const [start, end] = await cards.evaluateAll(cards => cards.slice(0, 2).map(card => {
    const r = card.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }))
  const touch = await page.context().newCDPSession(page)
  try {
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } finally { await touch.detach() }
  const selected = player.locator('.ct-card[aria-pressed=true]')
  await expect(selected).toHaveCount(2)
  await page.setViewportSize({ width: 844, height: 390 })
  await checkStage(player)
  await expect(selected).toHaveCount(2)
  // Chromium can suppress a compatibility click immediately after a swipe.
  await landscape.press('Enter')
  await expect(player).toHaveAttribute('data-fullscreen', 'true')
  await expect(landscape).toHaveAttribute('aria-pressed', 'false')
  await expect(log).toHaveAttribute('data-orientation-log', 'landscape unlock ')
  await landscape.press('Enter')
  await expect(player).toHaveAttribute('data-landscape', 'true')
  await player.getByRole('button', { name: '退出全屏' }).tap()
  await expect(log).toHaveAttribute('data-orientation-log', 'landscape unlock landscape unlock ')
  await player.getByRole('button', { name: '全屏', exact: true }).tap()
  await expect(landscape).toHaveAttribute('aria-pressed', 'false')
  await expect(selected).toHaveCount(2)
})

test('a portrait phone can use the rotated Mistvale controls without reloading its battle', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
    Object.defineProperty(screen.orientation, 'lock', { value: () => Promise.reject(new Error('Orientation locked')) })
  })
  const { player, landscape } = await openFullscreen(page, 'mistvale/12')
  const field = player.frameLocator('iframe')
  const layer = field.locator('[data-do="layer:1"]')
  await expect(layer).toBeVisible()
  await landscape.tap()
  await checkStage(player)
  await expect.poll(() => layer.evaluate(() => innerWidth > innerHeight)).toBe(true)
  // The device is still portrait. Tap a real screen point inside the rotated frame.
  const point = await layer.evaluate(button => {
    const frame = window.frameElement!.getBoundingClientRect()
    const r = button.getBoundingClientRect()
    return { x: frame.right - r.top - r.height / 2, y: frame.top + r.left + r.width / 2 }
  })
  await page.touchscreen.tap(point.x, point.y)
  await expect(layer).toHaveAttribute('aria-pressed', 'true')
  await expect(field.locator('[data-do="end"]')).toBeInViewport({ ratio: .99 })
  await landscape.tap()
  await expect.poll(() => layer.evaluate(() => innerWidth < innerHeight)).toBe(true)
  await expect(layer).toHaveAttribute('aria-pressed', 'true')
  await expect(player).toHaveAttribute('data-fullscreen', 'true')
})

test('Spider drag targets and modal controls stay usable in the landscape fallback', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
    Object.defineProperty(screen, 'orientation', { value: undefined })
  })
  const { player, landscape } = await openFullscreen(page, 'spider/1')
  await landscape.tap()
  await checkStage(player)
  await player.locator('[data-sol-action=hint]').tap()
  await player.locator('[data-source]').dragTo(player.locator('.sol-pile[data-destination] .sol-card').last())
  await expect(player.locator('.solitaire-game')).toHaveAttribute('data-moves', '1')
  await player.locator('[data-sol-action=help]').tap()
  await expect(player.locator('dialog')).toBeInViewport({ ratio: .99 })
  await page.keyboard.press('Escape')
  await expect(player.locator('dialog')).toBeHidden()
  await expect(player).toHaveAttribute('data-landscape', 'true')
  await page.keyboard.press('Escape')
  await expect(player).not.toHaveAttribute('data-fullscreen')
  await expect(player.locator('.solitaire-game')).toHaveAttribute('data-moves', '1')
})

test('tablet native fullscreen offers a manual wide view for boards, cards and wide action games', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:locale', 'en'))
  for (const game of ['guandan', 'shuangkou', 'big-two', 'tractor', 'bridge', 'three-kingdoms', 'holdem', 'freecell',
    'gomoku', 'go', 'halma', 'chess', 'xiangqi', 'minesweeper', 'crystal-cascade', 'starlight-bastion']) {
    await test.step(game, async () => {
      const { player, landscape } = await openFullscreen(page, game + '/1')
      await expect.poll(() => player.evaluate(el => document.fullscreenElement === el)).toBe(true)
      await expect(landscape).toHaveText('Landscape')
      await landscape.tap()
      await checkStage(player)
      const table = player.locator('.mini-play-content > :not(.loading), .open-game-screen')
      await expect(table).toBeVisible()
      const overflow = await player.locator('.mini-play-content, .open-game-screen').evaluate(el => el.scrollWidth - el.clientWidth)
      expect(overflow).toBeLessThanOrEqual(1)
      if (game === 'halma') await expect(player.locator('.stone-surface')).toBeInViewport({ ratio: .99 })
      if (game === 'chess') await expect(player.locator('.royal-board')).toBeInViewport({ ratio: .99 })
      if (game === 'starlight-bastion') {
        await player.locator('[data-game-action=start]').tap()
        await player.locator('[data-game-action=pause]').tap()
        await expect(player).toHaveAttribute('data-phase', 'paused')
      }
      await player.getByRole('button', { name: 'Exit full screen' }).tap()
      await expect(player).not.toHaveAttribute('data-landscape')
    })
  }
  const { landscape } = await openFullscreen(page, 'sudoku/1')
  await expect(landscape).toHaveCount(0)
})

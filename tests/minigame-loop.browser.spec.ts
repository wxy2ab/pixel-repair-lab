import { expect, test } from '@playwright/test'
import chessWins from './fixtures/minigames/chess-mates.json' with { type: 'json' }
import { openGameShelf } from '../src/web/minigames/openGameShelf'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

test('wide games and their controls fit a narrow phone in English', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 320, height: 720 })
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:locale', 'en'))
  for (const game of openGameShelf.filter(game => game.layout === 'wide')) {
    await page.goto('/#minigames/' + game.id + (game.id === 'lantern-hop' ? '' : '/50'))
    const host = page.locator('.open-game-player')
    await expect(host).toHaveAttribute('data-phase', 'ready', game.id === 'cinderwatch' ? { timeout: 20_000 } : {})
    if (game.id === 'cinderwatch') {
      await expect(host.locator('iframe')).toHaveAttribute('src', /\/cinderwatch\/index\.html\?lang=en&level=50&seed=\d+$/)
      expect((await host.locator('iframe').boundingBox())!.height).toBeGreaterThan(420)
      await expect(host.locator('[data-game-action=start]')).toBeInViewport({ ratio: .99 })
    }
    await host.locator('[data-game-action=start]').click()
    await expect(host).toHaveAttribute('data-phase', 'playing')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    const pause = game.id === 'cinderwatch' ? host.locator('[data-game-action=pause]')
      : host.frameLocator('iframe').locator('button#pause, button#pauseBtn')
    await expect(pause).toBeInViewport({ ratio: .99 })
    await pause.click()
    await expect(host).toHaveAttribute('data-phase', 'paused')
  }
})

test('a checkmate offers the next board, with a separate way back to skipped levels', async ({ page }) => {
  await page.goto('/#minigames/chess/1')
  const move = Object.keys(chessWins[0])[0]
  await page.locator(`[data-square="${move.slice(0, 2)}"]`).click()
  await page.locator(`[data-square="${move.slice(2, 4)}"]`).click()
  await page.getByRole('link', { name: '继续闯关' }).click()
  await expect(page).toHaveURL(/chess\/2$/)
  await page.evaluate(() => {
    localStorage.setItem('pixel-repair-lab:mini-campaign:won:mini-chess-50', '1')
  })
  await page.goto('/#minigames/chess/50')
  await page.reload()
  await page.getByRole('link', { name: '挑战第 2 关' }).click()
  await expect(page).toHaveURL(/chess\/2$/)
  await expect(page.locator('.mini-stage-count')).toContainText('2 / 50')
})

test('a pinned game keeps its level, record and place in the campaign across visits', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#minigames')
  const group = page.getByRole('group', { name: '游戏分类' })
  const cards = page.locator('.mini-card')
  // The full and classic editions of Hero Towers share one library card.
  await expect(cards).toHaveCount(45)
  await expect(page.getByRole('link', { name: '英雄塔防', exact: true })).toHaveCount(1)
  await group.getByRole('button', { name: '牌类' }).click()
  await expect(cards).toHaveCount(10)
  for (const id of ['bridge', 'spider', 'three-kingdoms', 'freecell', 'holdem']) {
    await expect(page.locator('.mini-card[href="#minigames/' + id + '/1"]')).toContainText('已通关 0 / 50')
  }
  await group.getByRole('button', { name: '动作' }).click()
  const cinderwatch = page.getByRole('link', { name: '烽火守望', exact: true })
  await expect(cinderwatch).toHaveAttribute('href', '#minigames/cinderwatch/1')
  await expect(cinderwatch).toContainText('已通关 0 / 50')
  await group.getByRole('button', { name: '益智' }).click()
  await expect(cards).toHaveCount(9)
  for (const id of ['minesweeper', 'crystal-cascade']) {
    await expect(page.locator('.mini-card[href="#minigames/' + id + '/1"]')).toContainText('已通关 0 / 50')
  }
  await page.getByRole('button', { name: '收藏 色环归位', exact: true }).click()
  await group.getByRole('button', { name: '收藏' }).click()
  await expect(cards).toHaveCount(1)
  await cards.click()
  const game = page.locator('.open-game-player')
  await game.locator('[data-game-action=start]').click()
  const field = game.frameLocator('iframe').locator('canvas')
  await field.press('h')
  const hint = await field.evaluate(() => {
    type Frame = Window & { stationGame: { state(): { suggestion: { first: number[]; depth: number } } } }
    return (window as unknown as Frame).stationGame.state().suggestion
  })
  expect(hint.depth).toBe(3)
  for (const key of '132321') await field.press(key)
  await expect(game.locator('.open-game-best')).toContainText('新纪录')
  await expect(game.locator('.open-game-best b')).toHaveText('3')
  await game.locator('[data-game-action=restart]').click()
  await expect(game.locator('.open-game-best')).not.toContainText('新纪录')
  for (const key of '132321') await field.press(key)
  await expect(game.locator('.open-game-best')).toContainText('本局 3')
  await expect(page.locator('.mini-stage-track [data-cleared]')).toHaveCount(1)
  await page.getByRole('link', { name: '返回小游戏' }).click()
  await page.reload()
  await expect(page.locator('.mini-continue')).toHaveAttribute('href', '#minigames/sort-stack/2')
  await group.getByRole('button', { name: '收藏' }).click()
  await expect(cards).toHaveCount(1)
  await cards.click()
  await expect(page).toHaveURL(/sort-stack\/2$/)
  await expect(game).toHaveAttribute('data-phase', 'ready')
  await expect(game.locator('.open-game-best')).toHaveCount(0)
  await page.getByRole('link', { name: '上一关' }).click()
  await expect(game.locator('.open-game-best')).toHaveText('最少步数 3')
  await page.getByRole('link', { name: '自由模式' }).click()
  await expect(game).toHaveAttribute('data-phase', 'ready')
  await expect(game.locator('.open-game-best')).toHaveCount(0)
  await page.getByRole('link', { name: '返回小游戏' }).click()
  await expect(page.locator('.mini-continue')).toHaveAttribute('href', '#minigames/sort-stack')
})

test('an instant keyboard replay keeps the result even between toolbar polls', async ({ page }) => {
  await page.goto('/#minigames/sort-stack/1')
  const game = page.locator('.open-game-player')
  await expect(game).toHaveAttribute('data-phase', 'ready')
  await game.frameLocator('iframe').locator('canvas').evaluate(field => {
    for (const key of [...'132321', 'Enter']) field.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  })
  await expect(game).toHaveAttribute('data-phase', 'playing')
  await expect(game.locator('.open-game-best b')).toHaveText('3')
  await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
})

test('bakery can recycle an unwanted pastry and hand over matching orders by tapping', async ({ page }) => {
  await page.goto('/minigames/opengame/merge-bakery/index.html?lang=en')
  const canvas = page.locator('canvas')
  const read = () => page.evaluate(() => {
    type Frame = Window & { __omGame: { getState(): { board: number[]; served: number } } }
    return (window as unknown as Frame).__omGame.getState()
  })
  const bounds = (await canvas.boundingBox())!
  const tap = (x: number, y: number) => canvas.click({ position: { x: x * bounds.width / 450, y: y * bounds.height / 800 } })
  await canvas.press('ArrowRight')
  await canvas.press('ArrowRight')
  await canvas.press('r')
  expect((await read()).board.slice(0, 3)).toEqual([0, 0, 0])
  await canvas.press('Space')
  await canvas.press('ArrowLeft')
  await canvas.press('Space')
  await tap(90, 240)
  expect(await read()).toMatchObject({ served: 1, coins: 15 })
})

test('two taps can merge pastries, move a bun and serve it from the keyboard', async ({ page }) => {
  await page.goto('/minigames/opengame/merge-bakery/index.html?lang=zh')
  const canvas = page.locator('canvas')
  const bounds = (await canvas.boundingBox())!
  const cell = (column: number) => canvas.click({ position: { x: (80 + 97 * column) * bounds.width / 450, y: 410 * bounds.height / 800 } })
  const read = () => page.evaluate(() => {
    type Frame = Window & { __omGame: { getState(): { board: number[]; picked: number; served: number } } }
    return (window as unknown as Frame).__omGame.getState()
  })
  await cell(0)
  expect((await read()).picked).toBe(0)
  await cell(1)
  expect((await read()).board.slice(0, 3)).toEqual([-1, 1, 1])
  await cell(1)
  await cell(0)
  expect((await read()).board.slice(0, 3)).toEqual([1, -1, 1])
  await canvas.press('ArrowRight')
  await canvas.press('1')
  expect((await read()).served).toBe(1)
})

test('core defense can be switched on the field without stealing space from auto-aim', async ({ page }) => {
  await page.goto('/minigames/opengame/starlight-bastion/index.html?lang=zh')
  await page.locator('#start').click()
  const mode = page.locator('#priority')
  await mode.click()
  await expect(mode).toHaveAttribute('aria-pressed', 'true')
  await expect(mode).toContainText('护核')
  await expect(page.locator('canvas')).toBeFocused()
  await page.keyboard.press('c')
  await expect(mode).toHaveAttribute('aria-pressed', 'false')
})

test('temple braking reduces momentum on both keyboard and touch', async ({ browser }) => {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } })
  try {
    await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
    await page.goto('/minigames/opengame/tilt-temple/index.html')
    const speed = () => page.evaluate(() => {
      type Frame = Window & { stationGame: { state(): { ball: { vx: number } } } }
      return (window as unknown as Frame).stationGame.state().ball.vx
    })
    for (const brake of ['keyboard', 'touch']) {
      await page.keyboard.down('ArrowRight')
      await page.clock.runFor(280)
      await page.keyboard.up('ArrowRight')
      const moving = await speed()
      expect(moving).toBeGreaterThan(50)
      if (brake === 'keyboard') await page.keyboard.press('Space')
      else await page.locator('canvas').tap()
      expect(await speed()).toBeLessThan(moving / 4)
    }
  } finally { await page.close() }
})

test('Lantern Hop spends a full light once and resets it on replay', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 })
  await page.addInitScript(() => { Math.random = () => .5 })
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.goto('/minigames/opengame/lantern-hop/index.html?lang=en')
  await expect(page.locator('#start')).toBeEnabled()
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'))
  await page.locator('#start').click()
  // With midpoint draws each roof after the first has a 118.5 gap and 425 width.
  let elapsed = 0
  for (let i = 0; i < 4; i++) {
    const distance = 924 - 1280 * .22 - 25 + i * 543.5
    const jumpAt = Math.round(1000 * (Math.sqrt(250 ** 2 + 3.6 * distance) - 250) / 1.8)
    await page.clock.runFor(jumpAt - elapsed)
    await page.keyboard.down('Space')
    await page.clock.runFor(240)
    await page.keyboard.up('Space')
    elapsed = jumpAt + 240
  }
  await page.clock.runFor(1200)
  await expect(page.locator('.notice')).toContainText('Rescue ready')
  await page.clock.runFor(5000)
  await expect(page.locator('.description')).toContainText('1 rescue')
  await page.locator('#start').click()
  await expect(page.locator('.notice')).toContainText('0 / 8')
})

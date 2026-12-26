import { expect, test, type Locator, type Page } from '@playwright/test'
import { openGameShelf } from '../src/web/minigames/openGameShelf'
import chessSolutions from './fixtures/minigames/chess-mates.json' with { type: 'json' }
import xiangqiSolutions from './fixtures/minigames/xiangqi-mates.json' with { type: 'json' }
import goSolutions from './fixtures/minigames/go-solutions.json' with { type: 'json' }
import gomokuSolutions from './fixtures/minigames/gomoku-solutions.json' with { type: 'json' }
import halmaSolutions from './fixtures/minigames/halma-solutions.json' with { type: 'json' }

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

const tables = ['doudizhu', 'guandan', 'shuangkou', 'big-two', 'tractor']
const games = ['1024', 'kenken', 'sudoku', 'minesweeper', 'crystal-cascade', 'gomoku', 'chess', 'xiangqi', 'go', 'halma', 'mistvale', 'jump',
  ...tables, 'bridge', 'spider', 'three-kingdoms', 'freecell', 'holdem', 'glyph-garden', 'gate-legion', 'sky-runner', 'hero-towers', 'kingdom-towers', 'horde-rush', 'dragon-claw', 'flying-dragon-legion', 'star-claw', 'interstellar-defense', 'kingdom-guardian', 'firefly-glen',
  ...openGameShelf.map(game => game.id)]

async function touchGame(page: Page, game: string, screen: Locator) {
  const embedded = openGameShelf.find(entry => entry.id === game)
  if (embedded) {
    await screen.locator('[data-game-action=start]').tap()
    await screen.locator('[data-game-action=pause]').tap()
    await expect(screen).toHaveAttribute('data-phase', 'paused')
    const landscape = screen.getByRole('button', { name: '横屏', exact: true })
    if (embedded.layout === 'wide') {
      await landscape.tap()
      await expect.poll(() => screen.frameLocator('iframe').locator('html').evaluate(() => innerWidth > innerHeight)).toBe(true)
      await screen.getByRole('button', { name: '退出横屏' }).tap()
      await expect(screen).toHaveAttribute('data-phase', 'paused')
    } else await expect(landscape).toHaveCount(0)
  } else if (game === 'mistvale') {
    const field = screen.frameLocator('iframe')
    await field.locator('[data-do="menu"]').tap()
    await expect(field.locator('dialog.menu')).toBeVisible()
    await field.locator('[data-do="close"]').first().tap()
  } else if (game === 'spider' || game === 'freecell') {
    await screen.locator('[data-sol-action="hint"]').tap()
    await screen.locator('[data-sol-action="apply"]').tap()
    await expect(screen.locator('.solitaire-game')).toHaveAttribute('data-moves', '1')
    await screen.locator('[data-sol-action="undo"]').tap()
    await expect(screen.locator('.solitaire-game')).toHaveAttribute('data-moves', '0')
  } else if (tables.includes(game) || game === 'bridge' || game === 'three-kingdoms' || game === 'holdem') {
    const auto = screen.locator(game === 'bridge' ? '.bridge-auto' : '[data-action=auto]')
    await auto.tap()
    await expect(auto).toHaveAttribute('aria-pressed', 'true')
    await auto.tap()
  } else if (game === 'minesweeper' || game === 'crystal-cascade') {
    await screen.getByRole('button', { name: '3D', exact: true }).tap()
    await expect(screen.locator('[data-view="3d"]')).toBeVisible({ timeout: 30_000 })
  } else if (game === 'sudoku' || game === 'kenken') {
    const cell = screen.locator('.number-square:not([data-fixed])').first()
    await cell.tap()
    await screen.locator('.number-keypad button').first().tap()
    await expect(cell.locator('span')).toHaveText('1')
  } else if (game === 'chess' || game === 'xiangqi') {
    const move = Object.keys((game === 'chess' ? chessSolutions : xiangqiSolutions)[0])[0]
    await screen.locator('[data-square="' + move.slice(0, 2) + '"]').tap()
    await screen.locator('[data-square="' + move.slice(2, 4) + '"]').tap()
    await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
  } else if (game === 'gomoku' || game === 'go' || game === 'halma') {
    const first = (game === 'go' ? goSolutions : game === 'gomoku' ? gomokuSolutions : halmaSolutions)[0][0]
    for (const point of Array.isArray(first) ? first : [first]) await screen.locator('[data-point="' + point + '"]').tap()
    await expect(screen.getByRole('button', { name: '悔棋' })).toBeEnabled()
  } else if (game === '1024') {
    const positions = () => screen.locator('.merge-slot').evaluateAll(slots => slots.map(s => s.textContent).join('/'))
    const before = await positions()
    for (const button of await screen.locator('.merge-arrows button').all()) {
      await button.tap()
      if (await positions() !== before) break
    }
    expect(await positions()).not.toBe(before)
  } else if (game === 'jump') {
    await screen.locator('.jump-charge').tap()
    await expect(screen.locator('.mini-jump')).not.toHaveAttribute('data-phase', 'ready')
  } else if (game === 'sky-runner') {
    await screen.locator('.sr-overlay button').tap()
    const lane = screen.locator('.sr-lanes button').first()
    await lane.tap()
    await expect(lane).toHaveAttribute('aria-pressed', 'true')
  } else if (game === 'hero-towers') {
    await screen.getByRole('button', { name: '开始布防' }).tap()
    const whirlwind = screen.getByRole('button', { name: /^旋风斩/ })
    await whirlwind.tap()
    await expect(whirlwind).toHaveAttribute('data-cooling', 'true')
  } else if (game === 'kingdom-towers') {
    const battle = screen.frameLocator('iframe')
    await battle.getByRole('button', { name: '开始布防' }).tap({ timeout: 45_000 })
    const whirlwind = battle.getByRole('button', { name: /^旋风斩/ })
    await whirlwind.tap()
    await expect(whirlwind).toHaveAttribute('data-cooling', 'true', { timeout: 30_000 })
  } else if (game === 'horde-rush') {
    await screen.getByRole('button', { name: '开战' }).tap()
    const tower = screen.locator('[data-ware=arrow]')
    await tower.tap()
    await expect(tower).toHaveAttribute('aria-pressed', 'true')
    await expect(screen.getByTestId('horde-rush')).toHaveAttribute('data-tool', 'build')
    await screen.locator('[data-act=cancel]').tap()
    await expect(screen.getByTestId('horde-rush')).not.toHaveAttribute('data-tool')
  } else if (game === 'flying-dragon-legion') {
    const battle = screen.frameLocator('iframe')
    await battle.locator('.world[data-backend]').waitFor({ timeout: 45_000 })
    await battle.locator('.orders').getByRole('button', { name: /^建造/ }).tap()
    await battle.locator('.orders').getByRole('button', { name: /^龙爪兵营/ }).tap()
    await expect(battle.locator('.guide')).toContainText('风弩营')
  } else if (game === 'dragon-claw') {
    await screen.getByRole('button', { name: '开战' }).tap()
    await screen.getByRole('button', { name: '空地 1', exact: true }).tap()
    await screen.getByRole('button', { name: /^龙爪兵营/ }).tap()
    await expect(screen.getByRole('button', { name: /^龙爪兵营 1 级/ })).toBeVisible()
  } else if (game === 'star-claw') {
    await screen.getByRole('button', { name: '开战' }).tap()
    await screen.locator('.sc-build').tap()
    await screen.locator('.sc-card').first().tap()
    await screen.getByRole('button', { name: '自动摆放' }).tap()
    await expect(screen.getByRole('button', { name: /^步兵营，1 级/ })).toBeVisible()
  } else if (game === 'interstellar-defense') {
    const battle = screen.frameLocator('iframe')
    // Somebody tells the player first what this battle is about.
    await battle.getByRole('button', { name: '跳过' }).tap({ timeout: 45_000 })
    await battle.locator('.df-go:enabled').tap({ timeout: 45_000 })
    await battle.locator('.df-build').tap()
    await battle.locator('.df-card').first().tap()
    await battle.getByRole('button', { name: '自动摆放' }).tap()
    // The camp stands at once; on a crowded machine without a graphics card the answer alone can take seconds.
    await expect(battle.getByRole('button', { name: /^卫队兵营，1 级/ })).toBeVisible({ timeout: 30_000 })
  } else if (game === 'kingdom-guardian') {
    const battle = screen.frameLocator('iframe').getByTestId('kingdom-guardian')
    await battle.locator('[data-act=begin]:enabled').tap({ timeout: 45_000 })
    await battle.locator('[data-ware=arrow]').tap()
    await expect(battle).toHaveAttribute('data-tool', 'build', { timeout: 30_000 })
  } else if (game === 'firefly-glen') {
    await screen.getByRole('button', { name: '开始', exact: true }).tap()
    await screen.getByRole('button', { name: /^清风/ }).tap()
    await expect(screen.getByTestId('firefly-glen')).toHaveAttribute('data-aim', 'breeze')
    await screen.getByRole('button', { name: '取消' }).tap()
    await expect(screen.getByTestId('firefly-glen')).not.toHaveAttribute('data-aim')
  } else if (game === 'gate-legion') {
    await screen.getByRole('button', { name: '带队出发' }).tap()
    await screen.getByRole('button', { name: '暂停' }).tap()
    await expect(screen.locator('.gate-legion')).toHaveAttribute('data-phase', 'paused')
  } else {
    await screen.getByRole('button', { name: '开始游戏' }).tap()
    await screen.locator('.glyph-board button').first().tap()
    await expect(screen.locator('.glyph-board button').first()).toHaveAttribute('aria-pressed', 'true')
  }
}

for (const device of [
  { name: 'portrait phone with viewport fullscreen', viewport: { width: 390, height: 844 }, native: false },
  { name: 'landscape tablet with native fullscreen', viewport: { width: 1024, height: 768 }, native: true },
]) {
  test.describe(device.name, () => {
    test.use({ viewport: device.viewport, isMobile: true, hasTouch: true })
    test(`all ${games.length} games accept touch in fullscreen and return to the current game`, async ({ page }) => {
      // The 3D games take up to thirty seconds each without a graphics card, most others three.
      test.setTimeout(games.length * 10_000)
      if (!device.native) await page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }))
      for (const id of games) await test.step(id, async () => {
        const player = page.locator('.mini-game-screen, .open-game-player')
        await page.goto('/#minigames')
        await expect(player).toHaveCount(0)
        await page.goto('/#minigames/' + id + (id === '1024' || id === 'lantern-hop' ? '' : '/1'))
        // Some games scroll themselves into view as they appear, and a finger already on its way would miss the button.
        // Without a graphics card a 3D scene takes over five seconds to appear, and the change to fullscreen up to seven.
        await expect(player).toBeVisible({ timeout: 30_000 })
        await expect(page.locator('.mini-workbench .loading')).toHaveCount(0, { timeout: 30_000 })
        await player.getByRole('button', { name: '全屏', exact: true }).tap()
        await expect(player).toHaveAttribute('data-fullscreen', 'true')
        if (device.native) await expect.poll(() => player.evaluate(el => document.fullscreenElement === el), { timeout: 30_000 }).toBe(true)
        const bounds = await player.evaluate(el => {
          const { width, height } = el.getBoundingClientRect()
          return [Math.abs(innerWidth - width), Math.abs(innerHeight - height), el.scrollWidth - el.clientWidth]
        })
        expect(Math.max(...bounds)).toBeLessThanOrEqual(2)
        await touchGame(page, id, player)
        await player.getByRole('button', { name: '退出全屏', exact: true }).tap()
        await expect(player).not.toHaveAttribute('data-fullscreen')
        await expect(page.getByRole('link', { name: '返回小游戏', exact: true })).toBeVisible()
      })
    })
  })
}

test.describe('rotating a touch device', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  test('keeps the edited puzzle and a reachable fullscreen control on rotation', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }))
    await page.goto('/#minigames/sudoku/1')
    const surface = page.locator('.mini-game-screen')
    const cell = surface.locator('.number-square:not([data-fixed])').first()
    await cell.tap()
    await surface.locator('.number-keypad button').nth(3).tap()
    await surface.getByRole('button', { name: '全屏', exact: true }).tap()
    for (const viewport of [{ width: 844, height: 390 }, { width: 768, height: 1024 }]) {
      await page.setViewportSize(viewport)
      await expect(cell.locator('span')).toHaveText('4')
      await expect(surface.getByRole('button', { name: '退出全屏' })).toBeInViewport()
      const overflow = await surface.locator('.mini-play-content').evaluate(el => el.scrollWidth - el.clientWidth)
      expect(overflow).toBeLessThanOrEqual(1)
    }
    await page.keyboard.press('Escape')
    await expect(surface).not.toHaveAttribute('data-fullscreen')
    await expect(cell.locator('span')).toHaveText('4')
  })
})

test.describe('drag-controlled games on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  for (const game of ['slime-swell', 'tilt-temple']) {
    test(game + ' responds to a held finger drag inside the fullscreen game', async ({ page }) => {
      await page.goto('/#minigames/' + game + '/1')
      const player = page.locator('.open-game-player')
      await player.getByRole('button', { name: '全屏', exact: true }).tap()
      await player.locator('[data-game-action=start]').tap()
      const canvas = player.frameLocator('iframe').locator('canvas')
      const box = (await canvas.boundingBox())!
      const xPosition = () => canvas.evaluate(() => {
        type MovingGame = typeof window & { stationGame: { state(): { ball?: { x: number }; position?: { x: number } } } }
        const state = (window as MovingGame).stationGame.state()
        return (state.ball ?? state.position)!.x
      })
      const start = await xPosition()
      const touch = await page.context().newCDPSession(page)
      const y = box.y + box.height / 2
      try {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y }] })
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.width * .8, y }] })
        await expect.poll(xPosition).toBeGreaterThan(start + 4)
      } finally {
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await touch.detach()
      }
    })
  }
})

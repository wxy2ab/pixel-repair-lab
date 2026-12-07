import { test, expect, type Page } from '@playwright/test'

type State = {
  phase: string; elapsed: number; score: number; position: { x: number; y: number }
  rank: number; volume: number; assetsReady: number; level: number; rods: number[][]; moves: number
  cleared: number; ball: { x: number; y: number; vx: number; vy: number }; deaths: number; stars: number[]
}
type LocalGame = Window & {
  stationGame: { state(): State; phase(): string; start(): void; pause(): void; resume(): void; setLocale(lang: string): void }
}
const state = (page: Page) => page.evaluate(() => (window as unknown as LocalGame).stationGame.state())
async function open(page: Page, id: string) {
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
  await page.goto('/minigames/opengame/' + id + '/index.html?lang=en')
  await expect.poll(() => page.evaluate(() => (window as unknown as LocalGame).stationGame?.phase())).toBe('ready')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  const canvas = page.locator('canvas')
  const layout = await canvas.evaluate(element => {
    const box = element.getBoundingClientRect()
    return { ratio: box.width / box.height, fits: box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1 }
  })
  expect(layout.ratio).toBeCloseTo(9 / 16, 2); expect(layout.fits).toBe(true)
  await canvas.focus()
}
async function replay(page: Page) {
  await page.keyboard.press('Enter')
  const restarted = await state(page)
  expect(restarted.phase).toBe('playing')
  expect(restarted.elapsed).toBe(0)
  expect(restarted.score).toBe(0)
}

test('Slime Swell grows by steering, freezes the clock and ranks the four slimes at the end', async ({ page }) => {
  test.setTimeout(90000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    let seed = 19
    Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32 }
  })
  await open(page, 'slime-swell')
  expect((await state(page)).assetsReady).toBe(13)
  await page.keyboard.down('ArrowRight'); await page.clock.runFor(900); await page.keyboard.up('ArrowRight')
  const moved = await state(page)
  expect(moved.position.x).toBeGreaterThan(700); expect(moved.volume).toBeGreaterThan(120)
  await page.evaluate(() => { const game = (window as unknown as LocalGame).stationGame; game.pause(); game.pause(); game.setLocale('zh') })
  await expect(page.locator('canvas')).toHaveAccessibleName(/史莱姆膨胀城/)
  await page.clock.runFor(1500)
  expect((await state(page)).elapsed).toBe(moved.elapsed)
  await page.evaluate(() => (window as unknown as LocalGame).stationGame.resume())
  for (const direction of ['ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) {
    await page.keyboard.down(direction); await page.clock.runFor(2900); await page.keyboard.up(direction)
  }
  await page.clock.runFor(42_000)
  const final = await state(page)
  expect(final.phase).toBe('won'); expect(final.rank).toBe(1); expect(final.score).toBe(final.volume)
  await replay(page)
  expect((await state(page)).volume).toBe(120)
  expect(errors).toEqual([])
})

test.describe('Sort Stack touchscreen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  test('touch pours, rejects a mismatched target and undoes before five solved boards settle', async ({ page }) => {
    test.setTimeout(90000)
    await open(page, 'sort-stack')
    const field = page.locator('canvas'), bounds = (await field.boundingBox())!
    const tap = (x: number, y: number) => field.tap({ position: { x: x * bounds.width / 450, y: y * bounds.height / 800 } })
    const initial = (await state(page)).rods
    await tap(99, 325); await tap(225, 325)
    expect((await state(page)).moves).toBe(0)
    await tap(150, 550)
    expect((await state(page)).moves).toBe(1)
    await tap(225, 680)
    expect((await state(page)).rods).toEqual(initial)
    const solutions = [
      '14 31 23 24 12 31 34 23 12 14', '14 21 32 34 13 21 24 32 13 14',
      '14 31 23 24 12 31 34 23 12 14', '15 41 34 23 25 12 41 34 35 23 12 41 45',
      '15 16 36 35 23 12 31 23 25 26 43 41 46 45',
    ]
    for (const [i, route] of solutions.entries()) {
      expect((await state(page)).level).toBe(i + 1)
      for (const move of route.split(' ')) { await page.keyboard.press(move[0]); await page.keyboard.press(move[1]) }
      await page.clock.runFor(750)
    }
    const final = await state(page)
    expect(final.phase).toBe('won'); expect(final.cleared).toBe(5); expect(final.moves).toBe(57)
    await replay(page); expect((await state(page)).rods).toEqual(initial)
  })
})

test('Tilt Temple supports drag and keyboard, keys open each portal and all three timed stages can be cleared', async ({ page }) => {
  test.setTimeout(90000)
  await open(page, 'tilt-temple')
  const bounds = (await page.locator('canvas').boundingBox())!
  const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60, y)
  await page.clock.runFor(450); await page.mouse.up()
  expect((await state(page)).ball.x).toBeGreaterThan(125)
  const routes = [
    [[330,177],[330,285],[185,285],[185,505],[335,520],[335,642]],
    [[355,180],[357,326],[148,326],[148,503],[110,510],[355,505],[355,650],[330,650]],
    [[113,317],[350,318],[360,450],[146,450],[146,561],[335,560],[335,655]],
  ]
  const held = new Set<string>()
  for (const [stage, points] of routes.entries()) {
    for (const [gx, gy] of points) {
      let steps = 0
      for (; steps < 80; steps++) {
        const { level, phase, ball } = await state(page)
        if (level !== stage + 1 || phase !== 'playing' || Math.hypot(gx - ball.x, gy - ball.y) <= 7) break
        // Ease off each axis before reaching the waypoint; the released marble retains momentum.
        const dx = gx - ball.x - ball.vx * .31, dy = gy - ball.y - ball.vy * .31
        const target = new Set<string>()
        if (Math.abs(dx) > 4) target.add(dx > 0 ? 'ArrowRight' : 'ArrowLeft')
        if (Math.abs(dy) > 4) target.add(dy > 0 ? 'ArrowDown' : 'ArrowUp')
        for (const key of held) if (!target.has(key)) { await page.keyboard.up(key); held.delete(key) }
        for (const key of target) if (!held.has(key)) { await page.keyboard.down(key); held.add(key) }
        await page.clock.runFor(96)
      }
      expect(steps).toBeLessThan(80)
    }
  }
  for (const key of held) await page.keyboard.up(key)
  const final = await state(page)
  expect(final.phase).toBe('won'); expect(final.stars).toEqual([3, 3, 3]); expect(final.deaths).toBe(0)
  await replay(page)
  expect((await state(page)).ball).toMatchObject({ x: 110, y: 175 })
})

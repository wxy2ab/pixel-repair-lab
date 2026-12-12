import { expect, test, type Page } from '@playwright/test'
import { jumpRoute, maxDistance, maxHoldMs } from '../src/web/minigames/jumpRules'
import { gateDistance, legionCourse, marchSpeed, passLegionGate } from '../src/web/minigames/gate-legion-rules'
import { newSkyRun, stepSkyRun } from '../src/web/minigames/sky-runner-rules'
import { settleGarden, startGarden, swapFlowers } from '../src/web/minigames/glyph-garden-rules'

test.use({ reducedMotion: 'reduce' })
async function open(page: Page, game: string, level: number) {
  await page.goto('/#minigames/' + game + '/' + level)
  await expect(page.locator('.mini-stage-count')).toContainText('0 / 50')
  const now = new Date('2026-01-01T12:00:00Z')
  await page.clock.install({ time: now })
  await page.clock.pauseAt(new Date(now.valueOf() + 1000))
}
async function cleared(page: Page) {
  await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
  // Let the lazy game screen finish rendering in the new document.
  await page.clock.resume()
  await page.reload()
  await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
}

test('land on the flag in a numbered jump route and keep its completion after reload', async ({ page }) => {
  const level = 50, pads = jumpRoute(level)
  await open(page, 'jump', level)
  const game = page.locator('.mini-jump')
  const charge = game.getByRole('button', { name: '按住蓄力', exact: true })
  let x = 0, y = 0
  await charge.focus()
  for (const target of pads.slice(1)) {
    const gap = Math.hypot(target.x - x, target.y - y)
    const ms = Math.round(maxHoldMs * gap / maxDistance)
    await page.keyboard.down('Space')
    await page.clock.runFor(ms)
    await page.keyboard.up('Space')
    await page.clock.runFor(900)
    x += (target.x - x) * (maxDistance * ms / maxHoldMs) / gap
    y += (target.y - y) * (maxDistance * ms / maxHoldMs) / gap
  }
  await expect(game).toHaveAttribute('data-phase', 'won')
  await expect(game.locator('.jump-result')).toContainText('全程正中')
  await expect(game.locator('.jump-result a')).toHaveAttribute('href', '#minigames')
  await cleared(page)
})

test('the legion camp uses the selected gate pairs and garrison', async ({ page }) => {
  const level = 32, course = legionCourse(level)
  await open(page, 'gate-legion', level)
  const game = page.getByTestId('gate-legion')
  await expect(game.locator('.gate-legion-help')).toContainText(String(course.garrison))
  await game.getByRole('button', { name: '带队出发' }).click()
  let army = course.initialArmy, travel = 0
  for (const [i, pair] of course.pairs.entries()) {
    const [left, right] = pair.map(op => passLegionGate(army, op))
    await game.locator('canvas').press(left >= right ? 'ArrowLeft' : 'ArrowRight')
    const next = (gateDistance(i) + 10) / marchSpeed * 1000
    await page.clock.runFor(Math.round(next) - travel)
    travel = Math.round(next)
    army = Math.max(left, right)
    await expect(game).toHaveAttribute('data-army', String(army))
  }
  await page.clock.runFor(5500)
  await expect(game).toHaveAttribute('data-phase', 'won')
  await expect(game.locator('.gate-legion-review li')).toHaveCount(course.pairs.length)
  await expect(game.locator('.gate-legion-outcome a')).toHaveAttribute('href', '#minigames/gate-legion/33')
  await cleared(page)
})

test('the skyline gallery entry opens a campaign track with pickups and a finish line', async ({ page }) => {
  await page.goto('/#minigames')
  await page.getByRole('link', { name: '霓虹天际跑者', exact: true }).click()
  await expect(page).toHaveURL(/#minigames\/sky-runner\/1$/)
  const run = newSkyRun(1)
  const game = page.getByTestId('sky-runner')
  await expect(game).toContainText(String(run.course!.finish))
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
  await game.getByRole('button', { name: '开始滑行' }).click()
  run.phase = 'running'
  for (const row of run.course!.rows) {
    const reward = row.tiles.find(tile => tile.kind === 'coin' || tile.kind === 'boost')!
    await game.locator('.sr-lanes button').nth(reward.lane).click()
    run.lane = reward.lane
    let ms = 0
    while (run.distance < row.at + 9) { stepSkyRun(run, .016); ms += 16 }
    await page.clock.runFor(ms)
  }
  await page.clock.runFor(4000)
  await expect(game).toHaveAttribute('data-phase', 'won')
  await expect(game.locator('.sr-result')).toContainText('全程无碰撞')
  await expect(game.locator('.sr-overlay a')).toHaveAttribute('href', '#minigames/sky-runner/2')
  await cleared(page)
})

test('level one requires the flower orders and the score before offering the next garden', async ({ page }) => {
  await open(page, 'glyph-garden', 1)
  const game = page.getByTestId('glyph-garden')
  await game.getByRole('button', { name: '开始游戏', exact: true }).click()
  let state = startGarden(Math.random, 1)
  // The route fills all twelve orders while playing through the first frost and the sixth flower color.
  const route = [
    [29, 30], [18, 25], [17, 18], [16, 17], [23, 30], [21, 22], [19, 20],
    [37, 38], [38, 39], [10, 11], [29, 30], [3, 10], [4, 5], [20, 27],
  ]
  for (const [turn, [from, to]] of route.entries()) {
    const before = state
    state = swapFlowers(state, from, to)
    expect(state.moves).toBe(before.moves - 1)
    while (state.matched.length) state = settleGarden(state)
    for (const cell of [from, to]) await game.locator(`[data-flower-cell="${cell}"]`).click()
    for (let bloom = before.refills; bloom < state.refills; bloom++) await page.clock.runFor(120)
    await expect(game.locator('[data-stat="orders"]')).toHaveText(state.ordersFilled + ' / 12')
    if (turn < route.length - 1) {
      await expect(game).toHaveAttribute('data-phase', 'play')
      await expect(page.locator('.mini-stage-count')).toContainText('0 / 50')
    }
  }
  await expect(game.locator('[data-stat="score"]')).toHaveText('8,120')
  await expect(game.locator('[data-stat="moves"]')).toHaveText('6')
  await expect(game).toHaveAttribute('data-phase', 'won')
  const next = game.locator('.glyph-overlay').getByRole('link', { name: '下一关', exact: true })
  await expect(next).toHaveAttribute('href', '#minigames/glyph-garden/2')
  await next.click()
  await expect(page).toHaveURL(/#minigames\/glyph-garden\/2$/)
  await expect(game).toHaveAttribute('data-phase', 'ready')
  await cleared(page)
})

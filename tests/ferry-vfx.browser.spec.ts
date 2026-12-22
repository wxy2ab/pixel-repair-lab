import { expect, test, type Locator, type Page } from '@playwright/test'
import { gameFactoryProbe } from './helpers/gameFactory'

test.use({
  reducedMotion: 'no-preference',
  launchOptions: { args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    ...(['darwin', 'win32'].includes(process.platform) ? ['--disable-gpu-compositing'] : []),
  ] },
})

async function openFerry(page: Page, view: '2d' | '3d', level: string) {
  await page.addInitScript(mode => {
    localStorage.setItem('pixel-repair-lab:locale', 'zh')
    localStorage.setItem('pixel-repair-lab:board-view', mode)
  }, view)
  await page.goto('/#challenge-browse')
  await page.locator('#challenge-browse [data-challenge-level="' + level + '"]').click({ timeout: 30_000 })
}

test('the 3D landing draws GameFactory particles and respects live reduced-motion changes', async ({ page }) => {
  test.slow()
  await openFerry(page, '3d', 'challenge-ferry-crossing')
  test.skip(!await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2'))), 'WebGL 2 unavailable')
  await expect(page.locator('.station-viewport')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  const canvas = page.getByTestId('station-3d-canvas')
  await canvas.scrollIntoViewIfNeeded()
  const probe = await gameFactoryProbe(canvas)
  await expect.poll(async () => (await probe.jsonValue()).changed).toBeGreaterThan(5)
  const count = async () => (await probe.jsonValue()).particles
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(count).toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect.poll(count).toBeGreaterThan(0)
  await expect(canvas).toBeVisible()
})

function glowAt(board: Locator, x: number, y: number, rows = 5) {
  return board.locator('canvas.ferry-turn-effects').evaluate((canvas: HTMLCanvasElement, cell) => {
    // Include the sparks that fan out around each tile on these seven-column maps.
    const w = canvas.width / 7, h = canvas.height / cell.rows
    const pixels = canvas.getContext('2d')!.getImageData((cell.x - .4) * w, (cell.y - .4) * h, 1.8 * w, 1.8 * h)
    return pixels.data.some((v, i) => i % 4 === 3 && v > 10)
  }, { x, y, rows })
}

test('the phone shows the pulse bridge and landing above the play controls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openFerry(page, '2d', 'challenge-ferry-early-pulse')
  const brief = page.getByTestId('mission-brief')
  await expect(brief.locator('.mission-brief__goal')).toContainText('登船点')
  await expect.poll(async () => {
    const dock = await page.locator('.tile--exit').boundingBox()
    const bridge = await page.locator('.tile[data-device="cannon"]').last().boundingBox()
    const toolbar = await page.getByTestId('play-toolbar').boundingBox()
    return Boolean(dock && bridge && toolbar && bridge.y >= 0 && dock.y + dock.height <= toolbar.y)
  }).toBe(true)
  await brief.getByRole('button', { name: '查看规则' }).click()
  await expect(brief.locator('.mission-brief__rules')).toContainText('北桥')
})

test('the early bridge lights up only on the firing turn and keeps its warning with motion reduced', async ({ page }) => {
  test.slow()
  await openFerry(page, '2d', 'challenge-ferry-early-pulse')
  const board = page.locator('.board-panel .tilemap')
  const pulse = board.locator('.tile[data-hazard="cannon"][data-x="3"][data-y="1"]')
  const step = page.getByTestId('play-toolbar').getByRole('button', { name: '单步执行', exact: true })
  for (let i = 0; i < 2; i++) await page.locator('[data-add-card="wait"]').click()
  await step.click()
  await expect(pulse).toBeVisible()
  const bridge = () => glowAt(board, 3, 1, 6)
  await expect.poll(bridge).toBe(true)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(bridge).toBe(false)
  await expect(pulse).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect.poll(bridge).toBe(true)
  await step.click()
  await expect(pulse).toHaveCount(0)
  await expect.poll(bridge).toBe(false)
})

test('dragging cargo and the wall leaves two independent pickup bursts that clear on rewind', async ({ page }) => {
  test.slow()
  await page.clock.install()
  await openFerry(page, '2d', 'challenge-ferry-robot-race')
  for (const [piece, xy] of [['a', '2,1'], ['b', '1,3'], ['wall', '4,2']]) {
    const target = page.locator('[data-ferry-edit-cell="' + xy + '"]')
    await page.locator('[data-ferry-piece="' + piece + '"]').dragTo(target)
    await expect(target).toHaveAttribute('data-ferry-piece', piece)
  }
  for (const action of ['left', 'down', 'pick']) await page.locator('[data-ferry-command="' + action + '"]').click()
  await page.clock.pauseAt(await page.evaluate(() => new Date(Date.now() + 1000).toISOString()))
  await page.getByTestId('ferry-race-run').click({ force: true })
  const player = page.locator('[data-ferry-racer="player"]'), bot = page.locator('[data-ferry-racer="bot"]')
  const slider = page.getByRole('slider', { name: '回放进度' })
  const next = page.getByRole('button', { name: '下一步', exact: true })
  await slider.fill('1')
  await page.clock.runFor(700)
  expect(await glowAt(bot, 2, 1)).toBe(false)
  await next.click({ force: true })
  await expect(bot).toContainText('已取电池 1/2')
  await page.clock.runFor(160)
  expect(await glowAt(bot, 2, 1)).toBe(true)
  await page.clock.runFor(700)
  expect(await glowAt(player, 1, 3)).toBe(false)
  await next.click({ force: true })
  await expect(player).toContainText('已取电池 1/2')
  await page.clock.runFor(160)
  expect(await glowAt(player, 1, 3)).toBe(true)
  await slider.fill('0')
  await page.clock.runFor(32)
  expect(await glowAt(player, 1, 3)).toBe(false)
  await expect(player.locator('.ferry-battery')).toHaveCount(2)
  await expect(bot.locator('.ferry-battery')).toHaveCount(2)
})

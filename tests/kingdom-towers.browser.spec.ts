// Kingdom Towers shares its pages with Hero Towers, whose own tests cover them in depth. Here is what only the new game has to prove: its
// page opens and plays, on a phone too, its progress stays apart from the older game's, and the gallery hears of a victory in the frame.
import { expect, test } from '@playwright/test'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { CheckpointEngine, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { STEP } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'

const url = '/games/kingdom-towers/index.html'
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
test.setTimeout(120_000)

/** Level 1 a moment before the helper wins it, so that the page itself has to see the victory. */
function nearVictory() {
  const engine = new CheckpointEngine(getLevel(1, 'easy')), bot = new Bot(engine)
  let checkpoint = saveCheckpoint(engine)
  for (let i = 0; i < 18000 && engine.phase !== 'won'; i++) {
    bot.think(STEP)
    if (engine.wave === engine.waveCount && i % 15 === 0) checkpoint = saveCheckpoint(engine)
    engine.step()
    engine.drainEvents()
  }
  expect(engine.phase).toBe('won')
  return checkpoint
}

test('the shelf leads to a title page without a painting, and to a campaign that begins at the beginning', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // Whoever has come far in Hero Towers has not come far here.
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:minigames:hero-towers:cleared', '{"1":0,"2":0,"3":0}'))
  await page.goto('/#minigames/full')
  await page.getByRole('link', { name: '王国塔防', exact: true }).click()
  await expect(page).toHaveURL(/games\/kingdom-towers\/index.html/)
  await expect(page.getByRole('heading', { name: '王国塔防' })).toBeVisible()
  await expect(page.locator('.menu-option')).toHaveCount(3)
  // Without a graphics card the battle behind the menu would only jerk along: a still of it stays, and there is no quality to choose.
  const still = page.locator('.painting img')
  await expect.poll(() => still.evaluate((img: HTMLImageElement) => img.complete && img.naturalHeight > img.naturalWidth)).toBe(true)
  await expect(page.locator('.painting')).not.toHaveAttribute('data-live')
  await expect(page.getByRole('button', { name: '画质' })).toHaveCount(0)
  await page.getByText('故事模式').click()
  await page.getByText('打开大地图').click()
  await expect(page.locator('.beacon')).toHaveCount(20)
  await expect(page.locator('.missions button:enabled')).toHaveCount(1)
})

test('a battle can be left, reloaded and taken up again, and Hero Towers knows nothing of it', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.setViewportSize({ width: 960, height: 600 })
  await page.goto(url)
  await page.getByText('无尽模式').click()
  await page.getByText('进入战场').click()
  const game = page.getByTestId('hero-towers')
  await game.getByText('开始布防').click({ timeout: 60_000 })
  await game.locator('canvas').focus()
  await page.keyboard.press('t')
  await game.getByRole('button', { name: /^箭塔/ }).first().click()
  await expect(game).toHaveAttribute('data-towers', '1')
  await game.locator('.ht-call').click()
  await expect(game).toHaveAttribute('data-wave', '1')
  await page.keyboard.press('p')
  await game.getByText('保存并返回主菜单').click()
  await page.reload()
  await page.getByText('读取存档').click()
  await page.locator('button.slot').click()
  await expect(game).toHaveAttribute('data-overlay', 'pause', { timeout: 60_000 })
  await expect(game).toHaveAttribute('data-towers', '1')
  await game.getByRole('button', { name: '继续', exact: true }).click()
  await expect(game).toHaveAttribute('data-overlay', 'none')
  await page.goto('/games/hero-towers/index.html')
  await page.getByText('读取存档').click()
  await expect(page.locator('.slot.empty')).toHaveCount(2)
  expect(errors).toEqual([])
})

test('a victory opens the next stage and counts for this game alone', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 600 })
  await page.goto(url)
  await page.evaluate(slot => localStorage.setItem('kingdom-towers:beacons:story', slot), JSON.stringify({ battle: nearVictory(), auto: 'all', at: Date.now() }))
  await page.getByText('读取存档').click()
  await page.locator('button.slot').click()
  await page.getByRole('button', { name: '继续', exact: true }).click({ timeout: 60_000 })
  await page.getByText('返回大地图').click({ timeout: 60_000 })
  await expect(page.locator('.missions button:enabled')).toHaveCount(2)
  const won = (game: string) => page.evaluate(id => localStorage.getItem('pixel-repair-lab:mini-campaign:won:mini-' + id + '-01'), game)
  expect(await won('kingdom-towers')).toBe('1')
  expect(await won('hero-towers')).toBeNull()
})

test('in the gallery a phone plays the battle in its frame by touch, and the shelf hears of the victory', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    await page.goto('/#minigames/kingdom-towers/1')
    const count = page.locator('.mini-stage-count'), frame = page.frameLocator('iframe[title="王国塔防"]'), game = frame.getByTestId('hero-towers')
    await expect(count).toHaveText('已通关 0 / 80')
    await game.getByRole('button', { name: '开始布防' }).tap({ timeout: 60_000 })
    await expect(game).toHaveAttribute('data-overlay', 'none')
    const whirlwind = game.getByRole('button', { name: /^旋风斩/ })
    await whirlwind.tap()
    await expect(whirlwind).toHaveAttribute('data-cooling', 'true', { timeout: 30_000 })
    for (const button of await game.locator('.ht-top button, .ht-herobar button').all()) await expect(button).toBeInViewport()
    expect(await game.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    // What the frame reports about another level does not count.
    const tell = (level: number) => game.evaluate((_, level) => window.parent.postMessage({ game: 'kingdom-towers', type: 'won', level }, location.origin), level)
    await tell(2)
    await tell(1)
    await expect(count).toHaveText('已通关 1 / 80')
    await expect(page.locator('.mini-stage-picker summary')).toContainText('本关已通关')
  } finally { await context.close() }
})

import { expect, test, type Page } from '@playwright/test'
import { CheckpointEngine, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { ENEMIES } from '../src/web/minigames/hero-towers/enemies'
import { STEP } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'

const url = '/games/hero-towers/index.html'
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
test.setTimeout(120_000)

test('gallery launches the independent game, with touch controls, a locked campaign and a real terrain preview', async ({page}) => {
  await page.setViewportSize({width:390, height:844})
  await page.goto('/#minigames')
  await page.getByRole('link', {name:'英雄塔防', exact:true}).click()
  await expect(page).toHaveURL(/games\/hero-towers\/index.html/)
  await expect(page.locator('.menu-option')).toHaveCount(3)
  await page.getByRole('button', {name:'配乐'}).click()
  await expect(page.getByRole('button', {name:'配乐'})).toHaveAttribute('aria-pressed','false')
  await page.getByText('故事模式').click()
  await page.getByText('打开大地图').click()
  await expect(page.locator('.beacon')).toHaveCount(20)
  await expect(page.locator('.missions button:enabled')).toHaveCount(1)
  await page.locator('.beacon').last().click()
  await expect(page.locator('.missions button:enabled')).toHaveCount(0)
  await page.locator('.back').click()
  await page.getByText('无尽模式').click()
  await page.getByRole('combobox').selectOption('snow')
  await page.getByRole('button',{name:'3', exact:true}).click()
  await expect(page.locator('.preview g:has(polyline)')).toHaveCount(3)
  const before = await page.locator('.preview polyline').first().getAttribute('points')
  await page.getByText('换张地图').click()
  await expect(page.locator('.preview polyline').first()).not.toHaveAttribute('points', before!)
  await page.setViewportSize({width:844, height:390})
  await expect(page.getByText('进入战场')).toBeInViewport()
  await page.locator('.back').click()
  await page.getByText('读取存档').click()
  await expect(page.locator('.slot.empty')).toHaveCount(2)
  await page.getByRole('button',{name:'English'}).click()
  await expect(page.getByText('Load game')).toBeVisible()
})

test('save and quit, reload and resume the same endless battle with its built tower and live wave', async ({page}) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url)
  await page.getByText('无尽模式').click()
  await page.getByRole('combobox').selectOption('meadow')
  await page.getByText('进入战场').click()
  const game = page.getByTestId('hero-towers')
  await game.getByText('开始布防').click({timeout:50000})
  await game.locator('canvas').focus()
  await page.keyboard.press('t')
  await game.getByRole('button',{name:/^箭塔/}).first().click()
  await expect(game).toHaveAttribute('data-towers','1')
  await game.locator('.ht-call').click()
  await expect(game).toHaveAttribute('data-wave','1')
  await page.keyboard.press('p')
  await game.getByText('保存并返回主菜单').click()
  await page.reload()
  await page.getByText('读取存档').click()
  await expect(page.locator('button.slot')).toContainText('第 1 波')
  await page.locator('button.slot').click()
  await expect(game).toHaveAttribute('data-overlay','pause')
  await expect(game).toHaveAttribute('data-towers','1')
  await expect(game).toHaveAttribute('data-wave','1')
  await expect(game.locator('.ht-wave')).toContainText('∞')
  await game.getByRole('button',{name:'继续',exact:true}).click()
  await expect(game).toHaveAttribute('data-overlay','none')
  expect(errors).toEqual([])
})

/** A fixed tick just before the first level is won, so the UI, not the fixture, handles victory. */
function nearVictory() {
  const engine = new CheckpointEngine(getLevel(1, 'easy'))
  const bot = new Bot(engine)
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
/** Opens the title page with this battle in the story slot and picks it up. */
async function pickUp(page: Page, battle: ReturnType<typeof saveCheckpoint>, auto: string) {
  await page.goto(url)
  await page.evaluate(slot => localStorage.setItem('hero-towers:beacons:story', slot), JSON.stringify({battle, auto, at:Date.now()}))
  await page.getByText('读取存档').click()
  await page.locator('button.slot').click()
}

test('a long battle shows how far it has been played back, and loading it can be called off', async ({page}) => {
  // Ten hours in which nobody calls the first wave: several turns of work to play back, quick to prepare here.
  const engine = new CheckpointEngine(getLevel(1))
  for (let i = 0; i < 36000 / STEP; i++) { engine.step(); engine.drainEvents() }
  await page.addInitScript(() => {
    // The page rests between two turns while the test looks at it.
    const { setTimeout } = window
    window.setTimeout = ((run: () => void, wait = 0, ...rest: unknown[]) => setTimeout(run,
      !wait && document.querySelector('.restore') && !document.body.dataset.hurry ? 2000 : wait, ...rest)) as typeof window.setTimeout
  })
  await pickUp(page, saveCheckpoint(engine), 'off')
  const dialog = page.getByRole('dialog',{name:'正在还原战场'})
  await expect(dialog).toContainText('按战报重演')
  await dialog.getByRole('button',{name:'取消'}).click()
  await expect(dialog).toHaveCount(0)
  await page.locator('button.slot').click()
  await expect(dialog.getByRole('progressbar')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('button.slot')).toBeVisible()
  await page.evaluate(() => { document.body.dataset.hurry = '1' })
  await page.locator('button.slot').click()
  await expect(page.getByTestId('hero-towers')).toHaveAttribute('data-overlay','pause',{timeout:60000})
})

test('a real saved first-level victory unlocks the next story stage and awards gallery credit', async ({page}) => {
  await pickUp(page, nearVictory(), 'all')
  await page.getByRole('button',{name:'继续',exact:true}).click({timeout:50000})
  await page.getByText('返回大地图').click({timeout:30000})
  await expect(page.locator('.missions button:enabled')).toHaveCount(2)
  await expect(page.locator('.missions button[aria-pressed=true]')).toContainText('苹果园小径')
  await expect(page.locator('.missions button').first().locator('.ht-star').first()).toHaveAttribute('data-tier', 'easy')
  expect(await page.evaluate(() => localStorage.getItem('pixel-repair-lab:mini-campaign:won:mini-hero-towers-01'))).toBe('1')
  expect(await page.evaluate(() => localStorage.getItem('hero-towers:beacons:story'))).toBeNull()
  await page.locator('.back').click()
  await page.getByText('读取存档').click()
  await expect(page.locator('button.slot')).toContainText('苹果园小径')
  await page.locator('button.slot').click()
  await expect(page.locator('.missions button[aria-pressed=true]')).toContainText('苹果园小径')
})

test('victory leads straight to the next battle, whose card shows every wave before the first tower stands', async ({page}) => {
  await pickUp(page, nearVictory(), 'all')
  const game = page.getByTestId('hero-towers')
  await game.getByRole('button',{name:'继续',exact:true}).click({timeout:50000})
  await game.getByRole('button',{name:'下一关 · 城郭 · 苹果园小径'}).click({timeout:30000})
  await expect(game).toHaveAttribute('data-overlay','start',{timeout:50000})
  await expect(game.getByRole('heading',{name:'城郭 · 苹果园小径'})).toBeVisible()
  const bars = game.getByRole('region',{name:'敌情总览'}).getByRole('group').getByRole('button')
  await expect(bars).toHaveCount(getLevel(2).waves.length)
  // Picking a bar lists that wave below, and the intel book opens on the same wave.
  await bars.last().click()
  const last = game.locator('.ht-forecast-wave')
  await expect(last).toContainText('第 ' + getLevel(2).waves.length + ' 波')
  await expect(last.locator('.ht-chip[data-boss]')).toHaveCount(1)
  await game.locator('.ht-forecast-intel').click()
  await expect(page.locator('.ht-enemy-guide').getByRole('combobox')).toHaveValue(String(getLevel(2).waves.length - 1))
})

test('a lost battle names who came through the gate and starts again at once', async ({page}) => {
  // Nobody builds anything here: the first waves walk in until the castle has two lives left.
  const engine = new CheckpointEngine(getLevel(3))
  engine.callWave()
  while (engine.lives > 2) { engine.step(); engine.drainEvents() }
  const [worst] = [...engine.leaks].sort((a, b) => b[1].lives - a[1].lives)[0]
  await pickUp(page, saveCheckpoint(engine), 'off')
  const game = page.getByTestId('hero-towers')
  await game.getByRole('button',{name:'继续',exact:true}).click({timeout:50000})
  const report = game.locator('.ht-report')
  await expect(report).toContainText('冲进城门的敌人',{timeout:60000})
  await expect(report.locator('.ht-chip').first()).toContainText(ENEMIES[worst].name.zh)
  await expect(report).toContainText('火力不够密')
  await game.getByRole('button',{name:'再试一次'}).click()
  await expect(game).not.toHaveAttribute('data-overlay','lost')
  await expect(game).toHaveAttribute('data-wave','0')
})

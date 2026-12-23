import { expect, test, type Page } from '@playwright/test'
import { Bot } from '../src/web/minigames/hero-towers/bot'
import { CASTLE_TIERS } from '../src/web/minigames/hero-towers/castle'
import { CheckpointEngine, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { endlessLevel } from '../src/web/minigames/hero-towers/endless'
import { CHEAT_GOLD, STEP } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { QUESTS, questLevel, type Quest } from '../src/web/minigames/hero-towers/quests'

const url = '/games/hero-towers/index.html'
const campaign = 'pixel-repair-lab:minigames:hero-towers:'
const saves = 'hero-towers:beacons:'
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }, hasTouch:true })
test.setTimeout(120_000)

async function visit(page: Page, cleared: number[], extra: Record<string, string> = {}) {
  await page.goto(url)
  await page.evaluate(entries => {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
  }, { [campaign + 'cleared']: JSON.stringify(Object.fromEntries(cleared.map(n => [n, 0]))), ...extra })
}

test('painted chapter markers and optional task gates work on a phone with gaps in an older save', async ({page}) => {
  await page.setViewportSize({width:390, height:844})
  await visit(page, [1,3,4,5,6,7,8])
  await page.getByText('故事模式').tap()
  const chapters = page.locator('.beacon')
  await expect(chapters).toHaveCount(20)
  await expect(page.locator('.beacon:has(svg)')).toHaveCount(20)
  expect((await chapters.allInnerTexts()).join('')).not.toMatch(/\d/)
  await expect(page.locator('.quest-pin')).toHaveCount(0)
  await chapters.last().tap()
  await expect(page.locator('.missions button:enabled')).toHaveCount(0)
  for (const [tab, unlock] of [['支线', 2], ['挑战', 8]] as const) {
    await page.locator('.route-tabs button').filter({hasText:tab}).tap()
    await page.locator(`.quest-list button[data-unlock="${unlock}"]`).tap()
    const detail = page.locator('.quest-detail')
    await expect(detail).toContainText(String(unlock))
    await expect(detail.locator('button.action:enabled')).toHaveCount(0)
    expect(await page.locator('.dossier').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
  }
  await visit(page, [1,2])
  await page.getByText('故事模式').tap()
  await page.locator('.quest-pin').tap()
  await expect(page.locator('.quest-detail')).toContainText(QUESTS[0].title.zh)
  await expect(page.locator('.quest-detail button.action')).toBeEnabled()
})

for (const kind of ['side', 'trial']) {
  const quest = QUESTS.find(q => q.kind === kind)!
  test(`eleven taps on a ${kind} quest heart grant gold once and preserve it after reloading on a phone`, async ({page}) => {
    await verifyHeartReward(page, quest)
  })
}

async function verifyHeartReward(page: Page, quest: Quest) {
  await page.setViewportSize({width:390, height:844})
  await visit(page, Array.from({length:quest.unlock}, (_,i) => i+1))
  await page.getByText('故事模式').tap()
  await page.getByRole('button', {name:quest.title.zh}).tap()
  await page.locator('.quest-detail button.action').tap()
  const game = page.getByTestId('hero-towers')
  await game.getByText('开始布防').tap({timeout:50000})
  const start = Number(await game.getAttribute('data-gold'))
  const castle = game.locator('.ht-castle-toggle')
  const upgrade = game.locator('.ht-castle-upgrade')
  if (quest.kind === 'trial') {
    await castle.tap()
    await expect(game).toHaveAttribute('data-castle-level','1')
    await expect(upgrade).toBeDisabled()
  }
  const heart = game.locator('.ht-lives')
  for (let i = 0; i < 10; i++) await heart.tap()
  await expect(game).toHaveAttribute('data-gold', String(start))
  await heart.tap()
  let total = start + CHEAT_GOLD
  const gold = game.locator('.ht-stat.ht-gold')
  await expect(gold).toHaveText(String(total))
  if (quest.kind === 'trial') {
    for (let i = 1; i < CASTLE_TIERS.length; i++) {
      const tier = CASTLE_TIERS[i]
      await expect(game.locator('.ht-castle-next')).toContainText(tier.name.zh)
      await upgrade.tap()
      total -= tier.cost
      await expect(game).toHaveAttribute('data-castle-level',String(i + 1))
      await expect(gold).toHaveText(String(total))
    }
    await expect(game.locator('.ht-castle-max')).toHaveText('已满级')
    await expect(upgrade).toHaveCount(0)
  }
  await game.getByRole('button', {name:'暂停', exact:true}).tap()
  await game.getByText('保存并返回主菜单').tap()
  await page.reload()
  await page.getByText('读取存档').tap()
  await page.locator('button.slot').filter({hasText:quest.title.zh}).tap()
  await game.getByRole('button', {name:'继续', exact:true}).tap({timeout:50000})
  await expect(gold).toHaveText(String(total))
  await expect(game).toHaveAttribute('data-castle-level',quest.kind === 'trial' ? '4' : '1')
}

test('the first challenge unlocks at eight and resumes without replacing the story or endless battles', async ({page}) => {
  const slot = (engine: CheckpointEngine) => JSON.stringify({battle:saveCheckpoint(engine), auto:'off', at:Date.now()})
  const story = slot(new CheckpointEngine(getLevel(9)))
  const endless = slot(new CheckpointEngine(endlessLevel({seed:45, biome:'random', lanes:2})))
  await visit(page, [1,2,3,4,5,6,7,8], {[saves+'story']:story, [saves+'endless']:endless})
  await page.getByText('故事模式').click()
  await expect(page.locator('.quest-pin')).toHaveCount(2)
  await page.locator('.route-tabs button').filter({hasText:'挑战'}).click()
  await page.locator('.quest-list button[data-unlock="8"]').click()
  await expect(page.locator('.quest-detail')).toContainText(QUESTS[1].title.zh)
  await page.locator('.quest-detail button.action').click()
  const game = page.getByTestId('hero-towers')
  await game.getByText('开始布防').click({timeout:50000})
  await game.locator('.ht-call').click()
  await expect(game).toHaveAttribute('data-wave','1')
  await page.keyboard.press('p')
  await game.getByText('保存并返回主菜单').click()
  await page.reload()
  await page.getByText('读取存档').click()
  await expect(page.locator('button.slot')).toHaveCount(3)
  await page.locator('button.slot').filter({hasText:QUESTS[1].title.zh}).click()
  await expect(game).toHaveAttribute('data-overlay','pause', {timeout:50000})
  await expect(game).toHaveAttribute('data-wave','1')
  await expect(game.locator('.ht-wave')).not.toContainText('∞')
  expect(await page.evaluate(k => localStorage.getItem(k), saves+'story')).toBe(story)
  expect(await page.evaluate(k => localStorage.getItem(k), saves+'endless')).toBe(endless)
})

test('a side quest victory records its own stars and leaves the main campaign untouched', async ({page}) => {
  const quest = QUESTS[0]
  const engine = new CheckpointEngine(questLevel(quest))
  const bot = new Bot(engine)
  let battle = saveCheckpoint(engine)
  for (let i = 0; i < 18000 && engine.phase !== 'won'; i++) {
    bot.think(STEP)
    if (engine.wave === engine.waveCount && i % 15 === 0) battle = saveCheckpoint(engine)
    engine.step()
    engine.drainEvents()
  }
  expect(engine.phase).toBe('won')
  await visit(page, [1,2], { [saves+'quest']:JSON.stringify({battle, auto:'all', at:Date.now()}) })
  await page.getByText('读取存档').click()
  await page.locator('button.slot').filter({hasText:quest.title.zh}).click()
  await page.getByRole('button',{name:'继续',exact:true}).click({timeout:50000})
  await expect(page.locator('.ht-card')).toContainText(quest.after.zh, {timeout:30000})
  await page.getByText('返回大地图').click()
  const state = await page.evaluate(() => ({...localStorage}))
  expect(state[saves+'quest']).toBeUndefined()
  expect(JSON.parse(state[saves+'quest-stars'])[quest.id]).toBeGreaterThan(0)
  expect(JSON.parse(state[campaign+'cleared'])).toEqual({1:0,2:0})
  expect(state[campaign+'stars']).toBeUndefined()
  expect(state[campaign+'heroes']).toBeUndefined()
  expect(state['pixel-repair-lab:mini-campaign:won:mini-hero-towers-02']).toBeUndefined()
})

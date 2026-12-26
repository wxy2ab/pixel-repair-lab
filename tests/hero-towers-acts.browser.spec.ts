import { expect, test, type Page } from '@playwright/test'
import { planner, seasoned } from '../scripts/hero-towers-planner'
import { CheckpointEngine, saveCheckpoint } from '../src/web/minigames/hero-towers/checkpoint'
import { STEP } from '../src/web/minigames/hero-towers/engine'
import { getLevel } from '../src/web/minigames/hero-towers/levels'
import { standing } from '../src/web/minigames/hero-towers/hosts'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

const store = 'pixel-repair-lab:minigames:hero-towers:'
/** Opens the game with every level before this one cleared, and with a battle to resume if there is one. */
async function open(page: Page, before: number, battle?: unknown) {
  await page.goto('/games/hero-towers/index.html')
  await page.evaluate(([prefix, n, slot]) => {
    const all = (v: unknown) => JSON.stringify(Object.fromEntries(Array.from({ length: n as number }, (_, i) => [i + 1, v])))
    localStorage.setItem(prefix + 'cleared', all(1))
    localStorage.setItem(prefix + 'stars', all(3))
    localStorage.setItem(prefix + 'medals', all([-1, 3, -1, -1]))
    if (slot) localStorage.setItem('hero-towers:beacons:story', slot as string)
  }, [store, before, battle ? JSON.stringify({ battle, auto: 'off', at: Date.now() }) : ''] as const)
  await page.reload()
}
/** A battle of this level, played by the planner up to where it is worth looking. */
function battle(n: number, there: (e: CheckpointEngine) => boolean) {
  const e = new CheckpointEngine(getLevel(n), 5, seasoned(n)), bot = planner(e)
  for (let t = 0; t < 1200 && !there(e); t += STEP) { bot.think(STEP); e.step(); e.events.length = 0 }
  expect(there(e)).toBe(true)
  return e
}

test('the start card shows who fights each act, and the towers that host shrugs off or fears', async ({ page }) => {
  await open(page, 29)
  await page.getByText('故事模式').click()
  await page.locator('.missions button:enabled').last().click()
  await page.locator('.dossier button.action').first().click()
  const plan = page.getByTestId('hero-towers').locator('.ht-acts'), tabs = plan.locator('.ht-act-tabs button')
  await expect(tabs).toHaveCount(3, { timeout: 60_000 })
  for (const [i, name] of ['虫潮军团', '幽影军团', '长枪军团'].entries()) await expect(tabs.nth(i)).toContainText(name)
  const rows = plan.locator('.ht-act-row'), named = (how: string) => plan.locator(`.ht-act-row[data-how=${how}] [role=img]`).evaluateAll(all => all.map(el => el.getAttribute('aria-label')))
  await expect(rows).toHaveCount(2)
  const swarm = await named('blunt')
  await tabs.nth(1).click()
  await expect(tabs.nth(1)).toHaveAttribute('aria-pressed', 'true')
  // Whatever one of two opposite hosts shrugs off, the other one fears.
  const shade = { blunt: await named('blunt'), answer: await named('answer') }
  expect(shade.blunt).not.toEqual(swarm)
  await tabs.nth(2).click()
  expect((await named('answer')).sort()).toEqual([...shade.blunt].sort())
  expect((await named('blunt')).sort()).toEqual([...shade.answer].sort())
  await expect(plan).toContainText('换防')
})

test('at the change of guard R leads to the towers that are no use, and a digit refits one', async ({ page }) => {
  test.setTimeout(240_000)
  const e = battle(34, e => e.truce !== null && e.misfits().length > 1), act = e.level.acts![e.act()]
  await open(page, 33, saveCheckpoint(e))
  await page.getByText('读取存档').first().click()
  await page.locator('button.slot').first().click()
  const game = page.getByTestId('hero-towers')
  await game.getByRole('button', { name: '继续', exact: true }).click({ timeout: 120_000 })
  const card = game.getByRole('complementary', { name: '换防' })
  await expect(card).toContainText(`${e.misfits().length} 座塔打不动它`)
  // The bell rings while the old host is still on the road, and the clock waits for it.
  await expect(card).toContainText(/路上还有 \d+ 人，清空才计时/)
  await game.locator('canvas').focus()
  await page.keyboard.press('r')
  const grid = game.locator('.ht-refit .ht-tower-grid button')
  await expect(grid.first()).toHaveAttribute('data-how', 'answer')
  // The kinds this host fears come first, and the first of them is made to measure.
  expect(e.level.towers.some(kind => standing(act.host, kind) === 'answer')).toBe(true)
  await expect(game.locator('.ht-refit-fits')).toBeVisible()
  await page.keyboard.press('1')
  await page.keyboard.press('1')
  await expect(card).toContainText(`${e.misfits().length - 1} 座塔打不动它`)
})

test('late in the campaign the drums give war orders by button and by key', async ({ page }) => {
  test.setTimeout(240_000)
  const e = battle(60, e => e.truce === null && e.enemies.length > 25 && [...e.drums!.values()].filter(left => left <= 0).length > 1)
  await open(page, 59, saveCheckpoint(e))
  await page.getByText('读取存档').first().click()
  await page.locator('button.slot').first().click()
  const game = page.getByTestId('hero-towers')
  await game.getByRole('button', { name: '继续', exact: true }).click({ timeout: 120_000 })
  const bar = game.getByRole('group', { name: '战令' }), ready = bar.locator('button[data-ready]')
  await expect(bar.locator('button')).toHaveCount(e.drums!.size)
  // The battle goes on, and other drums fill up meanwhile. The one that was beaten has to start over.
  const names = () => ready.evaluateAll(all => all.map(b => b.getAttribute('aria-label'))), had = await names()
  expect(had.length).toBeGreaterThan(1)
  await game.locator('canvas').focus()
  await page.keyboard.press('q')
  await expect.poll(async () => { const now = await names(); return had.filter(name => !now.includes(name)).length }).toBe(1)
  await expect(bar.locator('.ht-apm b')).not.toHaveText('0')
})

test('the map tells the difficulties apart by their stars', async ({ page }) => {
  await open(page, 4)
  await page.evaluate(prefix => {
    localStorage.setItem(prefix + 'cleared', JSON.stringify({ 1: 0, 2: 1, 3: 2, 4: 3 }))
    localStorage.setItem(prefix + 'medals', JSON.stringify({ 1: [3, -1, -1, -1], 2: [-1, 3, -1, -1], 3: [-1, -1, 3, -1], 4: [3, 2, -1, 1] }))
  }, store)
  await page.reload()
  await page.getByText('故事模式').click()
  await page.locator('.beacon').first().click()
  const rows = page.locator('.missions .ht-star-row'), tiers = (i: number) => rows.nth(i).locator('.ht-star').evaluateAll(all => all.map(el => el.getAttribute('data-tier')))
  await expect(rows).toHaveCount(4)
  expect(await tiers(0)).toEqual(['easy', 'easy', 'easy'])
  expect(await tiers(1)).toEqual(['normal', 'normal', 'normal'])
  expect(await tiers(2)).toEqual(['hard', 'hard', 'hard'])
  // Each star of a mission shows the hardest difficulty that earned as many.
  expect(await tiers(3)).toEqual(['expert', 'normal', 'easy'])
  await expect(page.locator('.beacon').first().locator('.ht-star-plate')).toHaveAttribute('data-plate', 'easy')
})

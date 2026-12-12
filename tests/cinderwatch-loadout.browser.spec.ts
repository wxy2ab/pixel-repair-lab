import { expect, test, type Page } from '@playwright/test'

test.use({ hasTouch: true, isMobile: true, launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
test.setTimeout(90_000)

const key = 'pixel-repair-lab:cinderwatch:loadout'
const defaults = ['archer', 'bombard', 'spire', 'guard']

async function ready(page: Page, stage: number) {
  const src = new URL('../public/minigames/cinderwatch/index.html', import.meta.url)
  src.search = '?seed=4&lang=zh&level=' + stage
  await page.goto(src.href)
  await page.waitForFunction('window.stationGame?.phase() === "ready"')
}

test('mobile tower selection previews both branches, swaps slots and persists the AI lineup', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 430 })
  await ready(page, 50)
  await expect(page.locator('#watch-siege')).toBeVisible()
  await page.locator('#watch-loadout').tap()
  const panel = page.locator('#loadout-panel')
  await expect(panel.locator('[data-tower]')).toHaveCount(7)
  expect(await panel.locator('canvas').evaluateAll(nodes =>
    nodes.length === 7 && nodes.every(n => n instanceof HTMLCanvasElement && n.width > 0 && n.height > 0))).toBe(true)
  await expect(page.locator('#watch-upgrades')).toBeHidden()
  await expect(page.locator('#loadout-route')).toContainText('枪兵塔')
  await panel.locator('[data-tower=spire]').tap()
  await expect(panel.locator('[data-slot="3"]')).toContainText('箭塔')
  await expect(panel.locator('#loadout-route')).toContainText('裁决')
  await expect(panel.locator('#loadout-route')).toContainText('回溯')
  await page.keyboard.press('Escape')
  expect(await page.evaluate('TOWER_KINDS')).toEqual(defaults)
  expect(await page.evaluate(k => localStorage.getItem(k), key)).toBeNull()

  await page.locator('#watch-loadout').tap()
  const team = ['quake', 'rocket', 'eagle', 'guard']
  for (const [i, kind] of team.slice(0, 3).entries()) {
    await panel.locator(`[data-slot="${i + 1}"]`).tap()
    await panel.locator(`[data-tower="${kind}"]`).tap()
  }
  await page.evaluate('stationGame.setLocale("en")')
  await expect(panel.locator('#loadout-title')).toHaveText('Tower loadout')
  await expect(panel.locator('[data-slot="3"]')).toContainText('Eagle tower')
  await panel.locator('#loadout-jump').tap()
  await expect(panel.locator('#loadout-route')).toBeInViewport()
  expect(await panel.locator('.loadout-scroll').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
  await panel.locator('#loadout-save').tap()
  expect(await page.evaluate('TOWER_KINDS')).toEqual(team)
  await ready(page, 1)
  expect(await page.evaluate('TOWER_KINDS')).toEqual(team)
  await page.locator('#watch-loadout').tap()
  await panel.locator('#loadout-reset').tap()
  await expect(panel.locator('[data-slot="1"]')).toContainText('箭塔')
  expect(await page.evaluate('stationGame.cancelAction()')).toBe(true)
  // Start with the AI and give it a few real construction decisions.
  const built = await page.evaluate<string[]>(`(() => {
    document.getElementById('secondary').click()
    for (let i = 0; i < 100; i++) step(.05)
    return G.towers.map(t => t.kind)
  })()`)
  expect(built.length).toBeGreaterThan(0)
  expect(built.every(kind => team.includes(kind))).toBe(true)
  await expect(page.locator('#watch-loadout')).toBeHidden()
})

test('an invalid lineup falls back to the originals and external Start applies the visible selection', async ({ page }) => {
  await page.addInitScript(k => localStorage.setItem(k, JSON.stringify(['eagle', 'eagle', 'rocket', 'guard'])), key)
  await ready(page, 1)
  expect(await page.evaluate('TOWER_KINDS')).toEqual(defaults)
  await page.locator('#watch-loadout').click()
  await page.locator('[data-tower=rocket]').click()
  await page.evaluate('stationGame.start()')
  expect(await page.evaluate('TOWER_KINDS')).toEqual(['rocket', 'bombard', 'spire', 'guard'])
  expect(await page.evaluate('buildTower(G.B.pads[0], "archer", true)')).toBeNull()
  expect(await page.evaluate('buildTower(G.B.pads[0], "rocket", true)?.kind')).toBe('rocket')
})

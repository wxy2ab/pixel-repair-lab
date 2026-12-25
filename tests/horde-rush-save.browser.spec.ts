import { expect as check, test, type Locator, type Page } from '@playwright/test'
import { build } from 'esbuild'

const expect = check.configure({ timeout: 40_000 })
const url = '/games/horde-rush/index.html'
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

const errors: string[] = []
test.beforeEach(async ({ page }) => {
  test.setTimeout(240_000)
  errors.length = 0
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(url)
  await expect(page.locator('[data-menu=story]')).toBeVisible()
})
test.afterEach(() => expect(errors).toEqual([]))

const game = (page: Page) => page.getByTestId('horde-rush')
const action = (page: Page, name: string) => game(page).locator('[data-act=' + name + ']')
const state = (g: Locator) => g.evaluate(el => {
  const { wave, cleared, gold, core, buildings, foes, allies, autoUsed, goldUsed } = (el as HTMLElement).dataset
  return { wave, cleared, gold, core, buildings, foes, allies, autoUsed, goldUsed }
})

async function load(page: Page, slot: 'story' | 'endless') {
  await page.reload()
  await page.locator('[data-menu=saves]').click()
  await page.locator('article[data-slot=' + slot + '] .plain').click()
  await expect(game(page)).toHaveAttribute('data-overlay', 'pause')
  await expect(action(page, 'resume')).toBeVisible()
}

test('Story keeps the tutorial, army, auto orders and crystal decision across save and reload', async ({ page }) => {
  await page.setViewportSize({ width: 936, height: 620 })
  await page.locator('[data-menu=story]').click()
  await page.locator('.atlas .gold').click()
  const g = game(page)
  await expect(g).toHaveAttribute('data-save', 'saved')
  await expect(g).toHaveAttribute('data-phase', 'ready')
  for (const [index, kind] of ['arrow', 'barracks'].entries()) {
    await expect(g).toHaveAttribute('data-step', String(index))
    await g.locator('[data-ware=' + kind + ']').click()
    const mark = g.getByTestId('hr-pin')
    // Let the camera glide to the buildable tile instead of relying on wall time.
    await expect.poll(() => mark.evaluate(async el => {
      const r = el.getBoundingClientRect()
      for (let n = 0; n < 4; n++) await new Promise(requestAnimationFrame)
      const t = el.getBoundingClientRect()
      return !(el as HTMLElement).hidden && Math.abs(r.x - t.x) + Math.abs(r.y - t.y) < 1
    })).toBe(true)
    const at = await mark.boundingBox()
    await page.mouse.click(at!.x, at!.y)
    await expect(g).toHaveAttribute('data-buildings', String(index + 1))
  }
  await expect(g).toHaveAttribute('data-step', '2')
  await page.keyboard.down('w')
  await expect(g).toHaveAttribute('data-step', '3')
  await page.keyboard.up('w')
  await action(page, 'call').click()
  await expect(g).toHaveAttribute('data-wave', '1')
  await action(page, 'auto').click()
  await g.locator('button[data-auto=all]').click()
  await expect(g).toHaveAttribute('data-auto-used', 'true')
  const tap = () => action(page, 'crystal').evaluate(el => {
    for (let i = 0; i < 11; i++) el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
  })
  await tap()
  await action(page, 'cancel-gift').click()
  await expect(g).toHaveAttribute('data-gold-used', 'false')
  await tap()
  await action(page, 'claim-gift').click()
  await expect(g).toHaveAttribute('data-gold-used', 'true')
  await page.keyboard.press('p')
  await expect(g).toHaveAttribute('data-overlay', 'pause')
  await expect(g).toHaveAttribute('data-save', 'saved')
  const paused = await state(g)
  await action(page, 'music').click()
  await expect(action(page, 'music')).toHaveAttribute('aria-pressed', 'false')
  await action(page, 'restart').click()
  await action(page, 'back').click()
  await action(page, 'save-exit').click()
  await expect(page.locator('[data-screen=story]')).toBeVisible()
  await load(page, 'story')
  expect(await state(g)).toEqual(paused)
  await action(page, 'resume').click()
  await expect(action(page, 'auto')).toHaveAttribute('data-mode', 'all')
  // The AI has taken over everything, which ends the lesson. It is beyond the last of its eight steps and stays there.
  await expect(g).toHaveAttribute('data-step', '8')
})

test('Mobile endless save retains a wounded boss and the correct cleared count', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // Create an actual two-wave battle in the browser. No debug path in the shipping game.
  const fixture = await build({
    entryPoints: ['tests/horde-rush-fixture.ts'], write: false, bundle: true, format: 'iife', globalName: 'rushFixture',
  })
  await page.addScriptTag({ content: fixture.outputFiles[0].text })
  await page.evaluate(() => (window as Window & { rushFixture?: typeof import('./horde-rush-fixture') }).rushFixture!.seedBossBattle())
  await load(page, 'endless')
  const g = game(page), chief = action(page, 'locate-boss')
  await expect(g).toHaveAttribute('data-wave', '20')
  await expect(g).toHaveAttribute('data-cleared', '18')
  await action(page, 'resume').click()
  await expect(chief).toHaveAttribute('data-rank', 'major')
  await expect(chief).toContainText('25%')
  await chief.click()
  await expect(g.locator('.hr-toast')).toContainText('流星')
  await page.keyboard.press('p')
  await expect(g).toHaveAttribute('data-save', 'saved')
  const paused = await state(g)
  await action(page, 'save-exit').click()
  await expect(page.locator('[data-menu=saves]')).toBeVisible()
  await load(page, 'endless')
  expect(await state(g)).toEqual(paused)
  await action(page, 'resume').click()
  await expect(chief).toContainText('25%')
})

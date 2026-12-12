import { expect, test } from '@playwright/test'

type TableMotion = { name: string; card: string | null; dy: number; seat: string | null }
declare global { interface Window { tableMotionLog: TableMotion[] } }

test.use({ reducedMotion: 'no-preference', hasTouch: true })
test.beforeEach(async ({ page }) => {
  // Record the actual native animations without extending their lifetime or pausing interactions.
  await page.addInitScript(() => {
    window.tableMotionLog = []
    const start = Element.prototype.animate
    Element.prototype.animate = function (...args) {
      const animation = start.apply(this, args)
      if (animation.id.startsWith('ct-')) {
        const frame = (animation.effect as KeyframeEffect).getKeyframes()[0]
        window.tableMotionLog.push({
          name: animation.id, card: this.getAttribute('data-open-id'),
          dy: new DOMMatrix(String(frame.transform)).m42,
          seat: this.closest('[data-seat]')?.getAttribute('data-seat') ?? null,
        })
      }
      return animation
    }
  })
})

for (const game of ['doudizhu', 'guandan', 'shuangkou', 'big-two', 'tractor']) {
  test(game + ' plays the selected physical cards from the hand only once', async ({ page }) => {
    await page.goto('/#minigames/' + game + '/1')
    const table = page.getByTestId('card-table')
    await expect(table).toHaveAttribute('data-turn', '0')
    const count = await table.locator('.ct-hand .ct-card').count()
    expect(await page.evaluate(() => window.tableMotionLog.filter(a => a.name === 'ct-deal').length)).toBe(count)
    await page.clock.install({ time: new Date('2026-02-01T12:00:00Z') })
    await page.clock.pauseAt(new Date('2026-02-01T12:00:01Z'))
    await table.locator('[data-action=hint]').tap()
    const picked = await table.locator('.ct-card[aria-pressed=true]').evaluateAll(cards =>
      cards.map(card => card.getAttribute('data-card-id')).sort())
    expect(picked.length).toBeGreaterThan(0)
    await table.locator('[data-action=play]').tap()
    const moves = await page.evaluate(() => window.tableMotionLog)
    expect(moves.filter(a => a.name === 'ct-select')).toHaveLength(picked.length)
    expect(moves.filter(a => a.name === 'ct-flight' && a.dy > 0).map(a => a.card).sort()).toEqual(picked)

    if (game === 'tractor') {
      for (let i = 0; i < 3; i++) await page.clock.runFor(730)
      const log = await page.evaluate(() => window.tableMotionLog)
      expect(log.filter(a => a.name === 'ct-flight' && a.dy < 0)).toHaveLength(3 * picked.length)
      expect(log.filter(a => a.name === 'ct-collect')).toHaveLength(4 * picked.length)
      expect(log.find(a => a.name === 'ct-winner')?.seat).toBe(await table.getAttribute('data-turn'))
    }
    await table.locator('[data-action=review]').tap()
    expect(await table.evaluate(root => root.getAnimations({ subtree: true }).some(a => a.id.startsWith('ct-')))).toBe(false)
    if (game === 'tractor') await table.locator('[data-action=my-turn]').tap()
    await table.locator('[data-action=retry-turn]').tap()
    await expect(table).toHaveAttribute('data-turn', '0')
    expect(await page.evaluate(() => window.tableMotionLog.filter(a => a.name === 'ct-deal').length)).toBe(count)
    await page.clock.resume()
    // Rewinding to the untouched opening removes the level save. Make a
    // selection so this reload exercises an actual restored hand.
    await table.locator('[data-action=hint]').tap()
    await expect(table.locator('.ct-card[aria-pressed=true]')).toHaveCount(picked.length)
    await page.reload()
    await expect(table).toHaveAttribute('data-turn', '0')
    await expect(table.locator('.ct-card[aria-pressed=true]')).toHaveCount(picked.length)
    expect(await page.evaluate(() => window.tableMotionLog)).toEqual([])
  })
}

test('touch sorting and closing gaps remain playable in full screen and respect both motion settings', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#minigames/shuangkou/49')
  const table = page.getByTestId('card-table')
  const toggle = page.locator('.mini-motion-toggle')
  await page.locator('.mini-view-toggle').tap()
  await expect(page.locator('.mini-game-screen')).toHaveAttribute('data-fullscreen', 'true')
  await table.locator('[data-sort=suit]').tap()
  expect(await page.evaluate(() => window.tableMotionLog.some(a => a.name === 'ct-sort'))).toBe(true)
  await toggle.tap()
  await expect(table).toHaveAttribute('data-motion', 'false')
  await page.evaluate(() => { window.tableMotionLog.length = 0 })
  await table.locator('[data-sort=rank]').tap()
  await table.locator('[data-card-id="13"]').tap()
  await toggle.tap()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(table).toHaveAttribute('data-motion', 'false')
  await table.locator('[data-card-id="67"]').tap()
  expect(await page.evaluate(() => window.tableMotionLog)).toEqual([])
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(table).toHaveAttribute('data-motion', 'true')
  await table.locator('[data-sort=suit]').tap()
  await table.locator('[data-action=play]').tap()
  const log = await page.evaluate(() => window.tableMotionLog)
  expect(log.filter(a => a.name === 'ct-flight').map(a => a.card).sort()).toEqual(['13', '67'])
  expect(log.some(a => a.name === 'ct-reflow')).toBe(true)
})

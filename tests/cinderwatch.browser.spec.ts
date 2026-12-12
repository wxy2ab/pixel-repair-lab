import { expect, test, type Page } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
test.setTimeout(90_000)

async function openWatch(page: Page, stage = '') {
  await page.goto('/#minigames/cinderwatch' + stage, { waitUntil: 'domcontentloaded' })
  const host = page.locator('.open-game-player[data-game="cinderwatch"]')
  await expect(host).toHaveAttribute('data-phase', 'ready', { timeout: 40_000 })
  const frame = page.frames().find(item => item.url().includes('/cinderwatch/index.html'))!
  return { host, frame }
}

test('Cinderwatch keeps the board and manual orders across pause, locale and restart cancellation', async ({ page }) => {
  const { host, frame } = await openWatch(page, '/50')
  await expect(frame.locator('.eyebrow')).toContainText('第 50 关')
  await frame.locator('#primary').click()
  await host.locator('[data-game-action=pause]').click()
  await expect(host).toHaveAttribute('data-phase', 'paused')
  // Select a real flag in the middle of this seeded map, then use the archer shortcut.
  const flag = await frame.evaluate<{ x: number; y: number }>(`(() => {
    const p = G.B.pads.map(pad => UI.proj(pad.x, pad.y, pad.z))
      .sort((a, b) => Math.hypot(a.x - R.dw/2, a.y - R.dh/2) - Math.hypot(b.x - R.dw/2, b.y - R.dh/2))[0]
    return { x: p.x * R.cssW / R.dw, y: p.y * R.cssH / R.dh }
  })()`)
  await frame.locator('#gl').click({ position: flag })
  await expect(frame.locator('#gl')).toBeFocused()
  expect(await frame.evaluate('Boolean(UI.menu)')).toBe(true)
  await page.keyboard.press('1')
  await expect.poll(() => frame.evaluate('G.towers.map(t => t.kind)')).toEqual(['archer'])
  const before = await frame.evaluate('[G.boardSeed, G.t, G.gold, UI.manual, G.mons.length]')
  await page.getByRole('button', { name: 'EN', exact: true }).click()
  await expect(frame.locator('html')).toHaveAttribute('lang', 'en')
  await host.locator('[data-game-action=restart]').click()
  await frame.getByRole('button', { name: 'Keep playing' }).click()
  expect(await frame.evaluate('[G.boardSeed, G.t, G.gold, UI.manual, G.mons.length]')).toEqual(before)
  await host.locator('[data-game-action=resume]').click()
  await frame.locator('#gl').press('c')
  expect(await frame.evaluate('UI.manual')).toBe(false)
})

test('Cinderwatch resolves a full battle, records a numbered win and rejects a boss escape', async ({ page }) => {
  const { host, frame } = await openWatch(page, '/1')
  await expect(host.locator('iframe')).toHaveAttribute('src', /level=1&seed=4/)
  // Advance the same combat steps as the animation loop, without waiting for real-time rendering.
  await frame.evaluate(`(() => {
    document.querySelector('#secondary').click()
    for (let i = 0; i < 8000 && G.phase === 'play'; i++) step(.05)
    watchStation.finish()
  })()`)
  await expect(host).toHaveAttribute('data-phase', 'won')
  expect(await frame.evaluate('[G.k, G.bossDown]')).toEqual([5, true])
  const lives = await frame.evaluate<number>('G.lives')
  expect(lives).toBeGreaterThan(0)
  await expect(host.locator('.open-game-best b')).toHaveText(String(lives))
  await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
  expect(await page.evaluate(() => localStorage.getItem('cinderwatch.best'))).toBeNull()
  await host.locator('a.mini-stage-step').click()
  await expect(host.locator('iframe')).toHaveAttribute('src', /level=2&seed=/)
  await expect(host).toHaveAttribute('data-phase', 'ready', { timeout: 30_000 })
  const second = page.frames().find(item => item.url().includes('/cinderwatch/index.html'))!
  await second.evaluate(`(() => {
    stationGame.start()
    G.k = 5
    leak(spawnMonster(bossType()))
    watchStation.finish()
  })()`)
  await expect(host).toHaveAttribute('data-phase', 'lost')
  await expect(second.locator('#watch h1')).toHaveText('首领突破了防线')
  await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
  await expect(host.locator('.open-game-best')).toHaveCount(0)
})

test('Cinderwatch free play resumes a new battlefield and clears its checkpoint after a loss', async ({ page }) => {
  const { host, frame } = await openWatch(page)
  // Exercise the transition to the next map and the real storage bridge.
  const pass = await frame.evaluate(`(() => {
    stationGame.start()
    setPhase('clear')
    for (let i = 0; i < 450 && G.phase !== 'play'; i++) step(.05)
    watchStation.sync()
    stationGame.pause()
    return [G.level, G.boardSeed, G.B.bio.key, G.B.pads.map(p => [p.x, p.z])]
  })()`)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(host).toHaveAttribute('data-phase', 'ready', { timeout: 40_000 })
  const resumed = page.frames().find(item => item.url().includes('/cinderwatch/index.html'))!
  await expect(resumed.locator('#watch h1')).toContainText('第 6 波')
  expect(await resumed.evaluate('[G.level, G.boardSeed, G.B.bio.key, G.B.pads.map(p => [p.x, p.z])]')).toEqual(pass)
  await resumed.evaluate(`(() => {
    document.querySelector('#secondary').click()
    for (let i = 0; i < 5000 && G.phase === 'play'; i++) step(.05)
    watchStation.finish()
  })()`)
  await expect(host).toHaveAttribute('data-phase', 'lost')
  await expect(host.locator('.open-game-best')).toContainText('最高波数')
  expect(await page.evaluate(() => localStorage.getItem('pixel-repair-lab:cinderwatch:pass'))).toBeNull()
  await expect(page.locator('.mini-stage-count')).toContainText('0 / 50')
})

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
  const earned = lives === 20 ? 3 : lives >= 10 ? 2 : 1
  await expect(frame.locator('#watch-reward')).toContainText('+' + earned)
  await expect(page.locator('.mini-stage-grid a').first().locator('.mini-watch-stars')).toHaveText('★'.repeat(earned) + '☆'.repeat(3 - earned))
  await frame.locator('#watch-upgrades').click()
  await frame.locator('[data-upgrade="building"]').click()
  await expect(frame.locator('#star-balance')).toContainText('★ ' + (earned - 1))
  await frame.locator('#upgrade-close').click()
  expect(await page.evaluate(() => localStorage.getItem('cinderwatch.best'))).toBeNull()
  await host.locator('a.mini-stage-step').click()
  await expect(host.locator('iframe')).toHaveAttribute('src', /level=2&seed=/)
  await expect(host).toHaveAttribute('data-phase', 'ready', { timeout: 30_000 })
  const second = page.frames().find(item => item.url().includes('/cinderwatch/index.html'))!
  expect(await second.evaluate("buildingStats('archer').dmg[0]")).toBe(9.9)
  await second.evaluate(`(() => {
    stationGame.start()
    G.k = 5
    leak(spawnMonster(bossType()))
    watchStation.finish()
  })()`)
  await expect(host).toHaveAttribute('data-phase', 'lost')
  await expect(second.locator('#watch h1')).toHaveText('首领突破了防线')
  expect(await second.evaluate('WatchUpgrades.balance()')).toBe(earned - 1)
  await expect(second.locator('#watch-reward')).toBeHidden()
  await second.locator('#watch-upgrades').click()
  await second.locator('#upgrade-refund').click()
  await second.locator('#upgrade-refund').click()
  expect(await second.evaluate("[buildingStats('archer').dmg[0], WatchUpgrades.balance()]")).toEqual([9, earned])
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
  expect(await resumed.evaluate('WatchUpgrades.balance()')).toBe(1)
  expect(await resumed.evaluate('[G.level, G.boardSeed, G.B.bio.key, G.B.pads.map(p => [p.x, p.z])]')).toEqual(pass)
  await resumed.evaluate(`(() => {
    document.querySelector('#secondary').click()
    for (let i = 0; i < 5000 && G.phase === 'play'; i++) step(.05)
    watchStation.finish()
  })()`)
  await expect(host).toHaveAttribute('data-phase', 'lost')
  await expect(host.locator('.open-game-best')).toContainText('最高波数')
  expect(await page.evaluate(() => localStorage.getItem('pixel-repair-lab:cinderwatch:pass'))).toBeNull()
  expect(await resumed.evaluate('WatchUpgrades.balance()')).toBe(1)
  await expect(page.locator('.mini-stage-count')).toContainText('0 / 50')
})

test.describe('Cinderwatch touch controls', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 375, height: 812 } })
  test('purchase, change language and cast both skills on the map without taking over AI', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:mini-best:mini-cinderwatch-01', '16'))
    const { host, frame } = await openWatch(page, '/2')
    await frame.locator('#watch-upgrades').tap()
    await expect(frame.locator('#star-balance')).toContainText('★ 2')
    await frame.locator('[data-upgrade=lightning]').tap()
    await page.getByRole('button', { name: 'EN', exact: true }).tap()
    await expect(frame.locator('#upgrade-title')).toHaveText('Star upgrades')
    await frame.locator('[data-upgrade=reinforce]').tap()
    await expect(frame.locator('[data-upgrade=building]')).toBeDisabled()
    expect(await frame.locator('#upgrade-panel').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    await frame.locator('#upgrade-close').tap()
    await frame.locator('#secondary').tap()
    await frame.waitForFunction("UI.hud.some(b => b.id === 'reinforce')")
    const canvas = frame.locator('#gl')
    const activate = async (kind: string) => {
      const position = await frame.evaluate<{ x: number; y: number }>(`(() => {
        const b = UI.hud.find(b => b.id === '${kind}')
        return { x: (b.x + b.w / 2) / R.dpr, y: (b.y + b.h / 2) / R.dpr }
      })()`)
      await canvas.tap({ position })
    }
    const center = await canvas.evaluate(el => ({ x: el.clientWidth / 2, y: el.clientHeight / 2 }))
    await activate('lightning')
    await expect.poll(() => frame.evaluate('UI.skill')).toBe('lightning')
    await activate('lightning')
    expect(await frame.evaluate("[UI.skill, WatchSkills.cooldown('lightning')]")).toEqual([null, 0])
    for (const kind of ['lightning', 'reinforce']) {
      await activate(kind)
      await canvas.tap({ position: center })
      expect(await frame.evaluate(`WatchSkills.cooldown('${kind}')`)).toBeGreaterThan(0)
    }
    await host.locator('[data-game-action=pause]').tap()
    expect(await frame.evaluate("[UI.manual, UI.menu, WatchSkills.config('lightning').dps, WatchSkills.config('reinforce').duration]")).toEqual([false, null, 40, 32])
    expect(await frame.evaluate("G.men.filter(f => f.tower.men && !f.tower.kind).length")).toBe(3)
  })
})

import { expect as original, test } from '@playwright/test'

const expect = original.configure({ timeout: 40_000 })
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

test('Intel pauses live play, shows real arrivals and returns to the prior overlay', async ({ page }) => {
  test.setTimeout(150_000)
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  await page.setViewportSize({width: 390, height: 844})
  await page.goto('/games/horde-rush/index.html?lang=en')
  await page.locator('[data-menu=endless]').click()
  await page.locator('.siege .gold').click()
  const game = page.getByTestId('horde-rush'), guide = game.locator('.hr-scout')
  await expect(game).toHaveAttribute('data-phase','playing')
  await game.locator('[data-act=intel]').click()
  await expect(game).toHaveAttribute('data-overlay','intel')
  await expect(guide).toContainText('Wave 1')
  await expect(guide).toContainText('Gate')
  await expect(guide).toContainText('Counter')
  await guide.getByRole('combobox').selectOption('1')
  await expect(guide.locator('.hrs-summary')).toContainText('Wave 2')
  expect(await guide.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  await page.keyboard.press('i')
  await expect(game).toHaveAttribute('data-overlay','none')
  await game.locator('[data-act=call]').click()
  await expect(game).toHaveAttribute('data-wave','1')
  await page.keyboard.press('i')
  await guide.locator('[data-act=intel-field]').click()
  await expect(guide).toContainText('Queued')
  await page.keyboard.press('Escape')
  await page.keyboard.press('p')
  await expect(game).toHaveAttribute('data-overlay','pause')
  await game.locator('[data-act=intel]').click()
  await game.locator('[data-act=close-intel]').click()
  await expect(game).toHaveAttribute('data-overlay','pause')
  expect(errors).toEqual([])
})

test('A restored campaign victory writes the same result shown on the report', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/games/horde-rush/index.html')
  await page.waitForSelector('[data-menu=saves]')
  // Run the real battle to its final seconds and use a normal IndexedDB save.
  await page.evaluate(async () => {
    const base = '/games/horde-rush/', engine = '/src/web/minigames/horde-rush/'
    const { storyDef }: typeof import('../games/horde-rush/campaign') = await import(base + 'campaign.ts')
    const { Battle, DT }: typeof import('../src/web/minigames/horde-rush/engine') = await import(engine + 'engine.ts')
    const { Autopilot }: typeof import('../src/web/minigames/horde-rush/autopilot') = await import(engine + 'autopilot.ts')
    const { capture, writeSave, restore }: typeof import('../games/horde-rush/snapshot') = await import(base + 'snapshot.ts')
    const def = storyDef(1), b = new Battle(def), pilot = new Autopilot(b)
    b.start()
    pilot.lead('all')
    let snapshot
    for (let i = 0; b.phase === 'playing' && i < 20_000; i++) {
      if (b.wave === def.waves.length && !b.queue.length && i % 30 === 0) snapshot = capture(b,pilot)
      pilot.step(DT)
      b.step()
      b.fx.length = 0
    }
    if (!snapshot || b.phase !== 'won') throw new Error('Expected an autopilot victory')
    const {battle} = restore(def,structuredClone(snapshot))
    await writeSave({
      info:{slot:'story',level:1,title:def.title,wave:battle.wave,cleared:battle.cleared,at:Date.now(),
        seconds:battle.clock,core:battle.core.hp,coreMax:battle.core.max},
      controls:{camera:{...battle.map.core,dist:50},speed:3,map:true,folded:false,tutorial:5},
      tracker:{id:'test-final',autoUsed:true,goldUsed:false},snapshot,
    })
  })
  await page.reload()
  await page.locator('[data-menu=saves]').click()
  await page.locator('article[data-slot=story] .plain').click()
  await page.locator('[data-act=resume]').click()
  await expect(page.getByTestId('horde-rush')).toHaveAttribute('data-overlay','won')
  await expect(page.locator('.hr-results')).toContainText('刷新最佳战报')
  await page.locator('.hr-results summary').click()
  await expect(page.locator('.hr-damage').first()).toBeVisible()
  const report = await page.evaluate(async () => {
    const path = '/games/horde-rush/reports.ts'
    return (await import(path)).readReport(1)
  })
  expect(report.autoUsed).toBe(true)
  expect(report.slain).toBeGreaterThan(0)
  await expect(page.locator('.hr-results')).toContainText('核心 '+report.corePercent+'%')
  await expect(page.locator('.hr-brief')).toContainText(report.slain.toLocaleString('en'))
})

import { expect, test, type Page } from '@playwright/test'

async function openGame(page: Page, id: string, lang: 'zh' | 'en') {
  await page.addInitScript(language => {
    localStorage.setItem('pixel-repair-lab:locale', language)
    let seed = 29
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 2 ** 32
    }
  }, lang)
  await page.goto('/#minigames/' + id, { waitUntil: 'domcontentloaded' })
  const host = page.locator(`[data-game="${id}"]`)
  const frame = page.frameLocator('.mini-workbench iframe')
  await expect(host).toHaveAttribute('data-phase', 'ready', { timeout: 45_000 })
  await expect(frame.locator('#start')).toBeEnabled()
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'))
  await page.clock.runFor(200)
  await host.locator('[data-game-action="start"]').click()
  await expect(host).toHaveAttribute('data-phase', 'playing')
  return { host, frame }
}

test('Lantern Hop collects a lantern, consumes two jumps, pauses, falls, and restarts on a phone', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  try {
    const page = await context.newPage()
    const { host, frame } = await openGame(page, 'lantern-hop', 'zh')
    await expect(frame.locator('.brand')).toHaveText('灯笼跳跃')
    await page.clock.runFor(900)
    await expect(frame.locator('#collected')).toHaveText(/0[12]/)
    const canvas = frame.locator('canvas')
    const rect = (await canvas.boundingBox())!
    const point = { x: rect.width * .25, y: rect.height * .65 }
    await canvas.tap({ position: point })
    await page.clock.runFor(140)
    await expect(frame.locator('#jumps')).toHaveText('◆◇')
    await canvas.tap({ position: point })
    await page.clock.runFor(160)
    await expect(frame.locator('#jumps')).toHaveText('◇◇')
    await host.locator('[data-game-action="pause"]').click()
    const distance = await frame.locator('#distance').innerText()
    await page.clock.runFor(1000)
    await expect(frame.locator('#distance')).toHaveText(distance)
    await expect(frame.locator('body')).toHaveAttribute('data-state', 'paused')
    await host.locator('[data-game-action="resume"]').click()
    await page.clock.runFor(12_000)
    await expect(host).toHaveAttribute('data-phase', 'lost')
    await expect(frame.locator('.description')).toContainText('盏灯笼')
    await host.locator('[data-game-action="restart"]').click()
    await page.clock.runFor(150)
    await expect(frame.locator('#collected')).toHaveText('00')
    await expect(frame.locator('#jumps')).toHaveText('◆◆')
  } finally {
    await context.close()
  }
})

test('Starlight Bastion preserves its upgrade menu through pause and awards a five-wave victory', async ({ page }) => {
  test.setTimeout(100_000)
  const { host, frame } = await openGame(page, 'starlight-bastion', 'en')
  await expect(frame.locator('html')).toHaveAttribute('lang', 'en')
  const cleared: string[] = []
  for (let turn = 0; turn < 65 && await host.getAttribute('data-phase') !== 'won'; turn++) {
    if (await frame.locator('#upgrades').isVisible()) {
      const wave = await frame.locator('#wave-label').innerText()
      if (!cleared.length) {
        await host.locator('[data-game-action="pause"]').click()
        await expect(frame.locator('#upgrades')).toBeHidden()
        await page.clock.runFor(600)
        await host.locator('[data-game-action="resume"]').click()
        await expect(frame.locator('#upgrades')).toBeVisible()
        await expect(frame.locator('#wave-label')).toHaveText(wave)
      }
      cleared.push(wave)
      await frame.locator('#upgrade-2').press('3')
    }
    await frame.locator('canvas').focus()
    await page.keyboard.down('Space')
    await page.clock.runFor(2000)
    await page.keyboard.up('Space')
  }
  await expect(host).toHaveAttribute('data-phase', 'won')
  expect(cleared).toEqual(['WAVE 01 CLEARED', 'WAVE 02 CLEARED', 'WAVE 03 CLEARED', 'WAVE 04 CLEARED'])
  await expect(frame.locator('#description')).toContainText('All five waves repelled')
  expect(Number(await frame.locator('#score').innerText())).toBeGreaterThan(0)
})

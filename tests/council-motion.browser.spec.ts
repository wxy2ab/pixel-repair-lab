import { expect, test } from '@playwright/test'

test.use({ reducedMotion: 'no-preference' })

test.beforeEach(async ({ page }) => {
  await page.clock.install()
  await page.goto('/#minigames/three-kingdoms/1')
})

test('a scout flies to its city and switching motion off survives a reload and a change of game', async ({ page }) => {
  const table = page.locator('.sg-game')
  const toggle = page.locator('.mini-motion-toggle')
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  // The same hidden flight element is reused on subsequent turns. Sample its
  // actual keyframes on each committed play instead of polling for the node.
  const plays = await table.evaluateHandle(root => {
    const plays: { tactic?: string; skill?: string; moving: boolean }[] = []
    const observer = new MutationObserver(() => {
      const card = root.querySelector<HTMLElement>('.sg-flight')
      if (!card) return
      const moving = card.getAnimations().some(({ effect }) => effect instanceof KeyframeEffect &&
        Number(effect.getComputedTiming().duration) > 0 && new Set(effect.getKeyframes().map(f => f.transform)).size > 1)
      plays.push({ tactic: card.dataset.tactic, skill: card.dataset.skill, moving })
    })
    observer.observe(root, { attributes: true, attributeFilter: ['data-turn'] })
    return plays
  })
  await table.locator('[data-card=scout]').first().click()
  await table.locator('[data-action=skill]').click()
  const city = table.locator('[data-city="0"]')
  await city.click()
  await expect(city.locator('.sg-influence b').first()).toHaveText('6')
  expect(await plays.evaluate(entries => entries[0])).toEqual({ tactic: 'scout', skill: 'true', moving: true })

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  for (let seat = 1; seat <= 3; seat++) await page.clock.fastForward('00:05')
  await expect(table).toHaveAttribute('data-turn', '0')
  await city.click()
  expect(await plays.evaluate(entries => entries.at(-1)?.moving)).toBe(false)
  await expect(table.locator('.sg-flight')).toHaveCSS('opacity', '0')
  await page.reload()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')

  await page.goto('/#minigames/spider/1')
  const spider = page.locator('.solitaire-game')
  await expect(spider).toHaveAttribute('data-moves', '0')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  const flights = await spider.evaluateHandle(root => {
    const seen: string[] = []
    const observer = new MutationObserver(() => {
      if (root.querySelector('.sol-flight')) seen.push('flight')
    })
    observer.observe(root, { childList: true, subtree: true })
    return seen
  })
  await spider.locator('[data-sol-action=deal]').click()
  await expect(spider.locator('.sol-columns [data-sol-card]')).toHaveCount(20)
  expect(await flights.jsonValue()).toEqual([])
})

test('turning motion back on after a Secret Pact victory does not replay the celebration', async ({ page }) => {
  const table = page.locator('.sg-game')
  const toggle = page.locator('.mini-motion-toggle')
  const celebrations = await page.locator('.mini-game-screen').evaluateHandle(root => {
    const wins: string[] = []
    const observer = new MutationObserver(records => {
      for (const record of records) for (const child of record.addedNodes) {
        if (child instanceof Element && child.matches('.card-celebration')) wins.push(child.className)
      }
    })
    observer.observe(root, { childList: true, subtree: true })
    return wins
  })
  await table.locator('[data-action=auto]').click()
  // Each jump fires at most one pending turn, including the round tallies.
  for (let i = 0; i < 45 && await table.getAttribute('data-phase') !== 'finished'; i++) {
    await page.clock.fastForward('00:05')
  }
  await expect(table).toHaveAttribute('data-phase', 'finished')
  await expect.poll(() => celebrations.evaluate(wins => wins.length)).toBe(1)
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.card-celebration')).toHaveCount(0)
  expect(await celebrations.evaluate(wins => wins.length)).toBe(1)
  await expect(table.locator('a[href="#minigames/three-kingdoms/2"]')).toBeVisible()
})

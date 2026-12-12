import { expect, test, type Page } from '@playwright/test'

test.use({ reducedMotion: 'no-preference' })

async function observeFlights(page: Page) {
  const log = await page.locator('.mini-game-screen').evaluateHandle(root => {
    const events: { kind: string; moves: boolean; turns: boolean; interactive: boolean }[] = []
    new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement) || !node.dataset.motion) continue
        const transforms = node.getAnimations({ subtree: true }).flatMap(animation =>
          animation.effect instanceof KeyframeEffect ? animation.effect.getKeyframes().map(frame => String(frame.transform)) : [])
        const steps = new Set(transforms.filter(t => t.startsWith('translate')))
        events.push({ kind: node.dataset.motion, moves: steps.size > 1,
          turns: transforms.some(t => t.includes('rotateY(')), interactive: getComputedStyle(node).pointerEvents !== 'none' })
      }
    }).observe(root, { childList: true, subtree: true })
    return events
  })
  return () => log.jsonValue()
}

test('Bridge turns up dummy and sweeps all four cards to the winner without consuming taps', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#minigames/bridge/1')
  await page.locator('.mini-view-toggle').click()
  const events = await observeFlights(page)
  // Bid, play from dummy, then play from South to complete the first trick.
  for (let i = 0; i < 3; i++) {
    await page.locator('.bridge-hint').click()
    await page.locator('.bridge-confirm').click()
  }
  await expect(page.locator('.bridge-tally [data-team]')).toHaveCount(1)
  const flights = await events()
  expect(flights.filter(e => e.kind === 'dummy' && e.turns)).toHaveLength(13)
  expect(flights.filter(e => e.kind === 'play' && e.moves)).toHaveLength(4)
  expect(flights.filter(e => e.kind === 'take' && e.moves)).toHaveLength(4)
  expect(flights.some(e => e.interactive)).toBe(false)
  await page.locator('.mini-motion-toggle').click()
  await expect(page.locator('.deal-flight')).toHaveCount(0)
  await expect(page.locator('.mini-motion-toggle')).toHaveAttribute('aria-pressed', 'false')
})

test('Holdem reveals the board, flips only live hands and pays the winner', async ({ page }) => {
  await page.goto('/#minigames/holdem/1')
  const events = await observeFlights(page)
  await page.locator('.he-game [data-action=speed]').click()
  await page.locator('.he-game [data-action=auto]').click()
  await expect(page.locator('.he-result')).toBeVisible()
  await expect(page.locator('.deal-flight, .he-chip')).toHaveCount(0)
  const flights = await events()
  expect(flights.filter(e => e.kind === 'board' && e.moves && e.turns)).toHaveLength(5)
  expect(flights.filter(e => e.kind === 'showdown' && e.turns)).toHaveLength(2)
  expect(flights.some(e => e.kind === 'collect' && e.moves)).toBe(true)
  await expect(page.locator('.he-seat[data-folded] .he-card[data-card]')).toHaveCount(0)
  await expect(page.locator('.he-board .he-card').last()).toHaveCSS('opacity', '1')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.mini-motion-toggle')).toBeDisabled()
  await page.locator('.he-game [data-action=next]').click()
  await expect(page.locator('.he-game')).toHaveAttribute('data-phase', 'preflop')
  expect(await events()).toEqual(flights)
})

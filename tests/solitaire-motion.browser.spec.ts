import { expect, test, type Page } from '@playwright/test'

test.use({ reducedMotion: 'no-preference' })

async function openTable(page: Page, deal: string) {
  await page.goto('/#minigames/' + deal)
  const game = page.locator('.solitaire-game')
  const button = (action: string) => game.locator('[data-sol-action="' + action + '"]')
  const settled = async () => {
    await expect(game.locator('.sol-flight')).toHaveCount(0)
    // Interrupted flights must uncover every destination, including the stock.
    const hidden = await game.locator('.sol-face, .sol-back').evaluateAll(cards =>
      cards.filter(card => getComputedStyle(card).opacity === '0').map(card => card.parentElement?.className))
    expect(hidden).toEqual([])
  }
  await expect(game).toHaveAttribute('data-moves', '0')
  await settled()

  // A fast animation can start and finish between Playwright polls. Observe
  // each flight when inserted and verify that it has a real animated effect.
  const log = await page.locator('.mini-game-screen').evaluateHandle(root => {
    const events: { kind: string; animated: boolean }[] = []
    const observer = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue
        const selector = '.sol-flight, .card-celebration'
        const added = node.matches(selector) ? [node] : node.querySelectorAll(selector)
        for (const el of added) {
          const event = { kind: el.getAttribute('data-motion') ?? 'celebration', animated: false }
          events.push(event)
          const check = () => {
            event.animated = el.getAnimations({ subtree: true }).some(({ effect }) =>
              effect instanceof KeyframeEffect && Number(effect.getComputedTiming().duration) > 0 &&
              new Set(effect.getKeyframes().map(frame => frame.transform)).size > 1)
          }
          check()
          if (!event.animated) requestAnimationFrame(check)
        }
      }
    })
    observer.observe(root, { childList: true, subtree: true })
    return events
  })
  const played = (kind: string, count = 1) => expect.poll(
    () => log.evaluate((events, kind) => events.filter(e => e.kind === kind && e.animated).length, kind),
    { message: 'Animated ' + kind + ' cards' },
  ).toBe(count)
  const events = () => log.evaluate(entries => entries.map(e => e.kind))
  const layout = () => game.locator('.sol-pile').evaluateAll(piles =>
    piles.map(p => [...p.querySelectorAll('[data-sol-card]')].map(c => c.getAttribute('data-sol-card'))))
  return { game, button, played, events, settled, layout }
}

test('Spider moves a card, flips the newly exposed card and returns to the original deal', async ({ page }) => {
  const { game, button, played, settled, layout } = await openTable(page, 'spider/1')
  const before = await layout()
  await button('hint').click()
  const source = game.locator('[data-source]')
  const moving = await source.getAttribute('data-sol-card')
  const destination = await game.locator('.sol-pile[data-destination]').getAttribute('data-sol-pile')
  await source.dragTo(game.locator('[data-sol-pile="' + destination + '"] .sol-card').last())
  await expect(game).toHaveAttribute('data-moves', '1')
  await played('move')
  await played('flip')
  await settled()
  await expect(game.locator('.sol-columns .sol-hidden')).toHaveCount(43)
  expect((await layout())[Number(destination)].at(-1)).toBe(moving)

  await button('undo').click()
  await played('return', 2)
  await settled()
  await expect(game.locator('.sol-columns .sol-hidden')).toHaveCount(44)
  expect(await layout()).toEqual(before)
})

test('ten Spider cards land in different columns even when undo and redo interrupt the deal', async ({ page }) => {
  const { game, button, played, settled, layout } = await openTable(page, 'spider/1')
  const before = await layout()
  await button('deal').click()
  await played('deal', 10)
  await settled()
  const after = await layout()
  expect(after).toEqual(before.map(p => [...p, expect.any(String)]))
  expect(new Set(after.flat()).size).toBe(20)

  // Dispatch the next action before the browser has painted the previous
  // one, allowing React to commit each input without waiting for animations.
  const steps = await game.evaluate(async root => {
    const steps = []
    for (const action of ['undo', 'redo', 'undo']) {
      root.querySelector<HTMLButtonElement>('[data-sol-action="' + action + '"]')!.click()
      await Promise.resolve()
      steps.push(root.getAttribute('data-moves'))
    }
    return steps
  })
  expect(steps).toEqual(['0', '1', '0'])
  await settled()
  expect(await layout()).toEqual(before)
  await button('redo').click()
  await expect(game).toHaveAttribute('data-moves', '1')
  await settled()
  expect(await layout()).toEqual(after)
})

test('FreeCell collects an ace in fullscreen and undo brings the card back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const { game, button, played, settled, layout } = await openTable(page, 'freecell/2')
  await page.locator('.mini-view-toggle').click()
  await expect(page.locator('.mini-game-screen')).toHaveAttribute('data-fullscreen', 'true')
  const before = await layout()
  const home = game.locator('.sol-home .sol-face')
  await button('collect').click()
  await played('collect')
  await settled()
  await expect(home).toHaveCount(1)
  await expect(home).toBeInViewport()
  await expect(game.locator('.sol-columns [data-sol-card]')).toHaveCount(51)
  await button('undo').click()
  await played('return')
  await settled()
  await expect(home).toHaveCount(0)
  expect(await layout()).toEqual(before)
})

test('reduced motion skips flights until re-enabled for the final thirteen-card Spider run', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const { game, button, played, events, settled } = await openTable(page, 'spider/1')
  const toggle = page.locator('.mini-motion-toggle')
  await expect(toggle).toBeDisabled()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  // Replay the real deal with its own hint controls, including all five rows.
  await game.evaluate(async root => {
    for (let i = 0; i < 200 && root.querySelectorAll('.sol-completed .sol-face').length < 7; i++) {
      for (const action of ['hint', 'apply']) {
        root.querySelector<HTMLButtonElement>('[data-sol-action="' + action + '"]')!.click()
        await Promise.resolve()
      }
    }
  })
  await expect(game.locator('.sol-completed .sol-face')).toHaveCount(7)
  await expect(game.locator('.sol-columns [data-sol-card]')).toHaveCount(13)
  expect(await events()).toEqual([])
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await button('hint').click()
  await button('apply').click()
  await played('collect', 13)
  await settled()
  await expect(game).toHaveAttribute('data-won', 'true')
  await expect(game.locator('.sol-completed .sol-face')).toHaveCount(8)
  await expect(game.locator('.sol-win')).toBeVisible()
  await played('celebration')
  // Removing the final column scrolls the short viewport automatically.
  // The celebration must remain visible after the table settles.
  await expect(page.locator('.victory-card').first()).toBeVisible({ timeout: 500 })
  await game.locator('.sol-win a').click()
  await expect(page.locator('.mini-workbench')).toHaveAttribute('data-level', '2')
})

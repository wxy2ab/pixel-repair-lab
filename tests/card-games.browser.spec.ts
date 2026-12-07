import { expect, test, type Locator, type Page } from '@playwright/test'

test.use({ hasTouch: true })
const games = [
  { id: 'doudizhu', name: '斗地主', count: 20 },
  { id: 'guandan', name: '掼蛋', count: 27 },
  { id: 'shuangkou', name: '双扣', count: 27 },
] as const
const action = (table: Locator, id: string) => table.locator('[data-action="' + id + '"]')

async function openTable(page: Page, game: typeof games[number]) {
  await page.goto('/#minigames')
  const link = page.getByRole('link', { name: game.name, exact: true })
  await expect(link).toBeVisible()
  await link.click()
  await expect(page).toHaveURL(new RegExp('#minigames/' + game.id + '/1$'))
  // A reproducible physical deal with South leading, through the normal shuffled-deck entry point.
  await page.evaluate(() => {
    let seed = 1
    Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2 ** 32 }
  })
  await page.getByRole('link', { name: '自由模式', exact: true }).click()
  await expect(page).toHaveURL(new RegExp('#minigames/' + game.id + '$'))
  await expect(page.getByRole('heading', { level: 1, name: game.name, exact: true })).toBeVisible()
  const table = page.getByTestId('card-table')
  await expect(table).toHaveAttribute('data-round', '1')
  await expect(table).toHaveAttribute('data-turn', '0')
  if (game.id === 'doudizhu') {
    await expect(table).toHaveAttribute('data-phase', 'bid')
    await expect(table.locator('button[data-card-id]')).toHaveCount(17)
    await action(table, 'bid-3').click()
  }
  await expect(table).toHaveAttribute('data-phase', 'play')
  await expect(table.locator('button[data-card-id]')).toHaveCount(game.count)
  return table
}

for (const game of games) {
  test(game.name + ' opens from the gallery, rejects a mixed pair, and plays the hinted cards on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const table = await openTable(page, game)
    const hand = table.locator('button[data-card-id]')
    const bounds = await hand.evaluateAll(cards => ({
      screen: window.innerWidth, page: document.documentElement.scrollWidth,
      clipped: cards.some(card => {
        const rect = card.getBoundingClientRect()
        return rect.left < -1 || rect.right > window.innerWidth + 1 || rect.width === 0
      }),
    }))
    expect(bounds.page).toBeLessThanOrEqual(bounds.screen + 1)
    expect(bounds.clipped).toBe(false)
    const rules = table.locator('details').first()
    await rules.locator('summary').click()
    await expect(rules).toHaveAttribute('open', '')
    await rules.locator('summary').click()

    const ids = await hand.evaluateAll(cards => cards.map(card => Number(card.getAttribute('data-card-id'))))
    // IDs 0–47 in either pack are natural 3 through ace; two different values cannot form a pair.
    const natural = ids.filter(id => id % 54 < 48)
    const wrong = [natural[0], natural.find(id => Math.floor(id % 54 / 4) !== Math.floor(natural[0] % 54 / 4))!]
    expect(wrong[1]).toBeDefined()
    for (const id of wrong) await table.locator('button[data-card-id="' + id + '"]').tap()
    const selected = table.locator('button[data-card-id][aria-pressed="true"]')
    await expect(selected).toHaveCount(2)
    const play = action(table, 'play')
    await play.click()
    await expect(table.locator('.ct-notice')).toContainText('所选牌不能这样出')
    await expect(table).toHaveAttribute('data-turn', '0')
    await expect(selected).toHaveCount(2)
    await expect(hand).toHaveCount(game.count)
    await action(table, 'clear').click()
    await expect(selected).toHaveCount(0)

    await action(table, 'hint').tap()
    const suggested = await selected.evaluateAll(cards => cards.map(card => card.getAttribute('data-card-id')))
    expect(suggested.length).toBeGreaterThan(0)
    const interpretations = table.locator('[data-interpretation]')
    await (await interpretations.count() ? interpretations.first() : play).tap()
    await expect(hand).toHaveCount(game.count - suggested.length)
    for (const id of suggested) await expect(table.locator('button[data-card-id="' + id + '"]')).toHaveCount(0)
  })
}

test('auto-play completes a partnership deal and the next deal resets hands and rank order', async ({ page }) => {
  const table = await openTable(page, games[2])
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
  await action(table, 'auto').click()
  for (let turns = 0; turns < 400 && await table.getAttribute('data-phase') !== 'finished'; turns++) {
    await page.clock.fastForward(1500)
  }
  await expect(table).toHaveAttribute('data-phase', 'finished')
  await expect(table.locator('.ct-message')).toContainText(/双扣|单扣|平扣/)
  expect(await table.locator('.ct-badge').count()).toBeGreaterThanOrEqual(2)
  const totals = async () => table.locator('[data-seat] small').evaluateAll(items =>
    items.map(item => item.textContent?.split('·').at(-1)?.trim()))
  const finalScores = await totals()
  await action(table, 'next').click()
  await expect(table).toHaveAttribute('data-round', '2')
  await expect(table).toHaveAttribute('data-phase', 'play')
  await expect(table.locator('button[data-card-id]')).toHaveCount(27)
  expect(await totals()).toEqual(finalScores)
  await expect(table.locator('.ct-badge')).toHaveCount(0)
  await expect(action(table, 'next')).toHaveCount(0)
})

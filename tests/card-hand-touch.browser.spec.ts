import { expect, test, type Page } from '@playwright/test'

test.use({ hasTouch: true, isMobile: true })

async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, cancel = false) {
  const session = await page.context().newCDPSession(page)
  try {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
    for (let i = 1; i <= 5; i++) {
      await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [
        { x: from.x + (to.x - from.x) * i / 5, y: from.y + (to.y - from.y) * i / 5 },
      ] })
    }
    await session.send('Input.dispatchTouchEvent', { type: cancel ? 'touchCancel' : 'touchEnd', touchPoints: [] })
  } finally { await session.detach() }
}

for (const [device, width, height] of [['phone', 390, 844], ['tablet', 1024, 768]] as const) {
  test(device + ' can sweep, sort, save, recall, dissolve and play physical pairs', async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/#minigames/shuangkou/49')
    const table = page.getByTestId('card-table')
    const cards = table.locator('.ct-card')
    const picked = table.locator('.ct-card[aria-pressed=true]')
    const action = (id: string) => table.locator('[data-action="' + id + '"]')
    await expect(table).toHaveAttribute('data-turn', '0')
    await cards.first().scrollIntoViewIfNeeded()
    const centers = await cards.evaluateAll(buttons => buttons.slice(0, 3).map(b => {
      const { x, y, width, height } = b.getBoundingClientRect()
      return { x: x + width / 2, y: y + height / 2 }
    }))
    await swipe(page, centers[0], centers[2])
    await expect(picked).toHaveCount(3)
    await swipe(page, centers[2], centers[0], true)
    await expect(picked).toHaveCount(3)
    await swipe(page, centers[2], centers[0])
    await expect(picked).toHaveCount(0)
    if (device === 'phone') {
      const before = await page.evaluate(() => scrollY)
      await swipe(page, centers[1], { x: centers[1].x + 3, y: centers[1].y + 110 })
      await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(before)
      await expect(picked).toHaveCount(0)
    }

    // Both copies of the same rank and suit are in this fixed double-deck hand.
    const exactPair = [13, 67]
    await table.locator('[data-card-id="13"]').tap()
    await action('match-rank').tap()
    expect(await picked.count()).toBeGreaterThanOrEqual(2)
    await action('clear').tap()
    for (const id of exactPair) await table.locator('[data-card-id="' + id + '"]').tap()
    const chosen = () => picked.evaluateAll(buttons => buttons.map(button => Number(button.getAttribute('data-card-id'))).sort((a,b) => a-b))
    await table.locator('[data-sort=suit]').tap()
    expect(await chosen()).toEqual(exactPair)
    await action('group').tap()
    const group = table.locator('.ct-groups button')
    await group.tap()
    await expect(picked).toHaveCount(0)
    await group.tap()
    expect(await chosen()).toEqual(exactPair)
    await action('ungroup').tap()
    await expect(group).toHaveCount(0)
    await action('group').tap()
    await action('play').tap()
    await expect(group).toHaveCount(0)
    for (const id of exactPair) await expect(table.locator('[data-card-id="' + id + '"]')).toHaveCount(0)
  })
}

test('the tractor dealer declares, sorts trumps and buries eight physical cards on touch', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.goto('/#minigames/tractor/41')
  const table = page.getByTestId('card-table')
  await expect(table).toHaveAttribute('data-phase','bid')
  await expect(table.locator('[data-sort=trump]')).toHaveAttribute('aria-pressed', 'true')
  await page.clock.install()
  for (let turn=0; turn<30 && await table.getAttribute('data-phase') === 'bid'; turn++) {
    if (await table.getAttribute('data-turn') === '0') {
      const declare = table.locator('[data-action^=declare-]')
      await (await declare.count() ? declare.first() : table.locator('[data-action=decline]')).tap()
    }
    await page.clock.runFor(800)
  }
  await expect(table).toHaveAttribute('data-phase','exchange')
  await expect(table).toHaveAttribute('data-turn','0')
  await expect(table.locator('.ct-card')).toHaveCount(33)
  await expect(table.locator('[data-action=bury]')).toBeDisabled()
  const ids = await table.locator('.ct-card').evaluateAll(items => items.map(card => Number(card.getAttribute('data-card-id'))))
  const firstCopy = ids.find(id => ids.includes(id + 54))!
  await table.locator('[data-card-id="' + firstCopy + '"]').tap()
  await table.getByRole('button', { name: '选同牌' }).tap()
  expect(await table.locator('.ct-card[aria-pressed=true]').evaluateAll(items =>
    items.map(card => Number(card.getAttribute('data-card-id'))).sort((a, b) => a - b))).toEqual([firstCopy, firstCopy + 54])
  await table.locator('[data-action=hint]').tap()
  await expect(table.locator('.ct-card[aria-pressed=true]')).toHaveCount(8)
  await table.locator('[data-sort=suit]').tap()
  await expect(table.locator('.ct-card[aria-pressed=true]')).toHaveCount(8)
  await table.locator('[data-action=bury]').tap()
  await expect(table).toHaveAttribute('data-phase','play')
  await expect(table.locator('.ct-card')).toHaveCount(25)
  await expect(table.locator('[data-action=pass]')).toHaveCount(0)
})

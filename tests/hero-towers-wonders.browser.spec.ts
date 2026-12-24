import { expect, test } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

test('a map with something of its own: the start card tells about it, U sends the hero to work it, and its sign shows the rest', async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto('/#minigames/hero-towers/16')
  const game = page.getByTestId('hero-towers')
  await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
  await expect(game.locator('.ht-wonder-brief').getByRole('heading', { name: /^悬空落石/ })).toBeVisible()
  // The first company trained against towers marches here too, with the towers it blunts and those that answer it.
  const rival = game.locator('.ht-rivals .ht-rival')
  await expect(rival).toHaveCount(1)
  await expect(rival.locator('[data-tone=down] [role=img]').first()).toHaveAttribute('aria-label', '箭塔')
  await game.getByRole('button', { name: '开始布防' }).click()
  await expect(game).toHaveAttribute('data-overlay', 'none')

  await game.locator('canvas').focus()
  await page.keyboard.press('Space')
  await expect(game).toHaveAttribute('data-wave', '1')
  // Software rendering walks the hero over in slow motion.
  for (let i = 0; i < 2; i++) await game.locator('.ht-speed').click()
  const sign = game.locator('.ht-wonder-button'), panel = game.getByRole('dialog', { name: '悬空落石' })
  await page.keyboard.press('m')
  await expect(panel).toBeVisible()
  await expect(panel.locator('.ht-wonder-act')).toHaveCount(1)
  await page.keyboard.press('u')
  await expect(sign).toHaveAttribute('data-state', 'work')
  // The rock is down and the crane needs a while for the next one.
  await expect(sign).toHaveAttribute('data-state', 'rest', { timeout: 150_000 })
  await expect(panel.locator('.ht-wonder-act')).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('m')
  await expect(panel).toBeHidden()
})

test('on a phone the sign, its panel and what it offers fit the screen and work by touch', async ({ browser, baseURL }) => {
  test.setTimeout(240_000)
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    await page.goto('/#minigames/hero-towers/18')
    const game = page.getByTestId('hero-towers')
    await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
    await game.getByRole('button', { name: '开始布防' }).tap()
    await expect(game).toHaveAttribute('data-overlay', 'none')
    for (let i = 0; i < 11; i++) await game.locator('.ht-lives').tap()
    const sign = game.locator('.ht-wonder-button'), panel = game.getByRole('dialog', { name: '佣兵摊位' })
    await expect(sign).toBeInViewport({ ratio: 1 })
    await sign.tap()
    await expect(panel).toBeInViewport({ ratio: 1 })
    expect(await game.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    const towers = Number(await game.getAttribute('data-towers')), gold = Number(await game.getAttribute('data-gold'))
    await panel.locator('.ht-wonder-act').first().tap()
    // A hired crew brings its own tower along, stands at its post and takes its pay.
    await expect.poll(async () => Number(await game.getAttribute('data-towers')), { timeout: 150_000 }).toBe(towers + 1)
    expect(Number(await game.getAttribute('data-gold'))).toBeLessThan(gold)
  } finally { await context.close() }
})

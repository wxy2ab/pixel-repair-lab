import { expect, test } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

test('keyboard play: cycle to a pad, build and upgrade, cast a skill, send a wave and pause', async ({ page }) => {
  // A cold dev server can spend most of the default 30 seconds compiling the game.
  test.setTimeout(120_000)
  await page.goto('/#minigames/hero-towers/1')
  const game = page.getByTestId('hero-towers')
  // The first visit compiles three.js and the model library on a cold dev server.
  await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
  await expect(game.getByRole('heading', { name: '城郭 · 风车渡口' })).toBeVisible()
  await game.getByRole('button', { name: '开始布防' }).click()
  await expect(game).toHaveAttribute('data-overlay', 'none')
  await expect(game).toHaveAttribute('data-gold', '290')

  await game.locator('canvas').focus()
  await page.keyboard.press('t')
  const menu = game.getByRole('dialog', { name: '建造' })
  await expect(menu).toBeVisible()
  await menu.getByRole('button', { name: /^箭塔/ }).click()
  await expect(game).toHaveAttribute('data-towers', '1')
  await expect(game).toHaveAttribute('data-gold', '220')
  await page.keyboard.press('u')
  await expect(game.locator('.ht-tier i[data-on]')).toHaveCount(2)
  expect(Number(await game.getAttribute('data-gold'))).toBeLessThan(220)

  const whirlwind = game.getByRole('button', { name: /^旋风斩/ })
  await page.keyboard.press('1')
  await expect(whirlwind).toHaveAttribute('data-cooling', 'true')
  await page.keyboard.press('2')
  await expect(game).toHaveAttribute('data-aiming', 'skill')
  await page.keyboard.press('Escape')
  await expect(game).not.toHaveAttribute('data-aiming')

  await page.keyboard.press('Escape')
  await page.keyboard.press('Space')
  await expect(game).toHaveAttribute('data-phase', 'play')
  await expect(game).toHaveAttribute('data-wave', '1')
  await page.keyboard.press('p')
  await expect(game).toHaveAttribute('data-overlay', 'pause')
  await game.getByRole('button', { name: '继续', exact: true }).click()
  await expect(game).toHaveAttribute('data-overlay', 'none')

  // Eleven quick clicks on the lives counter add 999999 gold; ten are not enough.
  // The wave is running, so bounties may add a little gold on the side.
  const lives = game.locator('.ht-lives')
  const gold = Number(await game.getAttribute('data-gold'))
  for (let i = 0; i < 10; i++) await lives.click()
  expect(Number(await game.getAttribute('data-gold'))).toBeLessThan(gold + 999999)
  await lives.click()
  await expect.poll(async () => Number(await game.getAttribute('data-gold'))).toBeGreaterThanOrEqual(gold + 999999)
})

test('touch play on a phone: walls menu, wall placement aim and skill buttons fit the screen', async ({ browser, baseURL }) => {
  test.setTimeout(120_000)
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    await page.goto('/#minigames/hero-towers/1')
    const game = page.getByTestId('hero-towers')
    await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
    await game.getByRole('button', { name: '开始布防' }).tap()
    await expect(game).toHaveAttribute('data-overlay', 'none')
    await game.getByRole('button', { name: '修筑工事' }).tap()
    const walls = game.getByRole('dialog', { name: '修筑工事' })
    await expect(walls).toBeVisible()
    await walls.getByRole('button', { name: /木栅栏/ }).tap()
    await expect(game).toHaveAttribute('data-aiming', 'barrier')
    await game.getByRole('button', { name: '取消', exact: true }).tap()
    await expect(game).not.toHaveAttribute('data-aiming')
    const whirlwind = game.getByRole('button', { name: /^旋风斩/ })
    await whirlwind.tap()
    await expect(whirlwind).toHaveAttribute('data-cooling', 'true')
    for (const button of await game.locator('.ht-top button, .ht-herobar button').all()) await expect(button).toBeInViewport()
    expect(await game.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
    await expect(game.getByRole('button', { name: /^飞龙变身/ })).toHaveAttribute('data-locked', 'true')

    // Eleven taps on the heart work on touch screens too.
    const gold = Number(await game.getAttribute('data-gold'))
    for (let i = 0; i < 11; i++) await game.locator('.ht-lives').tap()
    await expect(game).toHaveAttribute('data-gold', String(gold + 999999))
  } finally { await context.close() }
})

test('touch the towers on the start card to leave some out, down to three; the choice is kept and the build menu follows', async ({ browser, baseURL }) => {
  test.setTimeout(120_000)
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    await page.goto('/#minigames/hero-towers/1')
    const game = page.getByTestId('hero-towers')
    await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
    const picker = game.getByRole('group', { name: '本关可建' })
    const cannon = picker.getByRole('button', { name: '炮塔' })
    const archer = picker.getByRole('button', { name: '箭塔' })
    await expect(cannon).toHaveAttribute('aria-pressed', 'true')
    await expect(game.getByText('已选 4 / 4')).toBeVisible()
    await cannon.tap()
    await expect(cannon).toHaveAttribute('aria-pressed', 'false')
    await expect(game.getByText('已选 3 / 4')).toBeVisible()
    // Three are left, so the rest cannot be switched off.
    await expect(archer).toHaveAttribute('aria-disabled', 'true')
    // Playwright will not tap what is marked disabled; a finger still can, and gets told why nothing happens.
    await archer.tap({ force: true })
    await expect(archer).toHaveAttribute('aria-pressed', 'true')
    await expect(game.getByText('至少要保留 3 种塔').first()).toBeVisible()

    // The choice survives a reload and limits what can be built.
    await page.reload()
    await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
    await expect(cannon).toHaveAttribute('aria-pressed', 'false')
    await game.getByRole('button', { name: '开始布防' }).tap()
    await expect(game).toHaveAttribute('data-overlay', 'none')
    await game.locator('canvas').focus()
    await page.keyboard.press('t')
    const menu = game.getByRole('dialog', { name: '建造' })
    await expect(menu).toBeVisible()
    await expect(menu.getByRole('button', { name: /^箭塔/ })).toBeVisible()
    await expect(menu.getByRole('button', { name: /^炮塔/ })).toHaveCount(0)

    // Bringing the cannon back works again before the next start.
    await page.reload()
    await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
    await cannon.tap()
    await expect(cannon).toHaveAttribute('aria-pressed', 'true')
    await expect(archer).not.toHaveAttribute('aria-disabled')
  } finally {
    await context.close()
  }
})

test('the next-wave panel folds, moves and keeps both choices without covering the controls', async ({ browser, baseURL }) => {
  test.setTimeout(150_000)
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 } })
  try {
    const page = await context.newPage()
    await page.goto('/#minigames/hero-towers/1')
    const game = page.getByTestId('hero-towers')
    await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
    await game.getByRole('button', { name: '开始布防' }).click()
    const panel = game.getByRole('complementary', { name: '下一波' })
    const bar = panel.getByRole('button', { name: /^下一波 1.*共 \d+ 个敌人$/ })
    // Measured from the game's corner, read in one go: the page itself may scroll or resize in between.
    const box = () => panel.evaluate(el => {
      const own = el.getBoundingClientRect(), all = el.closest('.hero-towers')!.getBoundingClientRect()
      return { x: own.x - all.x, y: own.y - all.y, width: own.width, height: own.height, right: all.right - own.right, bottom: all.bottom - own.bottom }
    })
    const within = async () => {
      const own = await box()
      expect(Math.min(own.x, own.y, own.right, own.bottom)).toBeGreaterThanOrEqual(0)
    }
    await expect(bar).toHaveAttribute('aria-expanded', 'true')
    await expect(panel.locator('.ht-chip').first()).toBeVisible()
    const open = await box()

    await bar.click()
    await expect(bar).toHaveAttribute('aria-expanded', 'false')
    await expect(panel.locator('.ht-chip')).toHaveCount(0)
    expect((await box()).height).toBeLessThan(open.height)

    // A drag moves the panel and does not count as a press on it.
    const drag = async (x: number, y: number) => {
      const at = (await bar.boundingBox())!
      await page.mouse.move(at.x + 30, at.y + 12)
      await page.mouse.down()
      await page.mouse.move(x, y, { steps: 5 })
      await page.mouse.up()
    }
    const area = (await game.boundingBox())!
    await drag(area.x + 630, area.y + 312)
    await expect(bar).toHaveAttribute('aria-expanded', 'false')
    const moved = await box()
    expect(Math.abs(moved.x - 600)).toBeLessThan(4)
    expect(Math.abs(moved.y - 300)).toBeLessThan(5)
    await expect(game.locator('canvas')).toBeFocused()
    // From the keyboard the arrows move it, and the hero stays put.
    await bar.focus()
    await page.keyboard.press('ArrowLeft')
    expect(Math.abs((await box()).x - moved.x + 24)).toBeLessThan(3)
    await page.keyboard.press('Enter')
    await expect(bar).toHaveAttribute('aria-expanded', 'true')

    // Thrown past a corner it stops at the edge at full width, and stays inside when the window shrinks.
    await drag(5000, 5000)
    await within()
    expect(Math.abs((await box()).width - open.width)).toBeLessThan(2)
    const wide = (await game.boundingBox())!.width
    await page.setViewportSize({ width: 860, height: 640 })
    await expect.poll(async () => (await game.boundingBox())!.width).toBeLessThan(wide)
    await within()
    await page.setViewportSize({ width: 1280, height: 800 })
    await expect.poll(async () => (await game.boundingBox())!.width).toBe(wide)
    await bar.click()
    await expect(bar).toHaveAttribute('aria-expanded', 'false')
    const kept = await box()
    await page.reload()
    await game.getByRole('button', { name: '开始布防' }).click({ timeout: 60_000 })
    await expect(bar).toHaveAttribute('aria-expanded', 'false')
    expect(Math.abs((await box()).x - kept.x)).toBeLessThan(2)
    expect(Math.abs((await box()).y - kept.y)).toBeLessThan(2)
  } finally { await context.close() }
})

test('on a phone the next-wave panel starts folded and never slides under the hero bar', async ({ browser, baseURL }) => {
  test.setTimeout(120_000)
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    await page.goto('/#minigames/hero-towers/1')
    const game = page.getByTestId('hero-towers')
    await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
    await game.getByRole('button', { name: '开始布防' }).tap()
    const panel = game.getByRole('complementary', { name: '下一波' })
    const bar = panel.locator('.ht-next-bar')
    await expect(bar).toHaveAttribute('aria-expanded', 'false')
    // Folded it still leads to the intel book, which names every wave to come.
    await panel.getByRole('button', { name: '敌情' }).tap()
    const book = page.locator('.ht-enemy-guide')
    await expect(book).toContainText('绿皮小兵')
    await book.getByRole('button', { name: '关闭' }).tap()
    await expect(book).toHaveCount(0)
    await bar.tap()
    await expect(bar).toHaveAttribute('aria-expanded', 'true')
    const at = (await bar.boundingBox())!
    const touch = await context.newCDPSession(page)
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
      touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    await send('touchStart', at.x + 30, at.y + 15)
    for (let i = 1; i <= 6; i++) await send('touchMove', at.x + 30 - i * 40, at.y + 15 + i * 60)
    await send('touchEnd', 0, 0)
    await expect(bar).toHaveAttribute('aria-expanded', 'true')
    const own = (await panel.boundingBox())!, heroBar = (await game.locator('.ht-herobar').boundingBox())!
    expect(own.x).toBeLessThan(at.x)
    expect(own.y + own.height).toBeLessThanOrEqual(heroBar.y + 1)
    await bar.tap()
    await expect(bar).toHaveAttribute('aria-expanded', 'false')
  } finally { await context.close() }
})

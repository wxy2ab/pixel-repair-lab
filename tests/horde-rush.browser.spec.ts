import { expect as strict, test, type Locator, type Page } from '@playwright/test'

// Software rendering on a busy machine takes seconds for a picture, and what a tap does is only seen two pictures later.
const expect = strict.configure({ timeout: 30_000 })

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

/** What a page threw. The picture often goes on after an error in a frame, so tests must look for it. */
const thrown: string[] = []
test.beforeEach(() => { thrown.length = 0 })
test.afterEach(() => { expect(thrown).toEqual([]) })

async function open(page: Page, level?: number) {
  page.on('pageerror', e => thrown.push(e.message))
  await page.goto('/#minigames/horde-rush' + (level ? '/' + level : ''))
  const game = page.getByTestId('horde-rush')
  // The first visit compiles three.js and the model library on a cold dev server.
  await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
  return game
}
const number = async (game: Locator, name: string) => Number(await game.getAttribute('data-' + name))
/** The spot on the ground a lesson points at, once the camera has come to rest there. */
async function marked(game: Locator) {
  // Software rendering is slow, so count frames rather than time.
  const read = () => game.getByTestId('hr-pin').evaluate(async el => {
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    const r = el.getBoundingClientRect()
    return (el as HTMLElement).hidden ? null : { x: Math.round(r.x), y: Math.round(r.y) }
  })
  let at = await read()
  await expect.poll(async () => { const was = at; at = await read(); return !!at && !!was && at.x === was.x && at.y === was.y }, { timeout: 60_000 }).toBe(true)
  return at!
}
/** Clicks a spot of the field, told as a share of its size. The page may have scrolled since the last click, as it does to bring a button into view. */
async function press(page: Page, game: Locator, at: { x: number; y: number }) {
  const field = game.locator('.hr-field')
  await field.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const box = (await field.boundingBox())!
  await page.mouse.click(box.x + box.width * at.x, box.y + box.height * at.y)
}
/** Puts what is in hand on the first free ground it finds in the lower half of the picture, and tells where that was. */
async function settle(page: Page, game: Locator) {
  for (let k = 0; k < 24; k++) {
    const at = { x: .24 + .52 * (k * .37 % 1), y: .34 + .3 * (k * .61 % 1) }
    await press(page, game, at)
    // What a click does shows some pictures later. Going on too soon would tell of the wrong spot.
    for (let i = 0; i < 6; i++) {
      if (await number(game, 'buildings')) return at
      await page.evaluate(() => new Promise(done => setTimeout(() => requestAnimationFrame(done), 150)))
    }
  }
  throw new Error('no free ground')
}
/** What lies on top of what in the lower half of the stage, with the message there at its final place. */
const covered = (game: Locator) => game.evaluate(el => {
  // Without waiting for it to rise: on a slow machine it would be gone by then.
  for (const a of el.querySelector('.hr-toast')?.getAnimations() ?? []) a.finish()
  const parts = [...el.querySelectorAll('.hr-toast, .hr-aim, .hr-hero, .hr-looks button, .hr-map, .hr-orders button, .hr-tabs button, .hr-fold, .hr-wares')].map(e => ({ name: e.className || e.id || e.tagName, r: e.getBoundingClientRect() })).filter(p => p.r.width && p.r.height), found: string[] = []
  if (!el.querySelector('.hr-toast')) found.push('no message')
  parts.forEach((a, i) => parts.slice(i + 1).forEach(b => { if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 2 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 2) found.push(`${a.name} and ${b.name}`) }))
  return found
})

test('mouse and keys: follow the first lesson, build where it points, call the horde and upgrade', async ({ page }) => {
  test.setTimeout(300_000)
  const game = await open(page, 1)
  await expect(game.getByRole('heading', { level: 2 })).toHaveText('第一轮齐射')
  await game.getByRole('button', { name: '开战' }).click()
  await expect(game).toHaveAttribute('data-overlay', 'none')
  await expect(game).toHaveAttribute('data-step', '0')
  const box = (await game.locator('.hr-field').boundingBox())!, middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.move(middle.x, middle.y)
  await page.mouse.down()
  await page.mouse.move(middle.x + 30, middle.y + 40, { steps: 4 })
  await page.mouse.up()
  await expect(game).toHaveAttribute('data-step', '1')

  // The outline is green at the marked spot, and one click puts the tower down.
  const gold = await number(game, 'gold')
  let at = await marked(game)
  await page.keyboard.press('1')
  await expect(game).toHaveAttribute('data-tool', 'build')
  await page.mouse.move(at.x, at.y)
  await expect(game.locator('.hr-aim')).toHaveAttribute('data-tone', 'clear')
  await page.mouse.click(at.x, at.y)
  await expect(game).toHaveAttribute('data-buildings', '1')
  await expect(game).not.toHaveAttribute('data-tool')
  expect(await number(game, 'gold')).toBeLessThan(gold)
  // Nothing can be built on top of it.
  await page.keyboard.press('1')
  await page.mouse.move(at.x, at.y)
  await expect(game.locator('.hr-aim')).toHaveAttribute('data-tone', 'no')
  await page.keyboard.press('Escape')
  await expect(game).not.toHaveAttribute('data-tool')

  await expect(game).toHaveAttribute('data-step', '2')
  at = await marked(game)
  await game.locator('[data-ware=arrow]').click()
  await page.mouse.click(at.x, at.y)
  await expect(game).toHaveAttribute('data-buildings', '2')
  await expect(game).toHaveAttribute('data-step', '3')

  // The horde comes when it is called.
  await page.keyboard.press('Space')
  await expect(game).toHaveAttribute('data-wave', '1')
  await expect.poll(() => number(game, 'foes'), { timeout: 30_000 }).toBeGreaterThan(5)
  await page.mouse.click(at.x, at.y)
  await expect(game).toHaveAttribute('data-panel', '')
  await expect(game.getByRole('dialog', { name: '箭塔' })).toBeVisible()
  const before = await number(game, 'gold')
  await game.locator('.hr-panel [data-act=upgrade]').click()
  await expect.poll(() => number(game, 'gold')).toBeLessThan(before)
})

test('a battle is kept over a reload, and another language changes nothing but the words', async ({ page }) => {
  test.setTimeout(300_000)
  let game = await open(page, 12)
  await game.locator('[data-act=begin]').click()
  await page.keyboard.press('1')
  await settle(page, game)
  await expect(game).toHaveAttribute('data-buildings', '1')
  await page.keyboard.press('Space')
  await expect(game).toHaveAttribute('data-wave', '1')
  await page.keyboard.press('p')
  await expect(game).toHaveAttribute('data-overlay', 'pause')
  const gold = await game.getAttribute('data-gold')

  await page.reload()
  game = page.getByTestId('horde-rush')
  await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
  await game.getByRole('button', { name: /^接着打/ }).click()
  await expect(game).toHaveAttribute('data-buildings', '1')
  await expect(game).toHaveAttribute('data-wave', '1')
  await expect(game).toHaveAttribute('data-gold', gold!)

  await page.getByRole('group', { name: '语言', exact: true }).getByRole('button', { name: 'EN' }).click()
  await expect(game.locator('[data-ware=arrow]')).toHaveAccessibleName(/^Arrow tower/)
  await expect(game).toHaveAttribute('data-buildings', '1')
  await expect(game).toHaveAttribute('data-overlay', 'none')
})

test('a workshop takes a line of studies, pays back what is called off, and keeps the line over a reload', async ({ page }) => {
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 960, height: 640 })
  let game = await open(page, 14)
  await game.locator('[data-act=begin]').click()
  const crystal = (await game.locator('.hr-crystal').boundingBox())!
  for (let i = 0; i < 11; i++) await page.mouse.click(crystal.x + crystal.width / 2, crystal.y + crystal.height / 2)
  await expect.poll(() => number(game, 'gold')).toBeGreaterThan(999_999)
  await game.locator('[data-tab=labs]').click()
  await game.locator('[data-ware=workshop]').click()
  const at = await settle(page, game), panel = () => game.locator('.hr-panel'), waiting = () => panel().locator('[data-wait]')
  await press(page, game, at)
  await expect(panel()).toContainText('工坊')

  // The first study starts at once, the others line up behind it and are paid for at once.
  const topics = panel().locator('[data-topic]'), gold = await number(game, 'gold')
  await topics.nth(0).getByRole('button', { name: /^研究/ }).click()
  await expect(panel().locator('.hr-running')).toContainText('正在研究')
  for (const k of [1, 2, 3]) await topics.nth(k).getByRole('button', { name: /^排队/ }).click()
  await expect(waiting()).toHaveCount(3)
  await expect(panel().locator('.hr-running')).toContainText('排队 3/6')
  const paid = gold - await number(game, 'gold'), last = waiting().nth(2), name = await last.getAttribute('data-wait')
  await last.click()
  await expect(waiting()).toHaveCount(2)
  expect(gold - await number(game, 'gold')).toBeLessThan(paid)
  // What was called off can be asked for again, at the price it had before.
  await panel().locator(`[data-topic=${name}]`).getByRole('button', { name: /^排队/ }).click()
  await expect(waiting()).toHaveCount(3)
  await expect(game).toHaveAttribute('data-gold', String(gold - paid))
  const line = await waiting().evaluateAll(all => all.map(el => el.getAttribute('data-wait')))
  // A battle is kept from its first wave on.
  await page.keyboard.press('Space')
  await expect(game).toHaveAttribute('data-wave', '1')
  await page.keyboard.press('p')
  await expect(game).toHaveAttribute('data-overlay', 'pause')

  await page.reload()
  game = page.getByTestId('horde-rush')
  await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
  await game.getByRole('button', { name: /^接着打/ }).click()
  await expect(game).toHaveAttribute('data-overlay', 'none')
  await press(page, game, at)
  await expect(waiting()).toHaveCount(3)
  expect(await waiting().evaluateAll(all => all.map(el => el.getAttribute('data-wait')))).toEqual(line)
})

test('a camp is told how to fight, the horn needs breath, and commands are given by key and click', async ({ page }) => {
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 960, height: 640 })
  const game = await open(page, 14), panel = game.locator('.hr-panel'), order = (stance: string) => panel.locator(`[data-stance=${stance}]`)
  await game.locator('[data-act=begin]').click()
  const crystal = (await game.locator('.hr-crystal').boundingBox())!
  for (let i = 0; i < 11; i++) await page.mouse.click(crystal.x + crystal.width / 2, crystal.y + crystal.height / 2)
  await expect.poll(() => number(game, 'gold')).toBeGreaterThan(999_999)
  await game.locator('[data-tab=camps]').click()
  await game.locator('[data-ware=barracks]').click()
  const at = await settle(page, game)
  // The order can be given while the camp is still going up.
  await press(page, game, at)
  await expect(order('charge')).toHaveAttribute('aria-checked', 'true')

  // The order in force stands out from the others, and one that has not been learnt tells where to learn it.
  const look = (stance: string) => order(stance).evaluate(el => getComputedStyle(el).borderTopColor)
  expect(await look('charge')).not.toBe(await look('hold'))
  await order('hold').click()
  await expect(order('hold')).toHaveAttribute('aria-checked', 'true')
  await expect(order('charge')).toHaveAttribute('aria-checked', 'false')
  expect(await look('hold')).not.toBe(await look('charge'))
  await order('flank').click()
  await expect(order('hold')).toHaveAttribute('aria-checked', 'true')
  await expect(panel).toContainText('去大学学会')

  // The flag says where the troops are to stand.
  await panel.locator('[data-act=flag]').click()
  await expect(game).toHaveAttribute('data-tool', 'flag')
  await press(page, game, { x: at.x + .07, y: at.y - .06 })
  await expect(game).not.toHaveAttribute('data-tool')
  if (!await panel.isVisible()) await press(page, game, at)
  await expect(panel.locator('[data-act=unflag]')).toBeVisible()
  await panel.getByRole('button', { name: '关闭' }).click()

  // However often it is asked for, the second wave does not come before the first one is mostly down.
  await page.keyboard.press('Space')
  await expect(game).toHaveAttribute('data-wave', '1')
  const gold = await number(game, 'gold')
  for (let i = 0; i < 12; i++) await page.keyboard.press('Space')
  await expect(game.locator('[data-act=call]')).toHaveAttribute('data-winded')
  await expect(game).toHaveAttribute('data-wave', '1')
  expect(await number(game, 'gold')).toBeLessThan(gold + 60)

  // Drums roll at once, the other two want a place, and each rests afterwards.
  const command = (name: string) => game.locator(`[data-cmd=${name}]`)
  for (const name of ['focus', 'drums', 'militia']) await expect(command(name)).toHaveAttribute('data-ready')
  await page.keyboard.press('c')
  await expect(command('drums')).not.toHaveAttribute('data-ready')
  await page.keyboard.press('z')
  await expect(game).toHaveAttribute('data-tool', 'order')
  await page.keyboard.press('Escape')
  await expect(game).not.toHaveAttribute('data-tool')
  await expect(command('focus')).toHaveAttribute('data-ready')
  const troops = await number(game, 'allies')
  await command('militia').click()
  await expect(game).toHaveAttribute('data-tool', 'order')
  await press(page, game, { x: at.x + .05, y: at.y + .06 })
  await expect(command('militia')).not.toHaveAttribute('data-ready')
  await expect.poll(() => number(game, 'allies')).toBeGreaterThan(troops + 10)
})

test('a building on the only way turns red before it is placed, and a leaner spot beside the road is green', async ({ page }) => {
  test.setTimeout(240_000)
  const game = await open(page, 3)
  await game.locator('[data-act=begin]').click()
  const at = await marked(game)
  await game.locator('[data-ware=barracks]').click()
  await page.mouse.move(at.x, at.y)
  await expect(game.locator('.hr-aim')).toHaveAttribute('data-tone', 'crushed')
  // Seeing the warning is what the first step asks for; the next one points at a safe place.
  await expect(game).toHaveAttribute('data-step', '1')
  const safe = await marked(game)
  await page.mouse.move(safe.x, safe.y)
  await expect(game.locator('.hr-aim')).toHaveAttribute('data-tone', 'clear')
})

test('everything in the shop can be held over the ground and put back', async ({ page }) => {
  // Twenty-five things to pick up, each drawn for the first time.
  test.setTimeout(540_000)
  // A smaller window is drawn faster without a graphics card.
  await page.setViewportSize({ width: 960, height: 640 })
  const game = await open(page)
  await game.locator('[data-act=begin]').click()
  const box = (await game.locator('.hr-field').boundingBox())!, seen: string[] = []
  for (const tab of await game.locator('[data-tab]').all()) {
    await tab.click()
    for (const ware of await game.locator('[data-ware]').all()) {
      const name = (await ware.getAttribute('data-ware'))!
      await ware.click()
      // The command tent has to be learnt first, even on a free field.
      if (name === 'tent') {
        await expect(ware).toHaveAttribute('data-locked')
        await expect(game.locator('.hr-toast')).toContainText('去大学解锁')
        await expect(game).not.toHaveAttribute('data-tool')
        continue
      }
      await expect(game, name).toHaveAttribute('data-tool', /./)
      for (const x of [.4, .6]) {
        await page.mouse.move(box.x + box.width * x, box.y + box.height * .45)
        await page.evaluate(async () => { for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame) })
      }
      await expect(game.locator('.hr-aim'), name).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(game, name).not.toHaveAttribute('data-tool')
      seen.push(name)
    }
  }
  // Six towers, nine camps, two labs, four walls and four mines.
  expect(new Set(seen).size).toBe(25)
})

test('every eleventh tap on the crystal in the corner gives 999999 gold, to a mouse and to a finger', async ({ page, browser, baseURL }) => {
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 960, height: 640 })
  const game = await open(page, 12), crystal = game.locator('.hr-crystal')
  await game.locator('[data-act=begin]').click()
  const gold = await number(game, 'gold')
  await crystal.click()
  // The rest without waiting for the picture between two clicks, as a hand would.
  const mark = (await crystal.boundingBox())!, press = async (times: number) => { for (let i = 0; i < times; i++) await page.mouse.click(mark.x + mark.width / 2, mark.y + mark.height / 2) }
  await press(9)
  await page.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame) })
  expect(await number(game, 'gold')).toBe(gold)
  await press(1)
  await expect(game).toHaveAttribute('data-gold', String(gold + 999_999))
  await expect(game.locator('.hr-toast')).toHaveText('水晶送来金币 +999999')
  await press(11)
  await expect(game).toHaveAttribute('data-gold', String(gold + 2 * 999_999))
  // The keys still reach the field afterwards.
  await page.keyboard.press('Space')
  await expect(game).toHaveAttribute('data-wave', '1')
  await page.close()

  const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })
  try {
    const phone = await context.newPage(), small = await open(phone, 12)
    await small.locator('[data-act=begin]').tap()
    const had = await number(small, 'gold'), at = (await small.locator('.hr-crystal').boundingBox())!
    // A fingertip is seldom exact: a little beside the icon counts as well.
    for (let i = 0; i < 11; i++) await phone.touchscreen.tap(at.x + at.width / 2 + (i % 3 - 1) * 10, at.y + at.height / 2 + (i % 2 ? 10 : -10))
    await expect(small).toHaveAttribute('data-gold', String(had + 999_999))
    expect(await covered(small)).toEqual([])
    // The long number is written in short, and nothing in the bar is pushed out of its box.
    await expect(small.locator('.hr-gold')).toHaveText(/\d万$/)
    for (const chip of await small.locator('.hr-top > *:visible').all()) expect(await chip.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
  } finally { await context.close() }
})

test('the AI takes over everything, the building or the hero, chosen by mouse, key and finger', async ({ page, browser, baseURL }) => {
  test.setTimeout(360_000)
  let game = await open(page, 14)
  const button = () => game.locator('[data-act=auto]'), choice = () => game.getByRole('dialog', { name: 'AI 托管' }), blur = () => page.evaluate(() => { window.dispatchEvent(new Event('blur')) })
  await game.locator('[data-act=begin]').click()
  await expect(button()).toHaveAttribute('data-mode', 'off')
  await button().click()
  await expect(choice().getByRole('button', { pressed: true })).toContainText('自己指挥')
  await choice().getByRole('button', { name: /^全托管/ }).click()
  await expect(choice()).toHaveCount(0)
  await expect(button()).toHaveAttribute('data-mode', 'all')
  await expect(button()).toHaveText('全托管')
  await expect(game.locator('.hr-hero')).toHaveAttribute('data-auto', 'true')
  await expect.poll(() => number(game, 'buildings'), { timeout: 45_000 }).toBeGreaterThan(1)
  // With nothing left to the player the battle goes on while another window is in front.
  await blur()
  await expect(game).toHaveAttribute('data-overlay', 'none')

  await page.keyboard.press('t')
  await expect(choice().getByRole('button', { pressed: true })).toContainText('全托管')
  await page.keyboard.press('3')
  await expect(choice()).toHaveCount(0)
  await expect(button()).toHaveAttribute('data-mode', 'build')
  await expect(game.locator('.hr-hero')).not.toHaveAttribute('data-auto')
  await blur()
  await expect(game).toHaveAttribute('data-overlay', 'pause')

  // A reload keeps the choice. The digits are for the shop again once the choice is closed.
  await page.reload()
  game = page.getByTestId('horde-rush')
  await expect(game).toHaveAttribute('data-overlay', 'start', { timeout: 60_000 })
  await expect(button()).toHaveAttribute('data-mode', 'build')
  await game.locator('[data-act=begin]').click()
  await page.keyboard.press('t')
  await page.keyboard.press('1')
  await expect(button()).toHaveAttribute('data-mode', 'off')
  await page.keyboard.press('1')
  await expect(game).toHaveAttribute('data-tool', 'build')
  await page.close()

  const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })
  try {
    const phone = await context.newPage(), small = await open(phone, 14)
    await small.locator('[data-act=begin]').tap()
    await small.locator('[data-act=auto]').tap()
    for (const option of await small.locator('.hr-panel button').all()) await expect(option).toBeInViewport({ ratio: 1 })
    await small.locator('.hr-panel [data-auto=hero]').tap()
    await expect(small.locator('[data-act=auto]')).toHaveAttribute('data-mode', 'hero')
    await expect(small.locator('.hr-toast')).toContainText('只托管英雄')
    expect(await covered(small)).toEqual([])
  } finally { await context.close() }
})

test('a small phone held sideways keeps the shop clear of the map and the buttons', async ({ browser, baseURL }) => {
  test.setTimeout(240_000)
  const context = await browser.newContext({ baseURL, viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage(), game = await open(page, 12)
    await game.locator('[data-act=begin]').tap()
    const gold = await number(game, 'gold')
    for (let i = 0; i < 11; i++) await game.locator('.hr-crystal').tap()
    await expect(game).toHaveAttribute('data-gold', String(gold + 999_999))
    expect(await covered(game)).toEqual([])
    // A tap only goes through where nothing lies over the card.
    for (const card of await game.locator('[data-ware]').all()) {
      if (await card.getAttribute('data-locked') !== null) continue
      await card.tap()
      await expect(game).toHaveAttribute('data-tool', 'build')
      await game.locator('[data-act=cancel]').tap()
      await expect(game).not.toHaveAttribute('data-tool')
    }
  } finally { await context.close() }
})

test('the build bar folds away and leaves more of the field to see, until it is needed again', async ({ browser, baseURL }) => {
  test.setTimeout(480_000)
  const context = await browser.newContext({ baseURL, viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    let game = await open(page, 14)
    const fold = () => game.locator('[data-act=fold]')
    /** The share of the stage where a finger would meet the field and nothing else. */
    const free = () => game.evaluate(el => {
      const r = el.getBoundingClientRect(), field = el.querySelector('.hr-field'), across = 24, down = 40
      let n = 0
      for (let i = 0; i < across; i++) for (let k = 0; k < down; k++) if (document.elementFromPoint(r.x + (i + .5) / across * r.width, r.y + (k + .5) / down * r.height) === field) n++
      return n / across / down
    })
    await game.locator('[data-act=begin]').tap()
    for (const [width, height, more] of [[700, 720, .08], [667, 375, .1], [320, 568, .2], [360, 740, .15]]) {
      await page.setViewportSize({ width, height })
      await expect(fold()).toHaveAttribute('aria-expanded', 'true')
      await game.evaluate(el => el.scrollIntoView({ block: 'end' }))
      const before = await free()
      await fold().tap()
      await expect(fold()).toHaveAttribute('aria-expanded', 'false')
      await expect(game.locator('[data-ware], [data-tab]')).toHaveCount(0)
      expect(await free(), `${width}×${height}`).toBeGreaterThan(before + more)
      // Everything that is left has moved together, and a message still finds its place above it.
      await game.locator('.hr-next button').first().tap()
      expect(await covered(game), `${width}×${height}`).toEqual([])
      if (width !== 360) await fold().tap()
    }

    // The digits still pick from the bar, and what is picked can be set down and confirmed with a finger.
    await page.keyboard.press('1')
    await expect(game).toHaveAttribute('data-tool', 'build')
    const box = (await game.locator('.hr-field').boundingBox())!
    for (let k = 0; k < 12 && !await number(game, 'buildings'); k++) {
      await page.touchscreen.tap(box.x + box.width * (.16 + .68 * (k * .37 % 1)), box.y + box.height * (.4 + .24 * (k * .61 % 1)))
      if (await game.locator('.hr-aim[data-tone=clear]').count()) await game.locator('[data-act=place]').tap()
    }
    await expect(game).toHaveAttribute('data-buildings', '1')
    await expect(fold()).toHaveAttribute('aria-expanded', 'false')
    // Looking for another tab opens it, and its own key folds it again.
    await page.keyboard.press('e')
    await expect(game.locator('[data-tab=camps]')).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('b')
    await expect(fold()).toHaveAttribute('aria-expanded', 'false')

    // The choice is kept for the next visit. A lesson opens the bar to show what it talks about, and points at the button if it is folded again.
    await page.reload()
    game = await open(page, 14)
    await game.locator('[data-act=begin]').tap()
    await expect(fold()).toHaveAttribute('aria-expanded', 'false')
    game = await open(page, 2)
    await game.locator('[data-act=begin]').tap()
    await expect(game.locator('[data-ware=barracks]')).toHaveAttribute('data-point', 'true')
    await fold().tap()
    await expect(fold()).toHaveAttribute('data-point', 'true')
    await fold().tap()
    await expect(game.locator('[data-ware=barracks]')).toBeInViewport({ ratio: 1 })
  } finally { await context.close() }
})

test('fingers on a phone: walk the hero, draw a wall across the road and reach every button', async ({ browser, baseURL }) => {
  test.setTimeout(300_000)
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage(), game = await open(page, 4)
    await game.locator('[data-act=begin]').tap()
    await expect(game).toHaveAttribute('data-step', '0')
    const box = (await game.locator('.hr-field').boundingBox())!
    await page.touchscreen.tap(box.x + box.width * .5, box.y + box.height * .38)
    await expect(game).toHaveAttribute('data-step', '1', { timeout: 30_000 })
    for (const button of await game.locator('.hr-top button:visible, .hr-dock button:visible, .hr-side button:visible').all()) await expect(button).toBeInViewport()
    expect(await game.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)

    // The first tap puts the outline down, the tick confirms it, and the hero runs over to build.
    const at = await marked(game)
    if (!await game.locator('[data-ware=wall-wood]').isVisible()) await game.locator('[data-tab=hero]').tap()
    await game.locator('[data-ware=wall-wood]').tap()
    await expect(game).toHaveAttribute('data-tool', 'wall')
    await page.touchscreen.tap(at.x, at.y)
    await expect(game.locator('.hr-aim')).toHaveAttribute('data-tone', 'clear')
    await game.locator('[data-act=place]').tap()
    await expect(game).not.toHaveAttribute('data-tool')
    await expect.poll(() => number(game, 'walls'), { timeout: 45_000 }).toBeGreaterThan(1)
  } finally { await context.close() }
})

test('a phone that cannot turn its screen gets a turned picture, and builds where the finger is', async ({ browser, baseURL }) => {
  test.setTimeout(300_000)
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  try {
    const page = await context.newPage()
    await page.addInitScript(() => {
      Object.defineProperty(document, 'fullscreenEnabled', { value: false })
      Object.defineProperty(screen, 'orientation', { value: undefined })
    })
    const game = await open(page, 2), player = page.locator('.mini-game-screen')
    await player.getByRole('button', { name: '全屏', exact: true }).tap()
    await player.locator('.mini-landscape-toggle').tap()
    await expect(player).toHaveAttribute('data-landscape', 'true')
    expect(await game.evaluate(el => [el.clientWidth > el.clientHeight, el.scrollWidth - el.clientWidth])).toEqual([true, 0])
    await game.locator('[data-act=begin]').tap()
    for (const button of await game.locator('.hr-top button:visible, .hr-dock button:visible').all()) await expect(button).toBeInViewport()

    // The lesson points at a spot for the first barracks and only goes on once it stands there.
    await expect(game).toHaveAttribute('data-step', '0')
    const at = await marked(game)
    await game.locator('[data-ware=barracks]').tap()
    await expect(game).toHaveAttribute('data-tool', 'build')
    await page.touchscreen.tap(at.x, at.y)
    await expect(game.locator('.hr-aim')).toHaveAttribute('data-tone', 'clear')
    await game.locator('[data-act=place]').tap()
    await expect(game).toHaveAttribute('data-buildings', '1')
    await expect(game).toHaveAttribute('data-step', '1', { timeout: 30_000 })

    // Neither the frame of the player nor the turn keeps a finger from the crystal.
    const gold = await number(game, 'gold')
    for (let i = 0; i < 11; i++) await game.locator('.hr-crystal').tap()
    await expect.poll(() => number(game, 'gold')).toBeGreaterThanOrEqual(gold + 999_999)
  } finally { await context.close() }
})

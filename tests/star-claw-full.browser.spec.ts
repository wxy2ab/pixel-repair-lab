import { expect as patient, test, type Page } from '@playwright/test'

// Drawn by the processor, a battle can hold a page for seconds on a busy machine.
const expect = patient.configure({ timeout: 30_000 })

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
// The full game is under test, not the reloading of files that somebody edits meanwhile.
test.beforeEach(async ({ page }) => { test.setTimeout(300_000); await page.routeWebSocket(/.*/, () => {}) })

const URL = '/games/star-claw/index.html', OPTIONS = 'star-claw:standalone:v1:options'
/** Every test ends with a look at what the page complained about. */
function listen(page: Page) {
  const wrong: string[] = []
  page.on('pageerror', error => wrong.push(error.message))
  page.on('console', message => { if (message.type() === 'error' && !/swiftshader|GPU stall/i.test(message.text())) wrong.push(message.text()) })
  page.on('response', response => { if (response.status() >= 400) wrong.push(response.status() + ' ' + response.url()) })
  return wrong
}
/** A still title screen leaves the processor to what is being tested. */
async function open(page: Page, still = true, progress: object = {}, set: object = {}) {
  await page.addInitScript(([key, options, progress]) => {
    if (localStorage.getItem('test:ready')) return
    localStorage.setItem('test:ready', '1'); localStorage.setItem('pixel-repair-lab:locale', 'zh')
    localStorage.setItem(key, options); localStorage.setItem('pixel-repair-lab:star-claw', progress)
  }, [OPTIONS, JSON.stringify({ locale: 'zh', still, grade: 'low', ...set }), JSON.stringify({ taught: true, ...progress })] as const)
  await page.goto(URL)
  await expect(page.getByRole('navigation', { name: '主菜单' })).toBeVisible({ timeout: 90_000 })
}
const menu = (page: Page, name: string) => page.getByRole('navigation', { name: '主菜单' }).getByRole('button', { name: new RegExp(name) }).click()
const battleTime = async (page: Page) => { const [m, s] = (await page.locator('.sc-tug time').textContent())!.match(/\d+/g)!.map(Number); return m * 60 + s }
/** A stand-in for the lock that keeps a screen lit, because not every machine has one to give. */
const countLocks = (page: Page) => page.addInitScript(() => {
  const held = new Set<object>(); Object.assign(window, { lit: () => held.size })
  Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { const lock = Object.assign(new EventTarget(), { release: async () => { if (held.delete(lock)) lock.dispatchEvent(new Event('release')) } }); held.add(lock); return lock } } })
})
const lit = (page: Page) => page.evaluate(() => (window as unknown as { lit: () => number }).lit())

test('the hall keeps the mini game and opens the full one, which fights behind its title', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:locale', 'zh'))
  await page.goto('/#minigames/full')
  const card = page.locator('.mini-card[href*="games/star-claw/"]')
  await expect(card).toHaveAttribute('href', /from=minigames/, { timeout: 60_000 })
  await expect(page.locator('.mini-classic[href*="star-claw"]')).toBeVisible()
  const wrong = listen(page)
  await card.click()
  await expect(page.getByRole('navigation', { name: '主菜单' }).getByRole('button')).toHaveCount(9, { timeout: 90_000 })
  await expect(page.getByRole('link', { name: '返回小游戏' })).toBeVisible()
  await expect(page.locator('canvas')).toHaveCount(1, { timeout: 60_000 })
  // The battle behind the menu can be watched alone.
  await page.getByRole('button', { name: '欣赏战斗' }).click({ timeout: 60_000 })
  await expect(page.getByRole('navigation', { name: '主菜单' })).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('navigation', { name: '主菜单' })).toBeVisible()
  await page.getByRole('button', { name: '切换到英文' }).click()
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toContainText('Free battle')
  expect(wrong).toEqual([])
})

test('a battle is put away, survives a reload and stands still until the player goes on', async ({ page }) => {
  const wrong = listen(page)
  await countLocks(page)
  await open(page)
  expect(await lit(page)).toBe(0)
  await menu(page, '自由对战')
  await page.getByRole('button', { name: '开战', exact: true }).click()
  await expect.poll(() => battleTime(page), { timeout: 90_000 }).toBeGreaterThan(3)
  // The screen of a phone stays lit as long as the battle runs, and no longer.
  expect(await lit(page)).toBe(1)
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: '继续战斗' })).toBeVisible()
  await expect.poll(() => lit(page)).toBe(0)
  const at = await battleTime(page)
  await page.getByRole('button', { name: '保存并返回首页' }).click()
  await expect(page.locator('.star-claw')).toHaveCount(0)
  await page.reload()
  await menu(page, '继续游戏')
  await expect(page.getByRole('button', { name: '继续战斗' })).toBeVisible({ timeout: 90_000 })
  expect(await battleTime(page)).toBe(at)
  await page.waitForTimeout(1500)
  expect(await battleTime(page)).toBe(at)
  expect(await lit(page)).toBe(0)
  await page.getByRole('button', { name: '继续战斗' }).click()
  await expect.poll(() => battleTime(page), { timeout: 60_000 }).toBeGreaterThan(at)
  expect(await lit(page)).toBe(1)
  expect(wrong).toEqual([])
})

test('a victory counts at once, whoever leaves before the last pictures are over, and old saves ask before they take the place of another battle', async ({ page }) => {
  const wrong = listen(page), HONOURS = 'star-claw:standalone:v1:honours'
  await open(page, true, { duties: { base: true, sites: true, tactics: true } })
  // Two battles between two AIs, one of them two seconds before its end. As text, because the test runner rewrites imports.
  await page.evaluate(`Promise.all([import('/games/star-claw/war.ts'), import('/games/star-claw/store.ts')]).then(async ([{ Front }, { storeSave }]) => {
    const order = { kind: 'free', seed: 4242, rules: { race: 'human', foe: 'swarm', map: 'rift', layout: 3, band: 'cadet', doctrine: 'any', sky: 'none', purse: 'flood', places: true, storm: true } }
    const play = till => { const front = new Front(order), { battle, general, aide } = front; battle.drawing = true; while (battle.winner === null && battle.time < till) { general.update(); aide.update(); battle.step(); front.hear(battle.fx); front.stepped(); battle.fx.length = 0 } return front }
    await storeSave(play(20).save('manual-1')); await storeSave(play(play(900).battle.time - 2).save())
  })`)
  const kept = () => page.evaluate(`import('/games/star-claw/store.ts').then(async store => ({ saves: (await store.listSaves()).map(o => o.slot + ' ' + Math.round(o.face.time)), reports: (await store.listReports()).map(o => o.won) }))`) as Promise<{ saves: string[]; reports: boolean[] }>
  const before = await kept(); expect(before.saves).toHaveLength(2)
  await page.reload()
  await menu(page, '存档与战报')
  const slot = page.locator('.sl-saves li', { hasText: '存档 1' })
  await slot.getByRole('button', { name: '读取' }).click()
  await expect(slot.getByRole('alert')).toContainText('自动存档里还有另一局')
  await slot.getByRole('button', { name: '照样读取' }).click()
  await expect(page.getByRole('button', { name: '继续战斗' })).toBeVisible({ timeout: 90_000 })
  // It has only been looked at, so the other battle keeps its place.
  await page.getByRole('button', { name: '保存并返回首页' }).click()
  await expect(page.locator('.star-claw')).toHaveCount(0)
  expect((await kept()).saves.sort()).toEqual(before.saves.sort())
  await menu(page, '继续游戏')
  await page.getByRole('button', { name: '继续战斗' }).click({ timeout: 90_000 })
  await page.waitForFunction(key => localStorage.getItem(key)?.includes('counted'), HONOURS, { timeout: 90_000 })
  await page.reload()
  await expect(page.getByRole('navigation', { name: '主菜单' })).toBeVisible({ timeout: 90_000 })
  expect(await kept()).toEqual({ saves: before.saves.filter(o => o.startsWith('manual')), reports: [true] })
  await expect(page.locator('.sl-first')).toContainText('新兵训练')
  // What the verdict says about the best of them is what the list below it says.
  await menu(page, '存档与战报')
  await page.locator('.sl-reports button').first().click()
  const rows = (await page.locator('.sl-scores li p').allTextContents()).map(row => row.match(/^(\D+)([\d.]+)([kM]?)$/)!).sort((a, b) => Number(b[2]) * { k: 1e3, M: 1e6, '': 1 }[b[3]]! - Number(a[2]) * { k: 1e3, M: 1e6, '': 1 }[a[3]]!)
  await expect(page.locator('.sl-verdict > p')).toContainText(`${rows[0][1]}贡献最大，共打出 ${rows[0][2] + rows[0][3]} 伤害`)
  expect(wrong).toEqual([])
})

test('the star map knows what was won in the mini game, and leads into a battle', async ({ page }) => {
  const wrong = listen(page)
  await open(page, true, { levels: { 1: { stars: 3, seconds: 90 }, 6: { stars: 2, seconds: 200 } } })
  await menu(page, '五族战役')
  await expect(page.locator('.sm-stop')).toHaveCount(55, { timeout: 60_000 })
  await expect(page.locator('.sm-stop[data-won]')).toHaveCount(2)
  await expect(page.locator('.sm-total')).toHaveAccessibleName('共 5 颗星，满分 165')
  if (await page.locator('.sm-tale').count()) await page.keyboard.press('Escape')
  await page.locator('.sm-stop[data-n="3"]').dispatchEvent('click')
  await page.getByRole('button', { name: '任务简报' }).click()
  await page.getByRole('button', { name: '开战' }).click({ timeout: 60_000 })
  await expect.poll(() => battleTime(page), { timeout: 90_000 }).toBeGreaterThan(1)
  expect(wrong).toEqual([])
})

for (const calm of [false, true]) test(`a prize stands over its place for a moment, and a flight shows none${calm ? ', also with motion switched off' : ''}`, async ({ page }) => {
  // One tower after another seems to fall, so there is always a number to look at.
  await page.route('**/star-claw/engine.ts*', async route => {
    const response = await route.fetch(), text = await response.text(), body = text.replace('this.ticks++', '++this.ticks % 10 || this.note("gold", W / 2, H / 2, 0, 42)')
    expect(body).not.toBe(text)
    await route.fulfill({ response, body })
  })
  const wrong = listen(page)
  await open(page, true, {}, { calm })
  await menu(page, '自由对战')
  await page.getByRole('button', { name: '开战', exact: true }).click()
  const prizes = page.locator('.sc-floats span')
  await expect(prizes.first()).toHaveText('+42', { timeout: 90_000 })
  // Whichever number is up now soon makes room for others.
  await prizes.first().evaluate(label => label.setAttribute('data-first', ''))
  await expect(page.locator('.sc-floats [data-first]')).toHaveCount(0)
  await expect(prizes.first()).toBeVisible()
  await page.keyboard.press('o')
  await expect(page.locator('.star-claw')).toHaveAttribute('data-flying', 'true')
  await expect(page.locator('.sc-floats')).toBeHidden()
  await expect(prizes).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(prizes.first()).toBeVisible()
  expect(wrong).toEqual([])
})

test('watching two AIs leaves no trace in the results of the player', async ({ page }) => {
  const wrong = listen(page)
  await open(page, true, { levels: { 1: { stars: 3, seconds: 90 } } }, { calm: true })
  const mine = () => page.evaluate(() => JSON.stringify(['pixel-repair-lab:star-claw', 'star-claw:standalone:v1:honours', 'star-claw:standalone:v1:codex'].map(key => localStorage.getItem(key)))), before = await mine()
  await menu(page, 'AI 观战')
  await page.locator('.sl-launch button').click()
  await expect(page.locator('.sw-cams button')).toHaveCount(6, { timeout: 90_000 })
  await page.getByRole('button', { name: '4×' }).click()
  await expect.poll(async () => (await page.locator('.sw-middle time').textContent())!, { timeout: 90_000 }).not.toMatch(/^0:0\d$/)
  // The words that tell the way back leave the bare picture alone after a while, even with motion switched off.
  // Their clock stands still in the middle until they have been looked at, or a slow machine would miss them.
  await page.evaluate(() => addEventListener('animationstart', ({ target }) => {
    const [fade] = (target as Element).matches('.sw-hint') ? (target as Element).getAnimations() : []
    if (fade) { fade.pause(); fade.currentTime = 1700 }
  }))
  await page.keyboard.press('h')
  const hint = page.locator('.sw-hint'), shown = () => hint.evaluate(words => Number(getComputedStyle(words).opacity))
  await expect.poll(shown).toBe(1)
  await hint.evaluate(words => words.getAnimations()[0].play())
  await expect.poll(shown).toBe(0)
  await page.keyboard.press('Escape')
  await expect(hint).toHaveCount(0)
  await page.getByRole('button', { name: '离开' }).click()
  await expect(page.locator('.sw-stage')).toHaveCount(0)
  expect(await mine()).toBe(before)
  expect(wrong).toEqual([])
})

test('a voyage is left in the middle of a battle, taken up again, won further and called off', async ({ page }) => {
  const wrong = listen(page)
  await open(page)
  await menu(page, '星际远征')
  await page.locator('.se-steps button', { hasText: '近航' }).click()
  await page.getByRole('spinbutton', { name: '航线种子' }).fill('777')
  await page.getByRole('button', { name: '启航' }).click()
  await expect(page.getByRole('heading', { name: '从哪里出发？' })).toBeVisible()
  await page.locator('.se-ways button').first().click()
  await page.getByRole('button', { name: '前往并开战' }).click()
  await expect.poll(() => battleTime(page), { timeout: 90_000 }).toBeGreaterThan(2)
  await page.keyboard.press('Space')
  await expect(page.getByRole('button', { name: '继续战斗' })).toBeVisible()
  const at = await battleTime(page)
  await page.getByRole('button', { name: '保存并返回首页' }).click()
  await expect(page.locator('.star-claw')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.sl-first')).toContainText('星际远征')
  // The voyage finds its own battle again, exactly where it stood.
  await menu(page, '星际远征.*0 / 8')
  await page.getByRole('button', { name: '接着打' }).click()
  await expect(page.getByRole('button', { name: '继续战斗' })).toBeVisible({ timeout: 90_000 })
  expect(await battleTime(page)).toBe(at)
  await page.getByRole('button', { name: '保存并返回首页' }).click()
  await expect(page.locator('.star-claw')).toHaveCount(0)
  // Fighting it to the end would take minutes, so it is settled the way `conclude` does it. As text, because the test runner rewrites imports.
  await page.evaluate(`import('/games/star-claw/expedition/run.ts').then(voyage => {
    const run = voyage.current(), side = race => ({ race, core: .7, coreLevel: 2, made: 100, lost: 60, peak: 50, razed: 3, ruined: 1, earned: 2000, spent: 1900, tactics: 4, taken: 2, lostSites: 1, built: 5, upgrades: 6, learned: 1, held: 200, mostPlaces: 3, towers: [], units: [] })
    voyage.travel({ id: 'test', order: voyage.orderOf(run), won: true, time: 200, cause: 'core', chest: false, sides: [side(run.race), side('dark')] })
  })`)
  await page.reload()
  await expect(page.locator('.sl-first')).toContainText('已过 1 / 8 站')
  await page.locator('.sl-first').click()
  await expect(page.getByRole('heading', { name: '选一项强化' })).toBeVisible()
  await page.locator('.se-three button').first().click()
  await page.getByRole('button', { name: /^装上/ }).click()
  await expect(page.getByRole('heading', { name: '下一站去哪儿？' })).toBeVisible()
  await expect(page.getByRole('button', { name: '查看 1 项强化' })).toBeVisible()
  await page.getByRole('button', { name: '放弃远征' }).click()
  await page.getByRole('button', { name: /真的放弃/ }).click()
  await expect(page.getByRole('heading', { name: '提前收队' })).toBeVisible()
  await page.getByRole('button', { name: '准备下一趟' }).click()
  await expect(page.locator('.se-logs li')).toHaveCount(1)
  expect(wrong).toEqual([])
})

test('every page of the menu opens on a phone, fits its width and leads back', async ({ page }) => {
  const wrong = listen(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  for (const name of ['五族战役', '星际远征', '自由对战', 'AI 观战', '军团图鉴', '成就档案', '设置']) {
    await menu(page, name)
    await expect(page.getByRole('navigation', { name: '主菜单' })).toBeHidden()
    await page.waitForTimeout(700)
    // Small phones, phones held sideways, folded ones and tablets.
    for (const [width, height] of [[320, 568], [568, 320], [844, 390], [717, 512], [820, 1180], [390, 844]]) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(120)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${name} on ${width} × ${height}`).toBeLessThanOrEqual(0)
    }
    for (let n = 0; n < 4 && !await page.getByRole('navigation', { name: '主菜单' }).isVisible(); n++) { await page.keyboard.press('Escape'); await page.waitForTimeout(400) }
    await expect(page.getByRole('navigation', { name: '主菜单' }), name + ' leads back').toBeVisible()
  }
  expect(wrong).toEqual([])
})

test('the back button of the browser undoes one step at a time, and in a battle it opens the pause menu', async ({ page }) => {
  const wrong = listen(page), title = page.getByRole('navigation', { name: '主菜单' }), dialogs = page.locator('dialog[open]')
  await open(page)
  await menu(page, '军团图鉴')
  await expect(title).toBeHidden()
  await page.goBack()
  await expect(title).toBeVisible()
  await menu(page, '自由对战')
  await page.getByRole('button', { name: '开战', exact: true }).click()
  await expect.poll(() => battleTime(page), { timeout: 90_000 }).toBeGreaterThan(1)
  await page.goBack()
  await expect(dialogs).toHaveCount(1)
  await expect(page.getByRole('button', { name: '继续战斗' })).toBeVisible()
  // The battle has its entry in the history again a moment after every step.
  const back = async () => { await expect.poll(() => page.evaluate(() => history.state?.starClaw)).toBe(2); await page.goBack() }
  const at = await battleTime(page)
  await back()
  await expect(dialogs).toHaveCount(0)
  await expect.poll(() => battleTime(page), { timeout: 90_000 }).toBeGreaterThan(at)
  await back()
  await page.getByRole('button', { name: '保存并返回首页' }).click()
  await expect(title).toBeVisible()
  expect(wrong).toEqual([])
})

/** Real touches: the browser itself decides what becomes a scroll, a zoom of the page or a tap. */
async function fingers(page: Page) {
  type Spot = readonly [x: number, y: number]
  const cdp = await page.context().newCDPSession(page), send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at: readonly Spot[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) })
  const glide = async (paths: readonly (readonly [Spot, Spot])[]) => {
    const at = (share: number) => paths.map(([a, b]): Spot => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share])
    await send('touchStart', at(0))
    for (let k = 1; k <= 12; k++) await send('touchMove', at(k / 12))
    await send('touchEnd', [])
  }
  return { cdp, send, glide }
}
/** How much of the land around the own core can be touched, from 0 to 1. */
const openGround = (page: Page) => page.evaluate(() => {
  const at = document.querySelector('.sc-own')!.getBoundingClientRect(), x = at.x + at.width / 2, y = at.y + at.height / 2
  const spots = Array.from({ length: 24 }, (_, k) => { const a = k / 12 * Math.PI, r = k % 2 ? 48 : 26; return document.elementFromPoint(x + Math.cos(a) * r, y + Math.sin(a) * r)?.matches('.sc-canvas') })
  return spots.filter(Boolean).length / spots.length
})

for (const [name, viewport] of [['upright', { width: 360, height: 640 }], ['sideways', { width: 740, height: 360 }]] as const) test.describe('fingers on a phone held ' + name, () => {
  test.use({ viewport, hasTouch: true, isMobile: true })
  test('they move the field, never the page, and nothing hides what they are to touch', async ({ page }) => {
    const wrong = listen(page)
    await open(page)
    await menu(page, '自由对战')
    // A menu may be enlarged to read it. The battle still comes in whole, because two fingers move the field there.
    const { cdp, send, glide } = await fingers(page), scale = () => page.evaluate(() => visualViewport!.scale), [midX, midY] = [viewport.width / 2, viewport.height / 2]
    await expect(async () => {
      await glide([[[midX - 20, midY], [midX - 70, midY]], [[midX + 20, midY], [midX + 70, midY]]])
      expect(await scale()).toBeGreaterThan(1.3)
    }).toPass({ timeout: 30_000 })
    await page.getByRole('button', { name: '开战', exact: true }).dispatchEvent('click')
    await expect.poll(scale).toBe(1)
    const game = page.locator('.star-claw'), small = game.locator('.sc-wide')
    const course = () => game.locator('.sc-mark').evaluateAll(all => all.map(el => (el as HTMLElement).style.transform).join('|'))
    await expect.poll(() => battleTime(page), { timeout: 90_000 }).toBeGreaterThan(0)
    // It opens on the own half; two fingers and one finger travel from there.
    await game.getByRole('button', { name: '看全图' }).tap()
    await expect(small).toBeHidden()
    const free = await page.evaluate(() => { for (const share of [.5, .56, .62, .44, .38, .7]) { const x = innerWidth * .52, y = innerHeight * share; if ([-60, -20, 0, 20, 60].every(k => document.elementFromPoint(x + k, y)?.matches('.sc-canvas'))) return [x, y] as const } return [innerWidth / 2, innerHeight / 2] as const })
    await glide([[[free[0] - 20, free[1]], [free[0] - 60, free[1]]], [[free[0] + 20, free[1]], [free[0] + 60, free[1]]]])
    await expect(small).toBeVisible()
    const before = await course()
    await glide([[free, [free[0] - 50, free[1] - 40]]])
    await expect.poll(course).not.toBe(before)
    expect(await page.evaluate(() => [visualViewport!.scale, innerWidth]), 'the page itself stays as it is').toEqual([1, viewport.width])
    // Fingers cannot hover, so holding a button says what it does, without pressing it.
    const tactic = (await game.locator('.sc-tactic').first().boundingBox())!
    await send('touchStart', [[tactic.x + tactic.width / 2, tactic.y + tactic.height / 2]])
    await expect(page.locator('.sc-bubble')).toBeVisible()
    await expect(page.locator('.sc-bubble')).toContainText('敌')
    await send('touchEnd', [])
    // While a building waits for its place, the base is in sight next to the menu, whatever the field showed before.
    await game.locator('.sc-build').tap()
    await game.locator('.sc-card').first().tap()
    await expect(game.getByRole('button', { name: '自动摆放' })).toBeVisible()
    await expect.poll(() => openGround(page)).toBeGreaterThan(.7)
    // What the game says stays readable while a panel is open.
    const told = game.locator('.sc-toasts p:not(.sc-deed)').last()
    await expect(async () => {
      await game.locator('.sc-card[aria-pressed=true]').tap()
      await game.locator('.sc-card').first().tap()
      const at = (await game.locator('.sc-own').first().boundingBox())!, x = at.x + at.width / 2, y = at.y + at.height / 2
      for (const [dx, dy] of [[30, 0], [-30, 0], [0, 30], [0, -30]]) await page.touchscreen.tap(x + dx, y + dy)
      await expect(told).toBeVisible({ timeout: 2_000 })
    }).toPass({ timeout: 60_000 })
    const [panel, words] = [(await game.locator('.sc-sheet').boundingBox())!, (await told.boundingBox())!]
    expect(words.x + words.width <= panel.x + 1 || words.x >= panel.x + panel.width - 1 || words.y + words.height <= panel.y + 1 || words.y >= panel.y + panel.height - 1, 'the panel lies over the message').toBe(true)
    // The notch of a phone and the bar of its system.
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: viewport.width > viewport.height ? { left: 44, right: 44, bottom: 21 } : { top: 40, bottom: 30 } })
    await expect(async () => {
      const boxes = await game.locator('.sc-army, .sc-orders button, .sc-build, .sc-tactic').evaluateAll(all => all.map(el => el.getBoundingClientRect()).map(({ left, right, top, bottom }) => [left, innerWidth - right, top, innerHeight - bottom]))
      const least = (k: number) => Math.min(...boxes.map(box => box[k])), [left, right, top, bottom] = [0, 1, 2, 3].map(least)
      if (viewport.width > viewport.height) { expect(left).toBeGreaterThanOrEqual(44); expect(right).toBeGreaterThanOrEqual(44); expect(bottom).toBeGreaterThanOrEqual(21) } else { expect(top).toBeGreaterThanOrEqual(40); expect(bottom).toBeGreaterThanOrEqual(30) }
    }).toPass({ timeout: 20_000 })
    expect(wrong).toEqual([])
  })
})

test('no button of a battle lies under another, whatever the size of the window', async ({ page }) => {
  const wrong = listen(page)
  await open(page)
  await menu(page, '自由对战')
  await page.getByRole('button', { name: '开战', exact: true }).click()
  await expect.poll(() => battleTime(page), { timeout: 90_000 }).toBeGreaterThan(0)
  const game = page.locator('.star-claw'), skip = game.locator('.sc-skip')
  if (await skip.isVisible()) await skip.click()
  /** Buttons whose middle belongs to something else, and buttons that stick out of the window. */
  const hidden = () => game.locator('.sc-orders button, .sc-build, .sc-tactic, .sc-corner button, .sc-sheet .sc-close, .sc-sheet > .sc-tabs button').evaluateAll(all => all.filter(el => el.checkVisibility({ visibilityProperty: true })).flatMap(el => {
    const { left, right, top, bottom } = el.getBoundingClientRect(), hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2), name = el.getAttribute('aria-label') || el.textContent
    // The menu may lie over the views and, in the lowest windows, over the score. It never covers what one pays and fights with.
    if (left < -1 || right > innerWidth + 1 || top < -1 || bottom > innerHeight + 1) return [name + ' sticks out']
    return el.contains(hit) || hit?.closest('.sc-sheet') && !el.closest('.sc-dock') ? [] : [`${name} under ${hit?.className || hit?.tagName}`]
  }))
  // The cover screen of a folding phone, phones, phones whose browser keeps its bars, windows beside another app, tablets, desks and very wide screens.
  const sizes = [[280, 653], [320, 568], [360, 512], [412, 420], [371, 280], [430, 332], [390, 844], [480, 480], [500, 450], [568, 320], [640, 264], [844, 390], [717, 512], [820, 1180], [1024, 600], [2560, 1080], [1366, 900]]
  for (const menuOpen of [false, true]) {
    if (menuOpen) { await page.keyboard.press('b'); await expect(game.locator('.sc-sheet')).toBeVisible() }
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await expect(async () => {
        expect(await page.evaluate(() => [innerWidth, document.querySelector('.star-claw')!.clientWidth])).toEqual([width, width])
        expect(await hidden()).toEqual([])
      }, `${width} × ${height}${menuOpen ? ' with the menu open' : ''}`).toPass({ timeout: 20_000 })
    }
  }
  expect(wrong).toEqual([])
})

test('what was chosen stays in sight when a phone is turned', async ({ page }) => {
  const wrong = listen(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await open(page)
  /** Whether the middle of an element lies inside the box that scrolls it. */
  const seen = (selector: string, box: string) => page.locator(selector).first().evaluate((el, box) => { const a = el.getBoundingClientRect(), b = el.closest(box)!.getBoundingClientRect(), x = (a.left + a.right) / 2, y = (a.top + a.bottom) / 2; return x > b.left && x < b.right && y > b.top && y < b.bottom }, box)
  /** A phone that is turned draws the page before anybody turns it again. */
  const turn = async (width: number, height: number) => { await page.setViewportSize({ width, height }); await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))) }
  await menu(page, '军团图鉴')
  await page.locator('.sx-rows button').nth(-5).click()
  for (const [width, height] of [[844, 390], [390, 844], [640, 360]]) { await turn(width, height); await expect.poll(() => seen('.sx-rows [aria-current]', width > height ? '.sx-list' : '.sx-rows'), { message: `codex on ${width} × ${height}` }).toBe(true) }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.keyboard.press('Escape')
  await menu(page, '成就档案')
  await page.locator('.sh-hall > nav button').nth(-2).click()
  for (const [width, height] of [[844, 390], [390, 844], [360, 640]]) { await turn(width, height); await expect.poll(() => seen('.sh-hall > nav [aria-current]', 'nav'), { message: `achievements on ${width} × ${height}` }).toBe(true) }
  // The whole chart stays whole: all six campaigns are named, inside the picture.
  await page.setViewportSize({ width: 390, height: 844 })
  await page.keyboard.press('Escape')
  await menu(page, '五族战役')
  await expect(page.locator('.sm-stop')).toHaveCount(55, { timeout: 60_000 })
  if (await page.locator('.sm-tale').count()) await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '看整张星图' }).click()
  const named = () => page.locator('.sm-sign').evaluateAll(all => all.filter(el => { const { left, right, top, bottom } = el.getBoundingClientRect(); return getComputedStyle(el).opacity === '1' && left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight }).length)
  for (const [width, height] of [[390, 844], [844, 390], [320, 568]]) { await turn(width, height); await expect.poll(named, { message: `campaigns named on ${width} × ${height}`, timeout: 60_000 }).toBe(6) }
  expect(wrong).toEqual([])
})

// A phone that was busy with something else for a while gets its graphics card back empty. Whatever was drawn once and kept there has to be drawn again.
test('an army and the codex come back after the browser took the graphics card away', async ({ page }) => {
  const wrong = listen(page)
  await open(page)
  const changed = await page.evaluate(async () => {
    const at = '/src/web/minigames/star-claw/', load = (path: string) => import(/* @vite-ignore */ path)
    const [{ BattleView }, { restore, unpack }, { librariesOf }, { getLevel }, scene] = await Promise.all([load(at + 'render.ts'), load(at + 'snapshot.ts'), load(at + 'models.ts'), load(at + 'levels.ts'), load('/games/star-claw/scenes/ice.json?import')])
    // One of the crowded battles from behind the title, seen by the general and paused.
    const { config, seed } = getLevel(24), { battle } = restore(await unpack(scene.default.shot)), canvas = document.createElement('canvas'), sheet = new OffscreenCanvas(320, 180).getContext('2d', { willReadFrequently: true })!
    const view = new BattleView(canvas, battle, await librariesOf(config.sides.map((side: { race: string }) => side.race)), 0, seed, false, { auto: false, glow: 0, dust: 0, shake: 0, shadows: 0 })
    view.clean = true; view.resize(320, 180, { top: 0, right: 0, bottom: 0, left: 0 }); view.stepped(); view.settle()
    const shot = () => { view.frame(0, .016, 1); sheet.drawImage(canvas, 0, 0, 320, 180); return sheet.getImageData(0, 0, 320, 180).data }
    // The buildings take a moment to rise.
    for (let k = 0; k < 14; k++) view.frame(.25, .25, 1)
    const before = shot(), taken = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!, back = new Promise(done => canvas.addEventListener('webglcontextrestored', done, { once: true }))
    taken.loseContext(); await new Promise(done => setTimeout(done, 200)); taken.restoreContext(); await back
    const after = shot()
    let n = 0
    for (let k = 0; k < before.length; k += 4) if (Math.max(Math.abs(before[k] - after[k]), Math.abs(before[k + 1] - after[k + 1]), Math.abs(before[k + 2] - after[k + 2])) > 40) n++
    view.dispose()
    return n / (before.length / 4)
  })
  expect(changed, 'share of the picture that is not what it was').toBeLessThan(.01)
  await menu(page, '军团图鉴')
  const stage = page.locator('.sx-stage canvas')
  await expect(page.locator('.sx-wait')).toHaveCount(0, { timeout: 60_000 })
  await expect(page.locator('.sx-trouble')).toHaveCount(0)
  await stage.evaluate((el: HTMLCanvasElement) => { const taken = el.getContext('webgl2')!.getExtension('WEBGL_lose_context')!; Object.assign(window, { giveBack: () => taken.restoreContext() }); taken.loseContext() })
  await expect(page.locator('.sx-trouble')).toHaveCount(1)
  await page.evaluate(() => (window as unknown as { giveBack: () => void }).giveBack())
  await expect(page.locator('.sx-trouble')).toHaveCount(0)
  await expect(stage).not.toHaveAttribute('data-off', /./)
  expect(wrong).toEqual([])
})

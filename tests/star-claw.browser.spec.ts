import { expect, test, type Locator, type Page } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
// A cold dev server can spend most of the default 30 seconds compiling the game.
test.beforeEach(() => { test.setTimeout(150_000) })

interface Setup { taught?: boolean; free?: Record<string, string> }
async function open(page: Page, save: Setup = { taught: true }, locale: 'zh' | 'en' = 'zh', level = 0) {
  await page.addInitScript(([l, s]) => {
    localStorage.setItem('pixel-repair-lab:locale', l)
    if (!localStorage.getItem('pixel-repair-lab:star-claw')) localStorage.setItem('pixel-repair-lab:star-claw', s)
  }, [locale, JSON.stringify(save)] as const)
  await page.goto('/#minigames/star-claw' + (level ? '/' + level : ''))
  const game = page.getByTestId('star-claw')
  await expect(game.getByRole('button', { name: locale === 'zh' ? '开战' : 'To battle' })).toBeEnabled({ timeout: 90_000 })
  return game
}
/** Rewrites one line of the engine before the page gets it. */
async function patch(page: Page, file: string, from: RegExp, to: string) {
  await page.route(`**/star-claw/${file}.ts*`, async route => {
    const response = await route.fetch(), text = await response.text(), body = text.replace(from, to)
    expect(body).not.toBe(text)
    await route.fulfill({ response, body })
  })
}
const crystals = async (game: Locator) => Number(await game.locator('.sc-purse b').first().textContent())
const clock = async (game: Locator) => { const [m, s] = (await game.locator('.sc-tug time').textContent())!.match(/\d+/g)!.map(Number); return m * 60 + s }
const chest = async (game: Locator) => { for (let i = 0; i < 11; i++) await game.locator('.sc-army[data-own]').click() }
/** The marks drift with the picture, so they are pressed the way the keyboard does it. */
const press = (thing: Locator) => thing.dispatchEvent('click')
/** Picks a building and lets the game choose the spot. */
const build = async (game: Locator, name: string) => {
  if (!await game.locator('.sc-sheet[data-kind=build]').isVisible()) await game.locator('.sc-build').click()
  const card = game.locator('.sc-card').filter({ hasText: new RegExp('^' + name) })
  if (await card.getAttribute('aria-pressed') !== 'true') await card.click()
  await game.getByRole('button', { name: '自动摆放' }).click()
}
const own = (game: Locator, name: string) => game.locator(`.sc-own[aria-label^="${name}，"]`)
/** Lets go of the building in hand, then closes the panel. */
const done = async (game: Locator) => { await game.page().keyboard.press('Escape'); await game.page().keyboard.press('Escape'); await expect(game.locator('.sc-sheet')).toBeHidden() }

test('the battle can be watched from four views, and the drone flies its round and comes back', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const game = await open(page)
  await game.getByRole('button', { name: '开战' }).click()
  const look = game.locator('.sc-look'), stamp = game.locator('.sc-wide')
  await expect(look).toHaveAttribute('aria-label', '视角：指挥')
  await look.click()
  await expect(game.locator('.sc-lenses button')).toHaveCount(4)
  await game.locator('.sc-lenses button').filter({ hasText: '前线' }).click()
  await expect(game.locator('.sc-lenses')).toBeHidden()
  await expect(look).toHaveAttribute('aria-label', '视角：前线', { timeout: 20_000 })
  // Orders can still be given from here; picking a building brings the map back.
  await expect(stamp.getByRole('button', { name: '回指挥视角' })).toBeVisible({ timeout: 20_000 })
  await game.locator('.sc-build').click()
  await game.locator('.sc-card').first().click()
  await expect(look).toHaveAttribute('aria-label', '视角：指挥', { timeout: 20_000 })
  await done(game)
  await page.keyboard.press('v'); await expect(look).toHaveAttribute('aria-label', '视角：前线', { timeout: 20_000 })
  await page.keyboard.press('v'); await expect(look).toHaveAttribute('aria-label', '视角：跟随', { timeout: 20_000 })

  await game.locator('.sc-fly').click()
  await expect(game).toHaveAttribute('data-flying', 'true', { timeout: 20_000 })
  const way = game.getByRole('progressbar', { name: '航程' }), before = await clock(game)
  await expect(way).toBeVisible()
  await expect(game.locator('.sc-told')).toContainText('我方基地')
  for (const layer of ['.sc-dock', '.sc-top', '.sc-floats']) await expect(game.locator(layer)).toBeHidden({ timeout: 20_000 })
  await game.getByRole('button', { name: '飞快点' }).click(); await game.getByRole('button', { name: '飞快点' }).click()
  await expect.poll(async () => Number(await way.getAttribute('aria-valuenow')), { timeout: 60_000 }).toBeGreaterThan(2)
  // The battle goes on below, and Escape brings the player back to where they were.
  await page.keyboard.press('Escape')
  await expect(game).not.toHaveAttribute('data-flying', 'true')
  await expect(game.locator('.sc-dock')).toBeVisible()
  await expect(look).toHaveAttribute('aria-label', '视角：跟随')
  expect(await clock(game)).toBeGreaterThan(before)
  expect(errors).toEqual([])
})

test('the first hints wait for the player, light up what to press and lead to a contest', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const game = await open(page, {})
  await game.getByRole('button', { name: '开战' }).click()
  const coach = game.locator('.sc-coach')
  await expect(coach).toContainText('1 / 6')
  await page.waitForTimeout(1500)
  expect(await clock(game)).toBe(0)
  await game.locator('.sc-build[data-glow]').click()
  await game.locator('.sc-card[data-glow]').click()
  await game.locator('.sc-placing [data-glow]').click()
  // Drawn in software on a busy machine, one press can take several seconds to show.
  await expect(coach).toContainText('2 / 6', { timeout: 30_000 })
  await expect.poll(() => clock(game), { timeout: 30_000 }).toBeGreaterThan(1)
  // Money for two more camps.
  await chest(game)
  await build(game, '步兵营')
  await build(game, '重装营')
  await expect(coach).toContainText('3 / 6', { timeout: 30_000 })
  await press(game.locator('.sc-mark[data-glow]'))
  const send = game.locator('.sc-send[data-glow]')
  await send.getByRole('button').first().click()
  await expect(game.locator('.sc-raid')).toContainText(/集结中|已出发/)
  await expect(coach).toContainText('4 / 6', { timeout: 30_000 })
  await coach.getByRole('button', { name: '跳过提示' }).click()
  await expect(coach).toBeHidden()
  expect(errors).toEqual([])
})

test('handing the work to the AI at the first hint lets the battle begin', async ({ page }) => {
  const game = await open(page, {}), coach = game.locator('.sc-coach')
  await game.getByRole('button', { name: '开战' }).click()
  await expect(coach).toContainText('1 / 6')
  await page.keyboard.press('g')
  await expect(coach).toBeHidden()
  await expect.poll(() => clock(game), { timeout: 30_000 }).toBeGreaterThan(1)
  await expect.poll(() => game.locator('.sc-own').count(), { timeout: 40_000 }).toBeGreaterThan(1)
  // Only watching: the hints come back when the player takes over, also in the next battle.
  await page.reload()
  await game.getByRole('button', { name: '开战' }).click({ timeout: 60_000 })
  await game.getByRole('button', { name: '托管', exact: true }).click()
  await expect(coach).toContainText('1 / 6')
})

test('orders by keyboard: build menu, speed, pause, steward and the guide', async ({ page }) => {
  const game = await open(page)
  await game.getByRole('button', { name: '开战' }).click()
  await page.keyboard.press('b')
  const menu = game.locator('.sc-sheet[data-kind=build]')
  await expect(menu).toBeVisible()
  await menu.getByRole('tab', { name: '炮塔' }).press('Enter')
  await expect(menu.locator('.sc-card').filter({ hasText: '湮灭发射井' })).toBeDisabled()
  await menu.getByRole('tab', { name: '兵营' }).press('Enter')
  const purse = await crystals(game)
  await menu.locator('.sc-card').filter({ hasText: '步兵营' }).press('Enter')
  await menu.getByRole('button', { name: '自动摆放' }).press('Enter')
  await expect(own(game, '步兵营')).toHaveCount(1)
  expect(await crystals(game)).toBeLessThan(purse)
  await done(game)

  await page.keyboard.press('f')
  await expect(game.getByRole('button', { name: '战斗速度 2×' })).toBeVisible()
  await page.keyboard.press('Space')
  const paused = game.getByRole('group', { name: '已暂停' })
  await expect(paused).toBeVisible()
  const time = await clock(game)
  await page.waitForTimeout(1200)
  expect(await clock(game)).toBe(time)
  await page.keyboard.press('Space')
  await expect(paused).toBeHidden()

  const steward = game.getByRole('group', { name: 'AI 托管' }), all = steward.getByRole('button', { name: '托管', exact: true })
  await page.keyboard.press('g')
  await expect(all).toHaveAttribute('aria-pressed', 'true')
  await expect(game.locator('.sc-deed')).toContainText('AI 托管')
  // One part of the work can be taken back.
  await steward.getByRole('button', { name: '战术' }).click()
  await expect(all).toHaveAttribute('aria-pressed', 'false')
  await expect(steward.getByRole('button', { name: '建造' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => game.locator('.sc-own').count(), { timeout: 40_000 }).toBeGreaterThan(2)

  await page.keyboard.press('c')
  const guide = page.getByRole('dialog')
  await expect(guide).toContainText('步枪兵')
  await page.keyboard.press('Escape')
  await expect(guide).toBeHidden()
})

test('dedicated troops wait at home and set out for the place the player picks', async ({ page }) => {
  const game = await open(page)
  await game.getByRole('button', { name: '开战' }).click()
  const purse = await crystals(game)
  await chest(game)
  await expect.poll(() => crystals(game)).toBeGreaterThan(purse + 99000)
  await expect(game.locator('.sc-toasts')).toContainText('藏宝打开了：晶矿 +99999')
  // The core first: it widens the base and unlocks more.
  await press(game.locator('.sc-own').first())
  const sheet = game.locator('.sc-sheet')
  await expect(sheet).toContainText('1 级')
  await sheet.locator('.sc-main').click()
  await expect(sheet.locator('.sc-main')).toContainText('升到 3 级')
  await sheet.getByRole('button', { name: '关闭' }).click()

  await build(game, '步兵营')
  await done(game)
  await expect(game.locator('.sc-reserve')).toBeHidden()
  await press(own(game, '步兵营'))
  await sheet.getByRole('button', { name: '争夺专用' }).click()
  await expect(game.locator('.sc-reserve')).toContainText('/ 200 待命')
  await expect.poll(async () => Number(await game.locator('.sc-reserve b').textContent()), { timeout: 60_000 }).toBeGreaterThan(2)

  await press(game.locator('.sc-mark[data-owner=nobody]').first())
  await expect(sheet).toContainText('守军')
  await sheet.locator('.sc-hunt').click()
  await expect(sheet.locator('.sc-hunt')).toContainText('叫停专用部队')
  const flags = game.locator('.sc-mark:not(.sc-own) em')
  await expect(flags).toHaveText('争夺中')
  await sheet.locator('.sc-hunt').click()
  await expect(flags).toHaveCount(0)
})

test('an upgrade shows beforehand what it brings, and looks different afterwards', async ({ page }) => {
  const game = await open(page)
  await game.getByRole('group', { name: '你的种族' }).getByRole('button', { name: '流星光族' }).click()
  await game.getByRole('group', { name: '对手种族' }).getByRole('button', { name: '光辉星族' }).click()
  await game.getByRole('button', { name: '开战' }).click()
  await expect(game.locator('.sc-army[data-own]')).toContainText('流星光族')
  await chest(game)
  // The core says what it opens.
  const sheet = game.locator('.sc-sheet'), up = sheet.locator('.sc-main'), pictures = up.locator('.sc-pic')
  await press(game.locator('.sc-own').first())
  await expect(up).toContainText('晶矿/秒 9→13'); await expect(up).toContainText('解锁')
  await up.click()
  await expect(up).toContainText('升到 3 级')
  await sheet.getByRole('button', { name: '关闭' }).click()

  const name = '星火摇篮', card = (text: string) => sheet.locator('.sc-card').filter({ hasText: new RegExp('^' + text) }), hint = '升级更划算'
  await game.locator('.sc-build').click()
  await expect(card(name)).toBeVisible(); await expect(sheet).not.toContainText(hint)
  await build(game, name)
  // A second one of the kind pays less than raising the first, and the menu says so.
  await expect(card(name)).toContainText(hint)
  await expect(sheet.getByText(hint)).toHaveCount(1)
  await done(game)
  await press(own(game, name))
  await expect(up).toContainText('升到 2 级'); await expect(up).toContainText('兵力/分'); await expect(up.locator('.sc-crew')).toContainText('换装')
  await expect(pictures).toHaveCount(3)
  // The small pictures are photographed from the models, which takes a while without a graphics card.
  await expect(pictures.first()).toHaveCSS('background-image', /blob:/, { timeout: 90_000 })
  const place = (thing: Locator) => thing.evaluate(node => (node as HTMLElement).style.backgroundPosition), shown = sheet.locator('header .sc-pic'), before = await place(shown), next = await place(pictures.first())
  expect(next).not.toBe(before)
  expect(await place(pictures.nth(1)), 'the soldier in its present and in its new gear').not.toBe(await place(pictures.nth(2)))
  await up.click()
  await expect(up).toContainText('升到 3 级')
  expect(await place(shown), 'it looks the way it was announced').toBe(next)
  await expect(up.locator('.sc-crew [data-new]')).toContainText('新加入')

  await page.keyboard.press('c')
  const guide = page.getByRole('dialog'), cards = guide.locator('section > ul > li')
  await expect(cards).toHaveCount(12)
  await expect(cards.first().locator('.sc-ranks span')).toHaveText(['1 级', '2 级', '3 级', '4 级'])
  await expect(cards.nth(1).locator('.sc-ranks span')).toHaveText(['3 级', '4 级'])
})

test('an army on the brink gets one last resort', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  // Every army counts as on the brink from the first second.
  await patch(page, 'engine', /after: 180,\s*share: 0?\.24,\s*foes: 40/, 'after: 0, share: 2, foes: 0')
  const game = await open(page)
  await game.getByRole('button', { name: '开战' }).click()
  const brink = game.getByRole('group', { name: '绝境反击' })
  await expect(brink.getByRole('button')).toHaveCount(1, { timeout: 45_000 })
  await page.keyboard.press('z')
  // The message only stays for three seconds, so it comes first.
  await expect(game.locator('.sc-toasts')).toContainText('绝境反击：湮灭轨道炮')
  await expect(brink).toBeHidden()
  await expect.poll(async () => Number(await game.locator('.sc-army b').first().textContent()), { timeout: 30_000 }).toBeGreaterThan(10)
  expect(errors).toEqual([])
})

test('a building ordered during a pause rises at once', async ({ page }) => {
  // The page tells for how many seconds the building has been rising; it stands after 1.15.
  await patch(page, 'render', /this\.grown \+= rise/, '$&, document.body.dataset.risen = this.grown')
  const game = await open(page)
  await game.getByRole('button', { name: '开战' }).click()
  // What is there when the battle opens has not just been built.
  await expect.poll(() => clock(game), { timeout: 30_000 }).toBeGreaterThan(0)
  await page.keyboard.press('Space')
  await expect(game.getByRole('group', { name: '已暂停' })).toBeVisible()
  const time = await clock(game)
  await page.evaluate(() => { document.body.dataset.risen = '0' })
  await build(game, '步兵营')
  await expect(own(game, '步兵营')).toHaveCount(1)
  await expect.poll(() => page.evaluate(() => Number(document.body.dataset.risen)), { timeout: 30_000 }).toBeGreaterThanOrEqual(1.15)
  expect(await clock(game)).toBe(time)
})

test('a paused battle can be started over after a second press', async ({ page }) => {
  const game = await open(page)
  await game.getByRole('button', { name: '开战' }).click()
  await build(game, '步兵营')
  await expect(own(game, '步兵营')).toHaveCount(1)
  await done(game)
  // The mouse has just pressed a button in the top bar: the space bar still means pause, not that button again.
  await game.getByRole('button', { name: /^战斗速度/ }).click()
  await page.keyboard.press('Space')
  await expect(game.getByRole('button', { name: '战斗速度 2×' })).toBeVisible()
  const paused = game.getByRole('group', { name: '已暂停' })
  await paused.getByRole('button', { name: '重新开始' }).click()
  await expect(own(game, '步兵营')).toHaveCount(1)
  // The question is withdrawn after 3.5 s. A mouse press waits for two still frames, which can take longer than that in software.
  await paused.getByRole('button', { name: /再点一次/ }).press('Enter')
  await expect(paused).toBeHidden({ timeout: 30_000 })
  await expect(own(game, '步兵营')).toHaveCount(0, { timeout: 30_000 })
  expect(await clock(game)).toBeLessThan(10)
})

test('the chosen race, map and difficulty are kept', async ({ page }) => {
  let game = await open(page)
  const mine = () => game.getByRole('group', { name: '你的种族' }), land = () => game.getByRole('group', { name: '地图' }), hard = () => game.getByRole('group', { name: '难度' })
  await mine().getByRole('button', { name: '不灭虫族' }).click()
  await land().getByRole('button', { name: '月牙盆地' }).click()
  await hard().getByRole('button').last().click()
  const level = await hard().getByRole('button').last().textContent()
  await game.getByRole('button', { name: '开战' }).click()
  await game.locator('.sc-build').click()
  await expect(game.locator('.sc-card').filter({ hasText: '步兵营' })).toHaveCount(0)
  await expect(game.locator('.sc-army[data-own]')).toContainText('不灭虫族')
  await page.reload()
  game = page.getByTestId('star-claw')
  await expect(mine().getByRole('button', { name: '不灭虫族' })).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 })
  await expect(land().getByRole('button', { name: '月牙盆地' })).toHaveAttribute('aria-pressed', 'true')
  await expect(hard().getByRole('button', { name: level!, exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('a won battle of the campaign brings stars and leads to the next one', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  // The enemy gives up after six seconds.
  await patch(page, 'engine', /this\.ticks\+\+/, 'this.ticks++, this.ticks === 90 && (this.winner = 0)')
  const game = await open(page, { taught: true }, 'zh', 14), card = game.locator('.sc-brief')
  await expect(card.getByRole('heading', { name: '黄沙围城' })).toBeVisible()
  await expect(card.locator('.sc-kicker')).toContainText('星际人族 · 归航 9')
  await expect(card.locator('.sc-kicker em')).toHaveText('困难')
  await expect(card.locator('.sc-facts li')).toHaveCount(4)
  await expect(card.locator('.sc-facts')).toContainText('星尘暴')
  await game.getByRole('button', { name: '开战' }).click()
  await expect(game.locator('.sc-omen')).toContainText(/星尘暴\d+ 秒后/)
  const after = game.locator('.sc-after')
  await expect(after.getByRole('heading', { name: '敌方核心已攻下！' })).toBeVisible({ timeout: 60_000 })
  await expect(after.locator('.sc-stars [data-on]')).toHaveCount(3)
  await expect(after.locator('.sc-checks [data-on]')).toHaveCount(3)
  await expect(after.locator('.sc-ending')).toHaveCount(0)
  await expect(page.locator('.mini-stage-count')).toContainText('1 / 55')
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pixel-repair-lab:star-claw')!).levels['14'])).toMatchObject({ stars: 3, seconds: 6 })
  await after.getByRole('link', { name: '下一关' }).click()
  await expect(page).toHaveURL(/#minigames\/star-claw\/15$/)
  await expect(card.getByRole('heading', { name: '星门决战' })).toBeVisible({ timeout: 60_000 })
  // The last battle of a race also tells how its journey ends.
  await game.getByRole('button', { name: '开战' }).click()
  await expect(after.locator('.sc-ending')).toContainText('终于到家', { timeout: 60_000 })
  // The list of all battles: the lessons, then ten for each race, with the stars of what is won.
  await page.locator('.mini-stage-picker summary').click()
  await expect(page.locator('.mini-stage-sections section')).toHaveCount(6)
  await expect(page.locator('.mini-stage-sections a')).toHaveCount(55)
  await expect(page.locator('.mini-stage-sections a[href$="/14"]')).toContainText('★★★')
  expect(errors).toEqual([])
})

test('a lesson opens with its own hints and only what it is about', async ({ page }) => {
  const game = await open(page, { taught: true }, 'zh', 1), coach = game.locator('.sc-coach')
  await expect(game.locator('.sc-brief .sc-kicker')).toContainText('教学 1 / 5')
  await game.getByRole('button', { name: '开战' }).click()
  await expect(coach).toContainText('1 / 5')
  await page.waitForTimeout(1500)
  expect(await clock(game)).toBe(0)
  await expect(game.locator('.sc-tactic')).toHaveCount(0)
  await game.locator('.sc-build[data-glow]').click()
  await expect(game.locator('.sc-card')).toHaveCount(2)
  await game.locator('.sc-card[data-glow]').click()
  await game.locator('.sc-placing [data-glow]').click()
  await expect(coach).toContainText('2 / 5', { timeout: 30_000 })
  await expect.poll(() => clock(game), { timeout: 30_000 }).toBeGreaterThan(1)
})

// Six maps and seven skies, each with its own ground, sky and effects: whatever the graphics card refuses ends up in the console.
for (const [name, levels] of [['dune, reef and rift', { 31: '星尘暴', 23: '陨石带', 27: '耀斑', 35: '濒死恒星' }], ['port, ice and grove', { 12: '古迹苏醒', 24: '离子雷暴', 34: '空投航线' }]] as const) {
  test('every land and its weather can be drawn: ' + name, async ({ page }) => {
    // Every level is loaded and drawn without a graphics card: about 45 seconds each on a busy machine.
    test.setTimeout(75_000 * Object.keys(levels).length)
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error' && message.text().includes('THREE')) errors.push(message.text()) })
    // The weather comes after two seconds.
    await patch(page, 'sky', /beat: \[\d+,/g, 'beat: [2,')
    for (const [level, sky] of Object.entries(levels)) {
      const game = await open(page, { taught: true }, 'zh', +level)
      await expect(game.locator('.sc-brief .sc-facts')).toContainText(sky)
      await game.getByRole('button', { name: '开战' }).click()
      await expect.poll(() => clock(game), { timeout: 60_000 }).toBeGreaterThan(3)
      // Up in the air the sky comes into view as well.
      await game.getByRole('button', { name: '飞行观察' }).click()
      await expect(game.getByRole('button', { name: '归位' })).toBeVisible({ timeout: 20_000 })
      await page.waitForTimeout(1200)
      expect(errors, `level ${level}`).toEqual([])
    }
  })
}

test('a freighter drops its load, and whoever holds the spot gets it', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  // It comes after two seconds.
  await patch(page, 'sky', /beat: \[34, ?42, ?0\]/, 'beat: [2, 42, 0]')
  const game = await open(page, { taught: true }, 'zh', 13)
  await expect(game.locator('.sc-brief .sc-facts')).toContainText('空投航线')
  await game.getByRole('button', { name: '开战' }).click()
  await page.keyboard.press('f'); await page.keyboard.press('f')
  await expect(game.locator('.sc-toasts')).toContainText('补给舱', { timeout: 60_000 })
  await expect(game.locator('.sc-omen')).toContainText(/空投航线\d+ 秒后/)
  expect(errors).toEqual([])
})

for (const [name, viewport, tall] of [['upright', { width: 390, height: 844 }, 'true'], ['sideways', { width: 844, height: 390 }, 'false']] as const) {
  test.describe('a phone held ' + name, () => {
    test.use({ viewport, hasTouch: true, isMobile: true })
    test('shows the whole field, and panels stay clear of what they are about', async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }))
      const game = await open(page, { taught: true }, 'zh')
      await page.getByRole('button', { name: '全屏', exact: true }).tap()
      await game.getByRole('button', { name: '开战' }).tap()
      await expect(game).toHaveAttribute('data-tall', tall)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width)
      // It opens on the own half. The small map keeps clear of the own core, and its button shows everything at once.
      const wide = game.locator('.sc-wide'), core = game.locator('.sc-own').first()
      await expect(async () => {
        const map = (await wide.boundingBox())!, at = (await core.boundingBox())!, x = at.x + at.width / 2, y = at.y + at.height / 2
        expect(x > map.x - 20 && x < map.x + map.width + 20 && y > map.y - 20 && y < map.y + map.height + 20, 'the small map hides the own core').toBe(false)
      }).toPass({ timeout: 20_000 })
      await game.getByRole('button', { name: '看全图' }).tap()
      await expect(wide).toBeHidden()
      await expect(async () => {
        const box = (await game.boundingBox())!
        for (const mark of await game.locator('.sc-mark').all()) {
          const at = (await mark.boundingBox())!, x = at.x + at.width / 2, y = at.y + at.height / 2
          expect(x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height).toBe(true)
        }
      }).toPass({ timeout: 20_000 })
      // The panel of a place leaves the place itself in sight, whichever end of the field it lies at.
      for (const pick of ['first', 'last'] as const) {
        const mark = game.locator('.sc-mark[data-owner=nobody]')[pick]()
        await press(mark)
        await expect(async () => {
          const panel = (await game.locator('.sc-sheet').boundingBox())!, box = (await game.boundingBox())!, at = (await mark.boundingBox())!, x = at.x + at.width / 2, y = at.y + at.height / 2
          expect(panel.x).toBeGreaterThanOrEqual(box.x - 1)
          expect(panel.y + panel.height).toBeLessThanOrEqual(box.y + box.height + 1)
          expect(x > panel.x && x < panel.x + panel.width && y > panel.y && y < panel.y + panel.height, 'the place hides behind its panel').toBe(false)
        }).toPass({ timeout: 20_000 })
        await game.locator('.sc-sheet .sc-close').tap()
      }
      await game.locator('.sc-build').tap()
      await game.locator('.sc-card').first().tap()
      await game.getByRole('button', { name: '自动摆放' }).tap()
      await expect(own(game, '步兵营')).toHaveCount(1)
    })
    test('a hint hides neither the own core nor what it speaks of', async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }))
      for (const [level, thing] of [[1, '.sc-own'], [2, '.sc-mark[data-glow]']] as const) {
        const game = await open(page, { taught: true }, 'zh', level), full = page.getByRole('button', { name: '全屏', exact: true })
        if (await full.isVisible()) await full.tap()
        await game.getByRole('button', { name: '开战' }).tap()
        await expect(async () => {
          const card = (await game.locator('.sc-coach').boundingBox())!, stage = (await game.boundingBox())!
          for (const mark of [game.locator('.sc-own').first(), game.locator(thing).first()]) {
            const at = (await mark.boundingBox())!, x = at.x + at.width / 2, y = at.y + at.height / 2
            expect(x > stage.x && x < stage.x + stage.width && y > stage.y && y < stage.y + stage.height, 'it lies out of sight').toBe(true)
            expect(x > card.x && x < card.x + card.width && y > card.y && y < card.y + card.height, 'the hint hides it').toBe(false)
          }
        }, `lesson ${level}`).toPass({ timeout: 20_000 })
      }
    })
  })
}

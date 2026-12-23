import { expect, test, type Locator, type Page } from '@playwright/test'
import { CHAPTERS, freeSetup } from '../src/web/minigames/firefly-glen/chapters'
import { act, createGlen, FEATURES, festive, hourOf, offeringFor, step, type Glen } from '../src/web/minigames/firefly-glen/glen'
import { help } from '../src/web/minigames/firefly-glen/helper'
import { omenLight } from '../src/web/minigames/firefly-glen/omens'
import { NAMES } from '../src/web/minigames/firefly-glen/people'

test.use({ viewport: { width: 1000, height: 700 }, launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
// Without a graphics card the valley takes several seconds to appear and then shows a few pictures a second,
// and its clock slows down with it. So wait for what the player would see, never for a number of seconds.
test.beforeEach(() => { test.setTimeout(240_000) })

const KEY = 'pixel-repair-lab:firefly-glen'
/** Runs a valley up to the moment a test is about, with the helper's hand if it is wanted. */
function until(g: Glen, done: (g: Glen) => boolean, helped = false) {
  for (let i = 0; i < 20_000 && !done(g); i++) { step(g); if (helped && g.t % 30 === 0) help(g) }
  if (!done(g)) throw Error('that moment never came')
  g.events = []; return g
}
/** The town of the last chapter without its goals: every land is open and every part of the game is in use. */
const city = () => createGlen({ ...CHAPTERS[49].setup, chapter: 0, goals: [], extra: [], allow: undefined, plan: [], can: FEATURES, food: 900, wood: 900, crafts: 900, glow: 90 })
type Options = { locale?: 'zh' | 'en'; saved?: Glen; known?: boolean }
async function open(page: Page, chapter: number, { locale = 'zh', saved, known = true }: Options = {}) {
  await page.addInitScript(([locale, slot, valley, own, seen]) => {
    localStorage.setItem('pixel-repair-lab:locale', locale)
    if (seen && !localStorage.getItem(own)) localStorage.setItem(own, seen)
    if (valley && !localStorage.getItem(slot)) localStorage.setItem(slot, valley)
  }, [locale, KEY + (chapter ? ':chapter' : ':valley'), saved ? JSON.stringify(saved) : '', KEY, known ? JSON.stringify({ seen: ['wish', 'cast', 'tree', 'board', 'guest', 'gate', 'sweep', 'hall'] }) : ''] as const)
  await page.goto('/#minigames/firefly-glen' + (chapter ? '/' + chapter : ''))
  const game = page.getByTestId('firefly-glen')
  await expect(game).toHaveAttribute('data-ready', 'true', { timeout: 90_000 })
  return game
}
/** Pages and cards slide in; measure them only when they have come to rest. */
const settled = (game: Locator) => game.evaluate(async root => { await Promise.all(root.getAnimations({ subtree: true }).filter(a => Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a => a.finished.catch(() => {}))) })
const glow = async (game: Locator) => Number(await game.locator('.fg-jar b').textContent())
/** Minutes since midnight on the clock in the corner. */
const clock = async (game: Locator) => { const [h, m] = (await game.locator('.fg-clock b').textContent())!.split(':').map(Number); return h * 60 + m }

test('the first morning: a bubble opens the wish, one tap grants it, and the chronicle writes it down', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const game = await open(page, 1, { known: false })
  await expect(game.getByRole('dialog', { name: '第一盏光' })).toContainText('夜里收集 10 只萤火虫')
  await game.getByRole('button', { name: '开始' }).click()
  await game.getByRole('button', { name: '速度 1 倍' }).click()
  await game.getByRole('button', { name: '速度 2 倍' }).click()
  const bubble = game.locator('.fg-wish').first()
  await expect(bubble).toBeVisible({ timeout: 90_000 })
  await expect(game.locator('.fg-hint')).toContainText('有心愿的居民头上会冒出气泡', { timeout: 20_000 })
  await page.keyboard.press('Space')
  await bubble.click()
  const card = game.locator('.fg-card[data-kind=wish]')
  await expect(card).toContainText('风筝')
  const before = await glow(game)
  await card.getByRole('button', { name: /^清风/ }).click()
  await expect(card).toBeHidden({ timeout: 20_000 })
  await page.keyboard.press('Space')
  await expect.poll(() => glow(game), { timeout: 30_000 }).toBeGreaterThan(before - 2)
  await game.getByRole('button', { name: /^目标/ }).click()
  await expect(game.locator('.fg-goals li').first()).toContainText('1/2', { timeout: 20_000 })
  await game.getByRole('button', { name: '小镇手册' }).click()
  const book = game.getByRole('dialog', { name: '小镇手册' })
  await expect(book.locator('.fg-notes li[data-kind=wish]')).toHaveCount(1)
  await book.getByRole('tab', { name: '人物志' }).click()
  await expect(book.locator('.fg-folk li')).toHaveCount(4)
  expect(errors).toEqual([])
})

test('the last goal ends the chapter: stars, the next chapter, and the same stars in the level picker', async ({ page }) => {
  // Everything is done except the offering, and there is enough light for it.
  const g = until(createGlen(CHAPTERS[0].setup), q => q.won && q.extra.every((_, i) => q.reached[q.goals.length + i]), true)
  Object.assign(g, { won: false, wonAt: 0, level: 1, fed: 0, known: ['rain', 'sun', 'breeze'], glow: 26 }); g.reached[2] = false
  const game = await open(page, 1, { saved: g })
  await game.getByRole('button', { name: '接着上次' }).click()
  await expect(game.getByRole('button', { name: '目标 3 / 4' })).toBeVisible({ timeout: 20_000 })
  await game.locator('.fg-jar').click()
  await game.getByRole('button', { name: '献上 20 点光' }).click()
  const ending = game.getByRole('dialog', { name: '这一章写完了' })
  await expect(ending).toBeVisible({ timeout: 60_000 })
  await expect(ending.locator('.fg-stars')).toHaveAccessibleName(/^[23] 颗星$/)
  const stars = (await ending.locator('.fg-stars').getAttribute('aria-label'))![0]
  await ending.getByRole('link', { name: '下一章' }).click()
  await expect(page).toHaveURL(/firefly-glen\/2$/)
  await expect(page.getByTestId('firefly-glen').getByRole('dialog', { name: '风和风筝' })).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('.mini-campaign')).toContainText('已通关 1 / 50')
  await page.locator('.mini-stage-picker summary').click()
  const sections = page.locator('.mini-stage-sections')
  await expect(sections.getByRole('heading')).toHaveText(['第一年 · 萤谷', '第二年 · 听愿岛', '第三年 · 百草岛', '第四年 · 四季峰', '第五年 · 云港', '第六年 · 星屿'])
  await expect(sections.getByRole('link')).toHaveCount(50)
  await expect(sections.getByRole('link', { name: `已通关，${stars} 星` })).toHaveCount(1)
})

test('English, the keyboard, a picture for the album, and the valley as it was after a reload', async ({ page }) => {
  const game = await open(page, 0, { locale: 'en', saved: until(createGlen(freeSetup(12)), q => q.t % 1440 === 900) })
  const letter = game.getByRole('dialog', { name: 'Firefly Glen' })
  await expect(letter).toContainText('Endless town')
  await expect(letter).toContainText('No deadline and no last page')
  await game.getByRole('button', { name: 'Carry on' }).click()
  await expect.poll(() => clock(game), { timeout: 40_000 }).toBeGreaterThan(903)
  await page.keyboard.press('Space')
  await expect(game.getByRole('button', { name: 'Play', exact: true })).toBeVisible()
  await page.waitForTimeout(1500)
  const time = await clock(game)
  await page.waitForTimeout(1500)
  expect(await clock(game)).toBe(time)
  // A miracle is picked with a number and let go with Escape.
  await page.keyboard.press('3')
  await expect(game).toHaveAttribute('data-aim', 'breeze')
  await expect(game.locator('.fg-hint')).toContainText('Press and draw a line')
  await page.keyboard.press('Escape')
  await expect(game).not.toHaveAttribute('data-aim')
  await page.keyboard.press('p')
  await expect(game.locator('.fg-hint')).toContainText('Added to the album', { timeout: 20_000 })
  await page.keyboard.press('b')
  const book = game.getByRole('dialog', { name: 'Town book' })
  await expect(book.getByRole('tab', { name: 'Story' })).toBeFocused()
  await book.getByRole('tab', { name: 'Album' }).click()
  await expect(book.locator('.fg-album img')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(book).toBeHidden()
  await expect(game).toBeFocused()
  await page.reload()
  await expect(game).toHaveAttribute('data-ready', 'true', { timeout: 90_000 })
  await expect(game.getByRole('dialog')).toContainText('Spring · day 1 · 5 people')
  await game.getByRole('button', { name: 'Carry on' }).click()
  expect(await clock(game)).toBeGreaterThanOrEqual(time)
  expect(await clock(game)).toBeLessThan(time + 60)
})

test('the town book leads to every house: a colour is tried, paid for and kept, and the tower gets its carving', async ({ page }) => {
  const g = city(); act(g, { type: 'build', work: 'tower' }); until(g, q => q.tower.length > 0)
  const game = await open(page, 0, { saved: g })
  await game.getByRole('button', { name: '接着上次' }).click()
  await page.keyboard.press('Space')
  await page.keyboard.press('b')
  const book = game.getByRole('dialog', { name: '小镇手册' }), card = game.locator('.fg-card[data-kind=house]')
  await book.getByRole('tab', { name: '建设' }).click()
  await book.getByRole('button', { name: /^面包房/ }).click()
  await expect(card).toContainText('面包房')
  // Trying costs nothing. Only the button below the colours paints.
  await card.getByRole('button', { name: '樱粉', exact: true }).click()
  await expect(card.getByRole('button', { name: '樱粉', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await card.getByRole('button', { name: '刷成樱粉' }).click()
  await expect(card.getByRole('button', { name: '刷成樱粉' })).toHaveCount(0)
  await expect(card.getByRole('heading', { name: '换个颜色 · 樱粉' })).toBeVisible()
  await card.getByRole('button', { name: '原来的样子' }).click()
  await expect(card.getByRole('button', { name: '刷成原来的样子' })).toBeVisible()
  await game.getByRole('button', { name: '关闭', exact: true }).click()
  await page.keyboard.press('b')
  await book.getByRole('tab', { name: '建设' }).click()
  await book.getByRole('button', { name: /^岁月塔/ }).click()
  await expect(card).toContainText('砌了 1 圈')
  const words = card.locator('.fg-memo').first(), chosen = (await words.locator('b').textContent())!
  await words.click()
  await expect(card.locator('.fg-memo')).toHaveCount(0)
  await expect(card.locator('.fg-rings li')).toHaveCount(1)
  await expect(card.locator('.fg-rings li').first()).toContainText(chosen)
})

test('a good omen comes when its light is full, its card makes way for the view, and one button leads back to it', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const g = city(); g.omens = {}; g.tally.harvest = 400; g.given.omengoldfish = omenLight('goldfish', 1) - 5
  const game = await open(page, 0, { saved: g })
  await game.getByRole('button', { name: '接着上次' }).click()
  await page.keyboard.press('Space')
  const book = game.getByRole('dialog', { name: '小镇手册' }), card = game.locator('.fg-card[data-kind=omen]'), before = await glow(game)
  const find = async (name: RegExp) => { await page.keyboard.press('b'); await book.getByRole('tab', { name: '建设' }).click(); await book.getByRole('button', { name }).click() }
  // Another one is still on its way: the card says what it is waiting for.
  await find(/^招手猫/)
  await expect(card).toContainText('四方来客')
  await expect(card.locator('.fg-needs li').first()).toContainText('来过 14 位访客')
  await find(/^空中金鱼/)
  await expect(card).toContainText('年年有余')
  await expect(card.getByRole('button', { name: '去看看它' })).toHaveCount(0)
  await card.getByRole('button', { name: /献上 5 点光/ }).click()
  await expect(game.locator('.fg-banner')).toContainText('空中金鱼')
  await expect(card).toHaveCount(0)
  await expect.poll(() => glow(game)).toBe(before - 5)
  await find(/^空中金鱼/)
  await expect(card.locator('.fg-boons li[data-on]')).toContainText('每天多 5 份粮食')
  await card.getByRole('button', { name: '去看看它' }).click()
  await page.keyboard.press('b')
  await expect(book.locator('.fg-notes li').first()).toContainText('金鱼')
  expect(errors).toEqual([])
})

test('the collection replays summer without advancing the town and watch preferences survive', async ({ page }) => {
  const g = createGlen({ ...freeSetup(117), hour: 10, day: 1, level: 2 })
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.text().includes('THREE.WebGLProgram: Shader Error')) errors.push(message.text()) })
  g.gods.met[1] = 1
  const game = await open(page, 0, { saved: g })
  const button = (name: string) => game.getByRole('button', { name, exact: true })
  await button('新开一座小镇').click()
  await expect(game.getByRole('alert')).toContainText('覆盖')
  await button('取消').click()
  await button('接着上次').click()
  await page.keyboard.press('Space')
  await expect(button('继续走')).toBeVisible()
  const time = await clock(game), light = await glow(game)
  await page.keyboard.press('b')
  const book = game.getByRole('dialog', { name: '小镇手册' })
  await book.getByRole('tab', { name: '相册' }).click()
  await expect(book.locator('.fg-annals img')).toBeVisible()
  await button('春神青阳').click()
  await expect(book).toContainText('等候初遇')
  await expect(button('重温降临')).toHaveCount(0)
  await button('夏神朱明').click()
  await expect(book.locator('.fg-scroll img')).toBeVisible({ timeout: 30_000 })
  await expect(book).toContainText('萤火漫天')
  if (await button('打开声音').isVisible()) await button('打开声音').click()
  await button('重听乐曲').click()
  await expect(button('停止播放')).toBeVisible()
  await button('停止播放').click()
  await button('重温降临').click()
  await expect(game).toHaveAttribute('data-show', 'zhuming')
  await expect(game).toHaveAttribute('data-replay', 'true')
  await expect(book).toBeHidden()
  await button('返回图鉴').click()
  await expect(button('夏神朱明')).toHaveAttribute('aria-pressed', 'true')
  expect(await clock(game)).toBe(time)
  expect(await glow(game)).toBe(light)
  await book.getByRole('tab', { name: '设置' }).click()
  await book.getByRole('group', { name: '再次来访时自动跟随' }).getByRole('button', { name: '关' }).click()
  await button('新开一座小镇').click()
  await button('取消').click()
  await page.keyboard.press('Escape')
  await expect(book).toBeHidden()
  await button('静静看').click()
  await button('固定镜头').click()
  await button('下一位居民').click()
  await expect(button('一直跟随')).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(k => JSON.parse(localStorage.getItem(k)!), KEY)).toMatchObject({ autoWatch: false, autoVisits: false })
  expect(errors).toEqual([])
})

test('an offering on the altar calls a god, the picture is all theirs, and their gift stays in town', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error' && message.text().includes('THREE.WebGLProgram: Shader Error')) errors.push(message.text()) })
  const { setup } = CHAPTERS[49], g = createGlen({ ...setup, built: [...setup.built!, 'altar'], divine: [0, 0, 0, 0], day: 2, chapter: 0, goals: [], extra: [], allow: undefined, plan: [], can: FEATURES, food: 900, wood: 900, crafts: 900, glow: 90 })
  const cost = offeringFor(g, 3), game = await open(page, 0, { saved: g })
  await game.getByRole('button', { name: '接着上次' }).click()
  await page.keyboard.press('Space')
  const book = game.getByRole('dialog', { name: '小镇手册' }), card = game.locator('.fg-card[data-kind=house]'), find = async () => { await page.keyboard.press('b'); await book.getByRole('tab', { name: '建设' }).click(); await book.getByRole('button', { name: /^四神坛/ }).click() }
  await find()
  // The four portraits take turns replacing the season symbols, even while the town is paused.
  const portraits = card.locator('.fg-gods button img:visible')
  await expect.poll(() => portraits.evaluateAll((images: HTMLImageElement[]) =>
    new Set(images.filter(img => img.complete && img.naturalWidth > 0).map(img => img.currentSrc)).size
  ), { timeout: 30_000 }).toBe(4)
  await card.locator('.fg-gods').getByRole('button', { name: /玄英/ }).click()
  await expect(card.locator('.fg-gift')).toContainText('冰莲')
  await card.getByRole('button', { name: /^请玄英来/ }).click()
  // The card makes way for the fire, and nothing but two buttons is left on the picture. Time goes on by itself, or nobody would ever come.
  await expect(card).toHaveCount(0)
  await expect.poll(() => glow(game)).toBe(90 - cost.glow)
  await expect(game.locator('.fg-banner')).toContainText('冬神玄英', { timeout: 60_000 })
  await game.locator('.fg-visit').getByRole('button', { name: '回到小镇' }).click()
  await expect(game.locator('.fg-visit')).toHaveCount(0)
  await page.keyboard.press('Space')
  await find()
  await expect(card.getByRole('heading', { name: '留在镇上的祝福 · 1 / 12' })).toBeVisible()
  await expect(card.locator('.fg-stay li')).toContainText('冰莲')
  // The fire has to burn down first, whoever is asked for.
  await expect(card.locator('.fg-flame')).toContainText('玄英')
  await expect(card.getByRole('button', { name: /^请.+来/ })).toBeDisabled()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(card).toBeVisible()
  await expect(game.locator('.fg-books')).toBeHidden()
  expect(errors).toEqual([])
})

test('every person has a page with a family, a way so far, and links to the people they know', async ({ page }) => {
  const g = city(); for (let i = 0; i < 1440 * 14; i++) { step(g); if (g.t % 60 === 0) help(g) } g.events = []
  // Somebody who was born here and somebody who has set out.
  const child = g.folk.find(f => f.came === f.born && f.up.some(id => g.folk.some(q => q.id === id)))!, parent = g.folk.find(f => child.up.includes(f.id))!
  const game = await open(page, 0, { saved: g, locale: 'en' })
  await game.getByRole('button', { name: 'Carry on' }).click()
  await page.keyboard.press('Space')
  await page.keyboard.press('b')
  const book = game.getByRole('dialog', { name: 'Town book' }), name = (n: number) => NAMES[n].en
  await book.getByRole('tab', { name: 'Lives' }).click()
  await expect(book.locator('.fg-folk').first().getByRole('listitem')).toHaveCount(g.folk.length)
  await book.locator('.fg-folk').getByRole('button', { name: new RegExp(`^${name(child.name)}\\b`) }).first().click()
  await expect(book.getByRole('heading', { name: name(child.name), exact: true })).toBeVisible()
  await expect(book.locator('.fg-path li').first()).toContainText(name(child.name))
  await book.locator('.fg-people').first().getByRole('button', { name: new RegExp(name(parent.name)) }).click()
  await expect(book.getByRole('heading', { name: name(parent.name), exact: true })).toBeVisible()
  await expect(book.locator('.fg-people').first()).toContainText(name(child.name))
  await book.getByRole('button', { name: 'Back to the list' }).click()
  await expect(book.locator('.fg-folk').first()).toBeVisible()
})

test('the page says so when the device cannot draw in 3D, and opens the valley once it can', async ({ page }) => {
  await page.addInitScript(() => { const make = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') && !('mended' in window) ? null : make.call(this, kind as '2d', ...rest as []) } as typeof make })
  await page.goto('/#minigames/firefly-glen/1')
  const game = page.getByTestId('firefly-glen'), alert = game.getByRole('alert')
  await expect(alert).toContainText('3D 画面没能打开', { timeout: 60_000 })
  await page.evaluate(() => { Object.assign(window, { mended: true }) })
  await alert.getByRole('button', { name: '再试一次' }).click()
  await expect(game).toHaveAttribute('data-ready', 'true', { timeout: 90_000 })
  await expect(alert).toHaveCount(0)
})

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('one long sweep gathers fireflies, and dragging or pinching moves the view instead of the page', async ({ page }) => {
    const game = await open(page, 3, { saved: until(createGlen(CHAPTERS[2].setup), q => q.flies.length > 24) })
    await page.getByRole('button', { name: '全屏', exact: true }).tap()
    await game.getByRole('button', { name: '接着上次' }).tap()
    await expect(game.getByRole('button', { name: '收集萤火虫' })).toHaveAttribute('aria-pressed', 'true')
    const cdp = await page.context().newCDPSession(page), box = (await game.locator('canvas').boundingBox())!, before = await glow(game)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: number[][]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x: box.x + x * box.width, y: box.y + y * box.height, id })) })
    await touch('touchStart', [[.1, .3]])
    for (let i = 1; i <= 24; i++) await touch('touchMove', [[.5 - .4 * Math.cos(i / 4 * Math.PI), .3 + i / 24 * .4]])
    await touch('touchEnd', [])
    await expect.poll(() => glow(game), { timeout: 30_000 }).toBeGreaterThan(before + 3)
    // Two fingers never gather, scroll the page or zoom it.
    await touch('touchStart', [[.4, .5], [.6, .5]])
    for (let i = 1; i <= 6; i++) await touch('touchMove', [[.4 - i * .03, .5], [.6 + i * .03, .5]])
    await touch('touchEnd', [])
    expect(await page.evaluate(() => [scrollY, visualViewport!.scale])).toEqual([0, 1])
  })

  test('at a festival every tap lets a lantern go, also a tap on the people in the square', async ({ page }) => {
    const game = await open(page, 3, { saved: until(createGlen(CHAPTERS[2].setup), q => festive(q) && hourOf(q) >= 19) })
    await page.getByRole('button', { name: '全屏', exact: true }).tap()
    await game.getByRole('button', { name: '接着上次' }).tap()
    await expect(game.locator('.fg-hint')).toContainText('放一盏灯')
    await settled(game)
    const box = (await game.locator('canvas').boundingBox())!
    for (const x of [.4, .5, .6]) await page.touchscreen.tap(box.x + x * box.width, box.y + .5 * box.height)
    await game.locator('.fg-aims').tap()
    await expect(game.locator('.fg-card')).toContainText('3/12')
  })
})

for (const [name, width, height] of [['a small phone', 360, 640], ['a phone on its side', 844, 390], ['a tablet', 820, 1180]] as const) test.describe(name, () => {
  test.use({ viewport: { width, height }, isMobile: true, hasTouch: true })
  test(`every button is inside the screen and wide enough for a finger on ${name}`, async ({ page }) => {
    // The richest screen there is: a city with six lands, all eight miracles, the halls below and a card on top.
    const game = await open(page, 0, { saved: until(city(), q => q.wishes.some(w => w.open)), locale: 'en' })
    await page.getByRole('button', { name: 'Full screen' }).tap()
    const small = async () => { await settled(game); return game.evaluate(root => [...root.querySelectorAll<HTMLElement>('button, a')].filter(b => b.checkVisibility() && !b.closest('.fg-marks')).flatMap(b => {
      const r = b.getBoundingClientRect(), scroller = b.closest('.fg-letter-body, .fg-card-body, .fg-page'), inside = !!scroller || r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1
      return inside && Math.min(r.width, r.height) >= 36 ? [] : [`${b.className} ${b.textContent} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}`]
    })) }
    expect(await small()).toEqual([])
    await game.getByRole('button', { name: 'Carry on' }).tap()
    await expect(game.locator('.fg-miracles button')).toHaveCount(8)
    expect(await small()).toEqual([])
    await game.locator('.fg-aims').tap()
    await expect(game.locator('.fg-card')).toBeVisible()
    expect(await small()).toEqual([])
    await game.getByRole('button', { name: 'Close' }).tap()
    const book = game.getByRole('dialog', { name: 'Town book' })
    for (const tab of ['Story', 'Lives', 'Works', 'Settings']) {
      if (tab === 'Story') await game.getByRole('button', { name: 'Town book' }).tap()
      await book.getByRole('tab', { name: tab }).tap()
      expect(await small(), tab).toEqual([])
    }
    if (width >= 620) { // The valley lives on beside the open book, so its pace stays in reach.
      const pace = game.locator('.fg-pace button').nth(1)
      await pace.tap()
      await expect(pace).toHaveText('2×')
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })
})

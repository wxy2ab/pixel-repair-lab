import { expect, test, type Locator, type Page } from '@playwright/test'
import { CHAPTERS, freeSetup } from '../src/web/minigames/firefly-glen/chapters'
import { createGlen, festive, hourOf, step, type Glen } from '../src/web/minigames/firefly-glen/glen'
import { help } from '../src/web/minigames/firefly-glen/helper'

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
  await book.getByRole('tab', { name: '居民' }).click()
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
  await expect(page.locator('.mini-campaign')).toContainText('已通关 1 / 12')
  await page.locator('.mini-stage-picker summary').click()
  const sections = page.locator('.mini-stage-sections')
  await expect(sections.getByRole('heading')).toHaveText(['春', '夏', '秋', '冬'])
  await expect(sections.getByRole('link')).toHaveCount(12)
  await expect(sections.getByRole('link', { name: `已通关，${stars} 星` })).toHaveCount(1)
})

test('English, the keyboard, a picture for the album, and the valley as it was after a reload', async ({ page }) => {
  const game = await open(page, 0, { locale: 'en', saved: until(createGlen(freeSetup(12)), q => q.t % 1440 === 900) })
  await expect(game.getByRole('dialog', { name: 'Firefly Glen' })).toContainText('No deadline and nothing you have to do')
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

test('the page says so when the device cannot draw in 3D', async ({ page }) => {
  await page.addInitScript(() => { const make = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : make.call(this, kind as '2d', ...rest as []) } as typeof make })
  await page.goto('/#minigames/firefly-glen/1')
  await expect(page.getByTestId('firefly-glen').getByRole('alert')).toContainText('此设备无法启动 3D 画面', { timeout: 60_000 })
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
    // The richest screen there is: all six miracles, the halls below and a card on top.
    const game = await open(page, 11, { saved: until(createGlen({ ...CHAPTERS[10].setup, level: 5 }), q => q.wishes.some(w => w.open)), locale: 'en' })
    await page.getByRole('button', { name: 'Full screen' }).tap()
    const small = async () => { await settled(game); return game.evaluate(root => [...root.querySelectorAll<HTMLElement>('button, a')].filter(b => b.checkVisibility() && !b.closest('.fg-marks')).flatMap(b => {
      const r = b.getBoundingClientRect(), scroller = b.closest('.fg-letter-body, .fg-card-body, .fg-page'), inside = !!scroller || r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1
      return inside && Math.min(r.width, r.height) >= 36 ? [] : [`${b.className} ${b.textContent} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}`]
    })) }
    expect(await small()).toEqual([])
    await game.getByRole('button', { name: 'Carry on' }).tap()
    await expect(game.locator('.fg-miracles button')).toHaveCount(6)
    expect(await small()).toEqual([])
    await game.locator('.fg-aims').tap()
    await expect(game.locator('.fg-card')).toBeVisible()
    expect(await small()).toEqual([])
    await game.getByRole('button', { name: 'Close' }).tap()
    await game.getByRole('button', { name: 'Town book' }).tap()
    await expect(game.getByRole('dialog', { name: 'Town book' })).toBeVisible()
    expect(await small()).toEqual([])
    if (width >= 620) { // The valley lives on beside the open book, so its pace stays in reach.
      const pace = game.locator('.fg-pace button').nth(1)
      await pace.tap()
      await expect(pace).toHaveText('2×')
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  })
})

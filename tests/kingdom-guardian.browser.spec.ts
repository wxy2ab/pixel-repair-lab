// The page of Kingdom Guardian: the cards, the command table, the panels, what is remembered, and screens of every size. The
// rules of the battle have tests of their own.
import { expect as quick, test, type Locator, type Page } from '@playwright/test'
import type { Battle } from '../src/web/minigames/kingdom-guardian/engine'
import type { Command } from '../src/web/minigames/kingdom-guardian/tactics'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
// A cold dev server bundles Babylon for the first page, and without a graphics card the first picture takes its time.
test.beforeEach(() => { test.setTimeout(240_000) })
const expect = quick.configure({ timeout: 60_000 })

/** The root of the page carries the battle, so a test can look inside and let minutes pass in a moment. */
interface Peek extends HTMLElement {
  battle: Battle
  pilot: { mode: 'off' | 'all' | 'build' | 'hero' }
  view: { scout: { deep: boolean }; jump(x: number, z: number, span?: number): void; settle(): void; spot(x: number, y: number, z: number): { x: number; y: number }; centre: { x: number; z: number; dist: number } }
  skip(seconds: number): void
}
const PLACE = 'pixel-repair-lab:minigames:kingdom-guardian:', page0 = '/games/kingdom-guardian/index.html'
/** The plainest picture, and nothing kept from an earlier visit unless a test says so. */
const calm = (page: Page) => page.addInitScript(place => { localStorage.setItem('pixel-repair-lab:locale', 'zh'); if (!localStorage.getItem(place + 'prefs')) localStorage.setItem(place + 'prefs', JSON.stringify({ quality: 0 })) }, PLACE)
const drawn = (game: Locator) => expect(game).toHaveAttribute('data-drawn', '', { timeout: 120_000 })
async function open(page: Page, query: string) {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error' && !/favicon|404/.test(message.text())) errors.push(message.text()) })
  await calm(page)
  await page.goto(page0 + query)
  const game = page.getByTestId('kingdom-guardian')
  await drawn(game)
  return { game, errors }
}
const inside = <T, A = undefined>(game: Locator, look: (n: Peek, a: A) => T, a?: A) => game.evaluate(look as never, a) as Promise<T>
const begin = async (game: Locator) => { await game.locator('[data-act=begin]').click(); await expect(game).toHaveAttribute('data-overlay', 'none') }
/** Waits until the page has drawn itself again a few times. */
const frames = (game: Locator, n = 3) => game.evaluate((_, n) => new Promise<void>(done => { const next = () => { if (--n < 0) done(); else requestAnimationFrame(next) }; next() }), n)
/** Turns the camera to a place, once the flight at the beginning is over, and tells where on the page that is. */
async function find(game: Locator, x: number, z: number, span = 44) {
  await inside(game, n => n.view.settle())
  await expect.poll(() => inside(game, n => n.view.scout.deep)).toBe(false)
  await inside(game, (n, a) => n.view.jump(a.x, a.z, a.span), { x, z, span })
  await frames(game)
  return inside(game, (n, a) => { const p = n.view.spot(a.x, .2, a.z), box = n.querySelector('.kg-field')!.getBoundingClientRect(); return [box.left + p.x, box.top + p.y] as [number, number] }, { x, z })
}
/** Free ground in front of the crystal for one building. */
const site = (game: Locator, kind: string) => inside(game, (n, kind) => {
  const b = n.battle, { core } = b.map
  for (let r = 9; r < 34; r += 1.5) for (let k = 0; k < 24; k++) { const p = b.snap(core.x + Math.sin(k / 12 * Math.PI) * r, core.z - Math.abs(Math.cos(k / 12 * Math.PI)) * r); if (b.canPlace(kind as never, p.x, p.z).ok && b.foresee(kind as never, p.x, p.z) === 'clear') return p }
  throw new Error('no room')
}, kind)
/** Lets the stand-in play until a big block of the horde stands before ours, and nobody is in the middle of a manoeuvre. Then the battle holds its breath: a slow machine needs seconds for what a player does at once. */
const clash = (game: Locator) => inside(game, n => {
  const { battle: b, pilot } = n
  delete (b as Partial<Battle>).step
  b.gold += 2000; pilot.mode = 'build'
  for (let t = 0; t < 1200 && b.phase === 'playing'; t++) {
    n.skip(.5)
    const foe = b.squads.list.find(f => !f.side && !f.air && f.count >= 25 && !f.flee && b.squads.list.some(q => q.side && !q.air && q.count > 8 && Math.hypot(q.x - f.x, q.z - f.z) < 22))
    if (b.wave > 2 && foe && !b.feats.some(f => f.side)) { pilot.mode = 'off'; b.step = () => {}; return { x: foe.x, z: foe.z } }
  }
  throw new Error('the armies never met')
})

test('the first lesson is played in the gallery, and the gallery hears of the victory', async ({ page }) => {
  await calm(page)
  await page.goto('/#minigames/kingdom-guardian/1')
  const game = page.frameLocator('iframe.kg-embed').getByTestId('kingdom-guardian')
  await drawn(game)
  await expect(page.locator('.mini-stage-count')).toContainText('0 / 50')
  await begin(game)
  const coach = game.locator('.kg-coach')
  await expect(coach).toBeVisible()
  // The horde waits until the first steps are done, and whoever knows it all sends the old campaigner away.
  await inside(game, n => n.skip(20))
  await expect(game).toHaveAttribute('data-wave', '0')
  await coach.locator('[data-act=skip]').click()
  await expect(coach).toHaveCount(0)
  await game.locator('[data-act=call]').click()
  await inside(game, n => { n.battle.gold = 5000; n.pilot.mode = 'all'; for (let k = 0; k < 40 && n.battle.phase === 'playing'; k++) n.skip(20) })
  await expect(game).toHaveAttribute('data-overlay', 'won')
  await expect(page.locator('.mini-stage-count')).toContainText('1 / 50')
  await game.locator('[data-act=next]').click()
  await expect(page).toHaveURL(/kingdom-guardian\/2$/)
  await drawn(page.frameLocator('iframe.kg-embed').getByTestId('kingdom-guardian'))
})

test('a building goes up with two clicks, and its camp fights the way it is told', async ({ page }) => {
  const { game, errors } = await open(page, '?level=21')
  await begin(game)
  await inside(game, n => { n.battle.gold = 5000 })
  const at = await site(game, 'barracks'), [x, y] = await find(game, at.x, at.z)
  await page.keyboard.press('v')
  await game.locator('[data-ware=barracks]').click()
  await expect(game).toHaveAttribute('data-tool', 'build')
  await page.mouse.move(x, y); await frames(game)
  await page.mouse.click(x, y)
  await expect(game).toHaveAttribute('data-buildings', '1')
  await expect(game).not.toHaveAttribute('data-tool', /.+/)
  await inside(game, n => n.skip(2)); await frames(game)
  await page.mouse.click(x, y)
  const panel = game.locator('.kg-panel')
  await expect(panel).toBeVisible()
  await panel.locator('[data-stance=hold]').click()
  await panel.locator('[data-form=snake]').click()
  await expect(panel.locator('[data-form=snake]')).toHaveAttribute('aria-checked', 'true')
  expect(await inside(game, n => { const o = n.battle.buildings[0]; return [n.battle.stanceOf(o), o.form] })).toEqual(['hold', 'snake'])
  // Bands of three have to be learnt first.
  await expect(panel.locator('[data-act=trio]')).toHaveAttribute('data-locked', 'true')
  await inside(game, n => { n.battle.studies['tac-trio'] = 1; n.battle.revision++ })
  const trio = panel.locator('[data-act=trio]')
  await expect(trio).not.toHaveAttribute('data-locked', 'true')
  await expect(trio).toHaveAttribute('aria-checked', 'true')
  await trio.click()
  await expect(trio).toHaveAttribute('aria-checked', 'false')
  await page.keyboard.press('u')
  await expect.poll(() => inside(game, n => n.battle.buildings[0].level)).toBe(2)
  expect(errors).toEqual([])
})

test('a command is given with a tap, with a key that is held for a look, or by drawing it onto a block', async ({ page }) => {
  const { game, errors } = await open(page, '?level=23')
  await begin(game)
  const given = (k: Command) => inside(game, (n, k) => n.battle.wait[k] > 0, k), order = (k: Command) => game.locator(`[data-cmd=${k}]`)
  const { x, z } = await clash(game)
  await find(game, x, z)
  const calls = await inside(game, n => n.battle.tally.commands)
  await expect(order('wedge')).toHaveAttribute('data-ready', 'true')
  await order('wedge').click()
  await expect.poll(() => given('wedge')).toBe(true)
  await expect(order('wedge')).not.toHaveAttribute('data-ready', 'true')
  // Held down, the key shows where everybody would go against the block under the mouse. Let go, and they are on their way.
  const there = await clash(game), [mx, my] = await find(game, there.x, there.z)
  await page.mouse.move(mx, my)
  await page.keyboard.down('e')
  await expect(game).toHaveAttribute('data-tool', 'order-snake')
  await page.waitForTimeout(600)
  await expect(game.locator('.kg-aim')).toBeVisible()
  expect(await given('snake')).toBe(false)
  await page.keyboard.up('e')
  await expect.poll(() => given('snake')).toBe(true)
  await expect(game).not.toHaveAttribute('data-tool', /order/)
  // Drawn from its button, it goes to the block it is let go on.
  const next = await clash(game), [px, py] = await find(game, next.x, next.z), from = (await order('moon').boundingBox())!
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(px, py, { steps: 6 })
  await expect(game).toHaveAttribute('data-tool', 'order-moon')
  await page.mouse.up()
  await expect.poll(() => given('moon')).toBe(true)
  expect(await inside(game, n => n.battle.tally.commands)).toBe(calls + 3)
  expect(errors).toEqual([])
})

test('a tap on a block of the horde tells who it is, what it fears and how it feels', async ({ page }) => {
  const { game } = await open(page, '?level=23')
  await begin(game)
  const { x, z } = await clash(game), [px, py] = await find(game, x, z, 30)
  await page.mouse.click(px, py)
  const panel = game.locator('.kg-panel')
  await expect(panel.locator('.kg-nerve')).toBeVisible()
  await expect(panel.locator('[data-feat]').first()).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
})

test('a battle that was left goes on where it was, and can be started afresh', async ({ page }) => {
  const { game } = await open(page, '?level=21')
  await begin(game)
  const left = await inside(game, n => { n.pilot.mode = 'all'; n.skip(170); n.pilot.mode = 'off'; const b = n.battle; return { wave: b.wave, buildings: b.buildings.length } })
  expect(left.wave).toBeGreaterThan(1)
  await page.keyboard.press('Escape')
  await expect(game).toHaveAttribute('data-overlay', 'pause')
  await page.reload()
  await drawn(game)
  await expect(game.locator('[data-act=begin]')).toContainText('接着打')
  await begin(game)
  expect(await inside(game, n => n.battle.buildings.length)).toBe(left.buildings)
  expect(await inside(game, n => n.battle.wave)).toBeLessThanOrEqual(left.wave)
  await page.keyboard.press('Escape')
  await game.locator('[data-act=restart]').click()
  await expect(game).toHaveAttribute('data-buildings', '0')
})

test('a battle in the gallery does not come back once the progress was cleared', async ({ page }) => {
  await calm(page)
  await page.goto('/#minigames/kingdom-guardian/21')
  const game = page.frameLocator('iframe.kg-embed').getByTestId('kingdom-guardian'), kept = (p = page) => p.evaluate(key => localStorage.getItem(key), PLACE + 'battles')
  await drawn(game)
  await begin(game)
  await inside(game, n => { n.pilot.mode = 'all'; n.skip(170) })
  await expect.poll(() => kept()).toContain('"place":"21"')
  // The same happens when somebody clears this game in another tab.
  const other = await page.context().newPage()
  await other.goto('/games/kingdom-guardian/cover.webp')
  await other.evaluate(key => { localStorage.removeItem(key); localStorage.setItem('pixel-repair-lab:progress-replaced', 'test//minigames/kingdom-guardian/only') }, PLACE + 'battles')
  await expect(page).toHaveURL(/#minigames$/)
  await expect(page.locator('iframe.kg-embed')).toHaveCount(0)
  expect(await kept(other)).toBeNull()
})

test('another picture quality does not touch the battle', async ({ page }) => {
  const { game } = await open(page, '?level=21')
  await begin(game)
  await inside(game, n => { n.pilot.mode = 'all'; n.skip(60); n.pilot.mode = 'off' })
  await page.keyboard.press('Escape')
  const before = await inside(game, n => [n.battle.buildings.length, n.battle.wave, Math.round(n.battle.clock)])
  await game.locator('.kg-quality [data-quality="1"]').click()
  await expect(game).toHaveAttribute('data-quality', '1')
  await drawn(game)
  expect(await inside(game, n => [n.battle.buildings.length, n.battle.wave, Math.round(n.battle.clock)])).toEqual(before)
})

test('whoever loses is told who broke through, and may try again', async ({ page }) => {
  const { game, errors } = await open(page, '?level=21')
  await begin(game)
  await inside(game, n => { for (let k = 0; k < 80 && n.battle.phase === 'playing'; k++) n.skip(15) })
  await expect(game).toHaveAttribute('data-overlay', 'lost')
  await expect(game.getByTestId('kg-verdict')).toContainText('×')
  await expect(game.locator('.kg-tip')).not.toHaveCount(1)
  await game.locator('[data-act=restart]').click()
  await expect(game).toHaveAttribute('data-wave', '0')
  expect(errors).toEqual([])
})

test('all battles hang in the hall, in both languages, and the war without end beside them', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await calm(page)
  await page.goto(page0)
  const hall = page.getByTestId('kingdom-guardian-hall')
  await expect(hall.locator('[data-level]')).toHaveCount(50)
  await hall.getByRole('button', { name: 'English' }).click()
  await expect(hall.getByRole('heading', { name: 'Kingdom Guardian' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await hall.getByRole('button', { name: 'War without end' }).click()
  const game = page.getByTestId('kingdom-guardian')
  await drawn(game)
  await game.locator('.kg-pick select').selectOption('4')
  await drawn(game)
  await begin(game)
  expect(await inside(game, n => n.battle.level.endless)).toBe(true)
})

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1024, 768], [2560, 1080]] as const) {
  test(`everything is within reach on ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const { game } = await open(page, '?level=41')
    const sheet = game.locator('.kg-sheet')
    await expect(sheet).toBeInViewport()
    await expect(sheet.locator('[data-act=begin]')).toBeInViewport({ ratio: .99 })
    await begin(game)
    for (const part of ['.kg-top', '.kg-table', '.kg-dock', '.kg-hero', '[data-act=pause]', '[data-act=call]']) await expect(game.locator(part)).toBeInViewport({ ratio: .99 })
    const boxes = await game.evaluate(n => Object.fromEntries(['.kg-top', '.kg-table', '.kg-dock', '.kg-hero'].map(s => { const { left, right, top, bottom } = n.querySelector(s)!.getBoundingClientRect(); return [s, { left, right, top, bottom }] })))
    const names = Object.keys(boxes)
    for (const [i, a] of names.entries()) for (const b of names.slice(i + 1)) {
      const p = boxes[a], q = boxes[b]
      expect(Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1, `${a} lies over ${b}`).toBe(false)
    }
    // Every command is big enough for a finger, and the four manoeuvres are the biggest.
    const sizes = (which: string) => game.locator(which).evaluateAll(all => Math.min(...all.map(o => o.getBoundingClientRect()).map(r => Math.min(r.width, r.height))))
    expect(await sizes('.kg-grand .kg-order')).toBeGreaterThanOrEqual(40)
    expect(await sizes('.kg-order')).toBeGreaterThanOrEqual(33)
    expect(await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight])).toEqual([0, 0])
  })
}

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  test('the outline waits for a yes, two fingers draw nearer, and a command is one tap', async ({ page }) => {
    const { game, errors } = await open(page, '?level=21')
    await game.locator('[data-act=begin]').tap()
    await expect(game).toHaveAttribute('data-overlay', 'none')
    await inside(game, n => { n.battle.gold = 5000 })
    const at = await site(game, 'arrow'), [x, y] = await find(game, at.x, at.z)
    await game.locator('[data-ware=arrow]').tap()
    await page.touchscreen.tap(x, y)
    const yes = game.locator('[data-act=place]')
    await expect(yes).toBeEnabled()
    await expect(game).toHaveAttribute('data-buildings', '0')
    await yes.tap()
    await expect(game).toHaveAttribute('data-buildings', '1')
    if (await game.locator('[data-act=cancel]').count()) await game.locator('[data-act=cancel]').tap()
    const far = await inside(game, n => n.view.centre.dist), touch = await page.context().newCDPSession(page)
    const fingers = (type: 'touchStart' | 'touchMove' | 'touchEnd', apart: number) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: apart ? [{ x: 195 - apart, y: 380, id: 0 }, { x: 195 + apart, y: 380, id: 1 }] : [] })
    await fingers('touchStart', 30)
    for (let k = 1; k <= 8; k++) { await fingers('touchMove', 30 + k * 12); await frames(game, 1) }
    await fingers('touchEnd', 0)
    await expect.poll(() => inside(game, n => n.view.centre.dist)).toBeLessThan(far * .8)
    await clash(game)
    await game.locator('[data-cmd=wedge]').tap()
    await expect.poll(() => inside(game, n => n.battle.wait.wedge > 0)).toBe(true)
    expect(errors).toEqual([])
  })

  test('a lesson that goes on puts away what the last step was about and shows what comes next', async ({ page }) => {
    const { game, errors } = await open(page, '?level=8')
    const glows = (ware: string) => expect(game.locator(`[data-ware=${ware}]`)).toHaveAttribute('data-point', 'true')
    await game.locator('[data-act=begin]').tap()
    await expect(game).toHaveAttribute('data-overlay', 'none')
    await inside(game, n => { const { core } = n.battle.map; n.battle.moveHero(core.x, core.z - 16); n.skip(4) })
    await expect(game).toHaveAttribute('data-step', '1')
    await glows('wall-wood')
    await game.locator('[data-ware=wall-wood]').tap()
    await expect(game).toHaveAttribute('data-tool', 'wall')
    // The arrow stands on the very spot.
    await inside(game, n => n.view.settle())
    await expect.poll(() => inside(game, n => n.view.scout.deep)).toBe(false)
    const mark = await game.locator('.kg-pin').boundingBox()
    await page.touchscreen.tap(mark!.x, mark!.y)
    await game.locator('[data-act=place]').tap()
    await expect.poll(async () => { await inside(game, n => n.skip(2)); return inside(game, n => n.battle.walls.length) }).toBeGreaterThan(1)
    await expect(game).toHaveAttribute('data-step', '2')
    await expect(game).not.toHaveAttribute('data-tool', /.+/)
    await glows('cannon')
    expect(errors).toEqual([])
  })
})

for (const [width, height] of [[320, 568], [568, 320]] as const) test.describe(`with a finger on ${width} × ${height}`, () => {
  test.use({ viewport: { width, height }, isMobile: true, hasTouch: true })
  test('the coach steps aside for what he points at, and the shop shows what he asks for', async ({ page }) => {
    const { game, errors } = await open(page, '?level=7'), ware = game.locator('[data-ware=warriors]')
    await game.locator('[data-act=begin]').tap()
    await expect(game).toHaveAttribute('data-overlay', 'none')
    await expect(ware).toHaveAttribute('data-point', 'true')
    await expect(game.locator('.kg-coach')).toBeVisible()
    await expect(game.locator('.kg-scouts[data-shown]')).toBeVisible()
    await expect.poll(() => game.evaluate(n => { const all = n.querySelector('.kg-wares')!.getBoundingClientRect(), one = n.querySelector('[data-ware=warriors]')!.getBoundingClientRect(); return one.left > all.left - 2 && one.right < all.right + 2 })).toBe(true)
    await ware.tap()
    await expect(game).toHaveAttribute('data-tool', 'build')
    await expect(game.locator('.kg-coach')).toBeHidden()
    await inside(game, n => n.view.settle())
    await expect.poll(() => inside(game, n => n.view.scout.deep)).toBe(false)
    // The arrow comes to rest over open ground, not under a card or a button, and a tap on it is understood.
    const mark = () => game.evaluate(n => { const r = n.querySelector('.kg-pin')!.getBoundingClientRect(); return { x: r.x, y: r.y, over: String(document.elementFromPoint(r.x, r.y)?.className) } })
    let was = await mark()
    await expect.poll(async () => { const now = await mark(), still = Math.hypot(now.x - was.x, now.y - was.y) < .5; was = now; return still && now.over }).toContain('kg-field')
    await page.touchscreen.tap(was.x, was.y)
    await game.locator('[data-act=place]').tap()
    await expect.poll(() => inside(game, n => n.battle.buildings.map(o => o.kind).join())).toBe('warriors')
    expect(errors).toEqual([])
  })
})

import { expect as quick, test, type Locator, type Page } from '@playwright/test'

// REAL_GPU=1 draws with the graphics card of a Mac, which is quicker when one works on the tests themselves.
test.use({ launchOptions: { args: process.env.REAL_GPU ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
// A cold dev server bundles Babylon for the first page, and without a graphics card the first picture takes its time.
test.beforeEach(() => { test.setTimeout(180_000) })
// The interface moves on with the picture, and on a busy machine without a graphics card that may be one picture in two seconds.
const expect = quick.configure({ timeout: 25_000 })

/** The root of the page carries the battle, so a test can look inside and let minutes pass in a moment. */
interface Peek extends HTMLElement {
  session: { plan: { task?: number; trial?: true }; mission: { held: number } | null }
  battle: { ticks: number; build: (side: number, id: string) => string | null; time: number; winner: number | null; config: { hold?: number }; sides: { race: { id: string }; gold: number; core: { hp: number; max: number; x: number; y: number }; stats: { retools: number; made: number; sweeps: number } }[]; structs: { side: number; x: number; y: number; crew: number; level: number; def?: { id: string; role: string; crews?: unknown[] } }[] }
  view: { project: (x: number, y: number) => [number, number] }
  skip: (seconds: number) => void
}
const key = 'pixel-repair-lab:interstellar-defense', page0 = '/games/interstellar-defense/index.html'
const calm = { taught: true, quality: 0 }
/** Every briefing has been heard, and no long scene comes by itself. */
const told = { v: 1, scenes: [], briefs: Array.from({ length: 80 }, (_, k) => String(k + 1)), last: 0 }
/** All tasks up to this one, with so many stars. */
const won = (till: number, stars = 3) => ({ levels: Object.fromEntries(Array.from({ length: till }, (_, k) => [k + 1, { stars, seconds: 200 }])) })
/** What is on the device before the page opens for the first time. A second visit finds what the first one has left. */
async function stock(page: Page, save: object, parts: Record<string, object> = {}) {
  await page.addInitScript(all => { for (const [name, text] of all) if (!localStorage.getItem(name)) localStorage.setItem(name, text) },
    [[key, JSON.stringify({ ...calm, ...save })], ...Object.entries({ tale: told, options: { v: 1, still: true, scenes: false }, ...parts }).map(([name, part]) => [`${key}:${name}`, JSON.stringify(part)])] as [string, string][])
}
/** Everything that goes wrong on the page. */
function listen(page: Page) {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error' && !/favicon|404/.test(message.text())) errors.push(message.text()) })
  return errors
}
/** One of the pages around the battles. */
async function visit(page: Page, hash: string, save: object = {}, parts: Record<string, object> = {}, query = '') {
  const errors = listen(page)
  await stock(page, save, parts)
  await page.goto(page0 + query + hash)
  return errors
}
/** Opens the game's own page and waits for the button that starts the battle. */
async function open(page: Page, query: string, save: object = {}) {
  const errors = listen(page)
  await stock(page, save)
  await page.goto(page0 + query)
  const game = page.getByTestId('interstellar')
  await expect(game.locator('.df-go')).toBeEnabled({ timeout: 90_000 })
  return { game, errors }
}
/** A battle of one's own: its rules stand on a page before it. */
async function own(page: Page, save: object, lang = '') {
  const errors = await visit(page, '', save, {}, '?level=0' + lang), game = page.getByTestId('interstellar')
  await page.getByTestId('interstellar-free').locator('.fl-foot .df-go').click()
  await expect.poll(() => game.evaluate(n => 'skip' in n).catch(() => false), { timeout: 90_000 }).toBe(true)
  return { game, errors }
}
const inside = <T>(game: Locator, look: (n: Peek) => T) => game.evaluate(look as (n: HTMLElement) => T)
const skip = (game: Locator, seconds: number) => game.evaluate((n, s) => (n as Peek).skip(s), seconds)
/** Waits until the page has drawn itself again. */
const drawn = (game: Locator) => game.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
const rich = (game: Locator) => inside(game, n => { n.battle.sides[0].gold = 3000 })
const camps = (game: Locator) => inside(game, n => n.battle.structs.filter(s => s.side === 0 && s.def?.crews).length)

test('the first lesson is played in the gallery, and the gallery hears of the victory', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:locale', 'zh'))
  await stock(page, {})
  await page.goto('/#minigames/interstellar-defense/1')
  const game = page.frameLocator('iframe.df-embed').getByTestId('interstellar')
  await expect(game.locator('.df-go')).toBeEnabled({ timeout: 90_000 })
  await expect(page.locator('.mini-stage-count')).toContainText('0 / 80')
  await game.getByRole('button', { name: '开战' }).click()
  await expect(game.locator('.df-coach')).toBeVisible()
  // What has to be pressed glows.
  for (let k = 0; k < 6 && !await game.locator('[data-glow="true"], [data-glow]:not([data-glow="false"])').count(); k++) await skip(game, 1)
  await rich(game); await inside(game, n => { for (const id of ['barracks', 'armory', 'barracks', 'armory']) n.battle.build(0, id); n.battle.sides[1].core.hp = 1 }); await skip(game, 200)
  await expect(game.getByRole('status', { name: '胜利' })).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.mini-stage-count')).toContainText('1 / 80')
  await game.getByRole('button', { name: '下一关' }).click()
  await expect(page).toHaveURL(/interstellar-defense\/2$/)
  await expect(page.frameLocator('iframe.df-embed').getByTestId('interstellar').locator('.df-go')).toBeEnabled({ timeout: 90_000 })
})

// Real presses, at the place where a finger would land: whatever lies over a button, or outside the picture, fails here.
for (const [device, width, height, touch] of [['a desktop', 1280, 800, false], ['an upright phone', 390, 844, true]] as const) for (const lesson of [1, 2, 3, 4, 5]) {
  test(`whoever does nothing but press what glows gets through lesson ${lesson} on ${device}`, async ({ browser }) => {
    test.setTimeout(300_000)
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch }), page = await context.newPage()
    const { game, errors } = await open(page, '?level=' + lesson, { ...won(lesson - 1), taught: false }), coach = game.locator('.df-coach'), press = (what: Locator) => touch ? what.tap({ timeout: 12_000 }) : what.click({ timeout: 12_000 })
    await press(game.locator('.df-go').first()); await expect(coach).toBeVisible()
    // The opening flight over the field ends above the own base.
    await expect.poll(() => inside(game, n => !(n as unknown as { view: { pilot: { flight: unknown } } }).view.pilot.flight)).toBe(true); await page.waitForTimeout(2500)
    let last = '', same = 0
    for (let k = 0; k < 80 && await coach.count(); k++) {
      const tip = await coach.locator('small').first().textContent().catch(() => '') ?? ''
      if (tip === last) same++; else { last = tip; same = 0 }
      expect(same, `lesson ${lesson} stands still at hint ${tip}`).toBeLessThan(30)
      const own = coach.locator('button:not(.df-skip)')
      if (await own.count()) { await press(own.first()); await drawn(game); continue }
      // What glows itself, or the first thing in it that can still be pressed. A sign on the field is no button of its own: the picture under it takes the press.
      const field = await game.evaluate(root => {
        document.querySelectorAll('[data-next]').forEach(node => node.removeAttribute('data-next'))
        const seen = (node: Element) => { const { width, height } = node.getBoundingClientRect(); return width > 0 && height > 0 && getComputedStyle(node).visibility !== 'hidden' }
        for (const glow of root.querySelectorAll('[data-glow]:not([disabled])')) {
          const button = !seen(glow) ? null : glow.matches('button') ? glow : [...glow.querySelectorAll('button:not([disabled]):not([aria-pressed="true"])')].find(seen)
          if (button) { button.setAttribute('data-next', ''); return button.classList.contains('df-mark') }
        }
        return null
      })
      const next = page.locator('[data-next]').first()
      if (field) { const box = await next.boundingBox(); if (box) { const at = [box.x + box.width / 2, box.y + box.height / 2] as const; expect(at[0] > 0 && at[0] < width && at[1] > 0 && at[1] < height, 'what glows on the field lies in the picture').toBe(true); await (touch ? page.touchscreen.tap(...at) : page.mouse.click(...at)) } }
      else if (field === false) {
        // Whoever only sees the sheet does not know that it goes on further down.
        const hidden = () => next.evaluate(node => { const sheet = node.closest('.df-sheet')?.getBoundingClientRect(), own = node.getBoundingClientRect(), at = own.top + own.height / 2; return !!sheet && (at < sheet.top || at > sheet.bottom) }).catch(() => false)
        await expect.poll(hidden, { message: `what glows at hint ${tip} lies outside the open sheet`, timeout: 4000 }).toBe(false)
        await press(next)
      }
      // While the battle waits for the player no time passes, however long nothing happens.
      await drawn(game); if ((field === null || same > 3) && await game.getAttribute('data-held') === null) await skip(game, 2)
      await drawn(game)
    }
    expect(await coach.count()).toBe(0)
    // The hints are over; nobody has lost the battle meanwhile.
    expect(await inside(game, n => n.battle.winner)).not.toBe(1)
    expect(errors).toEqual([]); await context.close()
  })
}

test('nobody moves before the first building stands', async ({ page }) => {
  const { game, errors } = await own(page, { free: { race: 'human', foe: 'swarm', map: 'causeway', band: 'captain' } })
  const wait = game.locator('.df-wait'), time = () => inside(game, n => n.battle.time)
  await expect(wait).toBeVisible()
  for (let k = 0; k < 6; k++) await drawn(game)
  expect(await time()).toBe(0)
  await page.keyboard.press('b'); await game.locator('.df-card').first().click(); await game.getByRole('button', { name: '自动摆放' }).click()
  await expect(wait).toHaveCount(0)
  await expect.poll(time).toBeGreaterThan(0)
  // Whoever forgets about his crystals is told so, until he buys something.
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
  const build = game.locator('.df-build')
  await expect(build).not.toHaveAttribute('data-glow', 'true')
  await inside(game, n => n.skip(20))
  await expect(game.locator('.df-toasts')).toContainText('晶矿没用')
  await expect(build).toHaveAttribute('data-glow', 'true')
  await build.click(); await game.locator('.df-card').first().click(); await game.getByRole('button', { name: '自动摆放' }).click()
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
  await expect(build).not.toHaveAttribute('data-glow', 'true')
  expect(errors).toEqual([])
})

test('a tap on a building means that building, even with the next one in hand', async ({ page }) => {
  const { game } = await own(page, { free: { race: 'human', foe: 'swarm', map: 'causeway', band: 'cadet' } })
  await rich(game); await page.keyboard.press('b')
  await game.locator('.df-card').first().click()
  await game.getByRole('button', { name: '自动摆放' }).click()
  expect(await camps(game)).toBe(1)
  await expect(game.locator('.df-placing')).toBeVisible()
  // The battle opens with a flight over the field. Once it is over, the camp stays where it is in the picture.
  const spot = () => inside(game, n => { const s = n.battle.structs.find(s => s.side === 0 && s.def?.crews)!, [x, y] = n.view.project(s.x, s.y), box = n.querySelector('.df-canvas')!.getBoundingClientRect(); return [Math.round(box.left + x), Math.round(box.top + y)] })
  let last = ''
  await expect.poll(async () => { const now = String(await spot()), same = now === last; last = now; return same }, { timeout: 60_000, intervals: [1000] }).toBe(true)
  const [x, y] = await spot()
  await page.mouse.click(x, y)
  await expect(game.locator('.df-sheet .df-main')).toBeVisible()
  expect(await camps(game)).toBe(1)
})

test('the card names the enemy, and a new camp sends whoever beats him', async ({ page }) => {
  const { game, errors } = await open(page, '?level=8')
  await expect(game.locator('.df-scouts')).toContainText('日轮舰')
  await game.getByRole('button', { name: '开战' }).click()
  await page.keyboard.press('b')
  const card = game.locator('.df-card').filter({ hasText: '突击营' })
  await expect(card).toContainText('克制敌军')
  await card.click()
  await expect(game.locator('.df-placing')).toContainText('先派猎甲队')
  await game.getByRole('button', { name: '自动摆放' }).click()
  await expect.poll(() => inside(game, n => n.battle.structs.filter(s => s.side === 0 && s.def?.crews).map(s => s.crew).join())).toBe('1')
  expect(errors).toEqual([])
})

test('the radar tells what the enemy sends, and one press answers it', async ({ page }) => {
  const { game, errors } = await own(page, { free: { race: 'human', foe: 'dark', map: 'causeway', band: 'captain' } })
  await rich(game)
  // Three camps, picked from the menu and put down by themselves.
  await page.keyboard.press('b')
  for (const name of ['卫队兵营', '突击营', '战车厂']) {
    const card = game.locator('.df-card').filter({ hasText: name })
    if (await card.isDisabled()) continue
    await card.click()
    await game.getByRole('button', { name: '自动摆放' }).click()
  }
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape')
  expect(await inside(game, n => n.battle.structs.filter(s => s.side === 0 && s.def?.crews).length)).toBeGreaterThanOrEqual(2)
  // The corner opens the menu with the radar already in hand.
  await game.locator('.df-intel[data-state=none]').click(); await game.getByRole('button', { name: '自动摆放' }).click()
  await expect(game.locator('.df-intel[data-state=first]')).toBeVisible()
  await skip(game, 75)
  await page.keyboard.press('r')
  const report = game.locator('.df-sheet[data-kind=intel]')
  await expect(report.locator('.df-force button').first()).toBeVisible()
  await expect(report.locator('.df-force button').first()).toContainText('%')
  // Whatever is advised can be done from here, and does what it says.
  await rich(game)
  const answer = report.locator('.df-answer').first()
  if (await answer.count()) {
    const state = () => inside(game, n => ({ camps: n.battle.structs.filter(s => s.side === 0 && s.def).map(s => s.def!.id + s.crew).join(), retools: n.battle.sides[0].stats.retools })), before = await state()
    // What it costs and how long it takes stands there before anybody presses, and the camp in question can be looked at.
    await expect(answer).toContainText(/不花晶矿，换装 \d+ 秒|\d+$/)
    const find = answer.locator('.df-find')
    if (await find.count()) { const at = () => inside(game, n => n.view.project(n.battle.sides[0].core.x, n.battle.sides[0].core.y).map(Math.round).join()), was = await at(); await find.click(); await expect.poll(at).not.toBe(was); expect(await state()).toEqual(before) }
    await answer.getByRole('button').last().click()
    await expect.poll(async () => JSON.stringify(await state())).not.toBe(JSON.stringify(before))
  } else await expect(report.locator('.df-fine')).toBeVisible()
  await report.getByRole('button', { name: '克制表' }).click()
  await expect(page.locator('.df-guide .df-wheel button')).toHaveCount(15)
  expect(errors).toEqual([])
})

test('the aide can lead a whole battle, and the result says why it ended', async ({ page }) => {
  const { game, errors } = await own(page, { free: { race: 'swarm', foe: 'human', map: 'shards', band: 'cadet' }, duties: { base: true, sites: true, tactics: true, crews: true } }, '&lang=en')
  for (let k = 0; k < 16 && await inside(game, n => n.battle.winner) === null; k++) await skip(game, 45)
  const card = game.locator('.df-after [role=status]')
  await expect(card).toBeVisible({ timeout: 30_000 })
  await expect(card.locator('.df-reasons li').first()).not.toBeEmpty()
  await expect(card.locator('.df-honours li').first()).toBeVisible()
  await card.getByRole('button', { name: 'Fight again' }).click()
  await expect(game.locator('.df-after')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('a flight shows the field alone, and everything is back afterwards', async ({ page }) => {
  const { game, errors } = await own(page, {}), layers = ['.df-dock', '.df-top', '.df-floats'].map(name => game.locator(name))
  await page.keyboard.press('o')
  await expect(game).toHaveAttribute('data-flying', 'true')
  for (const layer of layers) await expect(layer).toBeHidden()
  await page.keyboard.press('Escape')
  for (const layer of layers) await expect(layer).toBeVisible()
  expect(errors).toEqual([])
})

test('a gate that has been held until it glows counts as a victory', async ({ page }) => {
  const { game } = await open(page, '?level=9')
  await expect(game.locator('.df-facts')).toContainText('守到星门亮起')
  await game.getByRole('button', { name: '开战' }).click()
  await expect(game.locator('.df-gate')).toBeVisible()
  await inside(game, n => { n.battle.time = n.battle.config.hold! - 3 }); await skip(game, 5)
  // The gate is seen to light up first; without a graphics card that takes a while.
  await expect(game.getByRole('status', { name: '胜利' })).toContainText('星门亮了', { timeout: 60_000 })
  await game.getByRole('button', { name: '下一关' }).click()
  await expect(game.locator('.df-go')).toBeEnabled({ timeout: 60_000 })
  expect(await page.evaluate(name => Object.keys(JSON.parse(localStorage.getItem(name)!).levels), key)).toEqual(['9'])
})

test('all tasks hang on the star map, in both languages', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const errors = await visit(page, '#map')
  const map = page.getByTestId('interstellar-map')
  await expect(map.locator('.fl-star')).toHaveCount(80)
  await expect(map.locator('.fl-star[data-kind=side]')).toHaveCount(10); await expect(map.locator('.fl-star[data-kind=trial]')).toHaveCount(10); await expect(map.locator('.fl-star[data-kind=finale]')).toHaveCount(5)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  // The plain list has the same tasks, and one press begins the one that is suggested.
  await map.getByRole('button', { name: '列表' }).click()
  await expect(map.locator('button[data-grade]')).toHaveCount(80)
  await map.locator('button[data-grade][data-next]').click()
  await map.locator('.df-go').click()
  await expect(page.getByTestId('interstellar').locator('.df-go')).toBeEnabled({ timeout: 90_000 })
  expect(errors).toEqual([])
})

for (const [width, height] of [[390, 844], [844, 390], [1024, 768], [1920, 1080]] as const) {
  test(`the first screen of the game has everything that matters at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const errors = await visit(page, '', won(9), {}, '?lang=en'), front = page.getByTestId('interstellar-hall')
    for (const what of ['.fl-logo', '.fl-gate', '.fl-main', '.fl-ways button >> nth=3', '.fl-tools button >> nth=-1']) await expect(front.locator(what), what).toBeInViewport({ ratio: .99 })
    await expect(front.locator('.fl-main')).toContainText('On with the campaign')
    expect(await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight])).toEqual([0, 0])
    // The menu steps aside for the picture, and Escape brings it back.
    await front.locator('.fl-tools button').first().click()
    await expect(front.locator('.fl-main')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(front.locator('.fl-main')).toBeVisible()
    expect(errors).toEqual([])
  })
}

test('a battle goes on after the page has been loaded anew, and the old address still finds it', async ({ page }) => {
  const { game, errors } = await open(page, '?level=8')
  await game.getByRole('button', { name: '开战' }).click()
  await rich(game); await inside(game, n => { for (const id of ['barracks', 'armory']) n.battle.build(0, id) }); await skip(game, 34)
  // It is put away by itself every half a minute.
  const kept = () => page.evaluate(() => new Promise<number>(done => {
    const ask = indexedDB.open('interstellar-defense')
    ask.onerror = () => done(-1)
    ask.onsuccess = () => { const count = ask.result.transaction('battles').objectStore('battles').count(); count.onsuccess = () => { ask.result.close(); done(count.result) } }
  }))
  await expect.poll(kept).toBe(1)
  // What has been played since then is not lost either: it is written before the page goes.
  await skip(game, 9); await page.keyboard.press('Space'); await expect(game.locator('.df-paused')).toBeVisible()
  const before = await inside(game, n => n.battle.time)
  await page.reload()
  await expect(game.locator('.df-paused')).toBeVisible({ timeout: 90_000 })
  const time = await inside(game, n => n.battle.time)
  expect(time).toBeGreaterThan(40); expect(time).toBe(before)
  expect(await camps(game)).toBe(2)
  // It waits until somebody says so.
  for (let k = 0; k < 4; k++) await drawn(game)
  expect(await inside(game, n => n.battle.time)).toBe(time)
  await page.keyboard.press('Space')
  await expect.poll(() => inside(game, n => n.battle.time)).toBeGreaterThan(time)
  expect(errors).toEqual([])
})

/** Changes whatever lies in a slot, as time or another version of the game would. */
const tamper = (page: Page, slot: string, how: 'foreign' | 'torn') => page.evaluate(([slot, how]) => new Promise<void>((done, fail) => {
  const ask = indexedDB.open('interstellar-defense')
  ask.onerror = () => fail(ask.error)
  ask.onsuccess = () => {
    const deal = ask.result.transaction('battles', 'readwrite'), shelf = deal.objectStore('battles'), got = shelf.get(slot)
    got.onsuccess = () => { const save = got.result as { seal: string; shot: { print: string } }; if (how === 'foreign') save.shot.print = 'other'; else save.seal = 'x'; shelf.put(save, slot) }
    deal.oncomplete = () => { ask.result.close(); done() }; deal.onerror = () => fail(deal.error)
  }
}), [slot, how] as const)

test('nobody loses a stored battle without having been told, and one that cannot go on says why', async ({ page }) => {
  const { game, errors } = await open(page, '?level=8'), names = '日轮压顶', menu = game.locator('dialog.df-menu')
  const rest = async () => { await page.keyboard.press('Space'); if (!await menu.count()) await game.locator('.df-paused button').last().click(); await expect(menu).toBeVisible() }
  await game.getByRole('button', { name: '开战' }).click()
  await rich(game); await inside(game, n => { n.battle.build(0, 'barracks') }); await skip(game, 12)
  await rest(); await menu.getByRole('tab', { name: '存档' }).click(); await menu.locator('.df-slots button').first().click(); await expect(menu).toContainText('存进手动档 1 了')
  await menu.getByRole('button', { name: '保存并返回' }).click(); await expect(page).toHaveURL(/#map/)
  // A free battle would take its place, and so would another task.
  await page.goto(page0 + '#free'); await page.reload()
  await expect(page.locator('.df-warned')).toContainText(names)
  await page.goto(page0 + '#map/13'); await page.reload(); await page.getByTestId('interstellar-map').locator('.df-go').click()
  await expect(game.locator('.df-card-big .df-warned')).toContainText(names, { timeout: 60_000 }); await expect(game.locator('.df-go')).toBeEnabled({ timeout: 90_000 })
  await game.locator('.df-go').click(); await rich(game); await inside(game, n => { n.battle.build(0, 'barracks') }); await skip(game, 5)
  await rest(); await menu.getByRole('button', { name: '保存并返回' }).click(); await expect(page).toHaveURL(/#map/)
  // Going on from a slot of one's own takes the place of the battle that was put away by itself: that asks once more.
  await page.goto(page0 + '#saves'); await page.reload()
  const card = page.locator('.fl-save', { hasText: names })
  await card.getByRole('button', { name: '接着打' }).click()
  await expect(card).toContainText('会被这一局顶替')
  await card.getByRole('button', { name: '确定接着打' }).click()
  await expect(game.locator('.df-paused')).toBeVisible({ timeout: 90_000 }); expect(await inside(game, n => n.session.plan.task)).toBe(8)
  // Another version of the game, or damage: the title page offers something else, and the page of the battle says what is wrong.
  await tamper(page, 'auto', 'foreign'); await tamper(page, 'manual-1', 'torn')
  await page.goto(page0 + '?again#battle')
  await expect(page.getByTestId('interstellar-saves')).toContainText('另一个版本存下的')
  await card.getByRole('button', { name: '接着打' }).click(); await expect(card).toContainText('数据坏了')
  await page.goto(page0 + '?once-more'); await expect(page.getByTestId('interstellar-hall').locator('.fl-main')).not.toContainText('继续战斗')
  expect(errors.filter(text => !/another|foreign|damaged|broken/i.test(text))).toEqual([])
  // Something nobody has thought of: a word about it and a way back, never an empty page.
  await page.evaluate(() => sessionStorage.setItem('torn', '1'))
  await page.addInitScript(() => { if (sessionStorage.getItem('torn')) Date.prototype.toLocaleString = () => { throw Error('torn on purpose') } })
  await page.goto(page0 + '?torn#saves')
  const torn = page.getByTestId('interstellar-torn')
  await expect(torn).toContainText('进度都还在')
  await torn.getByRole('button', { name: '回到首页' }).click(); await expect(page.getByTestId('interstellar-hall').locator('.fl-main')).toBeEnabled()
})

test('a battle one has only watched does not lead over a stored one without a word, and another one is another one', async ({ page }) => {
  const { game, errors } = await open(page, '?level=8'), names = '日轮压顶'
  await game.getByRole('button', { name: '开战' }).click(); await skip(game, 2)
  await page.keyboard.press('Space'); await game.locator('.df-paused button').last().click(); await page.locator('dialog.df-menu').getByRole('button', { name: '保存并返回' }).click()
  // The address asked for a battle once. Whoever loads the page anew on the star map stays there.
  await expect(page).toHaveURL(/#map/); await expect(page).not.toHaveURL(/level=/); await page.reload(); await expect(page.getByTestId('interstellar-map')).toBeVisible()
  await page.goto(page0 + '#free'); await page.reload()
  await page.getByRole('button', { name: '让 AI 打，我看着' }).click(); await page.locator('.fl-more').click()
  await page.getByLabel('固定种子').fill('4242'); await page.locator('.fl-foot .df-go').click()
  const watch = page.getByTestId('interstellar-watch'), end = page.locator('.fl-watch-end'), seedOf = () => watch.evaluate(n => (n as unknown as { session: { plan: { battleSeed: number } } }).session.plan.battleSeed)
  const finish = async () => { await expect.poll(() => watch.evaluate(n => 'battle' in n && (n as unknown as Peek).battle.winner === null), { timeout: 90_000 }).toBe(true); await watch.evaluate(n => { (n as unknown as Peek).battle.winner = 0 }); await expect(end).toBeVisible() }
  await finish(); const seed = await seedOf()
  await end.getByRole('button', { name: '换个种子再看' }).click(); await expect(end).toHaveCount(0); await finish(); expect(await seedOf()).not.toBe(seed)
  await end.getByRole('button', { name: '同样的开局，我来打' }).click()
  await expect(end.locator('.df-warned')).toContainText(names); await expect(page).toHaveURL(/#watch/)
  await end.getByRole('button', { name: '确定，我来打' }).click(); await expect(page).toHaveURL(/#battle/)
  expect(errors).toEqual([])
})

test('battles in a row are one page, and a practice is left at the first press', async ({ page }) => {
  const errors = await visit(page, '#map/60', { ...won(55), duties: { base: true, sites: true, tactics: true, crews: true } }), game = page.getByTestId('interstellar')
  await page.getByTestId('interstellar-map').locator('.df-go').click(); await expect(game.locator('.df-go')).toBeEnabled({ timeout: 90_000 }); await game.locator('.df-go').click()
  const pages = await page.evaluate(() => history.length)
  for (let k = 0; k < 40 && await inside(game, n => n.battle.winner) === null; k++) await skip(game, 15)
  await game.getByRole('button', { name: '看回放' }).click()
  await page.locator('.rp-take').click({ timeout: 60_000 })
  await expect(game.locator('.df-paused')).toBeVisible({ timeout: 90_000 })
  // What the replay has put on top was taken off again, and the practice stands where the battle stood.
  expect(await page.evaluate(() => history.length)).toBeLessThanOrEqual(pages + 1)
  // A practice is not kept, so leaving it asks once more.
  await game.locator('.df-paused button').last().click(); await page.locator('dialog.df-menu').getByRole('button', { name: '离开' }).click(); await page.locator('dialog.df-menu [data-sure]').click()
  await expect(page.getByTestId('interstellar-map')).toBeVisible(); await expect(page).toHaveURL(/#map\/60/)
  expect(errors).toEqual([])
})

test('the back button ends a scene and leaves the page as it was', async ({ page }) => {
  const errors = await visit(page, '#map/6', won(5), { options: { v: 1, still: true, scenes: true } }), map = page.getByTestId('interstellar-map'), scene = page.getByTestId('theatre')
  await map.locator('.df-go').click()
  await expect(scene).toBeVisible({ timeout: 60_000 }); await page.goBack()
  await expect(scene).toHaveCount(0); await expect(map).toBeVisible(); await expect(page).toHaveURL(/#map\/6/)
  // Through its own door it leads on to the battle, once.
  await map.locator('.df-go').click(); await expect(scene).toBeVisible({ timeout: 60_000 })
  for (let k = 0; k < 4 && await scene.count(); k++) { await page.getByRole('button', { name: '跳过' }).first().click(); await page.waitForTimeout(700) }
  await expect(page.getByTestId('interstellar').locator('.df-go')).toBeEnabled({ timeout: 90_000 }); await expect(page).toHaveURL(/#battle/)
  await page.goBack(); await expect(map).toBeVisible()
  expect(errors).toEqual([])
})

test('a tactic that is drawn back to its button is kept, and less motion counts in a battle as well', async ({ page }) => {
  const { game, errors } = await open(page, '?level=20')
  await game.locator('.df-go').click()
  type Tactics = { battle: { sides: { tactics: { charge: number; def: { area?: number } }[] }[] }; view: { calm: boolean } }
  expect(await game.evaluate(n => (n as unknown as Tactics).view.calm)).toBe(true)
  const ready = () => game.evaluate(n => { for (const o of (n as unknown as Tactics).battle.sides[0].tactics) o.charge = 1 }), full = () => game.evaluate(n => (n as unknown as Tactics).battle.sides[0].tactics.filter(o => o.charge >= 1).length)
  const k = await game.evaluate(n => (n as unknown as Tactics).battle.sides[0].tactics.findIndex(o => o.def.area)); await page.keyboard.press('Space'); await ready(); await drawn(game)
  const button = game.locator('.df-tactic').nth(k), box = (await button.boundingBox())!, [x, y] = [box.x + box.width / 2, box.y + box.height / 2], all = await full()
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y - 260, { steps: 6 }); await expect(game).toHaveAttribute('data-aiming', 'true')
  await page.mouse.move(x, y, { steps: 6 }); await page.mouse.up(); await drawn(game)
  expect(await full()).toBe(all); await expect(game).not.toHaveAttribute('data-aiming', 'true')
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x, y - 260, { steps: 6 }); await page.mouse.up(); await drawn(game)
  expect(await full()).toBe(all - 1)
  expect(errors).toEqual([])
})

/** What the keys, the wheel and two fingers change in a battle. */
interface Hands extends HTMLElement {
  session: { give: (order: object) => string | null }
  battle: { sides: { tactics: { charge: number }[]; race: { builds: { id: string }[] } }[] }
  view: { zoomed: number; look: (view: 'free') => void; pilot: { view: string; loose: { yaw: number } | null }; unproject: (x: number, y: number) => [number, number] }
}
const handsOf = <T>(game: Locator, look: (n: Hands) => T) => game.evaluate(look as (n: HTMLElement) => T)

test('every key of the manual does what it says', async ({ page }) => {
  const { game, errors } = await open(page, '?level=20'), press = async (key: string) => { await page.keyboard.press(key); await drawn(game) }
  await game.locator('.df-go').click()
  // The opening flight has its own view of the field.
  await expect.poll(() => handsOf(game, n => n.view.zoomed), { timeout: 60_000 }).toBeGreaterThan(0)
  // Two camps, or the battle is lost while the keys are tried: time would stand still without them.
  await handsOf(game, n => { for (const { id } of n.battle.sides[0].race.builds.slice(0, 2)) n.session.give({ k: 'build', id }) })
  await skip(game, 40); await page.waitForTimeout(3800)
  const speed = game.getByRole('button', { name: /^战斗速度/ })
  for (const now of ['2×', '3×', '1×']) { await press('f'); await expect(speed).toHaveText(now) }
  const all = game.locator('.df-steward button').first()
  await press('g'); await expect(all).toHaveAttribute('aria-pressed', 'true'); expect(await game.locator('.df-steward button[aria-pressed=true]').count()).toBe(5)
  // Pressed again, everything is one's own once more.
  await press('g'); await expect(game.locator('.df-steward button[aria-pressed=true]')).toHaveCount(0)
  await press('c'); await expect(game.locator('.df-guide')).toBeVisible(); await press('Escape'); await expect(game.locator('.df-guide')).toHaveCount(0)
  // The digits throw their tactics at the thickest crowd; whatever is thrown has to load again.
  await press('Space'); await expect(game.locator('.df-resume')).toBeVisible()
  const many = await handsOf(game, n => n.battle.sides[0].tactics.length); expect(many).toBeGreaterThan(1)
  for (let k = 0; k < many; k++) {
    await handsOf(game, n => { for (const o of n.battle.sides[0].tactics) o.charge = 1 }); await press(String(k + 1))
    expect(await handsOf(game, n => n.battle.sides[0].tactics.findIndex(o => o.charge < 1)), `tactic ${k + 1}`).toBe(k)
  }
  // Nearer, further, and along the field.
  const before = await handsOf(game, n => n.view.zoomed); await press('+'); await press('+')
  const near = await handsOf(game, n => n.view.zoomed); expect(near).toBeGreaterThan(before)
  const middle = () => handsOf(game, n => n.view.unproject(n.clientWidth / 2, n.clientHeight / 2)), at = await middle(); await press('ArrowRight'); expect(await middle()).not.toEqual(at)
  await press('-'); expect(await handsOf(game, n => n.view.zoomed)).toBeLessThan(near)
  // One view after the other, and Q and E turn the free one.
  const seen = [] as string[]
  for (let k = 0; k < 4; k++) { await press('v'); seen.push(await handsOf(game, n => n.view.pilot.view)) }
  expect(seen).toEqual(['front', 'follow', 'free', 'chief'])
  await press('v'); await press('v'); await press('v')
  const yaw = () => handsOf(game, n => n.view.pilot.loose!.yaw), was = await yaw(); await press('e'); const turned = await yaw(); expect(turned).toBeGreaterThan(was); await press('q'); expect(await yaw()).toBeLessThan(turned)
  // So does the right button.
  const held = await yaw(); await page.mouse.move(600, 380); await page.mouse.down({ button: 'right' }); await page.mouse.move(760, 380, { steps: 5 }); await page.mouse.up({ button: 'right' }); expect(await yaw()).not.toBeCloseTo(held, 2)
  expect(errors).toEqual([])
})

test('the wheel and two fingers bring the field nearer', async ({ browser }) => {
  for (const touch of [false, true]) {
    const context = await browser.newContext({ viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: touch, isMobile: touch }), page = await context.newPage()
    const { game, errors } = await open(page, '?level=20'), zoom = () => handsOf(game, n => n.view.zoomed)
    await game.locator('.df-go').click(); await skip(game, 30); await page.waitForTimeout(3800)
    const [x, y] = touch ? [195, 420] : [640, 380], before = await zoom(), had = await camps(game)
    if (touch) {
      const cdp = await context.newCDPSession(page), fingers = (type: 'touchStart' | 'touchMove' | 'touchEnd', apart: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: apart ? [{ x: x - apart, y, id: 0 }, { x: x + apart, y, id: 1 }] : [] })
      await fingers('touchStart', 40); for (let apart = 50; apart <= 130; apart += 10) await fingers('touchMove', apart); await fingers('touchEnd', 0)
      await expect.poll(zoom).toBeGreaterThan(before * 1.3); const near = await zoom()
      await fingers('touchStart', 130); for (let apart = 120; apart >= 50; apart -= 10) await fingers('touchMove', apart); await fingers('touchEnd', 0)
      await expect.poll(zoom).toBeLessThan(near)
      // In a view that can be turned two fingers turn it.
      await handsOf(game, n => n.view.look('free')); await page.waitForTimeout(1500)
      const yaw = () => handsOf(game, n => n.view.pilot.loose!.yaw), was = await yaw(), turned = (type: 'touchStart' | 'touchMove', angle: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [0, 1].map(id => ({ x: x + 90 * Math.cos(angle + id * Math.PI), y: y + 90 * Math.sin(angle + id * Math.PI), id })) })
      await turned('touchStart', 0); for (let k = 1; k <= 8; k++) await turned('touchMove', k * .1); await fingers('touchEnd', 0)
      await expect.poll(async () => Math.abs(await yaw() - was)).toBeGreaterThan(.4)
    } else {
      await page.mouse.move(x, y); await page.mouse.wheel(0, -400); await expect.poll(zoom).toBeGreaterThan(before * 1.3); const near = await zoom()
      await page.mouse.wheel(0, 400); await expect.poll(zoom).toBeLessThan(near)
    }
    // Neither has given an order: nothing is chosen, nothing is built.
    expect(await camps(game)).toBe(had); await expect(game.locator('.df-sheet')).toHaveCount(0)
    expect(errors).toEqual([]); await context.close()
  }
})

test('whoever came from the hall finds the way back to the full games, and nobody else is sent there', async ({ page }) => {
  await visit(page, ''); await expect(page.getByTestId('interstellar-hall')).toBeVisible(); await expect(page.locator('.fl-hall')).toHaveCount(0)
  const errors = await visit(page, '', {}, {}, '?lang=en&from=minigames'), back = page.locator('.fl-hall')
  await expect(back).toHaveText('All mini games'); await back.click()
  await expect(page).toHaveURL(/index\.html#minigames\/full$/); await expect(page.locator(`a[href*="games/interstellar-defense/"]`).first()).toBeVisible({ timeout: 60_000 })
  expect(errors).toEqual([])
})

test('leaving the front page gives its picture back', async ({ page }) => {
  await page.addInitScript(() => {
    const all: WebGL2RenderingContext[] = [], real = HTMLCanvasElement.prototype.getContext
    Object.assign(window, { lights: () => ({ made: all.length, burning: all.filter(gl => !gl.isContextLost()).length }) })
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...of: unknown[]) { const got = (real as (...of: unknown[]) => unknown).apply(this, of); if (of[0] === 'webgl2' && got && !all.includes(got as WebGL2RenderingContext)) all.push(got as WebGL2RenderingContext); return got } as typeof real
  })
  const errors = await visit(page, '', won(5), { options: { v: 1, still: false, scenes: false } }), lights = () => page.evaluate(() => (window as unknown as { lights: () => { made: number; burning: number } }).lights())
  await expect(page.locator('.fl-scene canvas')).toBeVisible({ timeout: 90_000 }); await expect.poll(async () => (await lights()).burning, { timeout: 60_000 }).toBeGreaterThan(0)
  await page.evaluate(() => { location.hash = '#archive/honours' })
  await expect(page.getByTestId('interstellar-hall')).toHaveCount(0); await expect(page.locator('.fl-scene canvas')).toHaveCount(0)
  await expect.poll(async () => (await lights()).burning).toBe(0)
  expect(errors).toEqual([])
})

test('damaged settings and a battle inside the hall over a stored one', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:locale', 'zh'))
  const errors = await visit(page, '#endless', { speed: 'fast', quality: 9, free: { race: 'dragon', foe: 3, map: 'nowhere', band: null, layout: 'x', sky: 'x' }, levels: { 1: { stars: 9 }, 2: null }, best: [] })
  await expect(page.getByTestId('interstellar-endless')).toBeVisible()
  await page.goto(page0 + '#free'); await page.reload(); await page.getByTestId('interstellar-free').locator('.fl-foot .df-go').click()
  const game = page.getByTestId('interstellar')
  await expect.poll(() => game.evaluate(n => 'skip' in n).catch(() => false), { timeout: 90_000 }).toBe(true)
  await rich(game); await inside(game, n => { n.battle.build(0, 'barracks') }); await skip(game, 5); await page.reload()
  await expect(game.locator('.df-paused')).toBeVisible({ timeout: 90_000 })
  // The hall has no page for stored battles, so it says beforehand what will happen, and where to go.
  await page.goto('/#minigames/interstellar-defense/8')
  await expect(page.frameLocator('iframe.df-embed').locator('.df-card-big .df-warned')).toContainText('先到完整版里接着打', { timeout: 90_000 })
  expect(errors).toEqual([])
})

test('a watch at the gate offers one of three things in a rest, and handing over writes it down', async ({ page }) => {
  const errors = await visit(page, '#endless', { free: { race: 'human', foe: 'swarm', map: 'causeway', band: 'cadet' }, duties: { base: true, sites: true, tactics: true, crews: true } })
  await expect(page.locator('.fl-rota')).toHaveCount(0)
  await page.locator('.fl-foot .df-go').click()
  const game = page.getByTestId('interstellar')
  await expect(game.locator('.df-wave')).toBeVisible({ timeout: 90_000 })
  const offers = game.locator('.df-rest > div > button')
  for (let k = 0; k < 40 && !await offers.count(); k++) { await skip(game, 6); await drawn(game) }
  await expect(offers).toHaveCount(3)
  const held = await inside(game, n => n.session.mission!.held)
  expect(held).toBeGreaterThan(0)
  await offers.nth(1).click()
  await expect(offers).toHaveCount(0)
  await page.keyboard.press('Space'); await page.keyboard.press('Escape')
  const menu = page.locator('dialog.df-menu')
  if (!await menu.count()) await game.locator('.df-paused button').last().click()
  const over = menu.getByRole('button', { name: '交班' })
  await over.click(); await menu.locator('[data-sure]').click()
  const card = game.locator('.df-after [role=status]')
  await expect(card).toContainText('交班了', { timeout: 60_000 }); await expect(card.locator('.df-held').first()).toContainText(`守住 ${held} 波`)
  expect(await page.evaluate(name => JSON.parse(localStorage.getItem(name + ':records')!).watches['human|cadet'].wave, key)).toBe(held)
  expect(errors).toEqual([])
})

test('a finale that is still locked can be tried, but nothing comes of it', async ({ page }) => {
  const { game, errors } = await open(page, '?embed=1&level=76')
  expect(await inside(game, n => n.session.plan.trial)).toBe(true)
  await expect(game.locator('.df-card-big')).toContainText('试玩')
  await page.evaluate(() => { const seen: unknown[] = []; Object.assign(window, { seen }); addEventListener('message', e => seen.push(e.data)) })
  await game.locator('.df-go').click()
  await rich(game); await inside(game, n => { n.battle.build(0, 'barracks') }); await skip(game, 4)
  await inside(game, n => { n.battle.sides[0].core.hp = 0 }); await skip(game, 8)
  await expect(game.locator('.df-after [role=status]')).toBeVisible({ timeout: 60_000 })
  expect(await page.evaluate(() => (window as unknown as { seen: { type?: string }[] }).seen.filter(o => o?.type === 'won').length)).toBe(0)
  expect(await page.evaluate(name => Object.keys(JSON.parse(localStorage.getItem(name)!).levels ?? {}), key)).toEqual([])
  expect(errors).toEqual([])
})

test('old progress is paid out in the archive, once, and what is put on stays on', async ({ page }) => {
  const errors = await visit(page, '#archive/honours', won(55))
  const page1 = page.getByTestId('interstellar-archive')
  const collect = page1.locator('.fl-honours-do .df-go')
  await expect(collect).toBeVisible()
  await collect.click()
  await expect(collect).toHaveCount(0)
  const claimed = () => page.evaluate(name => JSON.parse(localStorage.getItem(name + ':laurels')!).claimed as string[], key), before = await claimed()
  expect(before.length).toBeGreaterThan(5)
  expect(new Set(before).size).toBe(before.length)
  await page.reload()
  await expect(page1.locator('.fl-honour').first()).toBeVisible()
  await expect(collect).toHaveCount(0)
  expect((await claimed()).length).toBe(before.length)
  expect(errors).toEqual([])
})

test('all progress travels as one text, and comes back whole', async ({ page }) => {
  const errors = await visit(page, '#saves', won(23, 2))
  const saves = page.getByTestId('interstellar-saves')
  const [file] = await Promise.all([page.waitForEvent('download'), saves.getByRole('button', { name: '导出存档文件' }).click()])
  const text = (await Promise.all([file.createReadStream()].map(async stream => { let all = ''; for await (const part of await stream) all += part; return all })))[0]
  expect(text.startsWith('IDL1.')).toBe(true)
  await page.evaluate(name => { for (const one of Object.keys(localStorage)) if (one.startsWith(name)) localStorage.removeItem(one) }, key)
  await page.evaluate(([name, blank]) => localStorage.setItem(name, blank), [key, JSON.stringify(calm)] as const)
  await page.reload()
  // Something that is no save is refused, and nothing is touched.
  await saves.locator('textarea').fill('IDL1.' + 'x'.repeat(60))
  await expect(saves.locator('.fl-word')).toBeVisible(); await expect(saves.locator('.fl-parcel')).toHaveCount(0)
  await saves.locator('textarea').fill(text)
  await expect(saves.locator('.fl-parcel')).toContainText('★ 46')
  await saves.getByRole('button', { name: '合并' }).click()
  await expect.poll(() => page.evaluate(name => Object.keys(JSON.parse(localStorage.getItem(name)!).levels ?? {}).length, key)).toBe(23)
  expect(errors).toEqual([])
})

test('the night rota goes up after the last watch of the story, and its orders hold', async ({ page }) => {
  const errors = await visit(page, '#endless', won(80))
  const sheet = page.locator('.fl-rota')
  await expect(sheet.locator('li')).toHaveCount(5)
  // The first one is the gatekeeper's, without a radar.
  await sheet.locator('li').first().getByRole('button').click()
  const game = page.getByTestId('interstellar')
  await expect(game.locator('.df-wave')).toBeVisible({ timeout: 90_000 })
  await expect(game.locator('.df-intel')).toHaveCount(0)
  expect(await inside(game, n => { n.battle.sides[0].gold = 3000; return n.battle.build(0, 'radar') })).toBe('closed')
  expect(errors).toEqual([])
})

test('every shelf of the archive opens', async ({ page }) => {
  const errors = await visit(page, '#archive/codex', won(30))
  await expect(page.getByTestId('interstellar-codex')).toBeVisible()
  for (const [shelf, mark] of [['honours', '.fl-honour'], ['story', 'button'], ['reports', '[data-testid=interstellar-reports]'], ['lab', 'button']] as const) {
    await page.evaluate(hash => { location.hash = hash }, '#archive/' + shelf)
    await expect(page.locator(`[data-shelf=${shelf}]`)).toBeVisible()
    await expect(page.locator(`[data-shelf=${shelf}] ${mark}`).first()).toBeVisible()
  }
  expect(errors).toEqual([])
})

for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 844], [844, 390], [1024, 768]] as const) {
  test(`everything stays on the screen at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    // The card of a task in English, which has the longest words, and one of the longest lists of what is new.
    const { game } = await open(page, '?level=8&lang=en', won(7))
    await expect(game.locator('.df-go')).toBeInViewport({ ratio: .99 })
    await game.getByRole('button', { name: 'To battle' }).click()
    await rich(game)
    const fits = async (what: string, name: string) => {
      await expect(game.locator(what).first(), name).toBeInViewport({ ratio: .99 })
      const wide = await game.locator(what).first().evaluate(n => n.scrollWidth - n.clientWidth)
      expect(wide, name + ' is cut off').toBeLessThanOrEqual(1)
    }
    for (const what of ['.df-build', '.df-orders', '.df-score', '.df-row']) await fits(what, what)
    // What hangs over the left edge of a row does not count as its width, so every button is looked at.
    expect(await game.locator('.df-orders button, .df-row button').evaluateAll(list => list.map(n => [n.textContent, n.getBoundingClientRect()] as const).filter(([, r]) => r.left < 0 || r.right > innerWidth).map(([text]) => text)), 'buttons beyond the edge').toEqual([])
    await page.keyboard.press('b'); await fits('.df-sheet', 'the build menu')
    // On an upright phone a sheet gets the whole width, or its words stand one below the other.
    if (width < 480) expect((await game.locator('.df-sheet').boundingBox())!.width).toBeGreaterThan(width * .85)
    await page.keyboard.press('Escape')
    await game.locator('.df-intel').click(); await skip(game, 40); await page.keyboard.press('r'); await fits('.df-sheet', 'the radar report')
    await page.keyboard.press('Escape'); await page.keyboard.press('Space')
    await fits('.df-paused', 'the pause bar')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  })
}

test('an address that leads nowhere shows a page all the same', async ({ page }) => {
  const errors = await visit(page, '#map', won(12))
  for (const hash of ['scene/nothing', 'map/nothing', 'map/999', 'map/0', 'archive/nothing', 'archive/codex/nothing', 'archive/codex/met.nobody.human.7', 'archive/codex/%E0%A4%A', 'archive/honours/999', 'archive/story/nothing', 'archive/reports/nothing', 'archive/lab/nobody.nothing', 'nothing/at/all']) {
    await page.evaluate(to => { location.hash = to }, '#' + hash)
    await expect(page.locator('.interstellar button').first(), hash).toBeVisible()
    await page.waitForTimeout(150)
    expect((await page.locator('.interstellar').first().innerText()).trim().length, hash).toBeGreaterThan(20)
  }
  // Loaded anew, straight from such an address.
  for (const hash of ['scene/nothing', 'map/nothing', 'archive/codex/nothing']) { await page.evaluate(to => { location.hash = to }, '#' + hash); await page.reload(); await expect(page.locator('.interstellar button').first(), hash).toBeVisible() }
  expect(errors).toEqual([])
})

for (const [width, height] of [[320, 640], [390, 844], [844, 390], [1024, 768]] as const) {
  test(`no page around the battles is wider than the screen at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    const errors = await visit(page, '#map', won(80), {}, '?lang=en')
    for (const [hash, mark] of [['map', '[data-testid=interstellar-map]'], ['free', '.fl-foot .df-go'], ['endless', '.fl-rota'], ['options', '[data-testid=interstellar-options]'], ['saves', '[data-testid=interstellar-saves]'], ['archive/codex', '[data-testid=interstellar-codex]'], ['archive/honours', '.fl-honour'], ['archive/story', '[data-shelf=story] button'], ['archive/reports', '[data-testid=interstellar-reports]'], ['archive/lab', '[data-shelf=lab] button']] as const) {
      await page.evaluate(to => { location.hash = to }, '#' + hash)
      await expect(page.locator(mark).first(), hash).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth), hash).toBeLessThanOrEqual(width)
    }
    expect(errors).toEqual([])
  })
}

for (const quality of [0, 1, 2, 3]) {
  test(`quality ${quality} draws the battle without a word of complaint`, async ({ page }) => {
    await page.setViewportSize({ width: 640, height: 400 })
    const { game, errors } = await own(page, { quality, free: { race: 'meteor', foe: 'radiant', map: 'anvil', band: 'captain' }, duties: { base: true, sites: true, tactics: true, crews: true } })
    await skip(game, 90)
    await expect.poll(async () => {
      // Many different colours in the middle of the picture: ground, buildings, troops.
      const shot = (await page.screenshot({ clip: { x: 160, y: 120, width: 320, height: 160 } })).toString('base64')
      return page.evaluate(async data => {
        const image = new Image(); image.src = 'data:image/png;base64,' + data; await image.decode()
        const canvas = document.createElement('canvas'); canvas.width = 64; canvas.height = 32
        const pen = canvas.getContext('2d')!; pen.drawImage(image, 0, 0, 64, 32)
        const { data: dots } = pen.getImageData(0, 0, 64, 32), seen = new Set<number>()
        for (let i = 0; i < dots.length; i += 4) seen.add((dots[i] >> 4) * 256 + (dots[i + 1] >> 4) * 16 + (dots[i + 2] >> 4))
        return seen.size
      }, shot)
    }, { timeout: 110_000 }).toBeGreaterThan(60)
    expect(errors).toEqual([])
  })
}

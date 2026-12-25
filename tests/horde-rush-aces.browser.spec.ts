// The command tent in the page: built from the shop once it is learnt, its people called and led by hand, and all of it kept over a reload.
import { expect as strict, test, type Locator, type Page } from '@playwright/test'

// Software rendering on a busy machine takes seconds for a picture.
const expect = strict.configure({ timeout: 60_000 })
test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

const errors: string[] = []
test.beforeEach(({ page }) => {
  test.setTimeout(480_000)
  errors.length = 0
  page.on('pageerror', e => errors.push(e.message))
})
test.afterEach(() => expect(errors).toEqual([]))

const LEVEL = 21
/** Puts away a battle in which the tent has been learnt: gold to spare, a core that outlasts everything, and a single foe on the road. */
const learnt = (page: Page) => page.evaluate(async level => {
  const at = '/src/web/minigames/horde-rush/'
  const { Battle }: typeof import('../src/web/minigames/horde-rush/engine') = await import(at + 'engine.ts')
  const { levelDef }: typeof import('../src/web/minigames/horde-rush/levels') = await import(at + 'levels.ts')
  const { keepBattle, writePrefs }: typeof import('../src/web/minigames/horde-rush/save') = await import(at + 'save.ts')
  const def = levelDef(level), b = new Battle(def)
  b.studies['open-tent'] = 1
  b.gold = 5000
  b.core.hp = b.core.max = 1e6
  b.start()
  while (!b.wave) b.step()
  writePrefs({ speed: 3 })
  keepBattle(String(level), Battle.unpack(def, { ...b.pack(), queue: [{ at: 0, due: b.clock, wave: b.wave, kind: 'runner', count: 1, files: 1, gate: 0, lane: 0 }] }))
}, LEVEL)
const number = async (game: Locator, name: string) => Number(await game.getAttribute('data-' + name))

test('a tent is raised, its people are called, led by hand and use their skills, and a reload changes nothing', async ({ page }) => {
  await page.setViewportSize({ width: 960, height: 640 })
  await page.goto('/#minigames/horde-rush/' + LEVEL)
  const game = page.getByTestId('horde-rush'), field = game.locator('.hr-field'), start = game.locator('.hr-choices .hr-main').first()
  const opened = async () => {
    await expect(game).toHaveAttribute('data-overlay', 'start')
    await expect(start).toHaveText(/^接着打/)
    await start.click()
    await expect(game).toHaveAttribute('data-overlay', 'none')
  }
  const press = async (at: { x: number; y: number }) => {
    const box = (await field.boundingBox())!
    await page.mouse.click(box.x + box.width * at.x, box.y + box.height * at.y)
  }
  await expect(game).toHaveAttribute('data-overlay', 'start')
  await learnt(page)
  await page.reload()
  await opened()

  // One tent, on the first free ground there is.
  await game.locator('[data-tab=camps]').click()
  await game.locator('[data-ware=tent]').click()
  await expect(game).toHaveAttribute('data-tool', 'build')
  let home = { x: 0, y: 0 }
  for (let k = 0; k < 24 && !await number(game, 'buildings'); k++) {
    home = { x: .24 + .52 * (k * .37 % 1), y: .34 + .3 * (k * .61 % 1) }
    await press(home)
    // What a click does shows some pictures later.
    for (let i = 0; i < 6 && !await number(game, 'buildings'); i++) await page.evaluate(() => new Promise(done => setTimeout(() => requestAnimationFrame(done), 150)))
  }
  await expect(game).toHaveAttribute('data-buildings', '1')

  // Each of the four is there to be called once.
  await press(home)
  const panel = game.locator('.hr-panel')
  await expect(panel.locator('[data-hire]')).toHaveCount(4)
  const gold = await number(game, 'gold')
  await panel.locator('[data-hire=tambour]').click()
  await panel.locator('[data-hire=sapper]').click()
  await expect(panel.locator('[data-hire]')).toHaveCount(2)
  await expect.poll(async () => gold - await number(game, 'gold')).toBe(180)
  await page.keyboard.press('Escape')

  // They come out after a while. Until then their portraits count the seconds.
  const chip = (kind: string) => game.locator(`.hr-aces [data-ace=${kind}]`), card = game.locator('.hr-acecard')
  await expect(game.locator('.hr-aces [data-ace]')).toHaveCount(2)
  for (const kind of ['tambour', 'sapper']) await expect(chip(kind)).not.toHaveAttribute('data-away', { timeout: 150_000 })

  // Left to himself the drummer keeps his skill for a battle. Led by hand he drums when told to, and then has to rest.
  await chip('tambour').click()
  await expect(card).toHaveAttribute('data-ace', 'tambour')
  await card.locator('[data-lead=hand]').click()
  await expect(chip('tambour')).toHaveAttribute('data-manual')
  await expect(chip('tambour')).toHaveAttribute('data-ready')
  await page.keyboard.press('k')
  await expect(chip('tambour')).not.toHaveAttribute('data-ready')

  // A pit needs a place on the road: the second tap on the portrait takes the spade in hand, and it stays there until the place is right.
  await chip('sapper').click()
  await card.locator('[data-lead=hand]').click()
  await expect(chip('sapper')).toHaveAttribute('data-ready')
  const pits = await number(game, 'pits')
  await chip('sapper').click()
  await expect(game).toHaveAttribute('data-tool', 'feat')
  for (let k = 0; k < 40 && await game.getAttribute('data-tool'); k++) {
    await press({ x: .5 + (k % 2 ? 1 : -1) * .06 * Math.floor((k % 10 + 1) / 2), y: .3 + .08 * Math.floor(k / 10) })
    for (let i = 0; i < 4 && await game.getAttribute('data-tool'); i++) await page.evaluate(() => new Promise(done => setTimeout(() => requestAnimationFrame(done), 150)))
  }
  await expect(game).not.toHaveAttribute('data-tool')
  await expect(game).toHaveAttribute('data-pits', String(pits + 1), { timeout: 150_000 })

  await page.keyboard.press('Escape')
  await page.keyboard.press('p')
  await expect(game).toHaveAttribute('data-overlay', 'pause')
  await page.reload()
  await opened()
  await expect(game).toHaveAttribute('data-buildings', '1')
  await expect(game.locator('.hr-aces [data-ace]')).toHaveCount(2)
  await expect(chip('tambour')).toHaveAttribute('data-manual')
  await expect(chip('sapper')).toHaveAttribute('data-manual')
})

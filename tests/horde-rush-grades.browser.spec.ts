// The three difficulties in the pages of both editions: chosen before a battle, kept with it, and shown by the stars afterwards.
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

/** The last foe has to walk up to the towers once more, and a slow picture slows it down too. */
const victory = (game: Locator) => expect(game).toHaveAttribute('data-overlay', 'won', { timeout: 150_000 })
const picked = (at: Locator | Page, grade: number) => expect(at.locator(`[data-act=grade-${grade}]`)).toHaveAttribute('aria-pressed', 'true')
/** Plays battles by themselves until the last few foes are left and puts them away, so that the page can take them up and win. */
const nearlyWon = (page: Page, level: number, grades: number[], story = false) => page.evaluate(async ({ level, grades, story }) => {
  const at = '/src/web/minigames/horde-rush/', full = '/games/horde-rush/'
  const { Battle, DT }: typeof import('../src/web/minigames/horde-rush/engine') = await import(at + 'engine.ts')
  const { Autopilot }: typeof import('../src/web/minigames/horde-rush/autopilot') = await import(at + 'autopilot.ts')
  const { levelDef }: typeof import('../src/web/minigames/horde-rush/levels') = await import(at + 'levels.ts')
  const { GRADES }: typeof import('../src/web/minigames/horde-rush/grades') = await import(at + 'grades.ts')
  for (const grade of grades as (0 | 1 | 2)[]) {
    const { storyDef }: typeof import('../games/horde-rush/campaign') = await import(full + 'campaign.ts')
    const def = story ? storyDef(level, grade) : levelDef(level, grade), b = new Battle(def), pilot = new Autopilot(b)
    pilot.lead('all')
    b.start()
    while (b.phase === 'playing' && !(b.wave === def.waves.length && !b.queue.length && b.crowd.count[0] < 4)) { b.core.hp = b.core.max; pilot.step(DT); b.step(); b.fx.length = 0 }
    if (b.phase !== 'playing') throw new Error('It ended too soon')
    // The next arrow finishes each of the rest. Hundreds of soldiers would only slow the picture down.
    b.crowd.alive.forEach((alive, i) => { if (alive && b.crowd.layer[i] % 2 === 0) b.crowd.hp[i] = 1 })
    for (const o of b.buildings.filter(o => o.camp)) b.sell(o.id)
    if (story) {
      const { capture, writeSave }: typeof import('../games/horde-rush/snapshot') = await import(full + 'snapshot.ts')
      await writeSave({
        info: { slot: 'story', level, grade, title: def.title, wave: b.wave, cleared: b.cleared, at: Date.now(), seconds: b.clock, core: b.core.hp, coreMax: b.core.max },
        controls: { camera: { ...b.map.core, dist: 50 }, speed: 3, map: true, folded: false, tutorial: 9 }, tracker: { id: 'nearly-' + grade, autoUsed: false, goldUsed: false }, snapshot: capture(b, pilot),
      })
    } else {
      const { keepBattle, writePrefs }: typeof import('../src/web/minigames/horde-rush/save') = await import(at + 'save.ts')
      writePrefs({ speed: 3 })
      // Here whoever is left starts again at the gate, and a golem would take minutes to get through all the walls. Somebody quick does as well.
      keepBattle(level + GRADES[grade].mark, Battle.unpack(def, { ...b.pack(), queue: [{ at: 0, due: b.clock, wave: b.wave, kind: 'runner', count: 1, files: 1, gate: 0, lane: 0 }] }))
    }
  }
}, { level, grades, story })

test('a classic level is won on two difficulties, and each keeps its own battle and its own stars', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 560 })
  // The first level that is not a lesson. Those are never kept.
  await page.goto('/#minigames/horde-rush/11')
  const game = page.getByTestId('horde-rush'), start = game.locator('.hr-choices .hr-main').first(), shown = () => expect(game).toHaveAttribute('data-overlay', 'start')
  await shown()
  await picked(game, 0)
  const foes = async () => Number(/\d[\d,]*\d{2}/.exec(await game.locator('.hr-brief').innerText())![0].replaceAll(',', '')), usual = await foes()
  await game.locator('[data-act=grade-2]').click()
  await picked(game, 2)
  await expect.poll(foes).toBeGreaterThan(usual)
  await expect(game.locator('.hr-grades p')).toContainText('奇袭')

  // The next visit opens on the same one, unless a battle was left halfway on another.
  await page.reload()
  await shown()
  await picked(game, 2)
  await nearlyWon(page, 11, [2, 0])
  await page.reload()
  await shown()
  await picked(game, 0)
  await expect(start).toHaveText(/^接着打/)
  await game.locator('[data-act=grade-1]').click()
  await expect(start).toHaveText('开战')
  await game.locator('[data-act=grade-0]').click()
  await start.click()
  await victory(game)
  await expect(game.locator('.hr-stars[data-big] [data-look="0"]').first()).toBeVisible()
  await expect(game.locator('.hr-stars[data-big] [data-look="2"]')).toHaveCount(0)

  // The way to the next difficulty leads back to the start of the same level.
  await expect(game.locator('[data-act=harder]')).toHaveText('挑战难档')
  await game.locator('[data-act=harder]').click()
  await shown()
  await picked(game, 1)
  await game.locator('[data-act=grade-2]').click()
  await expect(start).toHaveText(/^接着打/)
  await start.click()
  await victory(game)
  await expect(game.locator('.hr-stars[data-big] [data-look="2"]').first()).toBeVisible()
  await expect(game.locator('[data-act=harder]')).toHaveCount(0)

  await page.locator('.mini-stage-picker summary').click()
  const link = page.locator('.mini-stage-sections a').nth(10)
  await expect(link).toHaveAttribute('data-crest', '2')
  await expect(link).toHaveAccessibleName(/普通 [123] 星，超难 [123] 星/)
  await expect(link.locator('[data-look="2"]').first()).toBeVisible()
})

test('a mission is deployed, saved and won on the difficulty chosen on the map, whose stars show it', async ({ page }) => {
  await page.goto('/games/horde-rush/index.html?lang=zh')
  const game = page.getByTestId('horde-rush'), go = page.locator('.march-orders .gold'), node = page.locator('[data-mission="1"]')
  await page.locator('[data-menu=story]').click()
  await picked(page, 0)
  await page.locator('[data-act=grade-1]').click()
  // There are no raids on the first missions, and nothing is said about any.
  await expect(page.locator('.hr-grades p')).toHaveText('敌军更强。通关得彩色星星。')
  await go.click()
  // The first battle compiles three.js and the model library on a cold dev server.
  await expect(game).toHaveAttribute('data-save', 'saved', { timeout: 180_000 })
  await page.reload()
  await page.locator('[data-menu=saves]').click()
  await expect(page.locator('article[data-slot=story]')).toContainText('难 · 第 0 波')
  await page.locator('.rush-nav button').first().click()
  await page.locator('[data-menu=story]').click()
  await picked(page, 1)
  await expect(go).toHaveText('继续存档')
  await page.locator('[data-act=grade-0]').click()
  await expect(go).toHaveText('出征')

  for (const grade of [1, 2]) {
    await nearlyWon(page, 1, [grade], true)
    await page.reload()
    await page.locator('[data-menu=saves]').click()
    await page.locator('article[data-slot=story] .plain').click()
    await page.locator('[data-act=resume]').click()
    await victory(game)
    await expect(game.locator(`.hr-stars[data-big] [data-look="${grade}"]`).first()).toBeVisible()
    await game.locator('[data-act=finish]').click()
    await expect(page.locator('dialog .won-on')).toHaveText(['', '难', '超难'][grade])
    await page.locator('dialog .gold').click()
    await expect(node.locator(`.hr-stars [data-look="${grade}"]`).first()).toBeVisible()
  }
  // The stars of the campaign count once, whatever the difficulty.
  await expect(page.locator('.map-counter')).toHaveText(/^★ [123] \/ 150/)
  await node.click()
  await expect(page.locator('[data-act=grade-1]')).toHaveAccessibleName(/^难，最好 [123] 星/)
  await expect(page.locator('[data-act=grade-2]')).toHaveAccessibleName(/^超难，最好 [123] 星/)
})

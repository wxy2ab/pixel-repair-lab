// The one file that is handed out, the way a player gets it: alone in an empty folder, opened from the disk by a browser that has never
// seen it, without a network. It is not kept in the repository: `npm run build:interstellar-defense` writes it, and as long as nobody has
// done that there is nothing to check here.
import { expect as quick, test, type Locator, type Page } from '@playwright/test'
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const built = fileURLToPath(new URL('../release/interstellar-defense/index.html', import.meta.url)), key = 'pixel-repair-lab:interstellar-defense'
test.skip(!existsSync(built), 'npm run build:interstellar-defense has not been run')
test.use({ offline: true, launchOptions: { args: process.env.REAL_GPU ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
test.beforeEach(() => { test.setTimeout(240_000) })
const expect = quick.configure({ timeout: 40_000 })

interface Peek extends HTMLElement {
  session: { give: (order: object) => string | null; over: boolean; aide: { duties: Record<string, boolean> }; battle: Peek['battle'] }
  battle: { time: number; winner: number | null; structs: { side: number; def: { crews?: unknown } | null }[]; sides: { race: { builds: { id: string }[] }; gold: number }[] }
  skip: (seconds: number) => void
}
const inside = <T>(game: Locator, look: (n: Peek) => T) => game.evaluate(look as (n: HTMLElement) => T)
const skip = (game: Locator, seconds: number) => game.evaluate((n, s) => (n as Peek).skip(s), seconds)

/** Puts the file into a folder of its own and opens it. Whatever it asks for beyond itself, and whatever goes wrong, is written down. */
async function start(page: Page, address = '', save?: object, parts: Record<string, object> = {}) {
  const folder = test.info().outputPath('alone'), file = resolve(folder, 'index.html'), bad: string[] = []
  if (!existsSync(file)) { mkdirSync(folder, { recursive: true }); copyFileSync(built, file) }
  expect(readdirSync(folder)).toEqual(['index.html'])
  page.on('pageerror', error => bad.push(error.message)); page.on('console', message => { if (message.type() === 'error') bad.push(message.text()) })
  page.on('request', request => { if (!/^(file|data|blob):/.test(request.url())) bad.push('asks for ' + request.url().slice(0, 120)) }); page.on('requestfailed', request => bad.push('did not get ' + request.url().slice(0, 120)))
  // A stored page is only put there once: a second visit finds what the first one has left.
  await page.addInitScript(all => { for (const [name, text] of all) if (!localStorage.getItem(name)) localStorage.setItem(name, text) },
    [...save ? [[key, JSON.stringify(save)]] : [], ...Object.entries(parts).map(([name, part]) => [`${key}:${name}`, JSON.stringify(part)])] as [string, string][])
  await page.goto(pathToFileURL(file).href + address)
  return bad
}
const levels = (page: Page) => page.evaluate(name => JSON.parse(localStorage.getItem(name) ?? '{}').levels as Record<string, { stars: number }> | undefined, key)
const everything = (till: number, stars = 3) => ({ taught: true, levels: Object.fromEntries(Array.from({ length: till }, (_, k) => [k + 1, { stars, seconds: 200 }])) })
/** Every briefing has been heard, and no scene comes by itself. */
const told = { tale: { v: 1, scenes: [], briefs: Array.from({ length: 80 }, (_, k) => String(k + 1)), last: 0 }, options: { v: 1, still: true, scenes: false } }

test('a new player gets from the title page to a first victory, with music, and can look at it again', async ({ page }) => {
  // What the page does with its music is seen by what it has decoded.
  await page.addInitScript(() => { const plain = BaseAudioContext.prototype.decodeAudioData, all = window as unknown as { heard: string[] }; all.heard = []; BaseAudioContext.prototype.decodeAudioData = function (...args: Parameters<typeof plain>) { const done = plain.apply(this, args); done.then(sound => all.heard.push(sound.duration.toFixed(1)), error => all.heard.push('failed: ' + error)); return done } })
  const bad = await start(page), hall = page.getByTestId('interstellar-hall')
  await expect(hall.locator('.fl-logo')).toBeVisible(); await expect(hall.locator('.fl-main')).toContainText('第一座兵营')
  // The battle behind the menu is really going on.
  const scene = hall.locator('.fl-scene'), clock = () => scene.evaluate(n => (n as unknown as { session?: { battle: { time: number } } }).session?.battle.time ?? 0)
  await expect.poll(clock).toBeGreaterThan(0); const early = await clock(); await expect.poll(clock).toBeGreaterThan(early)
  await hall.locator('.fl-main').click()
  const game = page.getByTestId('interstellar')
  await page.getByRole('button', { name: '跳过' }).click(); await expect(game.locator('.df-go')).toBeEnabled({ timeout: 90_000 }); await game.locator('.df-go').click()
  // The first camp is built by hand; then the lesson is led to its end by the aide.
  await page.keyboard.press('b'); await game.locator('.df-sheet .df-offer:not([disabled]), .df-sheet [data-glow]:not([disabled])').first().click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { heard: string[] }).heard.length)).toBeGreaterThan(0)
  expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard.filter(o => o.startsWith('failed')))).toEqual([])
  await inside(game, n => { for (const duty of ['base', 'crews', 'sites', 'tactics']) n.session.aide.duties[duty] = true; if (!n.battle.time) n.session.give({ k: 'build', id: n.battle.sides[0].race.builds[0].id }) })
  for (let k = 0; k < 20 && await inside(game, n => n.battle.winner) === null; k++) await skip(game, 20)
  const card = game.locator('.df-after [role=status]')
  await expect(card).toHaveAccessibleName('胜利', { timeout: 90_000 })
  expect((await levels(page))?.[1].stars).toBeGreaterThan(0)
  await game.getByTestId('interstellar-report').getByRole('button', { name: '看回放' }).click()
  const again = page.getByTestId('interstellar-replay'), time = () => again.evaluate(n => (n as Peek).session?.battle.time ?? 0)
  await expect.poll(time).toBeGreaterThan(0); const then = await time(); await expect.poll(time).toBeGreaterThan(then)
  await page.keyboard.press('Escape'); await expect(again).toHaveCount(0)
  // Whoever comes back finds the next task on the big button.
  await page.reload(); await page.goto(page.url().split('#')[0]); await expect(hall.locator('.fl-main')).toContainText('雷达会说话')
  expect(bad).toEqual([])
})

test('a battle that is lost says why, and nothing is written down for it', async ({ page }) => {
  const bad = await start(page, '?level=6', everything(5), told), game = page.getByTestId('interstellar')
  await expect(game.locator('.df-go')).toBeEnabled({ timeout: 90_000 }); await game.locator('.df-go').click()
  await inside(game, n => n.session.give({ k: 'build', id: n.battle.sides[0].race.builds[0].id }))
  for (let k = 0; k < 40 && await inside(game, n => n.battle.winner) === null; k++) await skip(game, 20)
  const card = game.locator('.df-after [role=status]')
  await expect(card.locator('.df-reasons li').first()).not.toBeEmpty({ timeout: 90_000 }); await expect(card).not.toHaveAccessibleName('胜利')
  expect((await levels(page))?.[6]).toBeUndefined()
  expect(bad).toEqual([])
})

test('another language, a battle put away and the whole progress survive the end of the program', async ({ playwright, channel, launchOptions, viewport }) => {
  // The profile lies on the disk, as every player has it, and the whole browser is closed in between.
  const program = () => playwright.chromium.launchPersistentContext(test.info().outputPath('profile'), { channel, ...launchOptions, viewport, offline: true })
  const first = await program(), page = first.pages()[0]
  const bad = await start(page, '', everything(7), { tale: { ...told.tale, scenes: ['prologue', 'open-human'] } }), hall = page.getByTestId('interstellar-hall'), game = page.getByTestId('interstellar')
  await hall.getByRole('button', { name: 'English' }).click(); await expect(hall.locator('.fl-main')).toContainText('On with the campaign')
  await page.goto(page.url().split('#')[0] + '#map/8'); await page.getByTestId('interstellar-map').getByRole('button', { name: 'To battle' }).click()
  await expect(game.locator('.df-go')).toBeEnabled({ timeout: 90_000 }); await game.locator('.df-go').click()
  await inside(game, n => n.session.give({ k: 'build', id: n.battle.sides[0].race.builds[0].id })); await skip(game, 40)
  await page.keyboard.press('Escape'); await game.locator('.df-menu').getByRole('tab', { name: 'Save' }).click(); await game.locator('.df-slots button').first().click()
  await expect(game.locator('.df-slots')).toContainText('0:4'); const time = await inside(game, n => n.battle.time)
  await game.locator('.df-menu').getByRole('button', { name: 'Save and leave' }).click(); await expect(game).toHaveCount(0)
  // Closed, and opened again.
  const file = page.url().split('#')[0]; await first.close(); const second = await program(), next = second.pages()[0]; next.on('pageerror', error => bad.push(error.message)); await next.goto(file)
  await expect(next.getByTestId('interstellar-hall').locator('.fl-main')).toContainText('Back to the battle'); await next.getByTestId('interstellar-hall').locator('.fl-main').click()
  const back = next.getByTestId('interstellar'); await expect.poll(() => back.evaluate(n => (n as Peek).battle?.time ?? 0)).toBe(time)
  await next.goto(file + '#saves'); const saves = next.getByTestId('interstellar-saves')
  const [parcel] = await Promise.all([next.waitForEvent('download'), saves.getByRole('button', { name: 'Export file' }).click()]); let text = ''; for await (const part of await parcel.createReadStream()) text += part
  expect(text.startsWith('IDL1.')).toBe(true)
  await next.evaluate(name => { for (const one of Object.keys(localStorage)) if (one.startsWith(name)) localStorage.removeItem(one) }, key); await next.reload()
  await saves.locator('textarea').fill(text); await expect(saves.locator('.fl-parcel')).toContainText('★ 21'); await saves.locator('.fl-parcel .df-go').click()
  await expect.poll(async () => Object.keys(await levels(next) ?? {}).length).toBe(7)
  await second.close(); expect(bad).toEqual([])
})

test('the archive shows its soldiers, and every page around the battles opens', async ({ page }) => {
  const bad = await start(page, '#archive/codex/titan', everything(55), told)
  await expect(page.locator('.cx-stage canvas, .cx canvas').first()).toBeVisible({ timeout: 90_000 })
  for (const hash of ['map', 'map/64', 'free', 'endless', 'options', 'saves', 'archive/codex', 'archive/codex/wheel.shield', 'archive/codex/diary.xiaohui', 'archive/honours', 'archive/story', 'archive/reports', 'archive/lab', 'archive/lab/aegis.hawk']) {
    await page.evaluate(to => { location.hash = to }, '#' + hash); await expect(page.locator('main.interstellar'), hash).toBeVisible(); await expect(page.locator('main.interstellar h1, main.interstellar h2').first(), hash).toBeVisible()
  }
  // Whoever is handed this file is handed the licences of what is in it, too, and can read them in the game.
  await page.evaluate(() => { location.hash = '#options' }); const texts = page.locator('.fl-licences'); await texts.locator('summary').click()
  for (const name of ['@babylonjs/core', 'react', 'Apache License', 'MIT License']) await expect(texts.locator('pre')).toContainText(name)
  expect(bad).toEqual([])
})

test('the last scene can be watched to its end, and the title page is another one afterwards', async ({ page }) => {
  const bad = await start(page, '#scene/finale', everything(80), told), stage = page.getByTestId('theatre')
  await expect(stage.locator('.th-canvas[data-on]')).toBeVisible({ timeout: 120_000 }); await expect(stage.locator('.th-words p').first()).toBeVisible()
  const first = await stage.locator('.th-words').textContent()
  for (let k = 0; k < 120 && await stage.count(); k++) { await page.keyboard.press('Enter'); await page.waitForTimeout(60) }
  expect(first).not.toBe(''); await expect(stage).toHaveCount(0)
  await page.evaluate(() => { location.hash = '' }); const hall = page.getByTestId('interstellar-hall')
  await expect(hall).toHaveAttribute('data-finished', 'true'); await expect(hall.locator('.fl-seats')).toBeVisible()
  expect(bad).toEqual([])
})

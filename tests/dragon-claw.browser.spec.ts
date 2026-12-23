import { expect, test, type Locator, type Page } from '@playwright/test'

test.use({ launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })
// A cold dev server can spend most of the default 30 seconds compiling the game.
test.beforeEach(() => { test.setTimeout(150_000) })

async function open(page: Page, n: number | '', locale: 'zh' | 'en' = 'zh') {
  await page.addInitScript(l => localStorage.setItem('pixel-repair-lab:locale', l), locale)
  await page.goto('/#minigames/dragon-claw' + (n ? '/' + n : ''))
  const game = page.getByTestId('dragon-claw')
  await expect(game.getByRole('button', { name: '开战' })).toBeVisible({ timeout: 60_000 })
  return game
}
const crystals = async (game: Locator) => Number(await game.locator('.dc-purse b').first().textContent())
const clock = async (game: Locator) => { const [m, s] = (await game.locator('.dc-tug time').textContent())!.match(/\d+/g)!.map(Number); return m * 60 + s }

test('the first lesson waits for the player, lights up what to press and moves on by itself', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const game = await open(page, 1)
  await expect(game.getByRole('heading', { name: '大军出营' })).toBeVisible()
  await game.getByRole('button', { name: '开战' }).click()
  const coach = game.locator('.dc-coach')
  await expect(coach).toContainText('第 1 步，共 5 步')
  await page.waitForTimeout(1500)
  expect(await clock(game)).toBe(0)
  await expect(game.locator('.dc-site[data-glow]')).toHaveCount(4)
  await game.locator('.dc-site[data-glow]').first().click()
  await game.locator('.dc-card[data-glow]').click()
  // Drawn in software on a busy machine, one press can take several seconds to show.
  await expect(coach).toContainText('风弩营', { timeout: 30_000 })
  await game.locator('.dc-site[data-glow]').first().click()
  await game.locator('.dc-card[data-glow]').click()
  await coach.getByRole('button', { name: '知道了' }).click()
  await expect(coach).toContainText('第 4 步')
  await expect.poll(() => clock(game), { timeout: 30_000 }).toBeGreaterThan(3)
  expect(errors).toEqual([])
})

test('red troops walking left are drawn, not only counted', async ({ page }) => {
  // They use the mirrored picture, which once turned its back to the camera and vanished.
  // The player builds nothing on this grassy map, so the red army marches west across the open field.
  const game = await open(page, 6)
  await game.getByRole('button', { name: '开战' }).click()
  await page.keyboard.press('f'); await page.keyboard.press('f')
  const red = async () => {
    const shot = (await game.locator('canvas').screenshot()).toString('base64')
    return page.evaluate(async data => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + data
      await image.decode()
      const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!
      canvas.width = image.width; canvas.height = image.height; pen.drawImage(image, 0, 0)
      // Only the open country west of the city; nothing red lives there.
      const { data: px } = pen.getImageData(image.width * .3, image.height * .15, image.width * .22, image.height * .65)
      let hits = 0
      for (let i = 0; i < px.length; i += 4) if (px[i] > 150 && px[i] > px[i + 1] * 2.2 && px[i] > px[i + 2] * 2.2) hits++
      return hits
    }, shot)
  }
  const before = await red()
  await expect.poll(red, { timeout: 60_000, intervals: [1500] }).toBeGreaterThan(before + 120)
})

test('orders by keyboard: build, manual repair mode, speed, pause, summon and the guide', async ({ page }) => {
  const game = await open(page, 30)
  await game.getByRole('button', { name: '开战' }).click()
  await expect(game.locator('.dc-site[data-empty]')).toHaveCount(10)
  await game.getByRole('button', { name: '空地 3', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(game.getByRole('region', { name: '在这块地上建造' })).toBeVisible()
  await game.getByRole('tab', { name: '攻击' }).press('Enter')
  await expect(game.getByRole('button', { name: /苍穹神龙殿/ })).toBeDisabled()
  const purse = await crystals(game)
  await game.getByRole('button', { name: /^飞龙巢/ }).press('Enter')
  await expect(game.getByRole('button', { name: /^飞龙巢 1 级/ })).toBeVisible()
  expect(await crystals(game)).toBeLessThan(purse - 150)

  await page.keyboard.press('a')
  await expect(game.getByRole('button', { name: /^自动维修/ })).toHaveAttribute('aria-pressed', 'false')
  await expect(game.locator('.dc-points b')).toHaveText('10')
  await page.keyboard.press('q')
  await expect(game.locator('.dc-points b')).toHaveText('8')
  await expect(game.locator('.dc-aid').first()).toBeDisabled()
  await page.keyboard.press('q')
  await expect(game.locator('.dc-points b')).toHaveText('8')

  await page.keyboard.press('Space')
  const paused = game.getByRole('group', { name: '已暂停' })
  await expect(paused).toBeVisible()
  const time = await clock(game)
  await page.waitForTimeout(1500)
  expect(await clock(game)).toBe(time)
  await page.keyboard.press('Space')
  await expect(paused).toBeHidden()

  await page.keyboard.press('c')
  const guide = page.getByRole('dialog')
  await expect(guide).toContainText('巨像工坊')
  await guide.getByRole('button', { name: '赤城守军' }).click()
  await expect(guide).toContainText('炎帝龙庭')
  await page.keyboard.press('Escape')
  await expect(guide).toBeHidden()
})

test('a paused battle can be started over after a second press', async ({ page }) => {
  const game = await open(page, 6)
  await game.getByRole('button', { name: '开战' }).click()
  await game.getByRole('button', { name: '空地 1', exact: true }).click()
  await game.getByRole('button', { name: /^龙爪兵营/ }).click()
  await expect(game.getByRole('button', { name: /^龙爪兵营 1 级/ })).toBeVisible()
  // The mouse has just pressed a button in the top bar: the space bar still means pause, not that button again.
  await game.getByRole('button', { name: /^战斗速度/ }).click()
  await page.keyboard.press('Space')
  await expect(game.getByRole('button', { name: '战斗速度 2×' })).toBeVisible()
  const paused = game.getByRole('group', { name: '已暂停' })
  await paused.getByRole('button', { name: '重新开始' }).click()
  await expect(game.getByRole('button', { name: /^龙爪兵营 1 级/ })).toBeVisible()
  // The question is withdrawn after 3.5 s. A mouse press waits for two still frames, which can take longer than that in software.
  await paused.getByRole('button', { name: /再点一次/ }).press('Enter')
  // The same level from the top: no buildings, no pause, the clock at the start.
  await expect(paused).toBeHidden({ timeout: 30_000 })
  const again = game.getByRole('button', { name: '开战' })
  if (await again.isVisible()) await again.click()
  await expect(game.locator('.dc-site[data-empty]').first()).toBeVisible()
  await expect(game.getByRole('button', { name: /^龙爪兵营 1 级/ })).toHaveCount(0)
  expect(await clock(game)).toBeLessThan(10)
})

test('eleven taps on the core in the top left corner open the chest', async ({ page }) => {
  const game = await open(page, 30)
  await game.getByRole('button', { name: '开战' }).click()
  await page.keyboard.press('Space')
  const core = game.locator('.dc-army[data-side="0"]'), before = await crystals(game), points = Number(await game.locator('.dc-points b').textContent())
  for (let i = 0; i < 10; i++) await core.click()
  expect(await crystals(game)).toBe(before)
  await core.click()
  await expect.poll(() => crystals(game)).toBe(before + 99999)
  await expect(game.locator('.dc-points b')).toHaveText(String(points + 9999))
  await expect(game.locator('.dc-toasts')).toContainText('龙晶 +99999，战略点 +9999')
})

test('the AI pilot builds for the player, and the core can stop sending help', async ({ page }) => {
  const game = await open(page, 6)
  await game.getByRole('button', { name: '开战' }).click()
  const pilot = game.getByRole('button', { name: /^AI 托管/ })
  await expect(pilot).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('g')
  await expect(pilot).toHaveAttribute('aria-pressed', 'true')
  await expect(game.locator('.dc-deed')).toContainText('AI 托管中')
  await expect(game.locator('.dc-deed')).toContainText('建了', { timeout: 30_000 })
  await expect(game.getByRole('button', { name: / 1 级/ }).first()).toBeVisible()
  await pilot.click()
  await expect(game.locator('.dc-deed')).toBeHidden()
  await game.getByRole('button', { name: /^龙爪核心|^核心/ }).first().click()
  const relief = game.locator('.dc-relief')
  await expect(relief).toHaveAttribute('aria-pressed', 'true')
  await expect(relief).toContainText(/充能 \d{1,2}%，最少需要 3 分钟。兵力占比低于 10% 时，核心从兵营抽调援兵，3 座兵营满员，现有 \d+ 座/)
  await relief.click()
  await expect(relief).toContainText('核心死守')
  await expect(game.locator('.dc-army[data-own]')).toContainText(/核心死守，充能 \d{1,2}%/)
})

test('the core grows to level 6 and raises its own towers from level 4 on', async ({ page }) => {
  const game = await open(page, 6)
  await game.getByRole('button', { name: '开战' }).click()
  const corner = game.locator('.dc-army').first(), core = game.locator('.dc-site-core'), sheet = game.locator('.dc-sheet')
  for (let i = 0; i < 11; i++) await corner.click()
  await core.click()
  const main = sheet.locator('.dc-main')
  for (let level = 1; level < 6; level++) {
    await expect(core).toHaveAttribute('aria-label', `龙爪核心 ${level} 级`)
    await expect(main).toContainText(`升到 ${level + 1} 级`)
    if (level < 3) await expect(main).not.toContainText('龙晶雷塔'); else await expect(main).toContainText(`自动升起 ${[2, 4, 6][level - 3]} 座龙晶雷塔`)
    await main.click()
  }
  await expect(game.locator('.dc-toasts')).toContainText('核心升起了护核塔')
  await expect(sheet).toContainText('已经满级')
})

test('level 5 asks for a direction, and skills and projects queue up instead of greying out', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const game = await open(page, 30)
  await game.getByRole('button', { name: '开战' }).click()
  const corner = game.locator('.dc-army').first(), sheet = game.locator('.dc-sheet'), main = sheet.locator('.dc-main')
  for (let i = 0; i < 11; i++) await corner.click()
  await game.locator('.dc-site-core').click()
  for (let i = 0; i < 4 && (await main.count()) > 0 && await main.isEnabled(); i++) { await main.click(); await page.waitForTimeout(150) }
  await game.getByRole('button', { name: '空地 1', exact: true }).click()
  await game.getByRole('button', { name: /^龙爪兵营/ }).click()
  await game.getByRole('button', { name: /^龙爪兵营 1 级/ }).click()
  for (const level of [2, 3, 4]) { await expect(main).toContainText(`升到 ${level} 级`); await main.click() }
  const ways = sheet.getByRole('group', { name: '升级方向' }).getByRole('button')
  await expect(ways).toHaveCount(3)
  await expect(main).toBeDisabled()
  await expect(main).toContainText('先在下面选一个方向')
  await ways.filter({ hasText: '龙鳞盾阵' }).click()
  await expect(main).toContainText('方向：龙鳞盾阵')
  await main.click()
  await expect(sheet.getByRole('heading')).toContainText('5 级')
  await expect(ways).toHaveCount(0)
  // Three skills of the shield wall; the same one can be ordered twice in a row.
  const skill = (name: string) => sheet.locator('.dc-project').filter({ hasText: name }), line = sheet.getByRole('list', { name: '升级队列' }).getByRole('listitem')
  await expect(sheet.locator('.dc-project')).toHaveCount(3)
  await skill('叠鳞').click(); await skill('倒刺').click(); await skill('叠鳞').click()
  await expect(line).toHaveCount(3)
  await expect(line.nth(1)).toContainText('倒刺')
  await expect(skill('不倒')).toBeEnabled()

  await game.getByRole('button', { name: '空地 2', exact: true }).click()
  await game.getByRole('tab', { name: '辅助' }).click()
  await game.getByRole('button', { name: /^锻爪工坊/ }).click()
  await game.getByRole('button', { name: /^锻爪工坊/ }).click()
  const purse = await crystals(game), cards = sheet.locator('.dc-project')
  await cards.nth(0).click(); await cards.nth(1).click(); await cards.nth(2).click()
  await expect(line).toHaveCount(3)
  expect(await crystals(game)).toBeLessThan(purse - 200)
  // Only what is already in line and cannot be ordered again is shut.
  expect(await cards.evaluateAll(list => list.filter(card => !(card as HTMLButtonElement).disabled).length)).toBeGreaterThan(3)
  expect(errors).toEqual([])
})

test('an army on the brink gets three last resorts, by click and by key', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  // Every army counts as on the brink from the first second.
  await page.route('**/dragon-claw/engine.ts*', async route => {
    const response = await route.fetch(), body = (await response.text()).replace(/after: 180,\s*share: 0?\.2,\s*foes: 10/, 'after: 0, share: 2, foes: 0')
    expect(body).toContain('after: 0, share: 2, foes: 0')
    await route.fulfill({ response, body })
  })
  const game = await open(page, 6)
  await game.getByRole('button', { name: '开战' }).click()
  const brink = game.getByRole('group', { name: '绝境反击' }), army = async () => Number(await game.locator('.dc-army b').first().textContent())
  // It opens as soon as the enemy has soldiers.
  await expect(brink.getByRole('button')).toHaveCount(3, { timeout: 45_000 })
  for (let i = 0; i < 11; i++) await game.locator('.dc-army').first().click()
  // Soldiers come from camps: without one the muster has nobody to call.
  const muster = brink.getByRole('button', { name: /背水征召/ })
  await expect(muster).toBeDisabled()
  await expect(muster).toContainText('缺兵营')
  for (const n of [1, 2, 3]) {
    await game.getByRole('button', { name: `空地 ${n}`, exact: true }).press('Enter')
    await game.getByRole('region', { name: '在这块地上建造' }).getByRole('button', { name: /^龙爪兵营/ }).press('Enter')
  }
  await expect(muster).toBeEnabled()
  await muster.press('Enter')
  // The message only stays for three seconds, so it comes first.
  await expect(game.locator('.dc-toasts')).toContainText('绝境反击：背水征召')
  await expect.poll(army).toBeGreaterThan(70)
  await expect(brink.getByRole('button', { name: /背水征召/ })).toBeDisabled()
  await page.keyboard.press('x')
  await expect(brink.getByRole('button', { name: /万雷天罚/ })).toContainText('已用过')
  await page.keyboard.press('v')
  await expect(brink.getByRole('button', { name: /龙魂附体/ })).toBeDisabled()
  expect(errors).toEqual([])
})

test('the level list groups the 55 battles and shows the stars earned on this device', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:dragon-claw', JSON.stringify({ levels: { 7: { stars: 2, seconds: 181 } } })))
  const game = await open(page, 7)
  await expect(game.locator('.dc-kicker .dc-stars [data-on]')).toHaveCount(2)
  await page.getByText('选关', { exact: true }).click()
  const sections = page.locator('.mini-stage-sections')
  await expect(sections.getByRole('heading')).toHaveText(['教学', '蓝方攻城 · 简单', '蓝方攻城 · 中等', '蓝方攻城 · 困难', '蓝方攻城 · 超难', '红方守城 · 简单', '红方守城 · 中等', '红方守城 · 困难', '红方守城 · 超难'])
  await expect(sections.getByRole('link')).toHaveCount(55)
})

test('a free battle keeps the chosen army, map and weather', async ({ page }) => {
  let game = await open(page, '')
  await game.getByRole('button', { name: '红方守城' }).click()
  await game.getByRole('button', { name: '超难' }).click()
  await game.getByRole('combobox').first().selectOption('isles')
  await game.getByRole('combobox').last().selectOption('starfall')
  await game.getByRole('button', { name: '开战' }).click()
  await expect(game).toHaveAttribute('data-side', '1')
  await game.getByRole('button', { name: '空地 1', exact: true }).click()
  await expect(game.getByRole('button', { name: /^赤卫营/ })).toBeVisible()
  await page.reload()
  game = page.getByTestId('dragon-claw')
  await expect(game.getByRole('button', { name: '红方守城' })).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 })
  await expect(game.getByRole('combobox').first()).toHaveValue('isles')
})

for (const [name, viewport, tall] of [['upright', { width: 390, height: 844 }, 'true'], ['sideways', { width: 844, height: 390 }, 'false']] as const) {
  test.describe('a phone held ' + name, () => {
    test.use({ viewport, hasTouch: true, isMobile: true })
    test('shows the whole field, and the build panel leaves the own sites free', async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }))
      const game = await open(page, 47)
      await page.getByRole('button', { name: '全屏', exact: true }).tap()
      await game.getByRole('button', { name: '开战' }).tap()
      await expect(game).toHaveAttribute('data-tall', tall)
      await game.getByRole('button', { name: '空地 1', exact: true }).tap()
      // The panel slides in, so measure until it rests.
      await expect(async () => {
        const panel = (await game.locator('.dc-sheet').boundingBox())!, box = (await game.boundingBox())!
        expect(panel.x).toBeGreaterThanOrEqual(box.x)
        expect(panel.y + panel.height).toBeLessThanOrEqual(box.y + box.height + 1)
        for (const site of await game.locator('.dc-site').all()) {
          const at = (await site.boundingBox())!, x = at.x + at.width / 2, y = at.y + at.height / 2
          expect(x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height).toBe(true)
          expect(x > panel.x && x < panel.x + panel.width && y > panel.y && y < panel.y + panel.height, 'a site hides behind the panel').toBe(false)
        }
      }).toPass({ timeout: 20_000 })
      await game.getByRole('button', { name: /^赤卫营/ }).tap()
      await expect(game.getByRole('button', { name: /^赤卫营 1 级/ })).toBeVisible()
    })
  })
}

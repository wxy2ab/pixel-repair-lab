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
  await expect(coach).toContainText('风弩营')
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
  await expect(game.locator('.dc-auto')).toHaveAttribute('aria-pressed', 'false')
  await expect(game.locator('.dc-points b')).toHaveText('10')
  await page.keyboard.press('q')
  await expect(game.locator('.dc-points b')).toHaveText('8')
  await expect(game.locator('.dc-aid').first()).toBeDisabled()
  await page.keyboard.press('q')
  await expect(game.locator('.dc-points b')).toHaveText('8')

  await page.keyboard.press('Space')
  const paused = game.getByRole('button', { name: /已暂停/ })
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

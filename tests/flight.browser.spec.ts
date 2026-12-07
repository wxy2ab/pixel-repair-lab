import { expect, test, type Locator, type Page } from '@playwright/test'
import type { HomeCatalog } from '../src/shared/challengeDirectory'
import harbor from '../levels/8501-flight-harbor-first-light.json' with { type: 'json' }
import canyon from '../levels/8502-flight-canyon-salvage.json' with { type: 'json' }
import thunder from '../levels/8511-plane-fight-thunder-dock.json' with { type: 'json' }

// Keep frames inside the game's background-tab pause threshold.
async function flyFor(page: Page, ms: number) {
  while (ms >= 1500) {
    await page.clock.fastForward(1500)
    ms -= 1500
  }
  if (ms > 0) await page.clock.fastForward(ms)
}

async function flyOpeningMission(page: Page, game: Locator, arcade: boolean) {
  const wallet = game.locator('.flight-market-button .flight-wallet')
  const purchases = ['wingman', 'missiles'] as const
  const defenses = game.getByRole('button', { name: arcade ? /全屏炸弹/ : /清弹脉冲/ })
  const clock = game.locator('.flight-stats dt').filter({ hasText: '剩余时间' }).locator('+ dd')
  let bought = 0
  const mission = arcade ? thunder.flight : harbor.flight
  const sectors = new Set<string>()
  for (let beat = 0; beat <= Math.ceil(mission.durationSeconds / 2) && await game.getAttribute('data-phase') === 'playing'; beat++) {
    sectors.add(await game.locator('.flight-leg strong').innerText())
    const coins = Number(await wallet.innerText())
    const item = purchases[bought]
    if (item && coins >= (item === 'wingman' ? 12 : 22)) {
      await page.keyboard.press('b')
      const shop = game.getByRole('dialog', { name: '金币商店', exact: true })
      await expect(shop.locator('[data-flight-item=bomb]')).toHaveCount(arcade ? 1 : 0)
      const time = await clock.innerText()
      await page.clock.fastForward(3000)
      await expect(clock).toHaveText(time)
      const offer = shop.locator(`[data-flight-item="${item}"] button`)
      const price = Number.parseInt(await offer.innerText())
      await offer.click()
      await expect(shop.locator('.flight-wallet')).toHaveText(`${coins - price} 金币`)
      await shop.getByRole('button', { name: '返回战场' }).click()
      await expect(game.locator('.flight-equipped')).toContainText(item === 'wingman' ? '僚机 ×1' : '导弹齐射 ×1')
      bought++
    }
    if (beat % 4 === 3 && await defenses.isEnabled()) await page.keyboard.press('Space')
    const direction = beat % 2 === 0 ? 'ArrowLeft' : 'ArrowRight'
    await page.keyboard.down(direction)
    await flyFor(page, 2000)
    await page.keyboard.up(direction)
  }
  expect(bought).toBe(2)
  await expect(game.getByRole('heading', { name: '任务完成' })).toBeVisible()
  sectors.add(await game.locator('.flight-leg strong').innerText())
  expect(sectors.size).toBeGreaterThanOrEqual(3)
}

for (const mission of [
  { route: 'flight', title: '晨港试飞', touch: false },
  { route: 'plane-fight-arcade', title: '雷港起飞', touch: true },
]) {
  test.describe(mission.route + ' coin shop', () => {
    test.use({ hasTouch: mission.touch, viewport: mission.touch ? { width: 390, height: 844 } : { width: 1280, height: 800 } })
    test('locks coins on the eleventh shop tap and resets only on a new sortie', async ({ page }) => {
      test.setTimeout(90_000)
      const activate = (button: Locator) => mission.touch ? button.tap() : button.click()
      await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
      await page.goto('/#challenge-zone')
      const routes = page.getByRole('region', { name: '闯关路线', exact: true })
      await activate(routes.locator(`[data-challenge-route="${mission.route}"]`))
      await activate(routes.getByRole('button', { name: mission.title, exact: true }))
      const game = page.getByTestId('flight-game')
      await expect(game).toHaveAttribute('data-phase', 'ready', { timeout: 30_000 })
      const shopButton = game.locator('.flight-market-button')
      const hudWallet = shopButton.locator('.flight-wallet')
      const shop = game.getByRole('dialog', { name: '金币商店', exact: true })
      const coins = shop.locator('.flight-wallet')
      const shopTitle = shop.getByRole('button', { name: '金币商店', exact: true })
      const wingman = shop.locator('[data-flight-item="wingman"] button')
      const back = shop.getByRole('button', { name: '返回战场' })

      await game.focus()
      await page.keyboard.press('b')
      await expect(shop).toBeVisible()
      await expect(wingman).toBeDisabled()
      await activate(back)
      await activate(shopButton) // First counted tap.
      for (let tap = 2; tap <= 10; tap++) await activate(shopTitle)
      await expect(coins).toHaveText('0 金币')
      await expect(wingman).toBeDisabled()
      await activate(shopTitle)
      await expect(coins).toHaveText('999999 金币')
      const itemButton = (id: string) => shop.locator(`[data-flight-item="${id}"] button`)
      await expect(itemButton('missilePower')).toBeDisabled()
      await activate(wingman)
      for (const id of ['missiles', 'missiles', 'missilePower', 'missileRate', 'speed', 'magnet', 'cannonRate', 'shieldCapacity']) {
        await activate(itemButton(id))
      }
      await expect(coins).toHaveText('999999 金币')
      await activate(back)
      await expect(hudWallet).toHaveText('999999')
      await expect(game.locator('.flight-equipped')).toContainText('僚机 ×1')
      await expect(game.locator('.flight-equipped')).toContainText('导弹齐射 ×2')

      await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
      await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
      await activate(game.getByRole('button', { name: '起飞', exact: true }))
      await expect(game).toHaveAttribute('data-phase', 'playing')
      await expect(hudWallet).toHaveText('999999')
      await expect(game.locator('.flight-equipped')).toContainText('僚机 ×1')

      // Let this actual sortie resolve, then launch again from its results.
      await flyFor(page, 1000 * (mission.touch ? thunder.flight.durationSeconds : harbor.flight.durationSeconds) + 1000)
      await expect(game).toHaveAttribute('data-phase', 'ended')
      await expect(hudWallet).toHaveText('999999')
      await activate(game.getByRole('button', { name: '再次起飞', exact: true }))
      await expect(game).toHaveAttribute('data-phase', 'playing')
      await expect(hudWallet).toHaveText('0')
      await expect(game.locator('.flight-equipped')).toHaveCount(0)
      await activate(shopButton)
      await expect(coins).toHaveText('0 金币')
      await expect(wingman).toBeDisabled()
    })
  })
}

for (const finale of [
  { route: 'flight', id: 'flight-dawn-armada', minimumStages: 10, time: '9:30–10:00' },
  { route: 'plane-fight-arcade', id: 'plane-fight-meridian-eclipse', minimumStages: 8, time: '9:30–10:00' },
]) {
  test(`${finale.route} lists every sortie with flight times and launches its long finale`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
    await page.goto('/#challenge-zone')
    const routes = page.getByRole('region', { name: '闯关路线', exact: true })
    await routes.locator(`[data-challenge-route="${finale.route}"]`).click({ timeout: 45_000 })
    const response = await page.request.post('/api/levels/home', { data: { details: [], index: true } })
    expect(response.ok()).toBe(true)
    const { challengeIndex } = await response.json() as HomeCatalog
    const published = challengeIndex.filter(entry => entry.type === finale.route)
    expect(published.length).toBeGreaterThanOrEqual(finale.minimumStages)
    await expect(routes.locator('[data-route-step]')).toHaveCount(published.length)
    for (const entry of published) {
      const row = routes.locator(`[data-route-step="${entry.id}"]`)
      const open = row.getByRole('button', { name: entry.title.zh, exact: true })
      await expect(open).toBeVisible()
      await expect(open).toBeEnabled()
      await expect(row).toContainText(/航程 \d+:\d{2}/)
    }
    const last = routes.locator(`[data-route-step="${finale.id}"]`)
    await expect(last).toContainText(`航程 ${finale.time}`)
    await last.locator('.challenge-route-step-open').click()
    const game = page.getByTestId('flight-game')
    await expect(game).toHaveAttribute('data-phase', 'ready', { timeout: 30_000 })
    await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
    await game.getByRole('button', { name: '起飞', exact: true }).click()
    const remainingTime = game.locator('.flight-stats dt').filter({ hasText: '剩余时间' }).locator('+ dd')
    for (let beat = 0; beat < 12; beat++) {
      const steer = beat % 2 ? 'ArrowRight' : 'ArrowLeft'
      await page.keyboard.down(steer)
      await flyFor(page, 2000)
      await page.keyboard.up(steer)
    }
    await expect(game).toHaveAttribute('data-phase', 'playing')
    await expect(remainingTime).toHaveText(/^9:3[67]$/)
    const waves = game.locator('.flight-stats dt').filter({ hasText: '波次' }).locator('+ dd')
    expect(Number.parseInt(await waves.innerText())).toBeGreaterThan(1)
    await page.keyboard.press('b')
    const shop = game.getByRole('dialog', { name: '金币商店', exact: true })
    await expect(shop.locator('[data-flight-item="wingman"]')).toBeVisible()
    await expect(shop.locator('[data-flight-item="bomb"]')).toHaveCount(finale.route === 'flight' ? 0 : 1)
    await shop.getByRole('button', { name: '返回战场' }).click()
    await expect(game).toHaveAttribute('data-phase', 'playing')
  })
}

test('Plane Fight Arcade has its own route, bomb inventory, next stage and score series', async ({ page }) => {
  test.setTimeout(90_000)
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/#challenge-zone')
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await routes.getByRole('button', { name: '雷霆飞机大战', exact: true }).click({ timeout: 45_000 })
  await routes.getByRole('button', { name: '雷港起飞', exact: true }).click()
  const game = page.getByTestId('flight-game')
  await expect(game).toHaveAccessibleName('雷霆飞机大战', { timeout: 30_000 })
  await game.getByRole('button', { name: '全屏飞行' }).click()
  const bomb = game.getByRole('button', { name: /全屏炸弹/ })
  await expect(bomb).toContainText('×2')
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
  await game.getByRole('button', { name: '起飞', exact: true }).click()
  await flyOpeningMission(page, game, true)
  const score = await game.locator('.flight-stats dt').filter({ hasText: '得分' }).locator('+ dd').innerText()
  await page.clock.resume()
  const next = game.getByRole('button', { name: '下一关' })
  await expect(next).toHaveAccessibleDescription('流星货运带')
  await next.click()
  await expect(game).toHaveAttribute('data-phase', 'ready')
  await expect(bomb).toContainText('×2')
  await expect(game.locator('.flight-market-button .flight-wallet')).toHaveText('0')
  await expect(game.locator('.flight-equipped')).toHaveCount(0)
  await game.getByRole('button', { name: '退出全屏' }).click()
  await page.goto('/#challenge-records/plane-fight-thunder-dock')
  await page.reload()
  const record = page.getByRole('table', { name: '通关成绩' }).locator('[data-score-attempt]')
  await expect(record.locator('[data-score-metric="score"]')).toHaveText(score)
  await expect(record).toHaveAttribute('data-personal-best', 'true')
  await page.getByRole('button', { name: '重玩这关' }).click()
  await expect(game).toHaveAccessibleName('雷霆飞机大战', { timeout: 30_000 })
  await expect(bomb).toContainText('×2')
})

test('a keyboard flight from the arena saves its actual score and can take off again', async ({ page }) => {
  test.setTimeout(90_000)
  const levelId = 'flight-harbor-first-light'
  await page.goto('/#challenge-zone')
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await routes.locator('[data-challenge-route="flight"]').click({ timeout: 30_000 })
  await routes.locator(`[data-route-step="${levelId}"]`).getByRole('button', { name: '晨港试飞', exact: true }).click()
  const game = page.getByTestId('flight-game')
  await expect(game).toHaveAttribute('data-phase', 'ready', { timeout: 30_000 })
  await game.getByRole('button', { name: '2D', exact: true }).click()
  await game.getByRole('button', { name: '全屏飞行' }).click()
  const fullscreen = page.getByRole('dialog', { name: '飞行射击' })
  await expect(fullscreen).toBeVisible()
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
  await game.getByRole('button', { name: '起飞', exact: true }).click()
  await expect(game).toHaveAttribute('data-phase', 'playing')

  await flyOpeningMission(page, game, false)
  const objective = game.getByRole('progressbar', { name: '航线目标' })
  await expect(objective).toHaveAttribute('value', String(harbor.flight.goal.count))
  const score = game.locator('.flight-stats dt').filter({ hasText: '得分' }).locator('+ dd')
  const winningScore = await score.innerText()
  expect(Number(winningScore)).toBeGreaterThan(0)

  await page.clock.resume()
  const next = fullscreen.getByRole('button', { name: '下一关' })
  await expect(next).toHaveAccessibleDescription('峡口拾芯')
  await next.click()
  await expect(fullscreen).toHaveAttribute('data-phase', 'ready', { timeout: 30_000 })
  await expect(fullscreen.getByRole('heading', { name: '准备起飞' })).toBeVisible()
  await expect.poll(() => fullscreen.evaluate(element => element.contains(document.activeElement))).toBe(true)
  await expect(objective).toHaveAttribute('value', '0')
  await expect(objective).toHaveAttribute('max', String(canyon.flight.goal.count))
  await expect(fullscreen.locator('.flight-hull dd')).toHaveText('5/5')
  await expect(score).toHaveText('0')
  await fullscreen.getByRole('button', { name: '退出全屏' }).click()
  await page.goto(`/#challenge-records/${levelId}`)
  await page.reload()
  await expect(page.getByRole('combobox', { name: '关卡', exact: true })).toHaveValue(levelId, { timeout: 30_000 })
  const attempts = page.getByRole('table', { name: '通关成绩' }).locator('[data-score-attempt]')
  await expect(attempts).toHaveCount(1)
  await expect(attempts.locator('[data-score-metric="score"]')).toHaveText(winningScore)
  await expect(attempts).toHaveAttribute('data-personal-best', 'true')
  await page.getByRole('button', { name: '重玩这关' }).click()
  await expect(game).toHaveAttribute('data-phase', 'ready', { timeout: 30_000 })
  await expect(objective).toHaveAttribute('max', String(harbor.flight.goal.count))
  await game.getByRole('button', { name: '起飞', exact: true }).click()
  await expect(game).toHaveAttribute('data-phase', 'playing')
  await expect(score).toHaveText('0')
})

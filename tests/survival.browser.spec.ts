import { expect, test, type CDPSession, type Locator, type Page } from '@playwright/test'

async function openHarborPatrol(page: Page, mode: 'controlled' | 'native-touch' = 'controlled') {
  // Fix only the encounter seed so the first order is a relay northwest of the harbor.
  await page.addInitScript(() => {
    localStorage.setItem('pixel-repair-lab:board-view', '2d')
    const original = crypto.getRandomValues.bind(crypto)
    Object.defineProperty(crypto, 'getRandomValues', {
      configurable: true,
      value(buffer: Uint32Array) {
        if (buffer instanceof Uint32Array && buffer.length === 1) {
          buffer[0] = 8401 ^ 2
          return buffer
        }
        return original(buffer)
      },
    })
  })
  await page.goto('/#challenge-zone')
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  const activate = mode === 'native-touch' ? 'tap' : 'click'
  await routes.locator('[data-challenge-route="survival"]')[activate]({ timeout: 30_000 })
  const harbor = routes.locator('[data-route-step="survival-harbor-watch"]')
  await expect(harbor).toContainText('生存 12:00 · 至少 3 项任务')
  await expect(routes.locator('[data-route-step="survival-foundry-shift"]')).toContainText('生存 18:00 · 至少 4 项任务')
  await expect(routes.locator('[data-route-step="survival-observatory-dawn"]')).toContainText('生存 25:00 · 至少 5 项任务')
  await harbor.getByRole('button', { name: '潮港抢修', exact: true })[activate]()
  const game = page.getByTestId('survival-game')
  await expect(game).toHaveAttribute('data-phase', 'setup', { timeout: 30_000 })
  await expect(game.getByRole('img', { name: /生存战场/ })).toBeVisible()
  if (mode === 'controlled') {
    await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
    await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
  }
  return game
}

test('patrol and contract difficulties are independent; the next contract unlocks on delivery', async ({ page }) => {
  test.setTimeout(90_000)
  const game = await openHarborPatrol(page)
  const patrol = game.getByRole('group', { name: '关卡难度' })
  const contract = game.getByRole('group', { name: '工单难度' })
  for (const [rank, stats] of [
    ['中等', '首批 5 台 · 基础攻击 8 · 额外装甲 1'],
    ['困难', '首批 7 台 · 基础攻击 12 · 额外装甲 3'],
    ['简单', '首批 3 台 · 基础攻击 5 · 额外装甲 0'],
  ]) {
    await patrol.getByRole('button', { name: rank }).click()
    await expect(game).toContainText(stats)
    await expect(contract.getByRole('button', { name: '简单' })).toHaveAttribute('aria-pressed', 'true')
  }
  for (const [rank, goal, xp] of [['困难', '3', '26'], ['中等', '2', '14'], ['简单', '1', '6']]) {
    await contract.getByRole('button', { name: rank }).click()
    await expect(game.locator('.survival-order')).toContainText('抵达 ' + goal + ' 个信标')
    await expect(game.locator('.survival-order')).toContainText('+' + xp + ' XP')
    await expect(patrol.getByRole('button', { name: '简单' })).toHaveAttribute('aria-pressed', 'true')
  }
  await game.getByRole('button', { name: '接单出发' }).click()
  await expect(game).toHaveAttribute('data-phase', 'playing')
  await expect(game.getByRole('progressbar', { name: '工单进度' })).toHaveAttribute('max', '1')
  await expect(game.getByRole('button', { name: '再接一单' })).toHaveCount(0)

  await page.keyboard.down('ArrowLeft')
  await page.keyboard.down('ArrowUp')
  await page.clock.runFor(550)
  await page.keyboard.press('p')
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.up('ArrowUp')
  await expect(game).toHaveAttribute('data-phase', 'paused')
  const clock = game.locator('.survival-clock strong')
  const frozen = await clock.innerText()
  await page.clock.runFor(2100)
  await expect(clock).toHaveText(frozen)
  await game.getByRole('button', { name: '继续巡防' }).click()
  await page.keyboard.down('KeyA')
  await page.keyboard.down('KeyW')
  await page.clock.runFor(1600)
  await page.keyboard.up('KeyA')
  await page.keyboard.up('KeyW')
  await expect(game).toHaveAttribute('data-phase', 'contracts')
  await expect(game.locator('.survival-stats')).toContainText('1 / 3')
  await expect(patrol).toHaveCount(0)
  await contract.getByRole('button', { name: '困难' }).click()
  await expect(game.locator('.survival-order')).toContainText('工单 02')
  await expect(game.locator('.survival-order')).toContainText('回收 26 份零件')
  await game.getByRole('button', { name: '接受工单' }).click()
  const next = game.getByRole('progressbar', { name: '工单进度' })
  await expect(next).toHaveAttribute('max', '26')
  await expect(next).toHaveAttribute('value', '0')
})

test('field pickups pay for an equipped weapon and kill XP buys an automatic skill', async ({ page }) => {
  const game = await openHarborPatrol(page)
  const coinTotal = game.locator('.survival-wallet strong')
  await game.getByRole('button', { name: '装备商店', exact: true }).click()
  await game.locator('[data-weapon=scatter]').click()
  const price = Number.parseInt(await game.locator('[data-buy=scatter] span').innerText(), 10)
  await expect(game.locator('[data-buy=scatter]')).toBeDisabled()
  await page.keyboard.press('Escape')
  await game.getByRole('button', { name: '接单出发' }).click()
  for (let lap = 0; lap < 5; lap++) {
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
      await page.keyboard.down(key)
      await page.clock.runFor(1750)
      await page.keyboard.up(key)
    }
    if (Number(await coinTotal.innerText()) >= price) break
  }
  const coins = Number(await coinTotal.innerText())
  expect(coins).toBeGreaterThanOrEqual(price)
  await expect(game.locator('.survival-meters')).not.toContainText('等级 1 ·')
  await game.getByRole('button', { name: '装备商店', exact: true }).click()
  const time = await game.locator('.survival-clock strong').innerText()
  await page.clock.runFor(1100)
  await expect(game.locator('.survival-clock strong')).toHaveText(time)
  await game.locator('[data-weapon=scatter]').click()
  await game.getByRole('button', { name: /购买并装备/ }).click()
  await expect(game.locator('[data-weapon=scatter]')).toContainText('Lv.1')
  expect(Number(await coinTotal.innerText())).toBe(coins - price)
  await page.keyboard.press('Escape')
  await game.getByRole('button', { name: /^技能/ }).click()
  const nova = game.locator('[data-upgrade=nova]')
  await nova.click()
  await expect(nova).toContainText('Lv.1')
  await page.keyboard.press('Escape')
  await expect(game).toHaveAttribute('data-phase', 'playing')
  await expect(game.locator('.survival-clock strong')).toHaveText(time)
})

test('fullscreen expands the battlefield and view changes preserve the active patrol', async ({ page }) => {
  const game = await openHarborPatrol(page)
  await game.getByRole('button', { name: '接单出发' }).click()
  await page.clock.runFor(1300)
  const clock = game.locator('.survival-clock strong')
  const before = await clock.innerText()
  await game.getByRole('button', { name: '全屏巡防' }).click()
  await expect(game).toHaveAttribute('data-survival-fullscreen', 'true')
  await expect(game.locator('.survival-console')).toBeHidden()
  const field = game.getByRole('group', { name: '巡防地图' })
  const bounds = await field.boundingBox()
  expect(bounds!.width).toBeGreaterThan(page.viewportSize()!.width * .95)
  expect(bounds!.height).toBeGreaterThan(page.viewportSize()!.height * .65)
  await game.getByRole('button', { name: '3D', exact: true }).click()
  await expect(game.getByTestId('survival-scene')).toHaveAttribute('data-view', '3d', { timeout: 20_000 })
  await game.getByRole('button', { name: '2D', exact: true }).click()
  await expect(game.getByTestId('survival-scene')).toHaveAttribute('data-view', '2d')
  await expect(clock).toHaveText(before)
  await game.getByRole('button', { name: '暂停巡防' }).click()
  await page.keyboard.press('f')
  await expect(game).not.toHaveAttribute('data-survival-fullscreen')
  await expect(game).toHaveAttribute('data-phase', 'paused')
  await game.getByRole('button', { name: '继续巡防' }).click()
  await expect(game.getByRole('progressbar', { name: '工单进度' })).toHaveAttribute('max', '1')
})

test('fullscreen armory locks the wallet on tap eleven, swaps weapons, and deploys a kit on the field', async ({ page }) => {
  test.setTimeout(90_000)
  const game = await openHarborPatrol(page)
  await game.getByRole('button', { name: '接单出发' }).click()
  await game.getByRole('button', { name: '全屏巡防' }).click()
  const shopButton = game.locator('.survival-toolbar').getByRole('button', { name: '装备商店', exact: true })
  await shopButton.click()
  const shop = game.getByTestId('survival-shop')
  const title = shop.getByRole('button', { name: '装备商店', exact: true })
  for (let i = 0; i < 9; i++) await title.click()
  await expect(shopButton.locator('strong')).toHaveText('0')
  await title.click()
  await expect(shop.getByRole('status')).toContainText('金币已锁定')
  await expect(shopButton.locator('strong')).toHaveText('999999')
  for (const weapon of ['scatter', 'mortar', 'rail']) {
    await shop.locator(`[data-weapon=${weapon}]`).click()
    await shop.locator(`[data-buy=${weapon}]`).click()
  }
  await expect(shop.locator('[data-weapon=rail]')).toContainText('仓库')
  await shop.locator('[data-replace=pulse]').click()
  await expect(shop.locator('[data-weapon=rail]')).toContainText('出战')
  await expect(shop.locator('[data-weapon=pulse]')).toContainText('仓库')
  const clock = game.locator('.survival-clock strong')
  const frozen = await clock.innerText()
  await shop.getByRole('button', { name: '道具', exact: true }).click()
  for (const item of ['armor', 'treads', 'luck', 'turret', 'turret']) await shop.locator(`[data-buy-item=${item}]`).click()
  await expect(shopButton.locator('strong')).toHaveText('999999')
  await game.getByRole('button', { name: /布置防御塔/ }).click()
  await expect(game).toHaveAttribute('data-phase', 'placing')
  await game.getByRole('group', { name: '巡防地图' }).click({ position: { x: 160, y: 145 } })
  await expect(game).toHaveAttribute('data-phase', 'playing')
  await expect(game.locator('.survival-wave')).toContainText('防御塔 ×1')
  await game.getByRole('button', { name: /布置防御塔/ }).click()
  await game.getByRole('button', { name: '取消布置' }).click()
  await game.getByRole('button', { name: /布置防御塔/ }).click()
  await game.getByRole('button', { name: '部署在脚下' }).click()
  await expect(game.locator('.survival-wave')).toContainText('防御塔 ×2')
  await expect(clock).toHaveText(frozen)
  await page.clock.runFor(1500)
  await expect(clock).not.toHaveText(frozen)
  await page.keyboard.press('b')
  await expect(shop).toBeVisible()
  await expect(shop.locator('[data-weapon=rail]')).toContainText('出战')
  await expect(game).toHaveAttribute('data-survival-fullscreen', 'true')
})

test('luck previews real loot odds and fullscreen supplies last only for combat time', async ({ page }) => {
  const game = await openHarborPatrol(page)
  await game.getByRole('button', { name: '接单出发' }).click()
  await game.getByRole('button', { name: '全屏巡防' }).click()
  await game.getByRole('button', { name: '装备商店', exact: true }).click()
  const shop = game.getByTestId('survival-shop')
  for (let i = 0; i < 10; i++) await shop.locator('.survival-shop-title').click()
  await shop.getByRole('button', { name: '道具', exact: true }).click()
  const odds = shop.locator('.survival-luck-odds div').filter({ hasText: '重装机 / 投弹机掉箱' })
  await expect(odds).toContainText('3% → 9%')
  await shop.locator('[data-buy-item=luck]').click()
  await expect(odds).toContainText('9% → 13%')
  await shop.getByRole('button', { name: '消耗品', exact: true }).click()
  for (const id of ['medkit', 'barrier', 'haste', 'haste']) await shop.locator(`[data-buy-supply=${id}]`).click()
  await shop.getByRole('button', { name: '返回', exact: true }).click()
  await game.getByRole('button', { name: /补给背包.*4/ }).click()
  const bag = game.getByTestId('survival-supplies')
  await expect(bag.locator('[data-use-supply=medkit]')).toBeDisabled()
  await bag.locator('[data-use-supply=barrier]').click()
  await bag.locator('[data-use-supply=haste]').click()
  await expect(bag.locator('[data-use-supply=haste]')).toBeDisabled()
  await expect(game.locator('[data-buff=barrier]')).toContainText('24 HP')
  await page.clock.fastForward(14_000)
  await expect(game.locator('[data-buff=haste]')).toContainText('12s')
  await page.keyboard.press('i')
  await expect(game).toHaveAttribute('data-phase', 'playing')
  await expect(game.getByRole('button', { name: /补给背包.*2/ })).toBeVisible()
  for (let half = 0; half < 25; half++) await page.clock.fastForward(500)
  await expect(game.locator('[data-buff=haste]')).toHaveCount(0)
  await page.keyboard.press('i')
  await expect(bag.locator('[data-use-supply=haste]')).toBeEnabled()
})

async function dragNorthwest(page: Page, field: Locator, touch: CDPSession, holdMs: number) {
  await field.scrollIntoViewIfNeeded()
  const box = await field.boundingBox()
  if (!box) throw new Error('The patrol map must be visible for touch controls.')
  const x = Math.round(box.x + box.width / 2), y = Math.round(box.y + box.height / 2)
  const point = (offset: number) => [{ id: 1, x: x - offset, y: y - offset * .92 }]
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) })
  await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(48) })
  await expect(field.locator('.survival-stick')).toBeVisible()
  await page.clock.runFor(holdMs)
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(field.locator('.survival-stick')).toBeHidden()
}

async function touchPoint(target: Locator, id: number, xRatio = .5, yRatio = .5) {
  const box = await target.boundingBox()
  if (!box) throw new Error('The touch target is not visible')
  return { id, x: Math.round(box.x + box.width * xRatio), y: Math.round(box.y + box.height * yRatio) }
}

async function expectTouchTargets(game: Locator) {
  const buttons = game.locator('.survival-toolbar button:visible, .survival-field-actions button:visible')
  const clippedOrSmall = await buttons.evaluateAll(nodes => nodes.filter(node => {
    const button = node.getBoundingClientRect()
    const host = node.closest('.survival-game')!.getBoundingClientRect()
    return button.width < 44 || button.height < 44 || button.left < host.left || button.right > host.right
  }).map(node => node.getAttribute('aria-label') || node.textContent))
  expect(clippedOrSmall).toEqual([])
}

test.describe('portrait phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })

  test('a native touch confirms a single turret and keeps the patrol running beneath the replacement controls', async ({ page }) => {
    const game = await openHarborPatrol(page, 'native-touch')
    await game.getByRole('button', { name: '接单出发' }).tap()
    await game.getByRole('button', { name: '全屏巡防' }).tap()
    await game.getByRole('button', { name: '装备商店', exact: true }).tap()
    const shop = game.getByTestId('survival-shop')
    for (let i = 0; i < 10; i++) await shop.locator('.survival-shop-title').tap()
    await shop.getByRole('button', { name: '道具', exact: true }).tap()
    await shop.locator('[data-buy-item=turret]').tap()
    await shop.getByRole('button', { name: '返回', exact: true }).tap()
    await game.getByRole('button', { name: /布置防御塔/ }).tap()
    await game.locator('.survival-placement-surface').tap({ position: { x: 120, y: 160 } })
    const remaining = async () => {
      const [minutes, seconds] = (await game.locator('.survival-clock strong').innerText()).split(':').map(Number)
      return minutes * 60 + seconds
    }
    const before = await remaining()
    await game.getByRole('button', { name: '确认布置' }).tap()
    // Wait for real gameplay. A native click following pointerup can land on the newly exposed Pause button.
    await expect.poll(remaining).toBeLessThanOrEqual(before - 2)
    await expect(game).toHaveAttribute('data-phase', 'playing')
    await expect(game.locator('.survival-wave')).toContainText('防御塔 ×1')
    await expect(game.getByRole('button', { name: /布置防御塔/ })).toHaveCount(0)
    await game.getByRole('button', { name: /补给背包/ }).tap()
    const bag = game.getByTestId('survival-supplies')
    await expect(bag).toBeVisible()
    await bag.getByRole('button', { name: '返回', exact: true }).tap()
    await expect(game).toHaveAttribute('data-phase', 'playing')
  })

  test('an embedded browser can use viewport fullscreen, shop and patrol when WebGL is unavailable', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: false })
      const original = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, options?: unknown) {
        if (id.includes('webgl')) return null
        return original.call(this, id, options)
      } as typeof original
    })
    const game = await openHarborPatrol(page)
    await game.getByRole('button', { name: '全屏巡防' }).tap()
    await game.getByRole('button', { name: '3D', exact: true }).tap()
    await expect(game.getByRole('status')).toContainText('已切换到 2D')
    await game.getByRole('button', { name: '接单出发' }).tap()
    const field = game.getByRole('group', { name: '巡防地图' })
    expect((await field.boundingBox())!.height).toBeGreaterThan(590)
    await game.getByRole('button', { name: '装备商店' }).tap()
    await expect(game.getByTestId('survival-shop')).toBeVisible()
    const panel = await game.locator('.survival-console').boundingBox()
    expect(panel!.height).toBeGreaterThan(300)
    expect(panel!.y + panel!.height).toBeLessThanOrEqual(845)
    await game.getByRole('button', { name: '退出全屏' }).tap()
    await expect(game).not.toHaveAttribute('data-survival-fullscreen')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await page.setViewportSize({ width: 320, height: 568 })
    await expectTouchTargets(game)
  })

  test('dragging moves Sprout, releasing stops, and a defeated patrol can redeploy', async ({ page, context }) => {
    test.setTimeout(90_000)
    const game = await openHarborPatrol(page)
    await game.getByRole('group', { name: '关卡难度' }).getByRole('button', { name: '困难' }).tap()
    await game.getByRole('button', { name: '接单出发' }).tap()
    const field = game.getByRole('group', { name: '巡防地图' })
    const touch = await context.newCDPSession(page)
    await dragNorthwest(page, field, touch, 500)
    await page.clock.runFor(1500)
    await expect(game).toHaveAttribute('data-phase', 'playing')
    await expect(game.getByRole('progressbar', { name: '工单进度' })).toHaveAttribute('value', '0')
    await dragNorthwest(page, field, touch, 1400)
    await expect(game).toHaveAttribute('data-phase', 'contracts')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await touch.detach()

    await game.getByRole('group', { name: '工单难度' }).getByRole('button', { name: '困难' }).tap()
    await game.getByRole('button', { name: '接受工单' }).tap()
    // Remain stationary while enemies approach. Each step stays below the background-tab pause threshold.
    for (let second = 0; second < 90 && await game.getAttribute('data-phase') === 'playing'; second++) {
      await page.clock.fastForward(1000)
    }
    await expect(game).toHaveAttribute('data-phase', 'ended')
    await expect(game.getByRole('status')).toHaveText('巡防失败')
    await expect(game.getByRole('progressbar', { name: '机体耐久' })).toHaveAttribute('value', '0')
    await game.getByRole('button', { name: '重新部署' }).tap()
    await expect(game).toHaveAttribute('data-phase', 'setup')
    await expect(game.locator('.survival-clock strong')).toHaveText('12:00')
    await expect(game.getByRole('progressbar', { name: '机体耐久' })).toHaveAttribute('value', '65')
    await expect(game.getByRole('group', { name: '关卡难度' }).getByRole('button', { name: '困难' }))
      .toHaveAttribute('aria-pressed', 'true')
  })

  test('one thumb controls movement while the other opens the pack, and rotating releases the stick', async ({ page, context }) => {
    const game = await openHarborPatrol(page)
    await game.getByRole('button', { name: '接单出发' }).tap()
    const field = game.getByRole('group', { name: '巡防地图' })
    const pack = game.getByRole('button', { name: /补给背包/ })
    const stick = field.locator('.survival-stick')
    await expect(field.locator('.survival-stick-home')).toBeVisible()
    await expectTouchTargets(game)
    await pack.scrollIntoViewIfNeeded()
    const touch = await context.newCDPSession(page)
    const down = await touchPoint(field, 1), moving = { ...down, x: down.x + 48 }
    const menu = await touchPoint(pack, 2)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [down] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ ...down, x: down.x + 2 }] })
    await expect(stick).toBeVisible()
    expect(parseFloat(await stick.evaluate(el => el.style.getPropertyValue('--sx')))).toBe(0)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [moving] })
    const held = await stick.evaluate(el => el.style.getPropertyValue('--sx'))
    expect(parseFloat(held)).toBeGreaterThan(12)

    // CDP releases the listed contact. Keeping the first finger down reproduces a real two-thumb tap.
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [moving, menu] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [moving, { ...menu, y: menu.y - 28 }] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ ...menu, y: menu.y - 28 }] })
    await expect(game).toHaveAttribute('data-phase', 'playing')
    expect(await stick.evaluate(el => el.style.getPropertyValue('--sx'))).toBe(held)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [moving, menu] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [menu] })
    await expect(game).toHaveAttribute('data-phase', 'supplies')
    await expect(stick).toBeHidden()
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await game.getByRole('button', { name: '返回', exact: true }).tap()

    await game.getByRole('button', { name: '全屏巡防' }).tap()
    const right = await touchPoint(field.locator('.survival-stick-home'), 1, .9)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [right] })
    await expect(stick).toBeVisible()
    expect(parseFloat(await stick.evaluate(el => el.style.getPropertyValue('--sx')))).toBeGreaterThan(12)
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(stick).toBeHidden()
    await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
    await expect(game).toHaveAttribute('data-phase', 'playing')
    await expect(pack).toBeInViewport({ ratio: 1 })
    await expectTouchTargets(game)
    await game.getByRole('button', { name: '装备商店', exact: true }).tap()
    await game.getByRole('button', { name: '消耗品', exact: true }).tap()
    await game.locator('[data-buy-supply=mending]').scrollIntoViewIfNeeded()
    await expect(game.locator('[data-buy-supply=mending]')).toBeInViewport({ ratio: 1 })
    await game.getByRole('button', { name: '返回', exact: true }).tap()
    await expect(game).toHaveAttribute('data-phase', 'playing')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(844)
    await touch.detach()
  })
})

test.describe('touch tablet', () => {
  test.use({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })

  test('field placement previews and cancels a touch before committing in either map view', async ({ page, context }) => {
    const game = await openHarborPatrol(page)
    await game.getByRole('button', { name: '接单出发' }).tap()
    await game.getByRole('button', { name: '装备商店', exact: true }).tap()
    const shop = game.getByTestId('survival-shop')
    for (let i = 0; i < 10; i++) await shop.locator('.survival-shop-title').tap()
    await shop.getByRole('button', { name: '道具', exact: true }).tap()
    await shop.locator('[data-buy-item=turret]').tap()
    await shop.locator('[data-buy-item=turret]').tap()
    await shop.getByRole('button', { name: '返回', exact: true }).tap()
    const touch = await context.newCDPSession(page)
    for (const [view, count] of [['2d', 1], ['3d', 2]] as const) {
      if (view === '3d') {
        await page.setViewportSize({ width: 1180, height: 820 })
        await game.getByRole('button', { name: '全屏巡防' }).tap()
        await game.getByRole('button', { name: '3D', exact: true }).tap()
      }
      await expect(game.getByTestId('survival-scene')).toHaveAttribute('data-view', view)
      await game.getByRole('button', { name: /布置防御塔/ }).tap()
      const surface = game.locator('.survival-placement-surface')
      await surface.scrollIntoViewIfNeeded()
      const down = await touchPoint(surface, 1, .4)
      const moved = { ...down, x: down.x + 50 }
      const marker = game.locator('.survival-placement-marker')
      const confirm = game.getByRole('button', { name: '确认布置' })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [down] })
      await expect(marker).toBeVisible()
      await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
      await expect(marker).toBeHidden()
      await expect(confirm).toHaveCount(0)
      const surfaceBox = (await surface.boundingBox())!
      await surface.tap({ position: { x: surfaceBox.width - 27, y: 25 } })
      await expect(marker).toBeHidden()
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [down] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [moved] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await expect(game).toHaveAttribute('data-phase', 'placing')
      await expect(marker).toBeVisible()
      await confirm.tap()
      await expect(game).toHaveAttribute('data-phase', 'playing')
      await expect(game.locator('.survival-wave')).toContainText('防御塔 ×' + count)
    }
    await expect(game.getByRole('button', { name: /布置防御塔/ })).toHaveCount(0)
    await touch.detach()
  })
})

import { test, expect } from '@playwright/test'

test('1024 celebrates once per game and accepts moves during the celebration', async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => 0.99 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/#minigames/1024')
  const game = page.locator('.number-merge')
  const board = game.locator('.merge-field')
  const notice = board.getByRole('status')
  await board.waitFor()
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))

  async function reachTarget() {
    // With a 4 spawning in the last free slot, these cycles set up two 512s.
    await board.evaluate(surface => {
      for (let round = 0; round < 79; round++) {
        for (const key of ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowLeft']) {
          surface.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
        }
      }
    })
    await expect(board.locator('[data-value="512"]')).toHaveCount(2)
    await board.press('ArrowUp')
    await expect(notice).toHaveText('合成 1024，通关！')
  }

  await reachTarget()
  await expect(notice).toHaveCSS('animation-name', 'merge-clear-enter')
  await board.press('ArrowLeft')
  await expect(board.locator('.merge-slot').nth(1)).toHaveText('32')
  await expect(notice).toBeVisible()
  await page.clock.fastForward(2500)
  await expect(notice).toHaveCount(0)
  await board.press('ArrowRight')
  await expect(notice).toHaveCount(0)

  await game.getByRole('button', { name: '重新开始' }).click()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await reachTarget()
  await expect(notice).toHaveCSS('animation-name', 'none')
})

test('1024 spends earned points on sorting and clearing and keeps an emptied board playable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  // Spawn a 2 in the first free slot after each slide.
  await page.addInitScript(() => { Math.random = () => 0.01 })
  await page.goto('/#minigames/1024')
  await page.getByRole('button', { name: '全屏', exact: true }).click()
  const game = page.locator('.number-merge')
  const points = game.locator('.number-metrics strong').first()
  const sort = game.getByRole('button', { name: '从大到小重排 64 分' })
  const sortBottomRight = game.getByRole('button', { name: '右下角蛇形降序重排 64 分' })
  const clear = game.getByRole('button', { name: '清除小于 64 的方块 128 分' })
  await expect(sort).toBeDisabled()
  await expect(sortBottomRight).toBeDisabled()
  await expect(clear).toBeDisabled()
  await game.locator('.merge-field').focus()
  for (let round = 0; round < 11; round++) {
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) await page.keyboard.press(key)
  }
  await expect(points).toHaveText('284')
  await sort.click()
  await expect(points).toHaveText('220')
  await expect(game.locator('.merge-tile')).toHaveText(['32', '32', '8', '4', '4', '4', '2', '2', '2', '2'])
  await expect(sort).toBeDisabled()
  await sortBottomRight.click()
  await expect(points).toHaveText('156')
  await expect(game.locator('.merge-slot')).toHaveText([
    '', '', '', '',
    '', '', '2', '2',
    '4', '4', '2', '2',
    '4', '8', '32', '32',
  ])
  await expect(sortBottomRight).toBeDisabled()
  await clear.click()
  await expect(points).toHaveText('28')
  await expect(game.locator('.merge-tile')).toHaveCount(0)
  await expect(clear).toBeDisabled()
  await page.keyboard.press('ArrowRight')
  await expect(game.locator('.merge-tile')).toHaveText('2')
  await game.getByRole('button', { name: '重新开始' }).click()
  await expect(points).toHaveText('0')
  await expect(game.locator('.merge-tile')).toHaveCount(2)
})

test('1024 buys a merge plan and plays right to a stop before sliding down to a stop', async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => 0.01 })
  await page.goto('/#minigames/1024')
  const game = page.locator('.number-merge')
  const field = game.locator('.merge-field')
  const plan = game.getByRole('button', { name: '右下角最优合并 64 分' })
  const points = game.locator('.number-metrics strong').first()
  await expect(plan).toBeDisabled()
  for (let round = 0; round < 6; round++) {
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) await field.press(key)
  }
  await expect(points).toHaveText('116')
  await plan.click()
  await expect(points).toHaveText('52')
  await expect(field).toBeFocused()
  const slots = field.locator('.merge-slot')
  for (const key of ['ArrowRight', 'ArrowDown']) {
    let steps = 0
    for (;;) {
      const before = (await slots.allTextContents()).join('/')
      await field.press(key)
      if ((await slots.allTextContents()).join('/') === before) break
      expect(++steps).toBeLessThan(100)
    }
    expect(steps).toBeGreaterThan(1)
  }
  await expect(slots.last()).toHaveText('64')
})

test('game gallery navigation and saved functions in settings work independently of the mission catalog', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:algorithms', JSON.stringify({ double: 'def double(x):\n    return x * 2' })))
  await page.goto('/#minigames')
  const nav = page.getByRole('navigation', { name: '主导航' })
  await expect(nav.getByRole('button', { name: '小游戏' })).toHaveAttribute('aria-current', 'page')
  await expect(nav.getByRole('button', { name: '我的算法' })).toHaveCount(0)
  const games = ['1024', '聪明格', '数独', '扫雷', '晶格落块', '五子棋', '国际象棋', '中国象棋', '围棋', '跳棋', '跳一跳', '斗地主', '掼蛋', '双扣', '符花庭园', '草原军团', '霓虹天际跑者',
    '灯笼跳跃', '星辉堡垒', '弹弓攻城', '合成小烘焙', '屋顶咖啡', '史莱姆膨胀城', '色环归位', '倾斜神庙', '锄大地', '拖拉机（升级）']
  for (const name of games) {
    await page.getByRole('link', { name, exact: true }).click()
    await expect(page.getByRole('heading', { name, exact: true, level: 1 })).toBeVisible()
    await expect(page.locator('.mini-workbench button').first()).toBeVisible()
    await page.getByRole('link', { name: '返回小游戏' }).click()
  }
  await page.getByRole('button', { name: '设置', exact: true }).click()
  await page.getByRole('button', { name: '我的算法', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: '我的算法' })).toBeVisible()
  await page.locator('.algorithm-entry summary').click()
  await expect(page.locator('.algorithm-entry pre')).toContainText('return x * 2')
  await page.goBack()
  await expect(page.getByRole('heading', { name: '设置', exact: true })).toBeVisible()
  await nav.getByRole('button', { name: '小游戏' }).click()
  const language = page.getByRole('group', { name: '语言', exact: true })
  await language.getByRole('button', { name: 'EN' }).click()
  await expect(page.getByRole('link', { name: 'Chinese checkers' })).toBeVisible()
})

test('a timed jump scores, a miss ends the run and restart retains the best', async ({ page }) => {
  await page.goto('/#minigames/jump')
  const game = page.locator('.mini-jump')
  await expect(game).toHaveAttribute('data-phase', 'ready')
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
  const jump = game.getByRole('button', { name: '按住蓄力', exact: true })
  await jump.focus()
  await page.keyboard.down('Space')
  await page.clock.runFor(580)
  await page.keyboard.up('Space')
  await page.clock.runFor(800)
  await expect(game.getByRole('status')).toHaveText('正中平台，得 2 分！')
  await expect(game.locator('.jump-readout b')).toHaveText(['2', '2'])
  await page.keyboard.down('Space')
  await page.clock.runFor(215)
  await page.keyboard.up('Space')
  await page.clock.runFor(850)
  await expect(game).toHaveAttribute('data-phase', 'lost')
  await game.getByRole('button', { name: '重新开始' }).click()
  await expect(game.locator('.jump-readout b')).toHaveText(['0', '2'])
})

import { expect, test, type Locator, type Page } from '@playwright/test'
import { gardenMatches, gardenNeighbors, settleGarden, startGarden, swapFlowers } from '../src/web/minigames/glyph-garden-rules'

function readBoard(game: Locator) {
  return game.locator('[data-kind]').evaluateAll(cells => cells.map(cell => Number(cell.getAttribute('data-kind'))))
}
async function findPair(game: Locator, matching: boolean) {
  const board = await readBoard(game)
  const frozen = new Set(await game.locator('[data-flower-cell][data-frost]').evaluateAll(cells =>
    cells.map(cell => Number(cell.getAttribute('data-flower-cell')))))
  for (let from = 0; from < board.length; from++) for (const to of [from + 1, from + 7]) {
    if (frozen.has(from) || frozen.has(to) || !gardenNeighbors(from, to) || board[from] === board[to]) continue
    const copy = [...board]
    copy[from] = board[to]
    copy[to] = board[from]
    if (Boolean(gardenMatches(copy).length) === matching) return [from, to] as const
  }
  throw new Error('No suitable neighboring flowers')
}
const flower = (game: Locator, i: number) => game.locator(`[data-flower-cell="${i}"]`)
async function settle(page: Page, game: Locator) {
  for (let n = 0; n < 30 && await game.locator('[data-bloom]').count(); n++) await page.clock.fastForward(650)
  await expect(game.locator('[data-bloom]')).toHaveCount(0)
}

test('the free garden pauses a keyboard swap and can bloom to completion offline', async ({ page, context }) => {
  await page.goto('/#minigames/glyph-garden')
  const game = page.getByTestId('glyph-garden')
  await expect(game).toHaveAttribute('data-phase', 'ready')
  await expect(game.locator('[data-kind]')).toHaveCount(49)
  const decoded = await page.evaluate(async () => Promise.all(['garden', 'blooms', 'late-blooms'].map(async name => {
    const art = new Image()
    art.src = '/minigames/glyph-garden/' + name + '.webp'
    await art.decode()
    return art.naturalWidth
  })))
  expect(decoded).toEqual([800, 640, 256])
  await context.setOffline(true)
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
  await game.getByRole('button', { name: '开始游戏', exact: true }).click()
  const [from, to] = await findPair(game, true)
  await flower(game, from).focus()
  await page.keyboard.press('Space')
  await expect(flower(game, from)).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press(to === from + 1 ? 'ArrowRight' : 'ArrowDown')
  await page.keyboard.press('Enter')
  await expect(game.locator('[data-stat="moves"]')).toHaveText('23')
  await page.keyboard.press('p')
  await expect(game).toHaveAttribute('data-phase', 'paused')
  await page.clock.fastForward(1500)
  await expect(game.locator('[data-stat="score"]')).toHaveText('0')
  await game.getByRole('button', { name: '继续游戏', exact: true }).click()
  await settle(page, game)
  for (let i = 0; i < 23 && await game.getAttribute('data-phase') === 'play'; i++) {
    const [a, b] = await findPair(game, true)
    await flower(game, a).click()
    await flower(game, b).click()
    await settle(page, game)
  }
  await expect(game).toHaveAttribute('data-phase', 'won')
  expect(Number(await game.locator('[data-stat="species"]').textContent())).toBeGreaterThanOrEqual(5)
  await expect(game.getByRole('button', { name: '再玩一局', exact: true })).toBeFocused()
  await game.getByRole('button', { name: '再玩一局', exact: true }).click()
  await expect(game.locator('[data-stat="moves"]')).toHaveText('24')
  await expect(game.locator('[data-stat="score"]')).toHaveText('0')
})

test('level one keeps the current board after a rejected swap and the hinted drag spends exactly one move', async ({ page }) => {
  const dialogs: string[] = []
  page.on('dialog', async dialog => { dialogs.push(dialog.message()); await dialog.dismiss() })
  await page.goto('/#minigames/glyph-garden/1')
  const game = page.getByTestId('glyph-garden')
  const moves = game.locator('[data-stat="moves"]')
  const score = game.locator('[data-stat="score"]')
  let expected = startGarden(Math.random, 1)
  async function verifySwap(from: number, to: number) {
    const next = swapFlowers(expected, from, to)
    expect(next.moves).toBe(expected.moves - 1)
    expected = next
    while (expected.matched.length) expected = settleGarden(expected)
    await expect(moves).toHaveText(String(expected.moves))
    await expect(score).toHaveText(expected.score.toLocaleString('zh'))
    await expect.poll(() => readBoard(game)).toEqual(expected.board)
  }
  await game.getByRole('button', { name: '开始游戏', exact: true }).click()
  const opening = await findPair(game, true)
  for (const cell of opening) await flower(game, cell).click()
  await verifySwap(...opening)

  const rejected = await findPair(game, false)
  for (const cell of rejected) await flower(game, cell).click()
  const marked = (attribute: string) => game.locator(`[data-flower-cell][${attribute}]`).evaluateAll(cells =>
    cells.map(cell => Number(cell.getAttribute('data-flower-cell'))))
  await expect.poll(() => marked('data-rejected')).toEqual([...rejected])
  await expect(game).toHaveAttribute('data-phase', 'play')
  await expect(game.locator('.glyph-overlay')).toHaveCount(0)
  await expect(score).toHaveText(expected.score.toLocaleString('zh'))
  await expect(moves).toHaveText(String(expected.moves))
  expect(await readBoard(game)).toEqual(expected.board)

  await game.getByRole('button', { name: '提示一步', exact: true }).click()
  await expect(game.locator('[data-hint]')).toHaveCount(2)
  const [from, to] = await marked('data-hint')
  expect(gardenNeighbors(from, to)).toBe(true)
  expect(await readBoard(game)).toEqual(expected.board)
  await game.locator('.glyph-board').scrollIntoViewIfNeeded()
  const source = (await flower(game, from).boundingBox())!
  const target = (await flower(game, to).boundingBox())!
  await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2)
  await page.mouse.down()
  await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, { steps: 5 })
  await page.mouse.up()
  await verifySwap(from, to)
  await expect(game.locator('[data-hint], [data-rejected]')).toHaveCount(0)
  expect(dialogs).toEqual([])
})

test('the former one-move win scores its five cascades without completing the flower orders', async ({ page }) => {
  await page.goto('/#minigames/glyph-garden/1')
  const game = page.getByTestId('glyph-garden')
  const { course } = startGarden(Math.random, 1)
  expect(course.orders).toBeGreaterThanOrEqual(12)
  await game.getByRole('button', { name: '开始游戏', exact: true }).click()
  await flower(game, 16).click()
  await flower(game, 17).click()
  await expect(game.locator('[data-stat="score"]')).toHaveText('1,800')
  await expect(game.locator('[data-stat="moves"]')).toHaveText(String(course.moves - 1))
  await expect(game).toHaveAttribute('data-phase', 'play')
  // Play past the 8,000-point target while leaving the first flower order unfilled.
  for (const [from, to, total] of [[4, 11, 2640], [18, 25, 5400], [30, 37, 6200], [23, 24, 7400], [33, 34, 8600]]) {
    await flower(game, from).click()
    await flower(game, to).click()
    await expect(game.locator('[data-stat="score"]')).toHaveText(total.toLocaleString('zh'))
  }
  await expect(game.locator('[data-stat="orders"]')).toHaveText('0 / ' + course.orders)
  await expect(game).toHaveAttribute('data-phase', 'play')
  await expect(game.locator('.glyph-overlay')).toHaveCount(0)
  await expect(page.locator('.mini-stage-count')).toContainText('0 / 50')
})

test('numbered gardens show their order sequence, score target and move budget before play', async ({ page }) => {
  for (const level of [1, 7, 24, 38, 50]) {
    const { course } = startGarden(Math.random, level)
    await page.goto('/#minigames/glyph-garden/' + level)
    const game = page.getByTestId('glyph-garden')
    expect(course.orders).toBeGreaterThanOrEqual(level === 1 ? 12 : 15)
    expect(course.target).toBeGreaterThanOrEqual(8000)
    await expect(game.locator('[data-stat="orders"]')).toHaveText('0 / ' + course.orders)
    const upcoming = game.getByRole('list', { name: '接下来的花单' })
    await expect(upcoming.getByRole('listitem')).toHaveCount(5)
    await expect(upcoming.locator('[aria-current="step"]')).toBeVisible()
    await expect(game.getByRole('progressbar', { name: '目标得分' })).toHaveAttribute('max', String(course.target))
    await expect(game.locator('[data-stat="moves"]')).toHaveText(String(course.moves))
    await expect(game.getByRole('button', { name: '开始游戏' })).toBeVisible()
  }
})

test.describe('touch garden', () => {
  test.use({ viewport: { width: 360, height: 760 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  test('a short diagonal touch into the right neighbor exchanges the two cells under the finger', async ({ page, context }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#minigames/glyph-garden/1')
    const game = page.getByTestId('glyph-garden')
    await game.getByRole('button', { name: '开始游戏', exact: true }).tap()
    await game.locator('.glyph-board').scrollIntoViewIfNeeded()
    const start = (await flower(game, 1).boundingBox())!
    const end = (await flower(game, 2).boundingBox())!
    const from = { x: start.x + start.width * .85, y: start.y + start.height * .30 }
    const to = { x: end.x + end.width * .11, y: end.y + end.height * .79 }
    expect(to.y - from.y).toBeGreaterThan(to.x - from.x)
    const touch = await context.newCDPSession(page)
    try {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] })
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } finally { await touch.detach() }
    let expected = swapFlowers(startGarden(Math.random, 1), 1, 2)
    while (expected.matched.length) expected = settleGarden(expected)
    await expect(game.locator('[data-stat="moves"]')).toHaveText(String(expected.moves))
    await expect(game.locator('[data-stat="score"]')).toHaveText('440')
    expect(await readBoard(game)).toEqual(expected.board)
    await expect(game.locator('[data-rejected], .glyph-overlay')).toHaveCount(0)
  })
  test('a failed tap swap is free and a native swipe spends exactly one move', async ({ page, context }) => {
    await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:locale', 'en'))
    await page.goto('/#minigames/glyph-garden')
    const game = page.getByTestId('glyph-garden')
    await game.getByRole('button', { name: 'Start game', exact: true }).tap()
    const [a, b] = await findPair(game, false)
    await flower(game, a).tap()
    await flower(game, b).tap()
    await expect(game.locator('[data-stat="moves"]')).toHaveText('24')
    await expect(game.locator('[role="status"]')).toContainText('Your move was kept')
    const [from, to] = await findPair(game, true)
    const grid = game.locator('.glyph-board')
    await grid.scrollIntoViewIfNeeded()
    const frame = (await grid.boundingBox())!
    expect(frame.x).toBeGreaterThanOrEqual(0)
    expect(frame.x + frame.width).toBeLessThanOrEqual(360)
    const center = async (i: number) => {
      const rect = (await flower(game, i).boundingBox())!
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }
    }
    const touch = await context.newCDPSession(page)
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [await center(from)] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [await center(to)] })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(game.locator('[data-stat="moves"]')).toHaveText('23')
    await expect(game.locator('[data-stat="score"]')).not.toHaveText('0')
    await expect(game.locator('[data-stat="moves"]')).toHaveText('23')
  })
})

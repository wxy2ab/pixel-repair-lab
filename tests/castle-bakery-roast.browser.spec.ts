import { expect, test, type Page } from '@playwright/test'

type Point = { x: number; y: number }
type RoofPoint = Point & { z: number }
type Castle = { level: number; shots: number; destroyed: number; stone: Point | null }
type Bakery = { served: number; coins: number; board: number[] }
type Roof = {
  got: number
  phase: string
  result: string | null
  drone: RoofPoint & { vx: number; vy: number; vz: number }
  beans: (RoofPoint & { got: boolean })[]
  cafe: RoofPoint
}
type PublicGame = {
  __omGame: { getState(): unknown }
  stationGame: {
    phase(): string
    pause(): void
    resume(): void
    restart(): void
    setLocale(lang: string): void
  }
}

test.describe.configure({ timeout: 90_000 })

async function openGame(page: Page, game: string) {
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  // Stable bakery orders and city blocks let these tests reproduce a complete playthrough.
  await page.addInitScript(() => { Math.random = () => .12 })
  await page.goto('/minigames/opengame/' + game + '/index.html?lang=zh')
  await expect.poll(() => phase(page)).toBe('ready')
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'))
}

function phase(page: Page) {
  return page.evaluate(() => (window as unknown as PublicGame).stationGame.phase())
}

function read<T>(page: Page) {
  return page.evaluate(() => (window as unknown as PublicGame).__omGame.getState()) as Promise<T>
}

async function pauseAndTranslate(page: Page) {
  await page.evaluate(() => {
    const game = (window as unknown as PublicGame).stationGame
    game.pause()
    game.pause()
    game.setLocale('en')
  })
  const before = await read(page)
  await page.clock.runFor(640)
  expect(await read(page)).toEqual(before)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.evaluate(() => (window as unknown as PublicGame).stationGame.resume())
}

async function dragOnBoard(page: Page, from: Point, to: Point) {
  const box = (await page.locator('canvas').boundingBox())!
  const screen = (p: Point) => ({ x: box.x + p.x * box.width / 450, y: box.y + p.y * box.height / 800 })
  const a = screen(from)
  const b = screen(to)
  await page.mouse.move(a.x, a.y)
  await page.mouse.down()
  await page.mouse.move(b.x, b.y)
  await page.mouse.up()
}

test('castle slingshot clears four forts, pauses without losing a shot, and restarts after losing', async ({ page }) => {
  await openGame(page, 'castle-crush')
  const canvas = page.locator('canvas')
  await canvas.press('ArrowUp')
  await pauseAndTranslate(page)
  for (const [stage, pullY] of [500, 540, 505, 510].entries()) {
    expect((await read<Castle>(page)).level).toBe(stage + 1)
    await dragOnBoard(page, { x: 72, y: 525 }, { x: 3, y: pullY })
    expect((await read<Castle>(page)).shots).toBe(2)
    await page.clock.runFor(4320)
  }
  expect(await phase(page)).toBe('won')
  expect((await read<Castle>(page)).destroyed).toBe(10)
  await canvas.press('Enter')
  for (let shot = 0; shot < 3; shot++) {
    await dragOnBoard(page, { x: 72, y: 525 }, { x: 120, y: 555 })
    await page.clock.runFor(4480)
  }
  expect(await phase(page)).toBe('lost')
  await canvas.press('Space')
  await canvas.press('Space')
  expect(await read<Castle>(page)).toMatchObject({ level: 1, shots: 2, destroyed: 0 })
})

test('bakery takes dragged and keyboard orders, reaches the till target, times out and reopens', async ({ page }) => {
  await openGame(page, 'merge-bakery')
  const canvas = page.locator('canvas')
  const dough = { x: 80, y: 410 }
  const bun = { x: 177, y: 410 }
  const customer = { x: 90, y: 250 }
  await dragOnBoard(page, dough, bun)
  expect((await read<Bakery>(page)).board.slice(0, 3)).toEqual([-1, 1, 1])
  await dragOnBoard(page, bun, customer)
  await pauseAndTranslate(page)
  await canvas.press('ArrowRight')
  await canvas.press('ArrowRight')
  await canvas.press('1')
  expect(await read<Bakery>(page)).toMatchObject({ served: 2, coins: 30 })
  for (let order = 2; order < 17; order++) {
    await canvas.press('b')
    await page.clock.runFor(208)
    await canvas.press('b')
    await page.clock.runFor(208)
    await dragOnBoard(page, dough, bun)
    await dragOnBoard(page, bun, customer)
  }
  expect(await phase(page)).toBe('won')
  expect((await read<Bakery>(page)).coins).toBe(255)
  await canvas.press('Enter')
  expect((await read<Bakery>(page)).coins).toBe(0)
  await page.clock.runFor(90_032)
  expect(await phase(page)).toBe('lost')
  await canvas.press('Space')
  expect((await read<Bakery>(page)).board.slice(0, 3)).toEqual([0, 0, 1])
})

test('rooftop pilot collects five beans, lands on the café and can replay after timeout', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 720, height: 405 })
  await openGame(page, 'rooftop-roast')
  await page.getByRole('button', { name: '起飞' }).click()
  await pauseAndTranslate(page)
  let held = new Set<string>()
  async function fly(x: number, y: number, z: number, ms = 96) {
    const next = new Set([x < 0 ? 'a' : x > 0 ? 'd' : '', y < 0 ? 'w' : y > 0 ? 's' : '', z < 0 ? 'q' : z > 0 ? 'e' : ''].filter(Boolean))
    for (const key of held) if (!next.has(key)) await page.keyboard.up(key)
    for (const key of next) if (!held.has(key)) await page.keyboard.down(key)
    held = next
    await page.clock.runFor(ms)
    return read<Roof>(page)
  }
  const steer = (error: number) => Math.abs(error) < 12 ? 0 : Math.sign(error)
  let state = await read<Roof>(page)
  for (let leg = 0; leg <= 5; leg++) {
    const { drone, cafe, beans } = state
    const target = beans.filter(bean => !bean.got).sort((a, b) =>
      Math.hypot(a.x - drone.x, a.y - drone.y) - Math.hypot(b.x - drone.x, b.y - drone.y))[0] ?? cafe
    while (state.drone.z < 98 && state.phase === 'playing') state = await fly(0, 0, 1)
    for (let step = 0; step < 110 && state.phase === 'playing'; step++) {
      const p = state.drone
      if (Math.hypot(target.x - p.x, target.y - p.y) < 19 && Math.hypot(p.vx, p.vy) < 20) break
      state = await fly(steer(target.x - p.x - .315 * p.vx), steer(target.y - p.y - .315 * p.vy), 0)
    }
    if (leg < 5) {
      for (let step = 0; state.got <= leg && state.phase === 'playing' && step < 40; step++) state = await fly(0, 0, -1)
      expect(state.got, 'bean on flight leg ' + (leg + 1)).toBe(leg + 1)
    } else {
      for (let step = 0; step < 55 && state.phase === 'playing'; step++) {
        const slow = state.drone.z - cafe.z < 20
        state = await fly(0, 0, slow && state.drone.vz < -25 ? 0 : -1)
      }
    }
  }
  for (const key of held) await page.keyboard.up(key)
  expect(state).toMatchObject({ phase: 'won', got: 5, result: 'win' })
  await expect(page.locator('#coupon')).toBeVisible()
  await page.getByRole('button', { name: 'Fly again' }).click()
  expect((await read<Roof>(page)).got).toBe(0)
  await page.clock.runFor(60_048)
  expect(await read<Roof>(page)).toMatchObject({ phase: 'lost', result: 'time' })
  await page.getByRole('button', { name: 'Fly again' }).click()
  expect(await phase(page)).toBe('playing')
})

test('mobile drags launch and merge, and two fingers steer and climb together', async ({ browser, browserName, baseURL }) => {
  test.skip(browserName !== 'chromium', 'Uses Chromium native touch input.')
  const context = await browser.newContext({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 390, height: 720 } })
  try {
    for (const id of ['castle-crush', 'merge-bakery', 'rooftop-roast']) {
      const page = await context.newPage()
      await openGame(page, id)
      const session = await context.newCDPSession(page)
      const box = (await page.locator('canvas').boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(390)
      const canvasPoint = (x: number, y: number) => [{ x: box.x + box.width * x / 450, y: box.y + box.height * y / 800 }]
      if (id === 'rooftop-roast') {
        await page.getByRole('button', { name: '起飞' }).tap()
        const stick = (await page.locator('#stick').boundingBox())!
        const climb = (await page.locator('#up').boundingBox())!
        const right = { id: 1, x: stick.x + stick.width * .82, y: stick.y + stick.height / 2 }
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [right] })
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [right, { id: 2, x: climb.x + climb.width / 2, y: climb.y + climb.height / 2 }] })
        await page.clock.runFor(560)
        const { drone } = await read<Roof>(page)
        expect(drone.x).toBeGreaterThan(745)
        expect(drone.z).toBeGreaterThan(122)
      } else {
        const castle = id === 'castle-crush'
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: castle ? canvasPoint(72, 525) : canvasPoint(80, 410) })
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: castle ? canvasPoint(3, 500) : canvasPoint(177, 410) })
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      if (id === 'castle-crush') expect((await read<Castle>(page)).shots).toBe(2)
      if (id === 'merge-bakery') expect((await read<Bakery>(page)).board.slice(0, 3)).toEqual([-1, 1, 1])
      await page.close()
    }
  } finally { await context.close() }
})

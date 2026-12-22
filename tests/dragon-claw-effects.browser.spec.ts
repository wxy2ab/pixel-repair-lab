import { expect, test } from '@playwright/test'
import { recordGameAudio } from './helpers/gameAudio'

test.use({ reducedMotion: 'no-preference', launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } })

test('particles rise from a new building, come to an end, and stay away under reduced motion', async ({ page }) => {
  test.setTimeout(150_000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error' && /THREE|WebGL|shader/i.test(message.text())) errors.push(message.text()) })
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:locale', 'zh'))
  await page.goto('/#minigames/dragon-claw/6')
  const game = page.getByTestId('dragon-claw')
  await expect(game.getByRole('button', { name: '开战' })).toBeVisible({ timeout: 60_000 })
  // Only the particle pools carry an offset for every instance.
  const drawn = await game.locator('canvas').first().evaluateHandle((canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext('webgl2')!, draw = gl.drawElementsInstanced.bind(gl), seen = { peak: 0, last: 0, frames: 0 }
    let now = 0
    const tick = () => { seen.last = now; seen.peak = Math.max(seen.peak, now); seen.frames++; now = 0; requestAnimationFrame(tick) }
    requestAnimationFrame(tick)
    gl.drawElementsInstanced = (...args) => {
      if (gl.getAttribLocation(gl.getParameter(gl.CURRENT_PROGRAM), 'aOffset') >= 0) now += args[4]
      draw(...args)
    }
    return seen
  })
  const read = () => drawn.evaluate(seen => ({ ...seen }))
  await game.getByRole('button', { name: '开战' }).click()
  await page.keyboard.press('Space')
  await game.getByRole('button', { name: '空地 1', exact: true }).click()
  await game.getByRole('button', { name: /^龙爪兵营/ }).click()
  await expect(game.getByRole('button', { name: /^龙爪兵营 1 级/ })).toBeVisible()
  await expect.poll(async () => (await read()).peak, { timeout: 30_000 }).toBeGreaterThan(8)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(async () => (await read()).last, { timeout: 30_000 }).toBe(0)
  const { frames } = await drawn.evaluate(seen => { seen.peak = 0; return { ...seen } })
  await game.getByRole('button', { name: '空地 2', exact: true }).click()
  await game.getByRole('button', { name: /^龙爪兵营/ }).last().click()
  await expect(game.getByRole('button', { name: /^龙爪兵营 1 级/ })).toHaveCount(2)
  await expect.poll(async () => (await read()).frames - frames, { timeout: 30_000 }).toBeGreaterThan(8)
  expect((await read()).peak).toBe(0)
  expect(errors).toEqual([])
})

test('a building goes up to hammer blows on its own side of the field, and muting stops it all until the sound is back on', async ({ page }) => {
  test.setTimeout(150_000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  const voices = await recordGameAudio(page)
  await page.addInitScript(() => {
    localStorage.setItem('pixel-repair-lab:locale', 'zh')
    // The side a sound comes from, for every sound of the battle.
    const pans: number[] = []
    Object.assign(window, { pans })
    const make = AudioContext.prototype.createStereoPanner
    AudioContext.prototype.createStereoPanner = function () { const node = make.call(this); setTimeout(() => pans.push(node.pan.value)); return node }
  })
  await page.goto('/#minigames/dragon-claw/6')
  const game = page.getByTestId('dragon-claw')
  await expect(game.getByRole('button', { name: '开战' })).toBeVisible({ timeout: 60_000 })
  await game.getByRole('button', { name: '开战' }).click()
  // Drums and horns open the battle.
  await expect.poll(async () => (await voices()).filter(v => v === 'sawtooth').length, { timeout: 20_000 }).toBeGreaterThanOrEqual(2)
  await page.keyboard.press('Space')
  await page.evaluate(() => { Reflect.get(window, 'pans').length = 0 })
  await game.getByRole('button', { name: '空地 1', exact: true }).click()
  const before = (await voices()).length
  await game.getByRole('button', { name: /^龙爪兵营/ }).click()
  await expect(game.getByRole('button', { name: /^龙爪兵营 1 级/ })).toBeVisible()
  await expect.poll(async () => (await voices()).length - before).toBeGreaterThanOrEqual(11)
  await expect.poll(() => page.evaluate(() => Math.min(0, ...Reflect.get(window, 'pans') as number[]))).toBeLessThan(-.1)

  await game.getByRole('button', { name: '游戏音效' }).click()
  const muted = (await voices()).length
  await game.getByRole('button', { name: '空地 2', exact: true }).click()
  await game.getByRole('button', { name: /^龙爪兵营/ }).last().click()
  await expect(game.getByRole('button', { name: /^龙爪兵营 1 级/ })).toHaveCount(2)
  await page.keyboard.press('Space')
  await page.waitForTimeout(1500)
  expect((await voices()).length).toBe(muted)
  // And back on without a reload.
  await game.getByRole('button', { name: '游戏音效' }).click()
  await page.keyboard.press('Space')
  await game.getByRole('button', { name: '空地 3', exact: true }).click()
  await game.getByRole('button', { name: /^龙爪兵营/ }).last().click()
  await expect.poll(async () => (await voices()).length - muted, { timeout: 20_000 }).toBeGreaterThanOrEqual(11)
  expect(errors).toEqual([])
})

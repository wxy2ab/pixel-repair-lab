import { expect, test, type Page } from '@playwright/test'

test.use({
  reducedMotion: 'no-preference',
  launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
})

async function launchFirstSalvo(page: Page, route: string, title: string) {
  test.slow()
  await page.addInitScript(() => {
    // Keep the last rendered frame readable between simulated clock steps.
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, options?: WebGLContextAttributes) {
      if (id === 'webgl2' && this.dataset.testid === 'flight-3d-canvas') options = { ...options, preserveDrawingBuffer: true }
      return original.call(this, id, options)
    } as typeof original
  })
  await page.goto('/#challenge-zone')
  test.skip(!await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2'))), 'WebGL 2 unavailable')
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await routes.locator(`[data-challenge-route="${route}"]`).click()
  await routes.getByRole('button', { name: title, exact: true }).click()
  const game = page.getByTestId('flight-game')
  const canvas = game.getByTestId('flight-3d-canvas')
  await expect(game.getByTestId('flight-scene')).toHaveAttribute('data-view', '3d', { timeout: 30_000 })

  await game.locator('.flight-market-button').click()
  const shop = game.getByRole('dialog', { name: '金币商店', exact: true })
  // The shop button counted as tap one of the eleven that unlock the test loadout.
  for (let i = 0; i < 10; i++) await shop.getByRole('button', { name: '金币商店', exact: true }).click()
  for (let i = 0; i < 3; i++) await shop.locator('[data-flight-item="missiles"] button').click()
  await shop.getByRole('button', { name: '返回战场' }).click()
  await expect(game.locator('.flight-equipped')).toContainText('导弹齐射 ×3')

  // Read only the WebGL layer. The backdrop, missile bodies and HUD are separate canvases.
  const litPixels = (x: number, y: number, width: number, height: number) =>
    canvas.evaluate((mesh: HTMLCanvasElement, box) => {
      const gl = mesh.getContext('webgl2')!
      const sx = gl.drawingBufferWidth / 480, sy = gl.drawingBufferHeight / 640
      const w = Math.round(box.width * sx), h = Math.round(box.height * sy)
      const pixels = new Uint8Array(w * h * 4)
      gl.readPixels(Math.round(box.x * sx), Math.round((640 - box.y - box.height) * sy), w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      let lit = 0
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i] + pixels[i + 1] + pixels[i + 2] > 30) lit++
      return lit
    }, { x, y, width, height })

  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
  await game.getByRole('button', { name: '起飞', exact: true }).click()
  await page.clock.fastForward(1400)
  await page.clock.fastForward(850)
  await page.clock.runFor(600) // First salvo at 2.4 s in Thunder Dock, 2.6 s in Harbor First Light.
  expect(await litPixels(160, 375, 95, 80)).toBeGreaterThan(10)
  return { game, canvas, litPixels }
}

test('Thunder Dock renders a missile salvo and its impacts on the 3D layer', async ({ page }) => {
  const { game, canvas, litPixels } = await launchFirstSalvo(page, 'plane-fight-arcade', '雷港起飞')
  await page.clock.runFor(800) // Three scouts have just been destroyed on the left.
  const explosions = () => litPixels(68, 180, 135, 125)
  expect(await explosions()).toBeGreaterThan(10)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(explosions).toBe(0)

  await game.getByRole('button', { name: '2D', exact: true }).click()
  await expect(canvas).toHaveCount(0)
  await game.getByRole('button', { name: '3D', exact: true }).click()
  await expect(game.getByTestId('flight-scene')).toHaveAttribute('data-view', '3d')
  expect(await explosions()).toBe(0)
})

test('Harbor First Light renders missile impacts and a clearing pulse around the pilot', async ({ page }) => {
  const { game, litPixels } = await launchFirstSalvo(page, 'flight', '晨港试飞')
  await page.clock.runFor(800) // The left scout was destroyed at (208, 216) and the other missiles have turned away.
  expect(await litPixels(166, 216, 85, 65)).toBeGreaterThan(10)

  // Sample above the stationary pilot, clear of the engine wake and before the next salvo.
  const pulse = () => litPixels(176, 432, 128, 47)
  const before = await pulse()
  await game.getByRole('button', { name: /清弹脉冲/ }).click()
  await page.clock.runFor(150)
  expect(await pulse()).toBeGreaterThan(before + 10)
})

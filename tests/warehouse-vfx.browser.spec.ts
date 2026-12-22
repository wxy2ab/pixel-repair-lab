import { expect, test } from '@playwright/test'

test.use({
  reducedMotion: 'reduce',
  viewport: { width: 880, height: 760 },
  launchOptions: { args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    ...(['darwin', 'win32'].includes(process.platform) ? ['--disable-gpu-compositing'] : []),
  ] },
})

test('Twin Service Bays draws GameFactory particles on a push and delivery, then clears them on undo and restart', async ({ page }) => {
  test.slow()
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '3d'))
  await page.clock.install()
  await page.goto('/#challenge-routes')
  test.skip(!await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2'))), 'WebGL 2 unavailable')
  await page.locator('[data-challenge-route="warehouse"]').click({ timeout: 30_000 })
  await page.locator('[data-route-step="challenge-sokoban-twin-service-bays"] .challenge-route-step-open').click()
  const game = page.locator('.warehouse-challenge')
  const readout = game.getByTestId('warehouse-readout')
  const canvas = game.getByTestId('station-3d-canvas')
  await expect(game.locator('.station-viewport')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  await canvas.scrollIntoViewIfNeeded()
  const probe = await canvas.evaluateHandle((surface: HTMLCanvasElement) => {
    const gl = surface.getContext('webgl2')!
    const draw = gl.drawElementsInstanced.bind(gl)
    const sample = { batches: 0, push: 0, delivery: 0 }
    const pixels = () => {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
      const data = new Uint32Array(w * h)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer))
      return data
    }
    // Sample only the particle draws, excluding the moving crate, seal and sprite overlay.
    gl.drawElementsInstanced = (...args) => {
      const program = gl.getParameter(gl.CURRENT_PROGRAM)
      if (!args[4] || gl.getAttribLocation(program, 'aOffset') < 0 || gl.getAttribLocation(program, 'aParams') < 0) return draw(...args)
      sample.batches++
      const phase = surface.dataset.cargoArrival === '4,1' ? 'delivery' : 'push'
      if (sample[phase] > 5) return draw(...args)
      const before = pixels()
      draw(...args)
      const after = pixels()
      for (let i = 0; i < after.length; i++) if (before[i] !== after[i]) sample[phase]++
    }
    return sample
  })

  await page.clock.pauseAt(await page.evaluate(() => new Date(Date.now() + 1000).toISOString()))
  const up = game.locator('[data-push-direction="up"]')
  const undo = game.getByRole('button', { name: '撤销一步' })
  await game.locator('[data-push-direction="right"]').click({ force: true })
  await up.click({ force: true })
  await expect(readout).toContainText('推箱 1')
  await page.clock.runFor(320)
  expect((await probe.jsonValue()).batches).toBe(0)
  await undo.click({ force: true })
  await expect(readout).toContainText('推箱 0')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.clock.runFor(64)
  expect((await probe.jsonValue()).batches).toBe(0)

  await up.click({ force: true })
  // Let the first push fully expire before sampling the delivery into the right bay.
  await page.clock.runFor(880)
  expect((await probe.jsonValue()).push).toBeGreaterThan(5)
  await up.click({ force: true })
  await expect(readout).toContainText('1/2')
  await page.clock.runFor(320)
  const delivered = await probe.jsonValue()
  expect(delivered.delivery).toBeGreaterThan(5)

  await undo.click({ force: true })
  await expect(readout).toContainText('0/2')
  await page.clock.runFor(160)
  expect((await probe.jsonValue()).batches).toBe(delivered.batches)
  await up.click({ force: true })
  await page.clock.runFor(240)
  const replay = await probe.jsonValue()
  expect(replay.batches).toBeGreaterThan(delivered.batches)
  await game.getByRole('button', { name: '重新开始', exact: true }).click({ force: true })
  await expect(readout).toContainText('步数 0')
  await page.clock.runFor(320)
  expect((await probe.jsonValue()).batches).toBe(replay.batches)
  await expect(canvas).toBeVisible()
})

test('2D skid sparks follow the correct column, then the bay shines until undo', async ({ page }) => {
  test.slow()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '2d'))
  await page.goto('/#challenge-routes')
  await page.locator('[data-challenge-route="warehouse"]').click({ timeout: 30_000 })
  await page.locator('[data-route-step="challenge-sokoban-twin-service-bays"] .challenge-route-step-open').click()
  const game = page.locator('.warehouse-challenge')
  const layer = game.locator('.warehouse-turn-effects')
  await expect(layer).toBeVisible()
  const pixels = (row: number) => layer.evaluate((canvas: HTMLCanvasElement, y) => {
    const { width, height } = canvas
    const data = canvas.getContext('2d')!.getImageData(width * 3.8 / 7, height * y / 6, width * 1.4 / 7, height / 6).data
    return data.some((v, i) => i % 4 === 3 && v > 10)
  }, row)
  await page.clock.install({ time: new Date('2026-02-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-02-01T12:00:01Z'))
  const up = game.locator('[data-push-direction="up"]')
  await game.locator('[data-push-direction="right"]').click({ force: true })
  await page.clock.runFor(320)
  await up.click({ force: true })
  await page.clock.runFor(112)
  expect(await pixels(3)).toBe(true)
  expect(await pixels(1)).toBe(false)
  await page.clock.runFor(320)
  await up.click({ force: true })
  await page.clock.runFor(368)
  expect(await pixels(1)).toBe(true)
  await game.getByRole('button', { name: '撤销一步' }).click({ force: true })
  await page.clock.runFor(64)
  expect(await pixels(1)).toBe(false)
})

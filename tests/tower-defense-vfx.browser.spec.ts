import { expect, test } from '@playwright/test'

test.use({
  reducedMotion: 'reduce',
  viewport: { width: 800, height: 640 },
  launchOptions: { args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    ...(['darwin', 'win32'].includes(process.platform) ? ['--disable-gpu-compositing'] : []),
  ] },
})

test('Riverbend Relay draws GameFactory particles on a pulse volley and clears them on restart', async ({ page }) => {
  test.slow()
  await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '3d'))
  await page.goto('/#challenge-zone')
  test.skip(!await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2'))), 'WebGL 2 unavailable')
  await page.locator('[data-challenge-route="tower-defense"]').click({ timeout: 30_000 })
  await page.locator('[data-route-step="tower-river-relay"] .challenge-route-step-open').click()
  const game = page.getByTestId('tower-game')
  const scene = game.getByTestId('tower-scene')
  await expect(scene).toHaveAttribute('data-view', '3d', { timeout: 30_000 })
  const probe = await scene.getByTestId('tower-3d-canvas').evaluateHandle((canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext('webgl2')!
    const draw = gl.drawElementsInstanced.bind(gl)
    const sample = { batches: 0, changed: 0 }
    const pixels = () => {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
      const data = new Uint32Array(w * h)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer))
      return data
    }
    // Isolate the particle batch from the projectile meshes and the separate sprite overlay.
    gl.drawElementsInstanced = (...args) => {
      const program = gl.getParameter(gl.CURRENT_PROGRAM)
      if (!args[4] || gl.getAttribLocation(program, 'aOffset') < 0 || gl.getAttribLocation(program, 'aParams') < 0) return draw(...args)
      sample.batches++
      if (sample.changed > 5) return draw(...args)
      const before = pixels()
      draw(...args)
      const after = pixels()
      for (let i = 0; i < after.length; i++) if (before[i] !== after[i]) sample.changed++
    }
    return sample
  })

  await page.clock.install({ time: new Date('2026-02-03T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-02-03T12:00:01Z'))
  // Pad A fires on turns two and three. The second hit earns one energy.
  await scene.getByTestId('tower-pad-A').click()
  await game.getByTestId('tower-build-pulse').click()
  await scene.getByTestId('tower-menu-close').click()
  const step = game.getByTestId('tower-step')
  await step.click()
  await expect(game).toHaveAttribute('data-turn', '2')
  await page.clock.runFor(600)
  expect((await probe.jsonValue()).batches).toBe(0)

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await step.click()
  await expect(game).toHaveAttribute('data-turn', '3')
  await expect(game.getByTestId('tower-energy').locator('b')).toHaveText('1')
  await page.clock.runFor(432)
  const volley = await probe.jsonValue()
  expect(volley.changed).toBeGreaterThan(5)

  await game.getByTestId('tower-restart').click()
  await expect(game).toHaveAttribute('data-turn', '0')
  await page.clock.runFor(160)
  expect((await probe.jsonValue()).batches).toBe(volley.batches)
  await expect(scene).toHaveAttribute('data-view', '3d')
})

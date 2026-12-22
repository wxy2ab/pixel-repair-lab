import { expect, test } from '@playwright/test'

test.use({
  reducedMotion: 'no-preference',
  launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
})

test('Harbor Watch renders hits on the deck, freezes on pause and respects motion changes', async ({ page }) => {
  test.slow()
  await page.addInitScript(() => {
    // Encounter seed 2 gives a stationary patrol two kills at 1.85 and 2.45 seconds.
    const original = crypto.getRandomValues.bind(crypto)
    Object.defineProperty(crypto, 'getRandomValues', {
      value(buffer: Uint32Array) {
        if (buffer instanceof Uint32Array && buffer.length === 1) return buffer.fill(8401 ^ 2)
        return original(buffer)
      },
    })
  })
  await page.goto('/#challenge-zone')
  test.skip(!await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2'))), 'WebGL 2 unavailable')
  const routes = page.getByRole('region', { name: '闯关路线', exact: true })
  await routes.locator('[data-challenge-route="survival"]').click()
  await routes.getByRole('button', { name: '潮港抢修', exact: true }).click()
  const game = page.getByTestId('survival-game')
  const scene = game.getByTestId('survival-scene')
  await expect(scene).toHaveAttribute('data-view', '3d', { timeout: 30_000 })

  // The deck and robots also draw instances. Compare actual pixels across a particle batch only.
  const probe = await game.getByTestId('survival-3d-canvas').evaluateHandle((canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext('webgl2')!
    const clear = gl.clear.bind(gl), draw = gl.drawElementsInstanced.bind(gl)
    const sample = { instances: 0, changed: 0 }
    gl.clear = mask => {
      if (mask & gl.COLOR_BUFFER_BIT) sample.instances = 0
      clear(mask)
    }
    gl.drawElementsInstanced = (...args) => {
      const program = gl.getParameter(gl.CURRENT_PROGRAM)
      if (gl.getAttribLocation(program, 'aOffset') < 0) return draw(...args)
      sample.instances += args[4]
      if (sample.changed > 10) return draw(...args)
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
      const pixels = () => {
        const data = new Uint32Array(w * h)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer))
        return data
      }
      const before = pixels()
      draw(...args)
      const after = pixels()
      for (let i = 0; i < after.length; i++) if (before[i] !== after[i]) sample.changed++
    }
    return sample
  })

  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'))
  await game.getByRole('button', { name: '接单出发' }).click()
  await page.clock.fastForward(1700)
  await page.clock.runFor(240)
  const first = await probe.jsonValue()
  expect(first.changed).toBeGreaterThan(10)
  expect(first.instances).toBeGreaterThan(0)
  await page.keyboard.press('p')
  await expect(game).toHaveAttribute('data-phase', 'paused')
  await page.clock.fastForward(1100)
  expect(await probe.jsonValue()).toEqual(first)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(async () => (await probe.jsonValue()).instances).toBe(0)
  await game.getByRole('button', { name: '继续巡防' }).click()
  await page.clock.runFor(700) // Wait for the HUD refresh on tick 51 after the second kill.
  await expect(game.locator('.survival-stats div').filter({ hasText: '击退敌机' }).locator('dd')).toHaveText('2')
  expect((await probe.jsonValue()).instances).toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.clock.runFor(500)
  expect((await probe.jsonValue()).instances).toBeGreaterThan(0)
  await expect(scene).toHaveAttribute('data-view', '3d')
})

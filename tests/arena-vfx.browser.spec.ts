import { expect, test } from '@playwright/test'

test.use({
  reducedMotion: 'reduce',
  viewport: { width: 800, height: 640 },
  launchOptions: { args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    ...(['darwin', 'win32'].includes(process.platform) ? ['--disable-gpu-compositing'] : []),
  ] },
})

test('Brass Bell respects still playback and draws GameFactory particles in flight and on impact', async ({ page }) => {
  test.slow()
  await page.addInitScript(() => {
    localStorage.setItem('pixel-repair-lab:locale', 'en')
    localStorage.setItem('pixel-repair-lab:board-view', '3d')
  })
  await page.goto('/#challenge-browse')
  test.skip(!await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2'))), 'WebGL 2 unavailable')
  await page.locator('[data-challenge-level="challenge-brass-bell-lane"]').click()
  await expect(page.locator('.station-viewport')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  const canvas = page.getByTestId('station-3d-canvas')
  const probe = await canvas.evaluateHandle((surface: HTMLCanvasElement) => {
    const gl = surface.getContext('webgl2')!
    const draw = gl.drawElementsInstanced.bind(gl)
    const sample = { batches: 0, flight: 0, impact: 0, idle: 0 }
    const pixels = () => {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
      const data = new Uint32Array(w * h)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer))
      return data
    }
    // Isolate the particle draw from the board, robot poses and the original pulse meshes.
    gl.drawElementsInstanced = (...args) => {
      const program = gl.getParameter(gl.CURRENT_PROGRAM)
      if (!args[4] || gl.getAttribLocation(program, 'aOffset') < 0 || gl.getAttribLocation(program, 'aParams') < 0) return draw(...args)
      sample.batches++
      const phase = surface.dataset.arenaMotion
      if (!phase) sample.idle++
      if ((phase !== 'flight' && phase !== 'impact') || sample[phase] > 5) return draw(...args)
      const before = pixels()
      draw(...args)
      const after = pixels()
      for (let i = 0; i < after.length; i++) if (after[i] !== before[i]) sample[phase]++
    }
    return sample
  })

  // Without the power chip Bell guards the first pulse, then both robots take a hit.
  await page.locator('#advanced-python').fill('move("right")\nmove("right")\nshoot("right")\nshoot("right")\nshoot("right")')
  const step = page.getByTestId('play-toolbar').getByRole('button', { name: 'Step once' })
  for (let turn = 1; turn <= 3; turn++) {
    await step.click()
    await expect(page.getByTestId('arena-turn')).toHaveText(`Turn ${turn}/12`)
  }
  await expect(canvas).toHaveAttribute('data-robot-action', 'shoot')
  expect((await probe.jsonValue()).batches).toBe(0)

  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(page.getByRole('combobox', { name: 'Attack speed' }).locator('option:checked')).toHaveText('System · 1×')
  await step.click()
  await canvas.scrollIntoViewIfNeeded()
  await expect.poll(async () => {
    const { flight, impact } = await probe.jsonValue()
    return Math.min(flight, impact)
  }, { timeout: 20_000 }).toBeGreaterThan(5)
  await expect(page.locator('[data-robot-id][data-hit]')).toHaveCount(2)
  await expect(step).toBeEnabled({ timeout: 10_000 })
  await expect(canvas).not.toHaveAttribute('data-arena-motion', /.+/)
  expect((await probe.jsonValue()).idle).toBe(0)
})

import { expect, test } from '@playwright/test'
import { RUNNER_TICK_MS } from '../src/shared/runnerTiming'

test.use({
  reducedMotion: 'reduce',
  viewport: { width: 800, height: 640 },
  launchOptions: { args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    ...(['darwin', 'win32'].includes(process.platform) ? ['--disable-gpu-compositing'] : []),
  ] },
})

for (const vertical of [false, true]) {
  const id = vertical ? 'runner-switchyard' : 'runner-rooftop-delivery'
  test(`${id} draws GameFactory particles only with motion enabled and sensor beams off`, async ({ page }) => {
    test.slow()
    await page.addInitScript(() => localStorage.setItem('pixel-repair-lab:board-view', '3d'))
    await page.goto('/#challenge-zone')
    test.skip(!await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2'))), 'WebGL 2 unavailable')
    await page.locator('[data-challenge-route="runner"]').click({ timeout: 30_000 })
    await page.locator(`[data-route-step="${id}"] .challenge-route-step-open`).click()
    const game = page.getByTestId('runner-game')
    const scene = game.getByTestId('runner-scene')
    await expect(scene).toHaveAttribute('data-view', '3d', { timeout: 30_000 })
    const probe = await scene.getByTestId('runner-3d-canvas').evaluateHandle((canvas: HTMLCanvasElement) => {
      const gl = canvas.getContext('webgl2')!
      const draw = gl.drawElementsInstanced.bind(gl)
      const sample = { batches: 0, changed: 0 }
      const pixels = () => {
        const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
        const data = new Uint32Array(w * h)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer))
        return data
      }
      // Compare the frame immediately before and after a particle draw, isolating it from the moving track.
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
    async function maneuver() {
      await game.getByTestId('runner-start').click()
      await page.keyboard.press(vertical ? 'ArrowLeft' : 'ArrowUp')
      await page.clock.runFor(4 * RUNNER_TICK_MS)
      await expect(game).toHaveAttribute(vertical ? 'data-changing' : 'data-grounded', vertical ? 'true' : 'false')
    }
    await maneuver()
    expect((await probe.jsonValue()).batches).toBe(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await maneuver()
    expect((await probe.jsonValue()).changed).toBeGreaterThan(5)

    await game.getByTestId('runner-sensors').check()
    const beams = await probe.jsonValue()
    await page.clock.runFor(4 * RUNNER_TICK_MS)
    expect((await probe.jsonValue()).batches).toBe(beams.batches)
    await expect(scene).toHaveAttribute('data-view', '3d')
  })
}

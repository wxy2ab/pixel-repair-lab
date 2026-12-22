import { expect, test, type Page } from '@playwright/test'

test.use({
  reducedMotion: 'no-preference',
  launchOptions: { args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    ...(['darwin', 'win32'].includes(process.platform) ? ['--disable-gpu-compositing'] : []),
  ] },
})

async function openHall(page: Page, view: '2d' | '3d', level: string) {
  await page.addInitScript(mode => {
    localStorage.setItem('pixel-repair-lab:locale', 'zh')
    localStorage.setItem('pixel-repair-lab:board-view', mode)
  }, view)
  await page.goto('/#challenge-browse')
  await page.locator('#challenge-browse [data-challenge-level="' + level + '"]').click({ timeout: 30_000 })
}

test('the 3D laser draws GameFactory particles, powers down at the switch and returns on reset', async ({ page }) => {
  test.slow()
  await openHall(page, '3d', 'challenge-laser-shortcut')
  test.skip(!await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2'))), 'WebGL 2 unavailable')
  await expect(page.locator('.station-viewport')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 })
  const canvas = page.getByTestId('station-3d-canvas')
  await canvas.scrollIntoViewIfNeeded()
  const probe = await canvas.evaluateHandle((surface: HTMLCanvasElement) => {
    const gl = surface.getContext('webgl2')!
    const draw = gl.drawElementsInstanced.bind(gl), clear = gl.clear.bind(gl)
    const sample = { particles: 0, changed: 0 }
    const pixels = () => {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
      const data = new Uint32Array(w * h)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer))
      return data
    }
    // Count only this frame's GameFactory instances. The static hazard mesh remains a separate draw.
    gl.clear = mask => {
      if (mask & gl.COLOR_BUFFER_BIT && !gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)) sample.particles = 0
      clear(mask)
    }
    gl.drawElementsInstanced = (...args) => {
      const program = gl.getParameter(gl.CURRENT_PROGRAM)
      if (!args[4] || gl.getAttribLocation(program, 'aOffset') < 0 || gl.getAttribLocation(program, 'aParams') < 0) return draw(...args)
      sample.particles += args[4]
      if (sample.changed > 5) return draw(...args)
      const before = pixels()
      draw(...args)
      const after = pixels()
      for (let i = 0; i < after.length; i++) if (before[i] !== after[i]) sample.changed++
    }
    return sample
  })
  await expect.poll(async () => (await probe.jsonValue()).changed).toBeGreaterThan(5)
  const toolbar = page.getByTestId('play-toolbar')
  await page.locator('[data-add-card="up"]').click()
  await toolbar.getByRole('button', { name: '运行', exact: true }).click()
  await expect(page.locator('.laser-status-strip [data-active]')).toHaveAttribute('data-active', 'false')
  await canvas.scrollIntoViewIfNeeded()
  const particles = async () => (await probe.jsonValue()).particles
  await expect.poll(particles).toBe(0)
  await toolbar.getByRole('button', { name: '重置棋盘', exact: true }).click()
  await canvas.scrollIntoViewIfNeeded()
  await expect.poll(particles).toBeGreaterThan(0)
})

test('moving mirrors redirects the 2D glow on both boards and reduced motion preserves the hazard markers', async ({ page }) => {
  test.slow()
  await openHall(page, '2d', 'challenge-laser-mirror-race')
  const layers = page.locator('.mirror-map canvas.laser-turn-effects')
  // The old vertical leg and the new horizontal leg have different floor cells.
  const legs = () => layers.evaluateAll(nodes => nodes.map(node => {
    const layer = node as HTMLCanvasElement
    const w = layer.width / 10, h = layer.height / 7
    if (w < 3 || h < 3) return [false, false]
    return [[3, 2], [5, 3]].map(([x, y]) => {
      const data = layer.getContext('2d')!.getImageData((x + .3) * w, (y + .3) * h, .4 * w, .4 * h).data
      return data.some((value, i) => i % 4 === 3 && value > 10)
    })
  }))
  const cell = (xy: string) => page.locator('[data-mirror-cell="' + xy + '"]')
  await cell('2,4').dragTo(cell('3,4'))
  await page.locator('[data-rotate-mirror="0"]').click()
  await expect.poll(legs).toEqual([[true, false]])
  await cell('4,2').click()
  await cell('3,3').click()
  await page.locator('[data-rotate-mirror="1"]').click()
  await expect.poll(legs).toEqual([[false, true]])

  await page.locator('[data-mirror-command="right"]').click()
  await page.getByTestId('mirror-race-run').click()
  await expect.poll(legs).toEqual([[false, true], [false, true]])
  await expect(page.locator('[data-mirror-racer="bot"]')).toHaveAttribute('data-outcome', 'laser')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(legs).toEqual([[false, false], [false, false]])
  await page.getByRole('slider', { name: '回放进度' }).fill('0')
  await expect(page.locator('.mirror-map [data-x="5"][data-y="3"][data-hazard="laser"] .device-ray')).toHaveCount(4)
  await page.getByTestId('mirror-race-edit').click()
  await expect(cell('3,3')).toHaveAttribute('data-edit-mirror', '1')
})

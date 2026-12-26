import { expect, test } from '@playwright/test'

// The other Kingdom Towers tests force SwiftShader, which bypasses GLSL to HLSL translation on Windows.
if (process.platform === 'win32') test.use({ launchOptions: { args: ['--enable-gpu', '--use-angle=d3d11'] } })
test.setTimeout(120_000)

test('battlefield rendering stays visible when the first wave starts', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 500 })
  await page.addInitScript(() => {
    document.addEventListener('webglcontextlost', event => {
      if (event.target instanceof HTMLCanvasElement) event.target.dataset.contextLost = 'true'
    }, true)
  })
  await page.goto('/games/kingdom-towers/index.html?embed=1&level=1&quality=2')
  await page.getByText('开始布防').click({ timeout: 60_000 })
  await page.locator('.ht-call').click()
  await expect(page.getByTestId('hero-towers')).toHaveAttribute('data-wave', '1')
  const canvas = page.locator('.ht-canvas')
  // Sample the game canvas before the browser clears it. The HTML controls still work over a blank canvas.
  await expect.poll(() => canvas.evaluate(async (surface: HTMLCanvasElement) => {
    await new Promise(requestAnimationFrame)
    const sample = document.createElement('canvas')
    sample.width = sample.height = 16
    const ctx = sample.getContext('2d')!
    ctx.drawImage(surface, 0, 0, 16, 16)
    return new Set(new Uint32Array(ctx.getImageData(0, 0, 16, 16).data.buffer)).size
  }), { timeout: 30_000 }).toBeGreaterThan(32)
  await expect(canvas).not.toHaveAttribute('data-context-lost', 'true')
})

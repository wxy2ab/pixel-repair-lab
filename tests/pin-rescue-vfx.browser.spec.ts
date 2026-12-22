import { expect, test, type Page } from '@playwright/test'
import { vaultHz } from '../src/shared/pinRescue'

test.use({
  reducedMotion: 'no-preference',
  viewport: { width: 390, height: 844 },
  launchOptions: { args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    ...(['darwin', 'win32'].includes(process.platform) ? ['--disable-gpu-compositing'] : []),
  ] },
})

async function openSpringVault(page: Page, webgl = true) {
  await page.addInitScript(enabled => {
    // Keep the transparent overlay readable between simulated frames, including while paused.
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, id: string, options?: WebGLContextAttributes) {
      if (!enabled && id.includes('webgl')) return null
      if (id === 'webgl2' && this.matches('.pin-vault-fx')) options = { ...options, preserveDrawingBuffer: true }
      return original.call(this, id, options)
    } as typeof original
  }, webgl)
  await page.goto('/#challenge-zone')
  const route = page.getByRole('region', { name: '闯关路线', exact: true })
  await route.locator('[data-challenge-route="pin-rescue"]').click({ timeout: 30_000 })
  await route.getByRole('button', { name: '泉眼金库', exact: true }).click()
  const vault = page.getByTestId('pin-rescue')
  await expect(vault).toHaveAttribute('data-phase', 'ready')
  return vault
}

test('Spring Vault freezes GameFactory particles on pause and clears them on restart', async ({ page }) => {
  test.slow()
  const vault = await openSpringVault(page)
  test.skip(!await page.evaluate(() => Boolean(document.createElement('canvas').getContext('webgl2'))), 'WebGL 2 unavailable')
  const probe = await page.evaluateHandle(() => {
    const draw = WebGL2RenderingContext.prototype.drawElementsInstanced
    let gl: WebGL2RenderingContext | undefined, batches = 0
    WebGL2RenderingContext.prototype.drawElementsInstanced = function (...args) {
      if (args[4] && this.canvas instanceof HTMLCanvasElement && this.canvas.matches('.pin-vault-fx')) {
        const program = this.getParameter(this.CURRENT_PROGRAM)
        if (this.getAttribLocation(program, 'aOffset') >= 0 && this.getAttribLocation(program, 'aParams') >= 0) {
          gl = this
          batches++
        }
      }
      return draw.apply(this, args)
    }
    return () => {
      if (!gl) return { batches, lit: 0 }
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, pixels = new Uint8Array(w * h * 4)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      let lit = 0
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) lit++
      return { batches, lit }
    }
  })
  const sample = () => probe.evaluate(read => read())
  const advance = () => page.clock.runFor(Math.ceil(4 * 1000 / vaultHz))
  await page.clock.install({ time: new Date('2026-02-03T12:00:00Z') })
  await page.clock.pauseAt(new Date('2026-02-03T12:00:01Z'))
  await vault.getByRole('button', { name: '开始挑战' }).click()
  await vault.getByRole('button', { name: '拔清泉仓针' }).click()
  await advance()
  const splash = await sample()
  expect(splash.lit).toBeGreaterThan(5)
  await vault.getByRole('button', { name: '暂停' }).click()
  await page.clock.runFor(1000)
  expect(await sample()).toEqual(splash)
  await vault.getByRole('button', { name: '重新开始' }).click()
  await advance()
  expect(await sample()).toEqual({ batches: splash.batches, lit: 0 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await advance()
  await vault.getByRole('button', { name: '拔清泉仓针' }).click()
  await advance()
  expect((await sample()).batches).toBe(splash.batches)
})

test('Spring Vault stays playable without WebGL', async ({ page }) => {
  test.slow()
  const vault = await openSpringVault(page, false)
  await vault.getByRole('button', { name: '开始挑战' }).click()
  await vault.getByRole('button', { name: '拔清泉仓针' }).click()
  await vault.getByRole('button', { name: '拔熔岩仓针' }).click()
  await expect(vault.getByRole('status')).toContainText('可以放金')
  await vault.getByRole('button', { name: '拔金币仓针' }).click()
  await expect(vault).toHaveAttribute('data-status', 'won')
})

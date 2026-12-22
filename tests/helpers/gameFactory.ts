import type { Locator } from '@playwright/test'

export function gameFactoryProbe(canvas: Locator) {
  return canvas.evaluateHandle((surface: HTMLCanvasElement) => {
    const gl = surface.getContext('webgl2')!
    const draw = gl.drawElementsInstanced.bind(gl), clear = gl.clear.bind(gl)
    const sample = { particles: 0, changed: 0 }
    const pixels = () => {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
      const data = new Uint32Array(w * h)
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer))
      return data
    }
    // Count only this frame's GameFactory instances. Ignore static board meshes.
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
}

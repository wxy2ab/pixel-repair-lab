// Run from the host project so its Three.js revision also drives the preview.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'

async function preview(input, output) {
  if (process.argv.length !== 4 || !input?.endsWith('.mjs') || !output?.endsWith('.png')) {
    throw Error('Usage: node preview.mjs <effect.mjs> <new-preview.png>')
  }
  if (existsSync(output)) throw Error('Output already exists: ' + output)
  const project = createRequire(resolve('package.json'))
  const { chromium } = project('playwright')
  const build = dirname(project.resolve('three'))
  const origin = 'https://eteru.invalid/'
  const scripts = new Map([
    [origin + 'effect.mjs', readFileSync(input)],
    [origin + 'three.module.js', readFileSync(join(build, 'three.module.js'))],
    [origin + 'three.core.js', readFileSync(join(build, 'three.core.js'))],
  ])
  const channels = process.env.PLAYWRIGHT_CHANNEL ? [process.env.PLAYWRIGHT_CHANNEL] : [undefined, 'chrome', 'msedge']
  let browser, failure
  for (const channel of channels) {
    try {
      browser = await chromium.launch({ channel, headless: true })
      break
    } catch (error) { failure = error }
  }
  if (!browser) throw failure
  try {
    const page = await browser.newPage({ serviceWorkers: 'block' })
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
    // Serve only the exported file and the host library. No HTTP server or CDN.
    await page.route('**/*', route => {
      const url = route.request().url()
      if (url === origin) return route.fulfill({ contentType: 'text/html', body:
        '<!doctype html><script type="importmap">{"imports":{"three":"/three.module.js"}}</script>' })
      if (scripts.has(url)) return route.fulfill({ contentType: 'text/javascript', body: scripts.get(url) })
      return route.abort()
    })
    await page.goto(origin)
    const { png, ...stats } = await page.evaluate(async () => {
      const T = await import('three')
      const { createEffect } = await import('/effect.mjs')
      const width = 448, height = 384
      const sheet = document.createElement('canvas')
      sheet.width = width * 3
      sheet.height = height + 26
      const ctx = sheet.getContext('2d', { willReadFrequently: true })
      ctx.fillStyle = '#0b101d'
      ctx.fillRect(0, 0, sheet.width, sheet.height)
      ctx.font = '14px monospace'
      ctx.fillStyle = '#b6c4df'
      const renderer = new T.WebGLRenderer({ antialias: true })
      renderer.setSize(width, height)
      renderer.setClearColor(0x101625)
      const gl = renderer.getContext()
      const scene = new T.Scene()
      const camera = new T.PerspectiveCamera(36, width / height, 0.035, 260)
      camera.position.set(0, 6.9, 13)
      camera.lookAt(0, 2.38, 0)
      const fx = createEffect()
      scene.add(fx.group, new T.HemisphereLight(0xffffff, 0x8899bb, 2))
      const times = [0.15, 0.48, 0.77].map(t => fx.duration * t)
      const pixels = []
      try {
        for (const [i, time] of times.entries()) {
          if (!(time > 0 && Number.isFinite(time))) throw Error('Invalid effect duration')
          fx.update(time)
          renderer.render(scene, camera)
          if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('WebGL render failed')
          const x = width * i
          ctx.drawImage(renderer.domElement, x, 0)
          const data = ctx.getImageData(x, 0, width, height).data
          let count = 0
          for (let j = 0; j < data.length; j += 4) {
            if (Math.abs(data[j] - 16) + Math.abs(data[j + 1] - 22) + Math.abs(data[j + 2] - 37) > 3) count++
          }
          pixels.push(count)
          ctx.fillText(time.toFixed(3) + ' s', x + 12, height + 18)
        }
        if (!pixels.some(Boolean)) throw Error('All samples are blank. Check the camera and timing.')
      } finally {
        scene.remove(fx.group)
        fx.dispose()
        renderer.dispose()
      }
      return { png: sheet.toDataURL(), three: T.REVISION, pixels, afterDispose: { ...renderer.info.memory } }
    })
    if (errors.length) throw Error(errors.join('\n'))
    mkdirSync(dirname(output), { recursive: true })
    writeFileSync(output, Buffer.from(png.split(',')[1], 'base64'), { flag: 'wx' })
    console.log(JSON.stringify({ output, ...stats }))
  } finally { await browser.close() }
}

preview(...process.argv.slice(2)).catch(err => { console.error(err.message); process.exitCode = 1 })

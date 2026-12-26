// Films a handful of Eteru effects, which are made for Three.js, into sheets of pictures that Kingdom Guardian plays in Babylon.js.
//   PLAYWRIGHT_CHANNEL=chrome node --import tsx scripts/bake-kingdom-guardian-fx.mjs [name ...]
// Each sheet holds the light and colour of its frames above and how much each of them covers below, so that glow can be added to
// whatever lies behind it while smoke hides it. The licence of the effects goes along with the sheets.
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FLIPS } from '../src/web/minigames/kingdom-guardian/fx/flips.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), out = join(root, 'src/web/minigames/kingdom-guardian/fx'), only = process.argv.slice(2)
const names = Object.keys(FLIPS).filter(name => !only.length || only.includes(name)), work = mkdtempSync(join(tmpdir(), 'kingdom-guardian-fx-'))
const need = createRequire(join(root, 'package.json')), { chromium } = need('playwright'), three = dirname(need.resolve('three'))
mkdirSync(out, { recursive: true })
let browser
try {
  const files = new Map([['/three.module.js', readFileSync(join(three, 'three.module.js'))], ['/three.core.js', readFileSync(join(three, 'three.core.js'))]])
  for (const name of names) {
    execFileSync(process.execPath, [join(root, '.agents/skills/eteru-vfx/scripts/eteru.mjs'), 'export', String(FLIPS[name].preset), name + '.mjs', '--seed', '42'], { cwd: work, stdio: ['ignore', 'ignore', 'inherit'] })
    files.set(`/${name}.mjs`, readFileSync(join(work, name + '.mjs')))
  }
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  const page = await browser.newPage(), errors = []
  page.on('pageerror', error => errors.push(error.message)); page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  await page.route('**/*', route => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><script type="importmap">{"imports":{"three":"/three.module.js"}}</script>' })
    return files.has(pathname) ? route.fulfill({ contentType: 'text/javascript', body: files.get(pathname) }) : route.abort()
  })
  await page.goto('https://eteru.invalid/')
  for (const name of names) {
    const url = await page.evaluate(async ({ name, flip }) => {
      const T = await import('three'), { createEffect } = await import(`/${name}.mjs`), [cols, rows] = flip.grid, [wide, tall] = flip.size, w = Math.floor(1024 / cols), h = Math.floor(1024 / rows), over = 2
      const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(w * over, h * over, false)
      const scene = new T.Scene(), camera = new T.OrthographicCamera(-wide / 2, wide / 2, tall - flip.low, -flip.low, .1, 200), pitch = flip.pitch ?? .66
      camera.position.set(0, Math.sin(pitch) * 60, Math.cos(pitch) * 60); camera.lookAt(0, 0, 0); scene.add(new T.HemisphereLight(0xffffff, 0x8899bb, 2))
      const fx = createEffect({ repeat: false }); scene.add(fx.group)
      const cell = document.createElement('canvas'); cell.width = w; cell.height = h; const small = cell.getContext('2d', { willReadFrequently: true })
      const sheet = document.createElement('canvas'); sheet.width = w * cols; sheet.height = h * rows * 2; const all = sheet.getContext('2d', { alpha: false }); all.fillRect(0, 0, sheet.width, sheet.height)
      const shot = tone => { renderer.setClearColor(tone, 1); renderer.render(scene, camera); small.drawImage(renderer.domElement, 0, 0, w, h); return small.getImageData(0, 0, w, h).data }
      // Seen before black there is only its own light; before grey, what is missing tells how much it covers.
      const count = cols * rows, grey = 0x80, [from, to] = flip.time
      for (let k = 0; k < count; k++) {
        fx.update(from + (to - from) * k / (count - 1))
        const dark = shot(0x000000), light = shot(0x808080), colour = small.createImageData(w, h), cover = small.createImageData(w, h), last = 1 - Math.max(0, (k / (count - 1) - .86) / .14)
        for (let i = 0; i < dark.length; i += 4) {
          // Nothing may touch the edge of its cell, or it would be seen as a box.
          const px = i / 4 % w / w, py = Math.floor(i / 4 / w) / h, edge = Math.min(1, Math.min(px, 1 - px, flip.open ? 1 : py, 1 - py) * 14) * last
          let hidden = 0; for (let c = 0; c < 3; c++) { colour.data[i + c] = dark[i + c] * edge; hidden += (1 - Math.max(0, light[i + c] - dark[i + c]) / grey) / 3 }
          cover.data[i] = cover.data[i + 1] = cover.data[i + 2] = Math.max(0, Math.min(1, hidden)) * 255 * edge; colour.data[i + 3] = cover.data[i + 3] = 255
        }
        const x = k % cols * w, y = Math.floor(k / cols) * h; all.putImageData(colour, x, y); all.putImageData(cover, x, h * rows + y)
      }
      scene.remove(fx.group); fx.dispose(); renderer.dispose(); renderer.forceContextLoss()
      return sheet.toDataURL('image/webp', .8)
    }, { name, flip: FLIPS[name] })
    if (!url.startsWith('data:image/webp')) throw Error('This browser cannot write WebP')
    const bytes = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(join(out, name + '.webp'), bytes); console.log(name.padEnd(9), Math.round(bytes.length / 1024) + ' kB')
  }
  if (errors.length) throw Error(errors.join('\n'))
  copyFileSync(join(work, 'ETERU-NOTICES.txt'), join(out, 'ETERU-NOTICES.txt'))
} finally { await browser?.close(); rmSync(work, { recursive: true, force: true }) }

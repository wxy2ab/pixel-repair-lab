// node games/interstellar-defense/dev/take-faces.mjs [address of a running dev server] : stores the portraits of all voices, see faces.ts.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'

const from = process.argv[2] ?? 'http://localhost:5173', to = new URL('../../../src/web/minigames/interstellar-defense/theatre/faces/', import.meta.url)
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
try {
  const page = await browser.newPage()
  await page.goto(from + '/games/interstellar-defense/dev/theatre.html?faces'); await page.waitForFunction(() => document.body.dataset.ready === 'faces', null, { timeout: 180000 })
  const faces = await page.evaluate(() => window.faces); let sum = 0
  await mkdir(to, { recursive: true })
  for (const [name, src] of Object.entries(faces)) { const data = Buffer.from(src.split(',')[1], 'base64'); sum += data.length; await writeFile(new URL(name + '.webp', to), data) }
  console.log(Object.keys(faces).length + ' portraits, ' + Math.round(sum / 1024) + ' KiB')
} finally { await browser.close() }

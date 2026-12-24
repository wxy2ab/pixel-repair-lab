// Sample sheets for the models of Star Claw Legion, drawn with the game's own camera and paint:
//   node scripts/star-claw-sheet.mjs star-human/rifle star-human/barracks      one or several models
//   node scripts/star-claw-sheet.mjs star-swarm                                a whole folder
// Pictures land in test-results-models/star-claw/<model>.png. Needs Chrome (or a Playwright browser).
import { mkdir, readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { build } from 'esbuild'
import { loadSculta } from 'sculta-3d'
import { pack } from './sculta-pack.mjs'

const root = fileURLToPath(new URL('../', import.meta.url)), out = resolve(root, 'test-results-models/star-claw')
/** Hulls keep their edges, whatever has grown is round. The same numbers are used in src/web/minigames/star-claw/render.ts. */
const CREASE = { 'star-human': 32, 'star-swarm': 64, 'star-radiant': 46, 'star-dark': 20, 'star-meteor': 26, 'star-neutral': 32 }
const wanted = []
for (const arg of process.argv.slice(2)) {
  if (arg.includes('/')) wanted.push(arg)
  else wanted.push(...(await readdir(resolve(root, 'models', arg))).filter(f => f.endsWith('.sculta')).map(f => arg + '/' + f.slice(0, -7)))
}
if (!wanted.length) throw Error('Usage: node scripts/star-claw-sheet.mjs <folder | folder/model> ...')
const engine = await loadSculta(), models = []
let bad = 0
for (const id of wanted) {
  const session = engine.createSession()
  try {
    const source = await readFile(resolve(root, 'models', id + '.sculta'), 'utf8'), report = session.eval(source, { strict: true })
    if (!report.ok) throw Error(report.text)
    for (const [name, part] of Object.entries(report.parts)) if (!part.watertight || !part.consistent_winding || part.degenerate_faces || part.nan_verts) throw Error('Invalid geometry in ' + name)
    const { groups, triangles } = await pack(session.exportSceneBytes('glb'))
    models.push({ id, title: /^# title (.+)$/m.exec(source)?.[1] ?? '', triangles, crease: CREASE[id.split('/')[0]] ?? 32, shapes: groups })
    console.log(`${id}  ${triangles} triangles  [${Object.keys(groups).join(', ')}]`)
  } catch (error) { bad++; console.error('FAILED ' + id + ': ' + error.message) } finally { session.free() }
}
if (models.length) {
  const bundle = await build({ entryPoints: [resolve(root, 'scripts/star-claw-sheet-page.ts')], bundle: true, write: false, platform: 'browser', define: { MODELS: 'window.MODELS' } })
  await mkdir(out, { recursive: true })
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1500, height: 900 } })
    page.on('pageerror', error => { bad++; console.error('PAGE ' + error.message) })
    page.on('console', message => { if (message.type() === 'error') console.error('PAGE ' + message.text().slice(0, 600)) })
    await page.setContent('<body></body>')
    await page.evaluate(data => { window.MODELS = data }, models)
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    await page.waitForFunction(() => window.ready, null, { timeout: 60000 })
    for (const { id } of models) {
      const file = resolve(out, id.split('/')[1] + '.png')
      await page.locator('#sheet-' + id.split('/')[1]).screenshot({ path: file })
      console.log('→ ' + file)
    }
  } finally { await browser.close() }
}
if (bad) process.exit(1)

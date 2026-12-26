// Takes the small pictures of Kingdom Towers from its own models: heroes (a row each, a column for each step of growth), rivals (one row
// in RIVAL_ORDER), tricks and troops (twelve to a row in TRICK_ORDER and TROOP_ORDER) and rewards (ten to a row in the order of the hall).
// Name one to take only that.
// `title` takes something else: a dozen moments of the battle on the title page, wide and upright, each wide one also cut as a cover. No two
// battles are alike, so they are put into release/ for somebody to choose from.
import { mkdir, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { chromium } from 'playwright'

const SHEETS = { heroes: 'src/web/minigames/kingdom-towers/portraits.webp', rivals: 'src/web/minigames/kingdom-towers/rivals.webp', tricks: 'src/web/minigames/kingdom-towers/tricks.webp', troops: 'src/web/minigames/kingdom-towers/troops.webp', rewards: 'games/kingdom-towers/art/wardrobe.webp' }
const wanted = process.argv.slice(2).filter(name => name in SHEETS || name === 'title'), names = wanted.length ? wanted : Object.keys(SHEETS), TITLES = 'release/kingdom-towers/title'
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), loader: 'ts', contents: `
    import { Studio } from './src/web/minigames/kingdom-towers/showroom/studio'
    import { Title } from './src/web/minigames/kingdom-towers/title/title'
    let studio
    export async function take(name) { studio ??= new Studio(document.body.appendChild(document.createElement('canvas'))); return (await studio[name]()).toDataURL('image/webp', .93) }
    const cut = (from, x, w, h, width, height) => { const c = document.createElement('canvas'); c.width = width; c.height = height; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(from, x, 0, w, h, 0, 0, width, height); return c.toDataURL('image/webp', .82) }
    export async function title(width, height, many) {
      const canvas = document.body.appendChild(document.createElement('canvas')), scene = new Title(canvas, { quality: 3, keep: true }), out = []; canvas.style.cssText = \`width:\${width}px;height:\${height}px;display:block\`; scene.resize(width, height)
      for (let k = 0; k < 900 && !(scene.view.stage.scene.isReady() && k > 5); k++) { scene.frame(0); await new Promise(done => setTimeout(done, 16)) }
      for (let k = 0; out.length < many; k++) { scene.frame(1 / 30); if (k > 60 && k % 13 === 0) out.push([cut(canvas, 0, canvas.width, canvas.height, width, height), width > height ? cut(canvas, canvas.width / 16, canvas.height / .6, canvas.height, 1120, 672) : null]); if (k % 5 === 0) await new Promise(done => setTimeout(done, 0)) }
      scene.view.dispose(); canvas.remove(); return out
    }
  ` },
  bundle: true, format: 'iife', globalName: 'studio', write: false, jsx: 'automatic', minify: true, target: 'es2022', define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false' }, loader: { '.webp': 'empty' },
})
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome', args: process.platform === 'darwin' ? ['--use-angle=metal', '--ignore-gpu-blocklist'] : ['--ignore-gpu-blocklist'] })
try {
  const page = await browser.newPage({ viewport: { width: 1000, height: 1000 }, offline: true }); page.on('pageerror', e => console.error(e.message)); await page.setContent('<!doctype html><body style="margin:0"></body>'); await page.addScriptTag({ content: outputFiles[0].text })
  for (const name of names) {
    if (name === 'title') {
      await mkdir(TITLES, { recursive: true }); const keep = (file, data) => writeFile(`${TITLES}/${file}.webp`, Buffer.from(data.split(',')[1], 'base64'))
      for (const [shape, width, height] of [['wide', 1600, 900], ['tall', 720, 1280]]) for (const [k, [still, cover]] of (await page.evaluate(([w, h]) => window.studio.title(w, h, 12), [width, height])).entries()) { const no = String(k + 1).padStart(2, '0'); await keep(`${shape}-${no}`, still); if (cover) await keep(`cover-${no}`, cover) }
      console.log(name, '→', TITLES + '/'); continue
    }
    const encoded = await page.evaluate(n => window.studio.take(n), name); if (!encoded.startsWith('data:image/webp;base64,')) throw Error('WebP is not available')
    const bytes = Buffer.from(encoded.split(',')[1], 'base64'); await writeFile(SHEETS[name], bytes); console.log(name, '→', SHEETS[name], Math.round(bytes.length / 1024) + ' KB')
  }
} finally { await browser.close() }

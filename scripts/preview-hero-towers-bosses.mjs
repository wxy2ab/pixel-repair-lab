// Standalone model viewer. No checkpoint or game profile is created.
import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = file => readFile(resolve(root, file), 'utf8')
const dir = 'games/hero-towers/'
const geometry = JSON.parse(await read('src/web/minigames/hero-towers/sculpts.generated.json'))
const shapes = {}, labels = {}
for (const [id, mesh] of Object.entries(geometry)) {
  if (!/^lord\d\d[ab]$/.test(id)) continue
  shapes[id] = mesh
  const first = (await read('models/hero-towers/' + id + '.sculta')).split('\n')[0]
  const [zh, en] = first.split(' / ').map(title => title.split(' · ').pop().trim())
  labels[id] = { zh, en }
}
const js = await build({
  absWorkingDir: root, bundle: true, minify: true, write: false, target: 'es2022',
  entryPoints: [dir + 'boss-gallery.ts'],
})
const html = await read(dir + 'boss-gallery.html')
const license = await read('node_modules/three/LICENSE')
const out = resolve(root,'test-results-models/hero-towers')
await mkdir(out,{recursive:true})
await writeFile(resolve(out,'boss-gallery.html'), html.replace('<!-- stage -->', () =>
  '<script type="application/json" id="models">' + JSON.stringify({shapes,labels}) + '</script>\n' +
  '<script>' + js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script') + '</script>\n' +
  '<script type="text/plain" id="license">' + license + '</script>'))
console.log('Hero Towers · ' + Object.keys(shapes).length + ' forms · test-results-models/hero-towers/boss-gallery.html')

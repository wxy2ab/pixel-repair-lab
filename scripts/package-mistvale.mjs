// Bundle the playable directory as one movable HTML file, without a server.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

const root = new URL('../games/mistvale/', import.meta.url)
const out = new URL('../release/Mistvale.html', import.meta.url)
const text = path => readFile(new URL(path, root), 'utf8')
let page = await text('index.html')
for (const [tag, path] of page.matchAll(/<link rel="stylesheet" href="([\w-]+\.css)">/g)) {
  const css = await text(path)
  page = page.replace(tag, () => '<style>\n' + css + '\n</style>')
}
for (const [tag, path] of page.matchAll(/<script src="([\w-]+\.js)"><\/script>/g)) {
  const source = await text(path)
  if (/<\/script/i.test(source)) throw new Error('Embedded script delimiter in ' + path)
  // The first line names the file. Opponent matches start their threads from these texts.
  page = page.replace(tag, () => '<script>\n// file: ' + path + '\n' + source + '\n</script>')
}
for (const name of await readdir(new URL('art/', root))) {
  if (!/\.(png|svg)$/.test(name)) continue
  const path = 'art/' + name
  if (!page.includes(path)) throw new Error('Unused asset ' + path)
  const content = await readFile(new URL(path, root))
  const mime = name.endsWith('.svg') ? 'svg+xml' : 'png'
  page = page.replaceAll(path, 'data:image/' + mime + ';base64,' + content.toString('base64'))
}
if (/art\/[^'"]{1,40}\.(png|svg)|<script src=|<link rel="stylesheet"/.test(page)) {
  throw new Error('Unbundled resources found')
}
await mkdir(new URL('./', out), { recursive: true })
// The standalone game must work even when moved without its sibling
// files. Store trusted markup as inert JSON until the player opens trials.
await import('./package-mistvale-front.mjs')
const trial = await readFile(new URL('Mistvale-Front.html', out), 'utf8')
const embedded = JSON.stringify(trial).replaceAll('<', '\\u003c')
page = page.replace('</body>', () => '<script type="application/json" id="legion-bundle">' + embedded + '</script>\n</body>')
await writeFile(out, page)
console.log(fileURLToPath(out))

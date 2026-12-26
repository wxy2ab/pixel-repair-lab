import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { standaloneGamePage } from './hero-towers.ts'

const root = new URL('../', import.meta.url)
const dir = new URL('release/kingdom-towers/', root)
const html = await standaloneGamePage(fileURLToPath(root), 'kingdom-towers')
// The rules are shared with Hero Towers; its view is not. Whoever imports something of that view brings a second 3D engine along.
if (html.includes('__THREE__')) throw Error('three.js has got into Kingdom Towers: look for an import from the view of Hero Towers')
await mkdir(dir, { recursive: true })
await writeFile(new URL('index.html', dir), html)
console.log('Kingdom Towers · release/kingdom-towers/index.html (' + (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MiB)')

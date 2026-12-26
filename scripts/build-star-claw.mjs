import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { standaloneGamePage } from './hero-towers.ts'

const root = new URL('../', import.meta.url)
const dir = new URL('release/star-claw/', root)
const html = await standaloneGamePage(fileURLToPath(root), 'star-claw')
await mkdir(dir, { recursive: true })
await writeFile(new URL('index.html', dir), html)
console.log('Star Claw Legion · release/star-claw/index.html (' + (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MiB)')

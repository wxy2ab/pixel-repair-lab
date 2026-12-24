import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { standaloneGamePage } from './hero-towers.ts'

const root = new URL('../', import.meta.url)
const dir = new URL('release/dragon-claw/', root)
const html = await standaloneGamePage(fileURLToPath(root), 'dragon-claw')
await mkdir(dir, { recursive: true })
await writeFile(new URL('index.html', dir), html)
console.log('Dragon Claw Legion · release/dragon-claw/index.html (' + (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MiB)')

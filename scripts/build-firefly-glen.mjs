import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { standaloneGamePage } from './hero-towers.ts'

const root = new URL('../', import.meta.url)
const dir = new URL('release/firefly-glen/', root)
const html = await standaloneGamePage(fileURLToPath(root), 'firefly-glen')
await mkdir(dir, { recursive: true })
await writeFile(new URL('index.html', dir), html)
await copyFile(new URL('games/firefly-glen/guide.txt', root), new URL('guide.txt', dir))
console.log('Firefly Glen · release/firefly-glen/index.html (' + (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MiB)')

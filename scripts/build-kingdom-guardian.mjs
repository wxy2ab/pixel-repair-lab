import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { standaloneGamePage } from './hero-towers.ts'

const root = new URL('../', import.meta.url)
const dir = new URL('release/kingdom-guardian/', root)
const html = await standaloneGamePage(fileURLToPath(root), 'kingdom-guardian')
await mkdir(dir, { recursive: true })
await writeFile(new URL('index.html', dir), html)
console.log('Kingdom Guardian · release/kingdom-guardian/index.html (' + (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MiB)')

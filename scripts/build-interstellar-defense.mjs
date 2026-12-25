import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { standaloneGamePage } from './hero-towers.ts'

const root = new URL('../', import.meta.url)
const dir = new URL('release/interstellar-defense/', root)
const html = await standaloneGamePage(fileURLToPath(root), 'interstellar-defense')
await mkdir(dir, { recursive: true })
await writeFile(new URL('index.html', dir), html)
console.log('Interstellar Defense · release/interstellar-defense/index.html (' + (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MiB)')

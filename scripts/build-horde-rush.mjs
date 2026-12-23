import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { standaloneGamePage } from './hero-towers.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const out = resolve(root, 'release/horde-rush')
const html = await standaloneGamePage(root, 'horde-rush')
await mkdir(out, { recursive: true })
const file = resolve(out, 'index.html')
await writeFile(file, html)
console.log('Legion TD · ' + file + ' (' + (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MiB)')

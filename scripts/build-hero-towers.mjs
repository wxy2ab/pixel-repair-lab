import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { heroTowersPage } from './hero-towers.ts'

const root = fileURLToPath(new URL('../', import.meta.url))
const out = resolve(root, 'release/hero-towers')
const html = await heroTowersPage(root)
await mkdir(out, { recursive: true })
const file = resolve(out, 'index.html')
await writeFile(file, html)
// Bookmarks for the original model viewer now open the same gated codex and storage as the game.
await writeFile(resolve(out, 'boss-gallery.html'), '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=./index.html#bosses"><title>首领图鉴 · Boss Codex</title><a href="./index.html#bosses">首领图鉴 · Boss Codex</a>')
console.log('Hero Towers · ' + file + ' (' + (Buffer.byteLength(html) / 1048576).toFixed(1) + ' MiB)')

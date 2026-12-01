import { copyFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { fetchVerifiedFile } from './verified-download.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const duck = 'https://cdn.jsdelivr.net/npm/@duckdb/duckdb-wasm@1.32.0/dist/'
const arrow = 'https://cdn.jsdelivr.net/npm/apache-arrow@17.0.0/'
const files = [
  ['duckdb-browser-blocking.mjs', duck + 'duckdb-browser-blocking.mjs', 'ad9fce671ad42dce96a9b2410efc44d6d8fc54f34f44450fe4ffbd9094759bbb'],
  ['Arrow.cjs', arrow + 'Arrow.esnext.min.js', '27acb81b1b1b5cf96785deca75da60d05e2267b84b59e8e7e26ea131c8ed587f'],
  ['duckdb-mvp.wasm', duck + 'duckdb-mvp.wasm', '45d72a81fba8e57693d890da837c7041310e385e75619a8559839b15388dfe97'],
  ['LICENSE-DuckDB', 'https://raw.githubusercontent.com/duckdb/duckdb-wasm/v1.32.0/LICENSE', '7e17fd31249fa875cb3b1c5e05c6c3e99b75509f6a2804ca176c217834de1dcb'],
  ['LICENSE-Arrow', arrow + 'LICENSE.txt', '229dbe29e4e1344e95172f6f3a4277ec0da5c7850cb03897c47f3a24b7afce08'],
  ['NOTICE-Arrow', arrow + 'NOTICE.txt', 'b62ea242642d3a18f1e29b0c1fe082415a6943fe158ee22b48cff3762f354009'],
]

export async function prepareBrowserDuckDB(offline) {
  const cache = join(root, '.portable-cache', 'duckdb-wasm-1.32.0')
  const folder = join(offline, 'duckdb')
  await mkdir(folder, { recursive: true })
  await Promise.all(files.map(async ([name, source, hash]) => {
    const file = await fetchVerifiedFile(source, join(cache, name), hash)
    if (!name.endsWith('.cjs') && !name.endsWith('.mjs')) await copyFile(file, join(folder, name))
  }))
  // The blocking binding runs inside the existing lab worker. Bundle Arrow locally too.
  await build({
    entryPoints: [fileURLToPath(new URL('./warehouse-sql.js', import.meta.url))],
    outfile: join(folder, 'warehouse-sql.js'), bundle: true, minify: true,
    platform: 'browser', format: 'iife', globalName: 'warehouseSQL', legalComments: 'eof',
    logOverride: { 'direct-eval': 'silent' },
    alias: { 'duckdb-wasm': join(cache, files[0][0]), 'apache-arrow': join(cache, files[1][0]) },
  })
}

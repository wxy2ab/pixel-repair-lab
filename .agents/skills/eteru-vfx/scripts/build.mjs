// Maintainers only. Run against a trusted checkout with its build dependencies installed.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { brotliCompressSync, constants } from 'node:zlib'
import assert from 'node:assert/strict'

const revision = 'a97ab4e24a1271d50e88bcffe0e766b4805c3331'
if (process.argv.length !== 3) throw Error('Usage: node build.mjs <Eteru checkout>')
const root = resolve(process.argv[2])
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim()
assert.equal(git('rev-parse', 'HEAD'), revision)
assert.equal(git('status', '--porcelain', '--', 'src', 'scripts', 'vendor', 'LICENSE', 'NOTICE', 'package.json'), '')
const upstream = file => pathToFileURL(resolve(root, file))
const assets = new URL('../assets/', import.meta.url)
const save = (name, data) => writeFileSync(new URL(name, assets), brotliCompressSync(JSON.stringify(data), {
  params: { [constants.BROTLI_PARAM_QUALITY]: 6, [constants.BROTLI_PARAM_LGWIN]: 24 },
}))
const { entryOf, settings, stateOf, toRecord, exportDoc } = await import(upstream('src/api/index.js'))
const { effects } = await import(upstream('src/catalog/collection.js'))
const { kindsOf, packKeyForKind } = await import(upstream('src/core/registry.js'))
const { styles } = await import(upstream('src/core/document/state.js'))
const { placeholder, renderModule } = await import(upstream('src/export/module.js'))
const { makeTemplate } = await import(upstream('scripts/assets.mjs'))
const { setLanguage } = await import(upstream('src/i18n/runtime.js'))
const { description } = await import(upstream('src/i18n/catalogText.js'))
await setLanguage('zh')

// Preserve the upstream per-kind modules byte-for-byte. Many share identical
// esbuild sections, so store each section once and rejoin only the selected ones.
const pieces = new Map(), templates = [], byKinds = new Map()
const token = JSON.stringify(placeholder)
async function templateFor(state) {
  const kinds = [...new Set(kindsOf(state))].sort()
  // makeTemplate links the same classic runtime for all classic layer names.
  // Keep individual form modules and non-classic kinds distinct.
  const runtimes = kinds.map(k => !k.startsWith('form:') && packKeyForKind(k) === 'classic' ? 'classic' : k)
  const key = [...new Set(runtimes)].sort().join(',')
  if (byKinds.has(key)) return byKinds.get(key)
  const text = await makeTemplate(kinds)
  const parts = text.split(/(?=^\/\/ (?:src|vendor)\/|^\/\/ effect\.mjs)/m)
  const indices = parts.map(part => {
    if (!pieces.has(part)) pieces.set(part, pieces.size)
    return pieces.get(part)
  })
  const restored = parts.join('')
  assert.equal(restored.replace(token, () => JSON.stringify(JSON.stringify(state))), renderModule(text, state))
  assert.equal((await exportDoc(state.id, 'threejs-module', { template: text })).files[0].data, renderModule(text, state))
  const index = templates.push(indices) - 1
  byKinds.set(key, index)
  return index
}

const rows = [], patches = new Map()
for (const effect of effects) {
  const { id, key, type, role, element, playback, tags, summary } = entryOf(effect)
  const { state, resolved } = await settings(id)
  const record = toRecord(resolved)
  const template = await templateFor(state)
  const variants = {}
  for (const style of Object.keys(styles)) {
    if (style === state.style) continue
    const styled = stateOf(record, { style })
    const delta = Object.entries(styled).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(state[k]))
    const patch = JSON.stringify(Object.fromEntries(delta))
    if (!patches.has(patch)) patches.set(patch, patches.size)
    variants[style] = patches.get(patch)
  }
  const zh = description(state.name)
  rows.push({ key, type, role, element, playback, tags, summary, zh, state, variants, template })
}
assert.equal(new Set(rows.map(row => row.state.id)).size, 5016)
save('catalog.json.br', { revision, rows, patches: [...patches.keys()].map(s => JSON.parse(s)) })
save('modules.json.br', { revision, token, templates, pieces: [...pieces.keys()] })
for (const name of ['LICENSE', 'NOTICE', 'vendor/three.LICENSE.txt', 'vendor/nixie-fx.LICENSE.txt', 'vendor/watercolor-plants.LICENSE.txt']) {
  const text = readFileSync(upstream(name), 'utf8').replaceAll('\r\n', '\n')
  writeFileSync(new URL(name.split('/').pop(), assets), text)
}
console.log(rows.length, 'presets,', templates.length, 'templates,', pieces.size, 'unique sections')

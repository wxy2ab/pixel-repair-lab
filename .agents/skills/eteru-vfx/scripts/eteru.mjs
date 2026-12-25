import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { parseArgs } from 'node:util'
import { brotliDecompressSync } from 'node:zlib'

const usage = `node eteru.mjs search <keywords...> [--mode once|loop|still] [--limit 10]
node eteru.mjs show <ID or key>
node eteru.mjs export <ID or key> <project/path/name.mjs> [--style toon] [--seed 42] [--seconds 1.2] [--colors "#17518c,#2baeff,#efffff"]`
const asset = file => readFileSync(new URL('../assets/' + file, import.meta.url))
const unpack = file => JSON.parse(brotliDecompressSync(asset(file + '.json.br')))
const seconds = s => s.duration / (s.energy * s.rate)
const link = s => 'https://sunnev.github.io/Eteru-ThreeJS-VFX/?fx=' + s.id + '&seed=' + s.seed

// The Chinese prose sometimes describes the action without naming the effect.
const termsZh = new Map(Object.entries({
  传送门: 'portal', 护盾: 'shield', 结界: 'barrier', 光环: 'aura', 治疗: 'heal', 召唤: 'summon',
  拖尾: 'trail', 闪电: 'lightning', 连锁闪电: 'chain lightning', 落雷: 'lightning strike',
  光束: 'beam', 激光: 'laser', 斩击: 'slash', 爆炸: 'explosion', 冲击波: 'shockwave',
  冰霜新星: 'frost nova', 冰霜: 'frost', 潮汐之心: 'heart of the tide', 凤凰: 'phoenix',
  火球: 'fireball', 火焰: 'fire', 烟雾: 'smoke', 火花: 'sparks', 天气: 'weather',
}))

function search(rows, query, { mode, limit = '10' }) {
  if (!/^[1-9]\d*$/.test(limit) || +limit > 100) throw Error('Use --limit 1..100')
  if (mode !== undefined && !['once', 'loop', 'still'].includes(mode)) throw Error('Invalid --mode')
  const text = query.trim().toLowerCase()
  if (!text && !mode) throw Error(usage)
  const words = text.split(/\s+/)
  const terms = words.map(term => termsZh.get(term) ?? term)
  const phrase = terms.join(' ')
  const results = []
  for (const row of rows) {
    const { state: s, key, zh, type, role, element, tags, playback, summary } = row
    if (mode && mode !== playback) continue
    const name = s.short.toLowerCase()
    const fields = [s.kind, ...s.mods, type, role, element, ...tags].join(' ').toLowerCase()
    const all = [s.id, name, key, fields, s.name, summary, zh].join(' ').toLowerCase()
    if (!terms.every((word, i) => all.includes(word) || all.includes(words[i]))) continue
    const score = (name === phrase || String(s.id) === text ? 100 : 0) +
      terms.reduce((sum, word) => sum + (name.includes(word) ? 4 : fields.includes(word) ? 2 : 0), 0)
    results.push({ row, score })
  }
  results.sort((a, b) => b.score - a.score || a.row.state.id - b.row.state.id)
  console.log(results.length + ' matches / ' + rows.length + ' presets')
  for (const { row: { state: s, playback, type, zh } } of results.slice(0, +limit)) {
    console.log([s.id, s.short, type, playback, seconds(s).toFixed(2) + 's', zh].join(' | '))
  }
}

function customize({ state, variants }, patches, { style, seed, seconds: duration, colors }) {
  if (style !== undefined && style !== state.style && !Object.hasOwn(variants, style)) {
    throw Error('Styles: ' + [state.style, ...Object.keys(variants)].join(', '))
  }
  const s = { ...state, ...patches[variants[style]] }
  if (seed !== undefined) {
    if (!/^\d+$/.test(seed) || +seed > 4294967295) throw Error('Use --seed 0..4294967295')
    s.seed = +seed
  }
  if (duration !== undefined) {
    if (!(+duration >= 0.1 && +duration <= 120)) throw Error('Use --seconds 0.1..120')
    s.clipSeconds = +duration
    s.rate = s.duration / (s.energy * s.clipSeconds)
  }
  if (colors !== undefined) {
    const palette = colors.split(',').map(c => c.trim())
    if (palette.length !== 3 || !palette.every(c => /^#[\da-f]{6}$/i.test(c))) {
      throw Error('Use three #rrggbb colors in shadow, body, highlight order')
    }
    s.colors = palette
  }
  return s
}

// Check the whole set before writing. Reject symlinks, traversal and local edits.
function writeSet(output, files) {
  const root = realpathSync('.')
  const path = relative(root, resolve(root, output))
  if (!path || isAbsolute(path) || path.split(sep)[0] === '..') throw Error('Choose a path inside the current project')
  let dir = root
  for (const part of dirname(path).split(sep)) {
    dir = join(dir, part)
    const info = lstatSync(dir, { throwIfNoEntry: false })
    if (info && !info.isDirectory()) throw Error('Expected a directory without symlinks: ' + dir)
  }
  const missing = []
  for (const [name, text] of Object.entries(files)) {
    const file = join(dir, name)
    const info = lstatSync(file, { throwIfNoEntry: false })
    if (!info) missing.push([file, text])
    else if (!info.isFile() || readFileSync(file, 'utf8').replaceAll('\r\n', '\n') !== text.replaceAll('\r\n', '\n')) {
      throw Error('File differs. Choose another name or review local edits: ' + file)
    }
  }
  mkdirSync(dir, { recursive: true })
  for (const [file, text] of missing) writeFileSync(file, text, { flag: 'wx' })
  return missing.length
}

function main([command, ...args]) {
  if (!command || command === '--help') return console.log(usage)
  const flags = { search: ['mode', 'limit'], show: [], export: ['style', 'seed', 'seconds', 'colors'] }
  if (!Object.hasOwn(flags, command)) throw Error(usage)
  const options = Object.fromEntries(flags[command].map(k => [k, { type: 'string' }]))
  const { values, positionals } = parseArgs({ args, options, allowPositionals: true })
  const { revision, rows, patches } = unpack('catalog')
  if (command === 'search') return search(rows, positionals.join(' '), values)
  if (positionals.length !== (command === 'show' ? 1 : 2)) throw Error(usage)
  const [ref, output] = positionals
  const row = rows.find(r => String(r.state.id) === ref.replace(/^fx:/, '') || r.key === ref.replace(/^key:/, ''))
  if (!row) throw Error('Unknown preset: ' + ref)
  const { state, variants, template, ...meta } = row
  if (command === 'show') {
    console.log(JSON.stringify({ ...meta, url: link(state), seconds: seconds(state), settings: state }, null, 2))
    return
  }
  const name = basename(output)
  if (!/^[\w-]+\.mjs$/.test(name)) throw Error('Choose a filename such as frost-nova.mjs')
  const s = customize(row, patches, values)
  const modules = unpack('modules')
  if (modules.revision !== revision) throw Error('Inconsistent Eteru assets')
  const source = modules.templates[template].map(i => modules.pieces[i]).join('')
  const parts = source.split(modules.token)
  if (parts.length !== 2) throw Error('Invalid Eteru template')
  const project = { format: 'eteru-threejs-vfx-v1', author: 'SunneV', settings: s }
  const files = {
    [name]: parts[0] + JSON.stringify(JSON.stringify(s)) + parts[1],
    [name.replace(/\.mjs$/, '.json')]: JSON.stringify(project, null, 2) + '\n',
    [name.replace(/\.mjs$/, '.d.mts')]: asset('effect.d.mts').toString(),
    'ETERU-NOTICES.txt': ['NOTICE', 'LICENSE', 'three.LICENSE.txt', 'nixie-fx.LICENSE.txt', 'watercolor-plants.LICENSE.txt']
      .map(file => file + '\n\n' + asset(file).toString().trimEnd()).join('\n\n') + '\n',
  }
  const added = writeSet(output, files)
  console.log(JSON.stringify({ output, added, id: s.id, name: s.short, seed: s.seed, style: s.style,
    seconds: seconds(s), repeat: s.repeat, bytes: Buffer.byteLength(files[name]) }))
}

try { main(process.argv.slice(2)) }
catch (err) { console.error(err.message); process.exitCode = 1 }

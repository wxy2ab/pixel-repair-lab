// Compile Sculta-Pipe on the development machine. Published builds only
// consume the indexed, flat-colour meshes, even when opened via file://.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadSculta } from 'sculta-3d'
import { pack } from './sculta-pack.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const targets = {
  cinderwatch: 'public/minigames/cinderwatch/game/11-sculpts.generated.js',
  station: 'src/web/station3d/sculpts.generated.json',
  arcade: 'src/web/arcade-sculpts.generated.json',
  'hero-towers': 'src/web/minigames/hero-towers/sculpts.generated.json',
  'horde-rush': 'src/web/minigames/horde-rush/sculpts.generated.json',
  'flying-dragon-legion': 'src/web/minigames/flying-dragon-legion/assets',
  'dragon-claw': 'src/web/minigames/dragon-claw/sculpts.generated.json',
  'firefly-glen': 'src/web/minigames/firefly-glen/sculpts.generated.json',
  'firefly-isles': 'src/web/minigames/firefly-glen/isles.generated.json',
  'star-human': 'src/web/minigames/star-claw/human.generated.json',
  'star-swarm': 'src/web/minigames/star-claw/swarm.generated.json',
  'star-radiant': 'src/web/minigames/star-claw/radiant.generated.json',
  'star-dark': 'src/web/minigames/star-claw/dark.generated.json',
  'star-meteor': 'src/web/minigames/star-claw/meteor.generated.json',
  'star-neutral': 'src/web/minigames/star-claw/neutral.generated.json',
}
const [mode, filter] = process.argv.slice(2)
if (!['build', 'preview', 'check'].includes(mode) || (mode !== 'preview' && filter && !Object.hasOwn(targets, filter))) {
  throw Error('Usage: node scripts/sculta.mjs build | check | preview [folder/model]')
}
const engine = await loadSculta()
const gallery = []
// A folder may borrow models from another one through its borrowed.json, so
// two games can share a source without loading each other's whole library.
const compiled = new Map()
async function compileOnce(id) {
  if (!compiled.has(id)) compiled.set(id, await compile(id))
  return compiled.get(id)
}

async function compile(id) {
  const session = engine.createSession()
  try {
    const source = await readFile(resolve(root, 'models', id + '.sculta'), 'utf8')
    const report = session.eval(source, { strict: true })
    if (!report.ok) throw Error(report.text)
    for (const [name, part] of Object.entries(report.parts)) {
      if (!part.watertight || !part.consistent_winding || part.degenerate_faces || part.nan_verts) {
        throw Error('Invalid geometry in ' + name)
      }
    }
    const glb = session.exportSceneBytes('glb')
    // Preserve the entire binary scene for Babylon, including smooth normals and material channels.
    if (id.startsWith('flying-dragon-legion/') && mode !== 'preview') {
      out.set(resolve(root, targets['flying-dragon-legion'], id.split('/')[1] + '.glb'), Buffer.from(glb))
      return
    }
    const { groups, triangles } = await pack(glb)
    console.log(`${id}  ${triangles} triangles  [${Object.keys(groups).join(', ')}]`)
    if (mode === 'preview') {
      const base = resolve(root, 'test-results-models', id)
      await mkdir(dirname(base), { recursive: true })
      await writeFile(base + '.glb', glb)
      await writeFile(base + '.png', session.exportScenePngBytes(640, 'iso'))
      await writeFile(base + '-quad.png', session.exportScenePngBytes(960, 'quad'))
      const titles = /^# title (.+)$/m.exec(source)?.[1].trim().split(' / ') ?? []
      gallery.push({ id, titles, triangles, joints: Object.keys(groups), glb: Buffer.from(glb).toString('base64') })
    }
    return groups
  } catch (error) {
    throw Error(id + ': ' + error.message, { cause: error })
  } finally { session.free() }
}

const out = new Map()
let count = 0
for (const [dir, dest] of Object.entries(targets)) {
  if (mode !== 'preview' && filter && filter !== dir) continue
  const models = Object.create(null)
  const files = await readdir(resolve(root, 'models', dir))
  for (const file of files.sort()) {
    if (!file.endsWith('.sculta')) continue
    const key = file.slice(0, -7), id = dir + '/' + key
    if (filter && filter !== dir && filter !== id) continue
    if (!/^[a-z][a-z0-9-]*$/.test(key)) throw Error('Invalid model name ' + file)
    models[key] = await compileOnce(id)
    count++
  }
  if (mode !== 'preview' && files.includes('borrowed.json')) {
    const lists = JSON.parse(await readFile(resolve(root, 'models', dir, 'borrowed.json'), 'utf8'))
    for (const [from, names] of Object.entries(lists)) for (const name of [...names].sort()) {
      if (models[name]) throw Error(`${dir} borrows ${from}/${name} but already has a model of that name`)
      models[name] = await compileOnce(from + '/' + name)
    }
  }
  if (mode === 'preview' || dir === 'flying-dragon-legion') continue
  const content = JSON.stringify(models).replaceAll('},{', '},\n{')
  out.set(resolve(root, dest), dir === 'cinderwatch'
    ? '// Generated from models/cinderwatch by npm run models:build\nconst SCULPTS = ' + content + ';\n'
    : content + '\n')
}
if (!count) throw Error('No matching model: ' + filter)
if (mode === 'preview') {
  // A self-contained browser viewer also works from a file:// folder.
  const { build } = await import('esbuild')
  const bundle = await build({ entryPoints: [resolve(root, 'scripts/sculta-viewer.mjs')],
    bundle: true, minify: true, write: false, platform: 'browser' })
  const template = await readFile(resolve(root, 'scripts/sculta-viewer.html'), 'utf8')
  const page = template.replace('/*VIEWER*/', () => bundle.outputFiles[0].text)
    .replace('/*DATA*/', () => JSON.stringify(gallery).replaceAll('<', '\\u003c'))
  const dest = resolve(root, 'test-results-models', filter ? 'selection.html' : 'index.html')
  await writeFile(dest, page)
  console.log('PNG, GLB & 3D viewer →', dest)
}
for (const [path, data] of out) {
  if (Buffer.isBuffer(data)) {
    if (mode === 'build') {
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, data)
    } else if (!data.equals(await readFile(path))) throw Error('Outdated GLB ' + path)
    continue
  }
  if (mode === 'build') await writeFile(path, data)
  else if ((await readFile(path, 'utf8')).replaceAll('\r\n', '\n') !== data) {
    throw Error('Outdated ' + path + '. Run npm run models:build')
  }
}

import { copyFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetchVerifiedFile } from './verified-download.mjs'
import { modelSource } from './labs.mjs'
import { prepareBrowserDuckDB } from './browser-duckdb.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const version = '0.29.3'
const base = `https://cdn.jsdelivr.net/pyodide/v${version}/full/`
const core = {
  'pyodide.js': '718d40f1c015dd25ec724cc8fc4e2325d6a45a92ae225121ff6953f224a16f72',
  'pyodide.asm.js': '1263f02b5b26099b96112378156f242dd98b39a8201ba7765e5fe3d455c5ce91',
  'pyodide.asm.wasm': 'e2f4ee75b325e35eb31bfb8c613d4dd5098f5502c156a97847686875b5025480',
  'python_stdlib.zip': '4298b6ee445cb724c3973437da47789752b9e6ff4e26619026b283ec801fc46b',
  'pyodide-lock.json': '3256ffc76388de0e37f4b34d42ab484268d1afc675179ff97b2a5bb14f84ccac',
}

export async function prepareBrowserLabs(offline) {
  const cache = join(root, '.portable-cache', 'pyodide-' + version)
  const runtime = join(offline, 'python')
  const labs = join(offline, 'labs')
  await Promise.all([mkdir(runtime, { recursive: true }), mkdir(join(labs, 'fixtures'), { recursive: true })])
  async function bundle(name, digest, url = base + name) {
    const verified = await fetchVerifiedFile(url, join(cache, name), digest)
    await copyFile(verified, join(runtime, name))
  }
  await Promise.all(Object.entries(core).map(([name, digest]) => bundle(name, digest)))
  const { packages } = JSON.parse(await readFile(join(runtime, 'pyodide-lock.json'), 'utf8'))
  const required = new Set(['numpy', 'pandas', 'sqlite3', 'opencv-python'])
  // Set iteration includes transitive dependencies added during the loop.
  for (const name of required) for (const dependency of packages[name].depends) required.add(dependency)
  await Promise.all([...required].map(name => bundle(packages[name].file_name, packages[name].sha256)))
  await bundle('LICENSE', '1f256ecad192880510e84ad60474eab7589218784b9a50bc7ceee34c2b91f1d5',
    `https://raw.githubusercontent.com/pyodide/pyodide/${version}/LICENSE`)
  const files = ['runner.py', 'vision_course.py', 'data_course.py', 'fixtures/station-readings.json',
    'fixtures/astronaut.png', 'fixtures/labrador.jpg', 'README.md', 'YOLOX-LICENSE.txt']
  await Promise.all(files.map(file => copyFile(join(root, 'labs', file), join(labs, file))))
  await copyFile(await modelSource(join(root, '.portable-cache/labs')), join(labs, 'model.onnx'))
  await copyFile(new URL('./labs-worker.js', import.meta.url), join(offline, 'labs-worker.js'))
  await prepareBrowserDuckDB(offline)
}

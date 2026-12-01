import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { buildCommon, run } from './portable/game.mjs'
import { prepareLabs } from './portable/labs.mjs'
import { NODE_VERSION } from './portable/node-runtime.mjs'
import { fetchVerifiedFile } from './portable/verified-download.mjs'

const project = fileURLToPath(new URL('../', import.meta.url))
const { values } = parseArgs({ options: {
  output: { type: 'string', default: 'release' }, cache: { type: 'string', default: '.portable-cache' },
  help: { type: 'boolean', short: 'h' },
} })
if (values.help) {
  console.log('node scripts/package-windows.mjs [--output DIRECTORY] [--cache DIRECTORY]\nBuild the offline Windows x64 app on Windows x64.')
  process.exit(0)
}
if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Build the Windows app on Windows with x64 Node.js.')

const output = resolve(values.output)
const cache = resolve(values.cache)
const { version } = JSON.parse(await readFile(join(project, 'package.json'), 'utf8'))
const name = `PixelRepairLab-${version}-windows-x64`
const nodeFolder = `node-v${NODE_VERSION}-win-x64`
const nodeZip = nodeFolder + '.zip'
// From the Node release's SHASUMS256.txt; a runtime upgrade requires a new checksum.
const nodeDigest = { '22.23.5': '4a191082e9706866830379d577d2cc8a50c776fcd9436a8d061b063ed0d9a0e3' }[NODE_VERSION]
const system = process.env.SystemRoot
const tar = join(system, 'System32', 'tar.exe')
const compiler = join(system, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
await mkdir(output, { recursive: true })
const work = await mkdtemp(join(output, '.windows-'))
if (dirname(work) !== output) throw new Error('Unexpected build directory')
try {
  const app = join(work, name)
  const game = join(app, 'game')
  const runtime = join(app, 'runtime')
  const pythonHome = join(runtime, 'python')
  const python = join(pythonHome, 'python.exe')
  await mkdir(pythonHome, { recursive: true })
  await buildCommon(game)

  const node = await fetchVerifiedFile(`https://nodejs.org/dist/v${NODE_VERSION}/${nodeZip}`, join(cache, 'node', nodeZip), nodeDigest)
  await run(tar, ['-xf', node, '-C', runtime, '--strip-components=1', nodeFolder + '/node.exe', nodeFolder + '/LICENSE'])
  await prepareLabs('windows-x64', game, join(cache, 'labs'))
  const labs = join(game, 'labs')
  const offline = join(labs, 'portable')
  await run(tar, ['-xf', join(offline, 'python.tar.gz'), '-C', pythonHome, '--strip-components=1'])
  await run(python, ['-I', '-B', '-m', 'pip', '--isolated', '--disable-pip-version-check', 'install',
    '--no-index', '--no-cache-dir', '--no-compile', '--no-warn-script-location', '--require-hashes',
    '--find-links', join(offline, 'wheels'), '-r', join(offline, 'requirements.lock')])
  await rm(offline, { recursive: true })
  await rm(join(labs, 'prepare.sh'))

  const icon = join(work, 'Sprout.ico')
  await run(python, ['-I', '-B', join(project, 'scripts/windows/make-icon.py'), join(project, 'src/web/station3d/sprout-portrait.webp'), icon])
  const exe = join(app, 'PixelRepairLab.exe')
  await run(compiler, ['/nologo', '/codepage:65001', '/target:winexe', '/platform:x64', '/optimize+', '/win32icon:' + icon,
    '/out:' + exe, '/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll', join(project, 'scripts/windows/Launcher.cs')])
  await run(process.execPath, [join(project, 'scripts/windows/smoke-app.mjs'), exe])
  const archive = join(work, name + '.zip')
  await run(tar, ['-acf', archive, '-C', work, name])
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(archive)) hash.update(chunk)
  const sum = hash.digest('hex')
  await writeFile(archive + '.sha256', `${sum}  ${name}.zip\n`)
  await rename(archive, join(output, name + '.zip'))
  await rename(archive + '.sha256', join(output, name + '.zip.sha256'))
  const size = (await stat(join(output, name + '.zip'))).size
  console.log(`${join(output, name + '.zip')} (${Math.round(size / 1048576)} MiB)`)
} finally {
  await rm(work, { recursive: true, force: true, maxRetries: 3 })
}

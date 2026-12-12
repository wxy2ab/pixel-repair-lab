import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { access, copyFile, cp, mkdir, mkdtemp, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { reserveMobileVersion } from '../mobile-version.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const template = path.join(root, 'native/harmony')
const website = path.join(root, 'dist-standalone')
const release = path.join(root, 'release')
const { values } = parseArgs({ options: { prepare: { type: 'boolean' } } })

// All command arguments are fixed. The Windows SDK supplies batch launchers.
function runTool(name, args, cwd) {
  const options = { cwd, stdio: 'inherit', windowsHide: true }
  if (process.platform === 'win32') {
    execFileSync('cmd.exe', ['/d', '/c', [name, ...args].join(' ')], options)
  } else {
    execFileSync(name, args, options)
  }
}

async function build() {
  for (const asset of ['index.html', 'offline/home.json', 'offline/levels.json', 'offline/labs-worker.js']) {
    await access(path.join(website, asset))
  }
  const version = await reserveMobileVersion(path.join(template, 'AppScope/app.json5'), 'harmony')
  console.log(`HarmonyOS version ${version.name} (${version.code})`)
  const cache = path.join(tmpdir(), 'pixel-repair-harmony-build')
  const parent = values.prepare ? release : cache
  await mkdir(parent, { recursive: true })
  const project = await mkdtemp(path.join(parent, 'PixelRepairLab-harmony-project-'))
  try {
    await cp(template, project, {
      recursive: true,
      filter: source => !['.idea', '.hvigor', '.preview', 'oh_modules', 'build', 'local.properties'].includes(path.basename(source))
        && !/\.version-(?:lock|tmp)$/.test(source),
    })
    await writeFile(path.join(project, 'AppScope/app.json5'), version.source)
    const raw = path.join(project, 'entry/src/main/resources/rawfile')
    await mkdir(raw, { recursive: true })
    await cp(website, path.join(raw, 'site'), { recursive: true })
    await copyFile(path.join(root, 'native/android/assets/android-shell/downloads.js'), path.join(raw, 'downloads.js'))
    if (values.prepare) {
      console.log('Open this project in DevEco Studio to configure device signing and run the app:\n' + project)
      return
    }

    runTool('ohpm', ['install'], project)
    runTool('hvigorw', ['--mode', 'module', '-p', 'module=entry@default', '-p', 'product=default',
      '-p', 'buildMode=release', 'assembleHap', '--no-daemon'], project)
    const out = path.join(project, 'entry/build/default/outputs/default')
    const files = await readdir(out)
    const hap = files.find(file => file.endsWith('-signed.hap')) ?? files.find(file => file.endsWith('-unsigned.hap'))
    if (!hap) throw new Error('Hvigor did not produce an entry HAP in ' + out)
    const signing = hap.endsWith('-signed.hap') ? 'signed' : 'unsigned'
    const name = 'PixelRepairLab-' + version.name + '-harmony-' + signing + '.hap'
    await mkdir(release, { recursive: true })
    const output = path.join(release, name)
    const staged = output + '.' + process.pid + '.tmp'
    try {
      await copyFile(path.join(out, hap), staged)
      const digest = createHash('sha256')
      for await (const chunk of createReadStream(staged)) digest.update(chunk)
      await rename(staged, output)
      await writeFile(output + '.sha256', digest.digest('hex') + '  ' + name + '\n')
    } finally {
      await rm(staged, { force: true })
    }
    console.log('HarmonyOS ' + signing + ' HAP: ' + output)
  } finally {
    if (!values.prepare) await rm(project, { recursive: true, force: true })
  }
}

build().catch(error => { console.error(error.message); process.exitCode = 1 })

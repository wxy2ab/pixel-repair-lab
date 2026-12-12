import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants, createReadStream } from 'node:fs'
import { access, copyFile, cp, mkdir, mkdtemp, readdir, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { reserveMobileVersion } from '../mobile-version.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const shell = path.join(root, 'native/android')
const { values } = parseArgs({ options: {
  assets: { type: 'string', default: path.join(root, 'dist-standalone') },
  output: { type: 'string' },
  release: { type: 'boolean', default: false },
  help: { type: 'boolean', default: false },
} })
if (values.help) {
  console.log('node scripts/android/build.mjs [--assets dist-standalone] [--output game.apk] [--release]')
  console.log('Requires JDK 17+, Android SDK Platform 35 and Build Tools 35.0.0 (ANDROID_HOME).')
  console.log('Release signing: ANDROID_KEYSTORE, ANDROID_KEY_ALIAS, ANDROID_STORE_PASSWORD, optional ANDROID_KEY_PASSWORD.')
  process.exit(0)
}

const isWindows = process.platform === 'win32'
const executable = name => isWindows ? name + '.exe' : name
function javaTool(name) {
  return process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', executable(name)) : executable(name)
}
function run(program, args) {
  const result = spawnSync(program, args, { stdio: 'inherit', windowsHide: true })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(path.basename(program) + ' exited with ' + result.status)
}
async function ensureFile(file, message) {
  try { await access(file, constants.R_OK) } catch { throw new Error(message + ': ' + file) }
}

async function build() {
  const website = path.resolve(values.assets)
  await ensureFile(path.join(website, 'index.html'), 'Build the standalone website first')
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT
  if (!sdk) throw new Error('Set ANDROID_HOME to the directory containing the Android SDK.')
  const buildTools = path.join(sdk, 'build-tools', process.env.ANDROID_BUILD_TOOLS_VERSION || '35.0.0')
  const platform = path.join(sdk, 'platforms/android-35/android.jar')
  const aapt = path.join(buildTools, executable('aapt2'))
  await ensureFile(aapt, 'Android SDK Build Tools missing')
  await ensureFile(platform, 'Android SDK Platform 35 missing')

  const mode = values.release ? 'release' : 'debug'
  const cache = path.join(root, '.portable-cache/android-build')
  let key = process.env.ANDROID_KEYSTORE
  let alias = process.env.ANDROID_KEY_ALIAS
  let storePass = 'env:ANDROID_STORE_PASSWORD'
  let keyPass = process.env.ANDROID_KEY_PASSWORD ? 'env:ANDROID_KEY_PASSWORD' : storePass
  if (values.release) {
    if (!key || !alias || !process.env.ANDROID_STORE_PASSWORD) throw new Error('Release signing requires ANDROID_KEYSTORE, ANDROID_KEY_ALIAS and ANDROID_STORE_PASSWORD.')
    await ensureFile(key, 'Signing keystore missing')
  } else {
    key = path.join(homedir(), '.android/debug.keystore')
    alias = 'androiddebugkey'
    storePass = keyPass = 'pass:android'
    try { await access(key) } catch {
      await mkdir(path.dirname(key), { recursive: true })
      run(javaTool('keytool'), ['-genkeypair', '-keystore', key, '-storepass', 'android', '-keypass', 'android', '-alias', alias,
        '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-dname', 'CN=Android Debug,O=Android,C=US'])
    }
  }
  await mkdir(cache, { recursive: true })
  const temp = await mkdtemp(path.join(cache, 'apk-'))
  try {
    const version = await reserveMobileVersion(path.join(shell, 'AndroidManifest.xml'), 'android')
    const output = path.resolve(values.output || path.join(root, 'release', 'PixelRepairLab-android-' + version.name + '-' + mode + '.apk'))
    const manifest = path.join(temp, 'AndroidManifest.xml')
    await writeFile(manifest, version.source)
    console.log(`Android version ${version.name} (${version.code})`)
    const compiled = path.join(temp, 'resources.zip')
    const unsigned = path.join(temp, 'unsigned.apk')
    const aligned = path.join(temp, 'aligned.apk')
    const signed = path.join(temp, 'signed.apk')
    const generated = path.join(temp, 'generated')
    const classes = path.join(temp, 'classes')
    const dex = path.join(temp, 'dex')
    const jar = path.join(temp, 'classes.jar')
    for (const dir of [generated, classes, dex]) await mkdir(dir)
    run(aapt, ['compile', '--dir', path.join(shell, 'res'), '-o', compiled])
    run(aapt, ['link', '-I', platform, '--manifest', manifest, '--java', generated,
      ...(values.release ? [] : ['--debug-mode']), '-o', unsigned, compiled])
    const packagePath = 'org/pixelrepairlab/game'
    const source = path.join(shell, 'src', packagePath)
    const java = (await readdir(source)).filter(name => name.endsWith('.java')).map(name => path.join(source, name))
    run(javaTool('javac'), ['--release', '8', '-encoding', 'UTF-8', '-classpath', platform, '-d', classes,
      path.join(generated, packagePath, 'R.java'), ...java])
    run(javaTool('jar'), ['cf', jar, '-C', classes, '.'])
    run(javaTool('java'), ['-cp', path.join(buildTools, 'lib/d8.jar'), 'com.android.tools.r8.D8',
      '--min-api', '26', '--lib', platform, '--output', dex, jar])
    // AAPT2 for Windows writes backslashes in nested asset names. jar always writes Android's slash paths.
    const assets = path.join(temp, 'assets')
    await cp(website, assets, { recursive: true })
    await cp(path.join(shell, 'assets/android-shell'), path.join(assets, 'android-shell'),
      { recursive: true, force: false, errorOnExist: true })
    run(javaTool('jar'), ['uf', unsigned, '-C', dex, 'classes.dex', '-C', temp, 'assets'])
    run(path.join(buildTools, executable('zipalign')), ['-f', '4', unsigned, aligned])
    const signer = path.join(buildTools, 'lib/apksigner.jar')
    run(javaTool('java'), ['-jar', signer, 'sign', '--ks', key, '--ks-key-alias', alias, '--ks-pass', storePass,
      '--key-pass', keyPass, '--out', signed, aligned])
    run(javaTool('java'), ['-jar', signer, 'verify', '--verbose', signed])
    await mkdir(path.dirname(output), { recursive: true })
    // Stage next to the target so even a cross-volume output keeps the previous APK until the build succeeds.
    const staged = output + '.' + process.pid + '.tmp'
    try { await copyFile(signed, staged); await rename(staged, output) } finally { await rm(staged, { force: true }) }
    const digest = createHash('sha256')
    for await (const chunk of createReadStream(signed)) digest.update(chunk)
    await writeFile(output + '.sha256', digest.digest('hex') + '  ' + path.basename(output) + '\n')
    console.log('Android ' + mode + ' APK: ' + output)
  } finally {
    if (path.dirname(temp) !== cache) throw new Error('Unexpected Android build directory')
    await rm(temp, { recursive: true, force: true })
  }
}

build().catch(error => { console.error(error.message); process.exitCode = 1 })

import { open, readFile, rename, rm, writeFile } from 'node:fs/promises'

// Reserve a version before building: a failed or interrupted build must not
// reuse a version that might already have reached a device.
export async function reserveMobileVersion(file, platform) {
  const lock = file + '.version-lock'
  let handle
  try {
    handle = await open(lock, 'wx')
  } catch (error) {
    if (error.code === 'EEXIST') throw new Error(`Another ${platform} version update is in progress (${lock}).`)
    throw error
  }
  const staged = file + '.' + process.pid + '.version-tmp'
  try {
    const source = await readFile(file, 'utf8')
    const codePattern = platform === 'android' ? /android:versionCode="(\d+)"/g : /"versionCode"\s*:\s*(\d+)/g
    const namePattern = platform === 'android' ? /android:versionName="(\d+\.\d+\.\d+)"/g : /"versionName"\s*:\s*"(\d+\.\d+\.\d+)"/g
    if (!['android', 'harmony'].includes(platform)) throw new Error(`Unknown mobile platform: ${platform}`)
    const codes = [...source.matchAll(codePattern)], names = [...source.matchAll(namePattern)]
    if (codes.length !== 1 || names.length !== 1) throw new Error(`Expected one numeric version code and major.minor.patch version name in ${file}`)
    const code = Number(codes[0][1]) + 1
    const [major, minor, patch] = names[0][1].split('.').map(Number)
    if (!Number.isSafeInteger(code) || code > 2100000000 || ![major, minor, patch + 1].every(Number.isSafeInteger)) throw new Error(`Version limit reached in ${file}`)
    const name = `${major}.${minor}.${patch + 1}`
    const updated = source.replace(codePattern, match => match.replace(codes[0][1], String(code)))
      .replace(namePattern, match => match.replace(names[0][1], name))
    await writeFile(staged, updated, { flag: 'wx' })
    await rename(staged, file)
    return { code, name, source: updated }
  } finally {
    await rm(staged, { force: true })
    await handle.close()
    await rm(lock, { force: true })
  }
}

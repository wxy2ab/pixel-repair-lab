import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { reserveMobileVersion } from '../scripts/mobile-version.mjs'

test('mobile builds reserve increasing versions and keep each build snapshot', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mobile-version-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const android = path.join(dir, 'AndroidManifest.xml')
  const harmony = path.join(dir, 'app.json5')
  await writeFile(android, '<manifest android:versionCode="5" android:versionName="1.0.5" />\n')
  await writeFile(harmony, '{"app":{"versionCode":5,"versionName":"1.0.4"}}\n')
  const first = await reserveMobileVersion(android, 'android')
  const second = await reserveMobileVersion(android, 'android')
  const other = await reserveMobileVersion(harmony, 'harmony')
  assert.deepEqual([first.code, first.name, second.code, second.name, other.code, other.name], [6, '1.0.6', 7, '1.0.7', 6, '1.0.5'])
  assert.match(first.source, /android:versionCode="6" android:versionName="1\.0\.6"/)
  assert.match(await readFile(android, 'utf8'), /android:versionCode="7" android:versionName="1\.0\.7"/)
  assert.equal(JSON.parse(await readFile(harmony, 'utf8')).app.versionName, '1.0.5')
})

test('invalid or locked version files are never overwritten', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'mobile-version-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'app.json5')
  const invalid = '{"app":{"versionCode":5,"versionName":"preview"}}'
  await writeFile(file, invalid)
  await assert.rejects(reserveMobileVersion(file, 'harmony'), /Expected one/)
  assert.equal(await readFile(file, 'utf8'), invalid)
  await writeFile(file + '.version-lock', '')
  await assert.rejects(reserveMobileVersion(file, 'harmony'), /in progress/)
  assert.equal(await readFile(file, 'utf8'), invalid)
})

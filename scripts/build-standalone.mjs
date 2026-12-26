import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readCatalog } from '../src/server/catalog.ts'
import { challengeDirectory } from '../src/shared/challengeDirectory.ts'
import { challengeZoneId } from '../src/shared/coursePrerequisites.ts'
import { run } from './portable/game.mjs'
import { prepareBrowserLabs } from './portable/browser-labs.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const out = join(root, 'dist-standalone')
const { entries, issues } = await readCatalog()
if (issues.length || !entries.length) throw new Error('Invalid standalone curriculum: ' + JSON.stringify(issues))
const levels = entries.map(entry => entry.level)
const full = JSON.stringify({ levels, issues })
const challengeIndex = challengeDirectory(levels)
const home = {
  levels: levels.filter(level => level.unit?.id !== challengeZoneId),
  challengeCount: challengeIndex.length, challengeIndex, issues,
  version: createHash('sha256').update(full).digest('hex'),
}
// The types of all games together need more memory than Node takes by itself.
await run(process.execPath, ['--max-old-space-size=8192', join(root, 'node_modules/typescript/bin/tsc'), '--noEmit'])
await run(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--mode', 'standalone', '--outDir', out])
const offline = join(out, 'offline')
await mkdir(offline, { recursive: true })
await Promise.all([
  writeFile(join(offline, 'levels.json'), full),
  writeFile(join(offline, 'home.json'), JSON.stringify(home)),
  prepareBrowserLabs(offline),
])
console.log(`Packaged ${levels.length} levels, including ${challengeIndex.length} challenges, and offline Python labs.`)

import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import Ajv2020 from 'ajv/dist/2020.js'
import schema from '../../level.schema.json'
import type { MiniGameLevel } from '../shared/miniGameLevel'
import type { Issue } from '../shared/types'

const validator = new Ajv2020({ allErrors: true, strictRequired: false })
validator.addSchema(schema)
const validate = validator.compile<MiniGameLevel>({ $ref: schema.$id + '#/$defs/mini-game' })

export async function readMiniGameCatalog(root: string) {
  const directory = join(root, 'levels', 'minigames')
  const groups = await readdir(directory, { withFileTypes: true })
  const issues: Issue[] = []
  const ids = new Set<string>()
  const catalog: Record<string, MiniGameLevel[]> = {}
  const entries: { level: MiniGameLevel; source: string }[] = []
  for (const group of groups.filter(entry => entry.isDirectory())) {
    const folder = join(directory, group.name)
    const files = (await readdir(folder, { withFileTypes: true })).filter(file => file.isFile() && file.name.endsWith('.json'))
    const levels: MiniGameLevel[] = []
    const scenarios = new Set<number>(), orders = new Set<number>()
    for (const { source, content } of await Promise.all(files.map(async file => ({
      source: relative(root, join(folder, file.name)).replaceAll('\\', '/'),
      content: await readFile(join(folder, file.name), 'utf8'),
    })))) {
      try {
        const level: unknown = JSON.parse(content.replace(/^\uFEFF/, ''))
        if (!validate(level)) {
          issues.push({ path: source, code: 'schema', message: validator.errorsText(validate.errors) })
          continue
        }
        if (level.game !== group.name || ids.has(level.id) || scenarios.has(level.scenario) || orders.has(level.order)) {
          issues.push({ path: source, code: 'conflict', message: 'Check the game folder, unique ID, scenario and display order.' })
          continue
        }
        levels.push(level)
        ids.add(level.id); scenarios.add(level.scenario); orders.add(level.order)
        entries.push({ source, level })
      } catch {
        issues.push({ path: source, code: 'json', message: 'Invalid mini-game level JSON.' })
      }
    }
    catalog[group.name] = levels.sort((a, b) => a.order - b.order)
  }
  return { catalog, entries, issues }
}

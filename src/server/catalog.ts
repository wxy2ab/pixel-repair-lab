import { open, readdir, stat } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { projectDirectory } from '../projectDirectory'
import type { Issue, Level } from '../shared/types'
import { prerequisiteIssues } from '../shared/coursePrerequisites'
import { breadboardProgramIssues } from '../shared/breadboard'
import { shortChallengeLinkIssues } from '../shared/shortChallenges'
import { MAX_LEVEL_BYTES, parseLevel } from '../shared/validate'
import { duplicateMapIssue, isMapChallenge, mapIdentity } from '../shared/mapIdentity'
import { checkGameReference } from './challengeReference'

export const levelsDirectory = join(projectDirectory, 'levels')
const catalogBatchSize = 32

type LevelFile = { source: string; level: Level }
type Scan = { entries: LevelFile[]; issues: Issue[] }

// A scan owns these immutable entries. Editing a file produces a new snapshot and index.
const mapIndexes = new WeakMap<LevelFile[], Map<string, LevelFile[]>>()
function indexMaps(entries: LevelFile[]) {
  const cached = mapIndexes.get(entries)
  if (cached) return cached
  const index = new Map<string, LevelFile[]>()
  for (const entry of entries) {
    if (!isMapChallenge(entry.level)) continue
    const key = mapIdentity(entry.level)!
    const matches = index.get(key)
    if (matches) matches.push(entry)
    else index.set(key, [entry])
  }
  mapIndexes.set(entries, index)
  return index
}

export function matchingCatalogMaps(level: Level, entries: LevelFile[]): readonly LevelFile[] {
  if (!isMapChallenge(level)) return []
  return indexMaps(entries).get(mapIdentity(level)!) ?? []
}

// Share validation between HTTP requests while still picking up edits to existing files.
type CatalogSnapshot = Scan & { version: string }
let cached: { signature: string; scan: CatalogSnapshot } | undefined
let reading: Promise<CatalogSnapshot> | undefined

async function currentScan() {
  try {
    const entries = await readdir(levelsDirectory, { withFileTypes: true })
    const files = entries.filter(entry => entry.isFile() && entry.name.toLowerCase().endsWith('.json')).map(entry => entry.name).sort()
    const stamps: [string, number, number, number][] = []
    for (let start = 0; start < files.length; start += catalogBatchSize) {
      stamps.push(...await Promise.all(files.slice(start, start + catalogBatchSize).map(async name => {
        const { size, mtimeMs, ctimeMs } = await stat(join(levelsDirectory, name))
        return [name, size, mtimeMs, ctimeMs] as [string, number, number, number]
      })))
    }
    const signature = JSON.stringify(stamps)
    if (cached?.signature === signature) return cached.scan
    const scan = { ...await scanLevels(), version: randomUUID() }
    if (!scan.issues.some(issue => issue.code === 'read')) cached = { signature, scan }
    return scan
  } catch {
    cached = undefined
    return { ...await scanLevels(), version: randomUUID() }
  }
}

export function readCatalog() {
  return reading ??= currentScan().finally(() => { reading = undefined })
}

export async function readLevelFile(filename: string, source = filename): Promise<Scan> {
  try {
    const file = await open(filename, 'r')
    try {
      const info = await file.stat()
      if (!info.isFile()) return { entries: [], issues: [{ path: source, code: 'read', message: 'Expected a level file.' }] }
      let buffer = Buffer.alloc(Math.min(info.size + 1, MAX_LEVEL_BYTES + 1))
      let size = 0
      while (size <= MAX_LEVEL_BYTES) {
        // A file may grow between stat and read. Only that case needs the full buffer.
        if (size === buffer.length) {
          const expanded = Buffer.alloc(MAX_LEVEL_BYTES + 1)
          buffer.copy(expanded)
          buffer = expanded
        }
        const { bytesRead } = await file.read(buffer, size, buffer.length - size, size)
        if (!bytesRead) break
        size += bytesRead
      }
      if (size > MAX_LEVEL_BYTES) {
        return { entries: [], issues: [{ path: source, code: 'size', message: 'Level files must be at most 256 KiB.' }] }
      }
      const { level, issues } = parseLevel(buffer.toString('utf8', 0, size))
      return {
        entries: level ? [{ source, level }] : [],
        issues: issues.map(issue => ({ ...issue, path: source + (issue.path === '/' ? '' : issue.path) })),
      }
    } finally {
      await file.close()
    }
  } catch {
    return { entries: [], issues: [{ path: source, code: 'read', message: 'Could not read this level file.' }] }
  }
}

export async function scanLevels(directory = levelsDirectory, { structureOnly = false } = {}): Promise<Scan> {
  try {
    const directoryEntries = await readdir(directory, { withFileTypes: true })
    const files = directoryEntries
      .filter(entry => entry.isFile() && entry.name.toLowerCase().endsWith('.json'))
      .map(entry => entry.name)
      .sort()
    const scans: Scan[] = []
    // A packaged installation can contain more levels than the OS allows open files.
    for (let start = 0; start < files.length; start += catalogBatchSize) {
      const batch = files.slice(start, start + catalogBatchSize)
      scans.push(...await Promise.all(batch.map(name => readLevelFile(join(directory, name), `levels/${name}`))))
    }
    const entries = scans.flatMap(scan => scan.entries)
    const issues = scans.flatMap(scan => scan.issues)
    const ids = new Map<string, number>()
    for (const { level } of entries) ids.set(level.id, (ids.get(level.id) ?? 0) + 1)
    const unique = entries.filter(({ level, source }) => {
      if (ids.get(level.id) === 1) return true
      issues.push({ path: `${source}/id`, code: 'duplicate-id', message: `More than one level uses ID "${level.id}".` })
      return false
    })
    unique.sort((a, b) => a.level.order - b.level.order || a.level.id.localeCompare(b.level.id, 'en'))
    // A broken copy must not displace a playable original in the duplicate index.
    // Replaying the supplied witness also checks crates, controls and variants under the runtime's rules.
    const candidates = unique.map(entry => entry.level)
    const checked = structureOnly ? unique : unique.filter(({ level, source }) => {
      if (level.kind !== 'grid' || !level.warehouse || !isMapChallenge(level)) return true
      try {
        const errors = checkGameReference(level, { path: source }, candidates)
        issues.push(...errors)
        return errors.length === 0
      } catch {
        issues.push({ path: source + '/solutionCards', code: 'solution', message: 'Could not run the warehouse reference solution.',
          messageZh: '无法运行这张推箱子地图的参考解。' })
        return false
      }
    })
    const index = indexMaps(checked)
    const repeated = new Set<LevelFile>()
    for (const [original, ...copies] of index.values()) {
      for (const copy of copies) {
        repeated.add(copy)
        issues.push(duplicateMapIssue(original.level, copy.source))
      }
    }
    const playable = repeated.size ? checked.filter(entry => !repeated.has(entry)) : checked
    // Keep each verified copy in the comparison index for single-file audits.
    mapIndexes.set(playable, index)
    const catalog = playable.map(({ level }) => level)
    for (const { level, source } of playable) {
      issues.push(...prerequisiteIssues(level, catalog).map(issue => ({ ...issue, path: source + issue.path })))
      issues.push(...breadboardProgramIssues(level, catalog).map(issue => ({ ...issue, path: source + issue.path })))
      issues.push(...shortChallengeLinkIssues(level, catalog).map(issue => ({ ...issue, path: source + issue.path })))
    }
    return { entries: playable, issues }
  } catch {
    return { entries: [], issues: [{ path: 'levels/', code: 'read', message: 'Could not read the levels folder.' }] }
  }
}

import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { enhancedImportsKey, readEnhancedImports, withEnhancedImports } from './enhancedImportStore'
import { challengeDirectory, type HomeCatalog } from '../shared/challengeDirectory'
import { challengeZoneId } from '../shared/coursePrerequisites'
import type { Catalog } from '../shared/types'
import type { LearningLog } from './learningRecordModel'

type Loaded = { data: HomeCatalog; full: boolean; revision: number; indexRequested: boolean; savedMatchRevision: number }
const matchKey = /^pixel-repair-lab:arena-match:([\w-]+):(relaxed|timed)$/

function homeDetailIds(lastChallenge: string | undefined, log: LearningLog) {
  const ids = new Set(Object.keys(log).filter(id => log[id].pending))
  if (lastChallenge) ids.add(lastChallenge)
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const match = matchKey.exec(localStorage.key(index) ?? '')
      if (match) ids.add(match[1])
    }
  } catch { /* The course directory works without device storage. */ }
  return [...ids].filter(id => /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(id))
}

export function useLevelCatalog(full: boolean, revision: number, wantIndex: boolean, lastChallenge: string | undefined, log: LearningLog) {
  const [loaded, setLoaded] = useState<Loaded>()
  const [failed, setFailed] = useState(false)
  const [imports, setImports] = useState(readEnhancedImports)
  // The index identifies bundled rooms that have also been imported on this device.
  const includeIndex = wantIndex || imports.length > 0
  useEffect(() => {
    const reload = () => setImports(readEnhancedImports())
    const onStorage = (event: StorageEvent) => { if (event.key === enhancedImportsKey || event.key === null) reload() }
    window.addEventListener(enhancedImportsKey, reload)
    window.addEventListener('storage', onStorage)
    return () => { window.removeEventListener(enhancedImportsKey, reload); window.removeEventListener('storage', onStorage) }
  }, [])
  const catalog = useMemo(() => loaded && withEnhancedImports(loaded.data, imports), [loaded, imports])
  const currentHome = useEffectEvent(() => loaded?.revision === revision && !loaded.full ? loaded.data : undefined)
  const detailIds = useEffectEvent(() => homeDetailIds(lastChallenge, log))
  const [savedMatchRevision, setSavedMatchRevision] = useState(0)

  useEffect(() => {
    if (loaded?.full) return
    function onStorage(event: StorageEvent) {
      if (event.key && event.newValue && !event.oldValue && matchKey.test(event.key)) setSavedMatchRevision(value => value + 1)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [loaded?.full])

  const haveFull = !!loaded?.full && loaded.revision === revision
  const haveHome = loaded?.revision === revision && loaded.indexRequested === includeIndex && loaded.savedMatchRevision === savedMatchRevision
  useEffect(() => {
    setFailed(false)
    if (haveFull || (!full && haveHome)) return
    const abort = new AbortController()
    async function load() {
      const options = { signal: abort.signal, cache: 'no-store' as const }
      const home = currentHome()
      const response = full ? await fetch('/api/levels', {
        ...options, headers: home?.version ? { 'X-Course-Catalog': home.version } : {},
      }) : await fetch('/api/levels/home', {
        ...options, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ details: detailIds(), index: includeIndex }),
      })
      if (!response.ok) throw new Error('catalog')
      const result = await response.json() as HomeCatalog | (Catalog & { coursesUnchanged?: string })
      const levels = home && 'coursesUnchanged' in result && result.coursesUnchanged === home.version
        ? [...home.levels.filter(level => level.unit?.id !== challengeZoneId), ...result.levels]
          .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id, 'en'))
        : result.levels
      const challengeIndex = 'challengeIndex' in result ? result.challengeIndex : challengeDirectory(levels)
      const data = { ...result, levels, challengeIndex, challengeCount: 'challengeCount' in result ? result.challengeCount : challengeIndex.length }
      if (!abort.signal.aborted) setLoaded({ data, full, revision, indexRequested: includeIndex, savedMatchRevision })
    }
    void load().catch(() => { if (!abort.signal.aborted) setFailed(true) })
    return () => abort.abort()
  }, [full, haveFull, haveHome, includeIndex, revision, savedMatchRevision])

  return { catalog: (!full || haveFull) && loaded?.revision === revision ? catalog : undefined,
    fullCatalog: haveFull, catalogFailed: failed }
}

import { useRef, useState } from 'react'
import schemaUrl from '../../level.schema.json?url'
import type { Issue, Level, Locale } from '../shared/types'
import { breadboardProgramIssues } from '../shared/breadboard'
import type { parseLevel } from '../shared/validate'
import { tr } from './text'
import { AiProviderSettings } from './AiProviderSettings'
import { LevelCreator } from './LevelCreator'
import { importedMapMatch, type MapReview } from './creationStore'
import { MapMatchNotice } from './MapMatchNotice'
import { WarehouseComparison } from './WarehouseComparison'
import { PlayablePreview, IssueList } from './PlayablePreview'
export { IssueList } from './PlayablePreview'

export function LevelPreview({ locale, catalog }: { locale: Locale; catalog: Level[] }) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const [imported, setImported] = useState<{ name: string; level?: Level; issues: Issue[]; match?: MapReview }>()
  const [tab, setTab] = useState<'import' | 'create' | 'works'>('import')
  const [connectionVersion, setConnectionVersion] = useState(0)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const request = useRef(0)

  async function open(file?: File) {
    if (!file) return
    const token = ++request.current
    setImported(undefined)
    let parsed: ReturnType<typeof parseLevel>
    try {
      const { MAX_LEVEL_BYTES, parseLevel } = await import('../shared/validate')
      parsed = file.size > MAX_LEVEL_BYTES
        ? { issues: [{ path: '/', code: 'size', message: 'Level files must be at most 256 KiB.' }] }
        : parseLevel(await file.text())
      if (parsed.level) {
        const missingProgram = breadboardProgramIssues(parsed.level, catalog)
        if (missingProgram.length) parsed = { issues: missingProgram }
      }
    } catch {
      parsed = { issues: [{ path: '/', message: t('无法读取这个文件。', 'This file could not be read.') }] }
    }
    if (request.current !== token) return
    const next = { name: file.name, ...parsed }
    setImported(next)
    if (!parsed.level) return
    const match = await importedMapMatch(parsed.level, catalog).catch(() => undefined)
    if (match && request.current === token) setImported({ ...next, match })
  }

  const level = imported?.level
  const match = imported?.match

  return <>
    <div className="mission-heading">
      <div><h1>{t('关卡预览', 'Level preview')}</h1></div>
      <AiProviderSettings locale={locale} onSaved={() => setConnectionVersion(v => v + 1)} />
      <a href={schemaUrl} download="level.schema.json" className="subtle-button">{t('下载 JSON Schema', 'Download JSON Schema')}</a>
    </div>
    <nav className="creator-tabs" aria-label={t('关卡工作台', 'Level workbench')}>
      {(['import','create','works'] as const).map((item, i) => <button type="button" key={item} aria-pressed={item === tab} onClick={() => setTab(item)}>
        {[t('导入 JSON', 'Import JSON'), t('创作关卡', 'Create a level'), t('我的作品', 'My creations')][i]}</button>)}
    </nav>
    {tab === 'import' && <><section className={'panel import-panel' + (dragging ? ' dragging' : '')}
      onDragOver={event => { event.preventDefault(); setDragging(true) }}
      onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false) }}
      onDrop={event => { event.preventDefault(); setDragging(false); void open(event.dataTransfer.files[0]) }}>
      <input type="file" className="sr-only" tabIndex={-1} ref={input} accept=".json,application/json" aria-label={t('关卡 JSON 文件', 'Level JSON file')}
        onChange={event => { void open(event.currentTarget.files?.[0]); event.currentTarget.value = '' }} />
      <span className="import-symbol" aria-hidden="true">{'{ }'}</span>
      <div><h2>{imported?.name ?? t('拖入关卡 JSON', 'Drop a level JSON')}</h2>
        <p>{level ? t('配置校验通过', 'Configuration valid') : imported ? t('配置需要修改', 'Configuration needs changes') : t('支持 256 KiB 以内的关卡文件。', 'Level files up to 256 KiB.')}</p>
        {match && !('comparison' in match) && <MapMatchNotice match={match} locale={locale} />}
      </div>
      <button type="button" className="subtle-button" onClick={() => input.current?.click()}>{t('选择 JSON 文件', 'Choose JSON file')}</button>
    </section>
    {match && 'comparison' in match && <WarehouseComparison match={match.comparison} source={match.source} locale={locale} />}
    {imported && imported.issues.length > 0 && <section className="panel preview-details"><IssueList issues={imported.issues} locale={locale} /></section>}
    </>}
    <LevelCreator page={tab} openEditor={() => setTab('create')} connectionVersion={connectionVersion} locale={locale} catalog={catalog}
      importedLayout={level?.kind === 'grid' && level.warehouse?.enhanced ? level : undefined} />
    {tab === 'import' && level && <PlayablePreview key={request.current} level={level} locale={locale} catalog={catalog} />}
  </>
}

import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChallengeDifficulty, GridLevel, Issue, Level, Locale } from '../shared/types'
import { simpleWarehouse } from '../shared/gridMapIdentity'
import type { WarehouseSearchMode } from '../shared/warehouseSolver'
import { challengeDifficulties, challengeDifficultyLabels, challengeTypeLabels } from './challengeModel'
import { buildTemplate, canColorWarehouse, creatorKind, creatorKinds, creatorTemplates, newWorkId, templateDetail, warehouseWallOpening, type CreativeLevel, type CreatorKind } from './creatorTemplates'
import { creationMatch, exportCreation, InvalidWarehouseSolution, listCreations, saveCreation, type MapReview, type SavedCreation, type SimilarMapMatch } from './creationStore'
import { providerError } from './AiProviderSettings'
import { MapMatchNotice } from './MapMatchNotice'
import { WarehouseComparison } from './WarehouseComparison'
import { ManualWarehouseEditor } from './ManualWarehouseEditor'
import { EnhancedWarehouseEditor } from './EnhancedWarehouseEditor'
import { EnhancedWarehousePreview } from './EnhancedWarehouseTile'
import type { EnhancedLayout } from './enhancedWarehouseDesign'
import { solveEnhancedWarehouseDraft } from './solveEnhancedWarehouseDraft'
import { buildEnhancedWarehouseLevel } from '../shared/enhancedWarehouseImport'
import { canEditWarehouseBoard, type ManualVerification, type ManualWarehouseBoard } from './warehouseEditorBoard'
import { manualWarehouseLevel, type WarehouseWork } from './manualWarehouseDesign'
import { solveWarehouseDraft } from './solveWarehouseDraft'
import { IssueList, PlayablePreview } from './PlayablePreview'
import { tr } from './text'
import './creator.css'

const variations = {
  'warehouse-enhanced': ['从新的出发格进仓', 'Enter from a new starting square'],
  'tower-defense': ['增援棱镜塔和起始能量', 'Add prism tower support and starting energy'],
  runner: ['延长起跑缓冲区', 'Add space before the first obstacle'],
  arena: ['增加应对回合', 'Allow extra response turns'],
}
type Props = { page: 'import' | 'create' | 'works'; openEditor: () => void; connectionVersion: number; locale: Locale; catalog: Level[]; importedLayout?: GridLevel }

export function LevelCreator({ page, openEditor, connectionVersion, locale, catalog, importedLayout }: Props) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const [kind, setKind] = useState<CreatorKind>('warehouse')
  const [difficulty, setDifficulty] = useState<ChallengeDifficulty>('starter')
  const currentDifficulty = useRef(difficulty)
  const templates = useMemo(() => creatorTemplates(catalog, kind, difficulty), [catalog, kind, difficulty])
  const [templateId, setTemplateId] = useState('')
  const template = templates.find(l => l.id === templateId) ?? templates[0]
  const [warehouseChange, setWarehouseChange] = useState<'entrance' | 'wall' | 'colors' | 'original'>('entrance')
  const canOpenWall = useMemo(() => template?.kind === 'grid' && Boolean(warehouseWallOpening(template)), [template])
  const canColor = canColorWarehouse(template)
  const change = (warehouseChange === 'wall' && !canOpenWall) || (warehouseChange === 'colors' && !canColor) ? 'entrance' : warehouseChange
  const [customize, setCustomize] = useState(true), [online, setOnline] = useState(false), [available, setAvailable] = useState(false)
  const [prompt, setPrompt] = useState(''), [revision, setRevision] = useState('')
  const [work, setWork] = useState<CreativeLevel>()
  const [drawnWork, setDrawnWork] = useState(false)
  const [drawing, setDrawing] = useState<(WarehouseWork & { board?: ManualWarehouseBoard; enhanced?: EnhancedLayout })>()
  const lastDrawing = useRef<string[] | undefined>(undefined)
  const lastEnhanced = useRef<EnhancedLayout | undefined>(undefined)
  const lastCheck = useRef<ManualVerification | undefined>(undefined)
  const [review, setReview] = useState<MapReview>()
  const [deferred, setDeferred] = useState(false)
  const similar = review && 'comparison' in review ? review : undefined
  const exact = review && !('comparison' in review) ? review : undefined
  const [edition, setEdition] = useState(0)
  const [works, setWorks] = useState<SavedCreation[]>([])
  const [loading, setLoading] = useState(false), [saving, setSaving] = useState(false), [saved, setSaved] = useState(false)
  const [error, setError] = useState(''), [issues, setIssues] = useState<Issue[]>([])
  const pending = useRef<AbortController | null>(null)
  const workHeading = useRef<HTMLHeadingElement>(null)
  const validName = Boolean(work?.title.zh.trim() && work.title.en.trim())

  useEffect(() => {
    if (edition > 0 && page === 'create') workHeading.current?.focus()
  }, [edition, page])

  useEffect(() => {
    if (page !== 'create') return
    const controller = new AbortController()
    void fetch('/api/ai/status', { signal: controller.signal }).then(r => r.json()).then(status => {
      if (!controller.signal.aborted) { setAvailable(status.available === true); if (!status.available) setOnline(false) }
    }).catch(() => { if (!controller.signal.aborted) { setAvailable(false); setOnline(false) } })
    return () => controller.abort()
  }, [page, connectionVersion])

  useEffect(() => {
    let active = true
    setLoading(false); setError(''); setIssues([])
    if (page === 'works') {
      setLoading(true)
      void listCreations().then(rows => { if (active) setWorks(rows) })
        .catch(() => { if (active) setError('storage') })
        .finally(() => { if (active) setLoading(false) })
    }
    return () => { active = false; pending.current?.abort() }
  }, [page])

  function show(level: CreativeLevel, fromShelf: boolean, next?: MapReview, handDrawn = false) {
    setWork(level); setEdition(n => n + 1); setRevision(''); setSaved(fromShelf); setReview(next); setDeferred(false)
    setDrawnWork(handDrawn)
  }
  function invalidateDrawing(rows?: string[]) {
    lastDrawing.current = rows
    lastCheck.current = undefined
    setWork(undefined); setSaved(false); setReview(undefined); setError(''); setIssues([])
  }
  function openDrawing(base?: GridLevel) {
    invalidateDrawing()
    lastEnhanced.current = undefined
    setOnline(false); setKind(base?.warehouse?.enhanced ? 'warehouse-enhanced' : 'warehouse')
    if (base?.difficulty) { currentDifficulty.current = base.difficulty; setDifficulty(base.difficulty) }
    const sameWork = Boolean(base && base.id === work?.id && drawnWork)
    setDrawing({
      id: base && sameWork ? base.id : newWorkId(),
      title: base && sameWork ? base.title : { zh: '我的手绘仓库', en: 'My hand-drawn warehouse' },
      order: base && sameWork ? base.order : Math.min(9999, catalog.reduce((max, level) => Math.max(max, level.order), 0) + 1),
      board: base?.warehouse && { tiles: base.tiles, start: base.start, warehouse: base.warehouse },
      enhanced: base?.warehouse?.enhanced,
    })
  }
  function leaveDrawing() {
    if (!drawing) return
    invalidateDrawing()
    setDrawing(undefined)
  }
  async function playcheck(endpoint: 'generate' | 'validate', body: unknown, id: string, signal: AbortSignal) {
    const response = await fetch('/api/ai/levels/' + endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal, body: JSON.stringify(body),
    })
    const result = await response.json()
    signal.throwIfAborted()
    if (!response.ok || !result.level) { setError(result.error || 'invalid-response'); setIssues(result.issues ?? []); return }
    const level: CreativeLevel = { ...result.level, id }
    const rows = await listCreations().catch(() => [])
    signal.throwIfAborted()
    return { level, match: creationMatch(level, rows, result) }
  }
  async function verifyDrawing(board: ManualWarehouseBoard, signal: AbortSignal, search: WarehouseSearchMode): Promise<ManualVerification> {
    if (!drawing) return { status: 'error' }
    setError(''); setIssues([])
    const solution = await solveWarehouseDraft(board, signal, search)
    signal.throwIfAborted()
    if (solution.status !== 'solved') {
      lastCheck.current = solution.status === 'limit' && search === 'expanded' ? { status: 'expanded-limit' } : solution
      return lastCheck.current
    }
    const { id, order, title } = drawing
    const level = manualWarehouseLevel(board, solution.moves, { id, order, title }, difficulty)
    if (!level) return { status: 'too-long' }
    const checked = await playcheck('validate', { level }, id, signal)
    if (!checked) return { status: 'error' }
    signal.throwIfAborted()
    show({ ...checked.level, difficulty: currentDifficulty.current }, false, checked.match, true)
    lastCheck.current = { status: 'solved', steps: solution.moves.length, pushes: solution.pushes }
    return lastCheck.current
  }
  async function generate(revise: boolean) {
    const source = revise ? work : template
    if (!source || loading || saving) return
    const c = new AbortController()
    pending.current = c
    setLoading(true); setError(''); setIssues([])
    try {
      const id = revise ? source.id : newWorkId()
      const base = revise ? source : buildTemplate(source, id, kind === 'warehouse' ? change !== 'original' : customize,
        change === 'original' ? 'entrance' : change)
      const withAi = revise || online
      const body = withAi ? { kind: creatorKind(base), difficulty: base.difficulty, prompt: (revise ? revision : prompt).trim(), base } : { level: base }
      const checked = await playcheck(withAi ? 'generate' : 'validate', body, id, c.signal)
      if (checked && !c.signal.aborted) {
        if (revise) setDrawing(undefined)
        show(checked.level, false, checked.match)
      }
    } catch { if (!c.signal.aborted) setError('network') }
    finally { if (!c.signal.aborted) { pending.current = null; setLoading(false) } }
  }
  async function verifyEnhanced(design: string, signal: AbortSignal, search: WarehouseSearchMode, reference?: string) {
    if (!drawing?.enhanced) throw new Error('missing-drawing')
    setError(''); setIssues([])
    const result = await solveEnhancedWarehouseDraft(design, signal, search, reference)
    signal.throwIfAborted()
    if (result.status === 'solved' && result.actions.length) {
      const { id, order, title } = drawing
      const level = buildEnhancedWarehouseLevel(design, result.actions, { id, order, title }, currentDifficulty.current)
      const checked = await playcheck('validate', { level }, drawing.id, signal)
      if (!checked) throw new Error('verification')
      signal.throwIfAborted()
      show({ ...checked.level, difficulty: currentDifficulty.current }, false, checked.match, true)
    }
    return result
  }
  const kindLabel = (k: CreatorKind) => challengeTypeLabels[k][locale]
  async function save(accepted?: SimilarMapMatch) {
    if (!work || !validName || saving) return
    setSaving(true); setError('')
    try {
      const next = await saveCreation(work, catalog, accepted, drawnWork)
      setReview(next); setDeferred(false); setSaved(!next)
    } catch (cause) {
      if (cause instanceof InvalidWarehouseSolution) { setError('invalid-solution'); setIssues(cause.issues) }
      else setError('storage')
    }
    finally { setSaving(false) }
  }
  if (page === 'import') return importedLayout ? <div className="creator-actions"><button type="button" className="subtle-button"
    onClick={() => { openDrawing(importedLayout); openEditor() }}>{t('在增强仓库画板中编辑', 'Edit in the enhanced warehouse editor')}</button></div> : null
  const problem = error && <div role="alert" className="creator-error">
    {error === 'invalid-solution' ? t('这张图的解法未能通关，请重新验关。', 'This route did not clear the map. Playcheck it again.')
      : error === 'storage' ? t('浏览器无法读写作品。可以先导出 JSON 保留一份。', 'Browser storage is unavailable. Export JSON to keep a copy.') : providerError(error, locale)}
    {issues.length > 0 && <IssueList issues={issues} locale={locale} />}
  </div>
  if (page === 'works') return <section className="panel creator-panel"><h2>{t('我的作品', 'My creations')}</h2>
    <p>{t('作品保存在这个浏览器里。导出 JSON 就能带到另一台设备试玩。', 'Creations are saved in this browser. Export JSON to play them on another device.')}</p>
    {problem}{loading ? <p role="status">{t('正在打开作品…', 'Opening creations…')}</p> : works.length ? <ul className="creator-shelf">{works.map(row =>
      <li key={row.id}><div><strong>{row.level.title[locale]}</strong><small>{kindLabel(creatorKind(row.level)!)} · {templateDetail(row.level, locale)}</small></div>
        <button type="button" className="subtle-button" onClick={() => {
          setDrawing(undefined); setKind(creatorKind(row.level)!)
          if (row.level.difficulty) { currentDifficulty.current = row.level.difficulty; setDifficulty(row.level.difficulty) }
          show(row.level, true, undefined, row.handDrawn); openEditor()
        }}>{t('打开作品', 'Open creation')}</button>
        <button type="button" className="subtle-button" onClick={() => exportCreation(row.level)}>{t('导出 JSON', 'Export JSON')}</button></li>)}</ul>
      : !error && <p>{t('还没有保存的作品。', 'No saved creations yet.')} <button className="subtle-button" type="button" onClick={openEditor}>{t('去创作', 'Create a level')}</button></p>}
  </section>
  return <><section className="panel creator-panel" aria-label={t('创作关卡', 'Create a level')}>
    <h2>{t('设计新关卡', 'Design a new level')}</h2>
    <fieldset disabled={loading || saving} className="creator-fields"><div className="creator-columns">
      <label>{t('玩法', 'Game type')}<select aria-label={t('玩法', 'Game type')} value={kind} onChange={e => { leaveDrawing(); setKind(e.target.value as CreatorKind) }}>
        {creatorKinds.map(k => <option key={k} value={k}>{kindLabel(k)}</option>)}</select></label>
      <label>{t('难度', 'Difficulty')}<select aria-label={t('难度', 'Difficulty')} value={difficulty} onChange={e => {
        const next = e.target.value as ChallengeDifficulty
        currentDifficulty.current = next; setDifficulty(next)
        if (drawing && work) { setWork({ ...work, difficulty: next }); setSaved(false) }
      }}>
        {challengeDifficulties.map(d => <option key={d} value={d}>{challengeDifficultyLabels[d][locale]}</option>)}</select></label></div>
      <div className="creator-tabs" role="group" aria-label={t('创作方式', 'Design method')}>
        <button type="button" aria-pressed={!online && !drawing} onClick={() => { leaveDrawing(); setOnline(false) }}>{t('本地模板', 'Local template')}</button>
        {(kind === 'warehouse' || kind === 'warehouse-enhanced') && <button type="button" aria-pressed={!!drawing}
          onClick={() => { if (!drawing) openDrawing(kind === 'warehouse-enhanced' && template?.kind === 'grid' ? template : undefined) }}>{t('手绘地图', 'Draw a map')}</button>}
        <button type="button" aria-pressed={online} disabled={!available} onClick={() => { leaveDrawing(); setOnline(true) }}>{t('AI 提示词', 'AI prompt')}</button>
      </div>
      {!drawing && <><div className="creator-template-choice"><label>{t('起始设计', 'Starting design')}<select aria-label={t('起始设计', 'Starting design')} value={template?.id ?? ''} onChange={e => setTemplateId(e.target.value)}>
        {templates.map(l => <option value={l.id} key={l.id}>{l.title[locale]} · {templateDetail(l, locale)}</option>)}</select></label>
        {template?.kind === 'grid' && template.warehouse?.enhanced && <EnhancedWarehousePreview className="challenge-preview"
          design={template.warehouse.enhanced.design} locale={locale} />}</div>
      {kind === 'warehouse' ? <label>{t('地图改动', 'Map change')}<select value={change} onChange={e => setWarehouseChange(e.target.value as typeof warehouseChange)}>
        <option value="entrance">{t('从新的出发格进仓', 'Enter from a new starting square')}</option>
        {canOpenWall && <option value="wall">{t('打通一格墙', 'Open one wall tile')}</option>}
        {canColor && <option value="colors">{t('为箱子和货位配色', 'Add matching crate and bay colors')}</option>}
        <option value="original">{t('沿用原图', 'Use the original map')}</option>
      </select></label> : <label className="creator-toggle"><input type="checkbox" checked={customize} onChange={e => setCustomize(e.target.checked)} />
        {variations[kind][locale === 'zh' ? 0 : 1]}</label>}
      {!available && <small>{import.meta.env.MODE === 'standalone'
        ? t('在本机可以用模板创作。用 AI 提示词创作请打开桌面版。', 'Create from templates on this device. Open the desktop edition to design with AI prompts.')
        : t('连接模型后可以用提示词创作。', 'Connect a model to design with prompts.')}</small>}
      {online && <label>{t('你想设计什么挑战？', 'What challenge would you like?')}<textarea value={prompt} maxLength={2000} rows={3}
        placeholder={kind === 'warehouse'
          ? t('让一个灰色问号箱挡住通道，推开它才能把货箱送到货位。', 'Block the passage with a grey question-mark crate that must be pushed aside to deliver the cargo.')
          : kind === 'warehouse-enhanced' ? t('用两个传送门把红箱送到隔墙后的货位。', 'Use a pair of portals to deliver a red crate behind a wall.')
          : t('例如：让两条路线在出口前交汇。', 'For example, let two routes meet near the exit.')} onChange={e => setPrompt(e.target.value)} /></label>}
      <div><button className="primary-button" type="button" disabled={!template || (online && !prompt.trim())} onClick={() => void generate(false)}>
        {t('生成并验关', 'Generate and playcheck')}</button></div></>}
      {drawing?.enhanced && <><label>{t('从关卡库载入布局', 'Load a layout from the catalog')}<select value="" onChange={e => {
        const source = catalog.find(l => l.id === e.target.value)
        if (source?.kind === 'grid' && source.warehouse?.enhanced) openDrawing(source)
      }}><option value="">{t('选择增强型推箱子关卡', 'Choose an enhanced puzzle')}</option>
        {catalog.filter(l => l.kind === 'grid' && l.warehouse?.enhanced).map(l => <option key={l.id} value={l.id}>{l.title[locale]}</option>)}
      </select></label>
      <EnhancedWarehouseEditor key={drawing.id} locale={locale} initialLayout={lastEnhanced.current ?? drawing.enhanced}
        verifiedActions={work?.kind === 'grid' ? work.warehouse?.enhanced?.solution?.length : undefined}
        onChange={layout => { lastEnhanced.current = layout; invalidateDrawing() }} onVerify={verifyEnhanced} /></>}
      {drawing && !drawing.enhanced && <ManualWarehouseEditor key={drawing.id} locale={locale} initialBoard={drawing.board}
        initialDrawing={lastDrawing.current} initialResult={lastCheck.current} onChange={invalidateDrawing} onVerify={verifyDrawing} />}
    </fieldset>
    {loading && <div className="creator-actions"><span role="status">{t('正在准备关卡，并试跑参考解…', 'Preparing the level and testing its solution…')}</span>
      <button className="subtle-button" type="button" onClick={() => { pending.current?.abort(); setLoading(false) }}>{t('取消', 'Cancel')}</button></div>}
    {problem}
  </section>
  {work && <><section className="panel creator-panel"><div className="creator-work-title"><h2 ref={workHeading} tabIndex={-1}>{t('当前作品', 'Current creation')}</h2>
      <span className="complete-tag">{t('已通过验关', 'Playcheck passed')}</span></div>
    <fieldset className="creator-fields" disabled={loading || saving}>
      <label>{t('作品名称', 'Creation name')}<input maxLength={80} value={work.title[locale]} onChange={e => {
        const title = { ...work.title, [locale]: e.target.value }
        setWork({ ...work, title }); setSaved(false)
        if (drawing) setDrawing({ ...drawing, title })
      }} /></label>
      {exact && <MapMatchNotice match={exact} locale={locale} creating />}
      {similar && !deferred && <WarehouseComparison match={similar.comparison} source={similar.source} locale={locale} />}
      <div className="creator-actions">
        {similar && !deferred && <button type="button" className="primary-button" disabled={!validName} onClick={() => void save(similar)}>
          {t('保留并保存', 'Keep and save')}</button>}
        {similar ? <button className="subtle-button" type="button" aria-expanded={!deferred} onClick={() => setDeferred(!deferred)}>
          {deferred ? t('查看相似地图', 'View similar map') : t('暂不保存', 'Not now')}</button>
          : <button className="primary-button" disabled={!validName || saved || exact?.source === 'catalog'} type="button" onClick={() => void save()}>
            {saved ? t('已保存', 'Saved') : exact?.source === 'shelf' ? t('重新检查并保存', 'Recheck and save') : t('保存作品', 'Save creation')}</button>}
        <button className="subtle-button" type="button" disabled={!validName} onClick={() => exportCreation(work)}>{t('导出 JSON', 'Export JSON')}</button></div>
      {!drawing && work.kind === 'grid' && work.warehouse && !work.variants?.length && (work.warehouse.enhanced || (simpleWarehouse(work)
        && canEditWarehouseBoard({ tiles: work.tiles, start: work.start, warehouse: work.warehouse }))) &&
        <div><button type="button" className="subtle-button" onClick={() => openDrawing(work)}>
          {drawnWork ? t('编辑这张地图', 'Edit this map') : t('用这个布局手绘新图', 'Draw a new map from this layout')}</button></div>}
      {(!drawing || drawing.enhanced) && available && <><label>{t('请 AI 修改这个作品', 'Ask AI to revise this creation')}<textarea rows={2} maxLength={2000} value={revision} onChange={e => setRevision(e.target.value)} /></label>
        <div><button className="subtle-button" type="button" disabled={!revision.trim() || !validName} onClick={() => void generate(true)}>{t('修改并验关', 'Revise and playcheck')}</button></div></>}
    </fieldset></section>
    <PlayablePreview key={edition} level={work} locale={locale} catalog={catalog} />
  </>}
  </>
}

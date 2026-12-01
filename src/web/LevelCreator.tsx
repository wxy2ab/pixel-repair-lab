import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChallengeDifficulty, Issue, Level, Locale } from '../shared/types'
import { challengeDifficulties, challengeDifficultyLabels, challengeTypeLabels } from './challengeModel'
import { buildTemplate, creatorKind, creatorKinds, creatorTemplates, newWorkId, templateDetail, type CreativeLevel, type CreatorKind } from './creatorTemplates'
import { creationMatch, exportCreation, listCreations, saveCreation, type MapMatch, type SavedCreation } from './creationStore'
import { providerError } from './AiProviderSettings'
import { MapMatchNotice } from './MapMatchNotice'
import { IssueList, PlayablePreview } from './PlayablePreview'
import { tr } from './text'
import './creator.css'

const variations = {
  warehouse: ['从新的出发格进仓', 'Enter from a new starting square'],
  'tower-defense': ['增援棱镜塔和起始能量', 'Add prism tower support and starting energy'],
  runner: ['延长起跑缓冲区', 'Add space before the first obstacle'],
  arena: ['增加应对回合', 'Allow extra response turns'],
}
type Props = { page: 'import' | 'create' | 'works'; openEditor: () => void; connectionVersion: number; locale: Locale; catalog: Level[] }

export function LevelCreator({ page, openEditor, connectionVersion, locale, catalog }: Props) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const [kind, setKind] = useState<CreatorKind>('warehouse')
  const [difficulty, setDifficulty] = useState<ChallengeDifficulty>('starter')
  const templates = useMemo(() => creatorTemplates(catalog, kind, difficulty), [catalog, kind, difficulty])
  const [templateId, setTemplateId] = useState('')
  const template = templates.find(l => l.id === templateId) ?? templates[0]
  const [customize, setCustomize] = useState(true), [online, setOnline] = useState(false), [available, setAvailable] = useState(false)
  const [prompt, setPrompt] = useState(''), [revision, setRevision] = useState('')
  const [work, setWork] = useState<CreativeLevel>()
  const [match, setMatch] = useState<MapMatch>()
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

  function show(level: CreativeLevel, fromShelf: boolean, duplicate?: MapMatch) {
    setWork(level); setEdition(n => n + 1); setRevision(''); setSaved(fromShelf); setMatch(duplicate)
  }
  async function generate(revise: boolean) {
    const source = revise ? work : template
    if (!source || loading || saving) return
    const c = new AbortController()
    pending.current = c
    setLoading(true); setError(''); setIssues([])
    try {
      const id = revise ? source.id : newWorkId()
      const base = revise ? source : buildTemplate(source, id, customize)
      const withAi = revise || online
      const response = await fetch('/api/ai/levels/' + (withAi ? 'generate' : 'validate'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: c.signal,
        body: JSON.stringify(withAi ? { kind: creatorKind(base), difficulty: base.difficulty, prompt: (revise ? revision : prompt).trim(), base } : { level: base }),
      })
      const result = await response.json()
      if (c.signal.aborted) return
      if (!response.ok || !result.level) { setError(result.error || 'invalid-response'); setIssues(result.issues ?? []); return }
      const level: CreativeLevel = { ...result.level, id }
      const rows = await listCreations().catch(() => [])
      if (!c.signal.aborted) show(level, false, creationMatch(level, rows, result.duplicateMap))
    } catch { if (!c.signal.aborted) setError('network') }
    finally { if (!c.signal.aborted) { pending.current = null; setLoading(false) } }
  }
  async function save() {
    if (!work || !validName || saving) return
    setSaving(true); setError('')
    try {
      const duplicate = await saveCreation(work, catalog)
      setMatch(duplicate); setSaved(!duplicate)
    } catch { setError('storage') }
    finally { setSaving(false) }
  }
  if (page === 'import') return null
  const problem = error && <div role="alert" className="creator-error">
    {error === 'storage' ? t('浏览器无法读写作品。可以先导出 JSON 保留一份。', 'Browser storage is unavailable. Export JSON to keep a copy.') : providerError(error, locale)}
    {issues.length > 0 && <IssueList issues={issues} locale={locale} />}
  </div>
  if (page === 'works') return <section className="panel creator-panel"><h2>{t('我的作品', 'My creations')}</h2>
    <p>{t('作品保存在这个浏览器里。导出 JSON 就能带到另一台设备试玩。', 'Creations are saved in this browser. Export JSON to play them on another device.')}</p>
    {problem}{loading ? <p role="status">{t('正在打开作品…', 'Opening creations…')}</p> : works.length ? <ul className="creator-shelf">{works.map(row =>
      <li key={row.id}><div><strong>{row.level.title[locale]}</strong><small>{challengeTypeLabels[creatorKind(row.level)!][locale]} · {templateDetail(row.level, locale)}</small></div>
        <button type="button" className="subtle-button" onClick={() => { show(row.level, true); openEditor() }}>{t('打开作品', 'Open creation')}</button>
        <button type="button" className="subtle-button" onClick={() => exportCreation(row.level)}>{t('导出 JSON', 'Export JSON')}</button></li>)}</ul>
      : !error && <p>{t('还没有保存的作品。', 'No saved creations yet.')} <button className="subtle-button" type="button" onClick={openEditor}>{t('去创作', 'Create a level')}</button></p>}
  </section>
  return <><section className="panel creator-panel" aria-label={t('创作关卡', 'Create a level')}>
    <h2>{t('设计新关卡', 'Design a new level')}</h2>
    <fieldset disabled={loading || saving} className="creator-fields"><div className="creator-columns">
      <label>{t('玩法', 'Game type')}<select aria-label={t('玩法', 'Game type')} value={kind} onChange={e => setKind(e.target.value as CreatorKind)}>
        {creatorKinds.map(k => <option key={k} value={k}>{challengeTypeLabels[k][locale]}</option>)}</select></label>
      <label>{t('难度', 'Difficulty')}<select aria-label={t('难度', 'Difficulty')} value={difficulty} onChange={e => setDifficulty(e.target.value as ChallengeDifficulty)}>
        {challengeDifficulties.map(d => <option key={d} value={d}>{challengeDifficultyLabels[d][locale]}</option>)}</select></label></div>
      <label>{t('起始设计', 'Starting design')}<select aria-label={t('起始设计', 'Starting design')} value={template?.id ?? ''} onChange={e => setTemplateId(e.target.value)}>
        {templates.map(l => <option value={l.id} key={l.id}>{l.title[locale]} · {templateDetail(l, locale)}</option>)}</select></label>
      <label className="creator-toggle"><input type="checkbox" checked={customize} onChange={e => setCustomize(e.target.checked)} />
        {variations[kind][locale === 'zh' ? 0 : 1]}</label>
      <div className="creator-tabs" role="group" aria-label={t('创作方式', 'Design method')}>
        <button type="button" aria-pressed={!online} onClick={() => setOnline(false)}>{t('本地模板', 'Local template')}</button>
        <button type="button" aria-pressed={online} disabled={!available} onClick={() => setOnline(true)}>{t('AI 提示词', 'AI prompt')}</button>
      </div>
      {!available && <small>{import.meta.env.MODE === 'standalone'
        ? t('在本机可以用模板创作。用 AI 提示词创作请打开桌面版。', 'Create from templates on this device. Open the desktop edition to design with AI prompts.')
        : t('连接模型后可以用提示词创作。', 'Connect a model to design with prompts.')}</small>}
      {online && <label>{t('你想设计什么挑战？', 'What challenge would you like?')}<textarea value={prompt} maxLength={2000} rows={3}
        placeholder={t('例如：让两条路线在出口前交汇。', 'For example, let two routes meet near the exit.')} onChange={e => setPrompt(e.target.value)} /></label>}
      <div><button className="primary-button" type="button" disabled={!template || (online && !prompt.trim())} onClick={() => void generate(false)}>
        {t('生成并验关', 'Generate and playcheck')}</button></div>
    </fieldset>
    {loading && <div className="creator-actions"><span role="status">{t('正在准备关卡，并试跑参考解…', 'Preparing the level and testing its solution…')}</span>
      <button className="subtle-button" type="button" onClick={() => { pending.current?.abort(); setLoading(false) }}>{t('取消', 'Cancel')}</button></div>}
    {problem}
  </section>
  {work && <><section className="panel creator-panel"><div className="creator-work-title"><h2 ref={workHeading} tabIndex={-1}>{t('当前作品', 'Current creation')}</h2>
      <span className="complete-tag">{t('已通过验关', 'Playcheck passed')}</span></div>
    <fieldset className="creator-fields" disabled={loading || saving}>
      <label>{t('作品名称', 'Creation name')}<input maxLength={80} value={work.title[locale]} onChange={e => {
        setWork({ ...work, title: { ...work.title, [locale]: e.target.value } }); setSaved(false)
      }} /></label>
      {match && <MapMatchNotice match={match} locale={locale} creating />}
      <div className="creator-actions"><button className="primary-button" disabled={!validName || saved || match?.source === 'catalog'} type="button" onClick={() => void save()}>
        {saved ? t('已保存', 'Saved') : match?.source === 'shelf' ? t('重新检查并保存', 'Recheck and save') : t('保存作品', 'Save creation')}</button>
        <button className="subtle-button" type="button" disabled={!validName} onClick={() => exportCreation(work)}>{t('导出 JSON', 'Export JSON')}</button></div>
      {available && <><label>{t('请 AI 修改这个作品', 'Ask AI to revise this creation')}<textarea rows={2} maxLength={2000} value={revision} onChange={e => setRevision(e.target.value)} /></label>
        <div><button className="subtle-button" type="button" disabled={!revision.trim() || !validName} onClick={() => void generate(true)}>{t('修改并验关', 'Revise and playcheck')}</button></div></>}
    </fieldset></section>
    <PlayablePreview key={edition} level={work} locale={locale} catalog={catalog} />
  </>}
  </>
}

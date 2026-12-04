import { useEffect, useRef, useState } from 'react'
import { importSokobanLayouts, type ImportedSokoban } from '../shared/enhancedWarehouseImport'
import { defaultSokobanPage, parseSokobanSource, sokobanExportBookmark, sokobanOrigin, type SokobanSource } from '../shared/sokobanPackSource'
import type { GridLevel, Locale } from '../shared/types'
import './enhanced-warehouse-import.css'

type Row = { puzzleid: number; name: string; position?: number; guestlocked?: boolean; design?: string | null }

async function publicData(source: string) {
  const response = await fetch('/api/sokoban-online?source=' + encodeURIComponent(source))
  if (!response.ok) {
    const reason = await response.json().catch(() => ({}))
    if (reason.error === 'choose-puzzle-pack') throw Error('请选择直接列出关卡的包页。 Choose a pack page that lists puzzles.')
    throw Error('无法连接公开接口。可用下方书签或导入文件。 The public API is unavailable. Use the bookmark or import a file.')
  }
  return response.json()
}

export function EnhancedWarehouseImport({ locale, onImport }: { locale: Locale; onImport: (levels: GridLevel[]) => void | Promise<void> }) {
  const [source, setSource] = useState(defaultSokobanPage)
  const [raw, setRaw] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [showBookmarkUrl, setShowBookmarkUrl] = useState(false)
  const [issues, setIssues] = useState<string[]>([])
  const bookmark = useRef<HTMLAnchorElement>(null)
  const zh = locale === 'zh'
  let target: SokobanSource | undefined
  try { target = parseSokobanSource(source) } catch { /* Invalid input is reported when submitted. */ }
  const bookmarkUrl = target ? sokobanExportBookmark(target) : ''
  const siteUrl = target?.kind === 'pack' ? sokobanOrigin + '/play/' + target.path + '?page=' + target.page : sokobanOrigin
  useEffect(() => {
    if (bookmarkUrl) bookmark.current?.setAttribute('href', bookmarkUrl)
    else bookmark.current?.removeAttribute('href')
  }, [bookmarkUrl])

  async function accept(result: ImportedSokoban) {
    if (result.levels.length) await onImport(result.levels)
    setIssues(result.issues)
    setStatus(zh ? '已导入 ' + result.levels.length + ' 关，跳过 ' + result.issues.length + ' 关。'
      : 'Imported ' + result.levels.length + ' puzzles. Skipped ' + result.issues.length + '.')
  }
  async function run(work: () => Promise<void>) {
    setBusy(true); setStatus(''); setIssues([])
    try { await work() } catch (e) { setStatus(e instanceof Error ? e.message : String(e)) }
    finally { setBusy(false) }
  }
  async function openSource() {
    if (!target) throw Error(zh ? '请输入 Sokoban Online 的包页、关卡链接或数字 ID。' : 'Enter a Sokoban Online pack page, puzzle URL or numeric ID.')
    const data = await publicData(source)
    if (target.kind === 'puzzle') {
      setRows([])
      return accept(importSokobanLayouts(JSON.stringify(data)))
    }
    if (!Array.isArray(data.puzzles)) throw Error(zh ? '无法读取目录。可使用下方书签。' : 'Could not load the pack. Use the bookmark below.')
    setRows(data.puzzles)
    const count = data.puzzles.length
    const locked = data.puzzles.filter((row: Row) => row.guestlocked).length
    setStatus(zh ? '第 ' + target.page + ' 页有 ' + count + ' 关，其中 ' + locked + ' 关需要在网站登录后导出。'
      : 'Page ' + target.page + ' lists ' + count + ' puzzles. ' + locked + ' require a signed-in export.')
  }
  async function importAvailable() {
    const result: ImportedSokoban = { levels: [], issues: [] }
    const available = rows.filter(row => !row.guestlocked)
    for (let i = 0; i < available.length; i += 4) {
      const batch = await Promise.all(available.slice(i, i + 4).map(async row => {
        try { return importSokobanLayouts(JSON.stringify(await publicData(String(row.puzzleid)))) }
        catch (e) { return { levels: [], issues: [row.name + ' — ' + String(e)] } }
      }))
      for (const part of batch) { result.levels.push(...part.levels); result.issues.push(...part.issues) }
    }
    await accept(result)
  }
  return <details className="enhanced-warehouse-import">
    <summary>{zh ? '导入 Sokoban Online 关卡' : 'Import Sokoban Online puzzles'}</summary>
    <fieldset disabled={busy}>
      <label>{zh ? '关卡包链接或关卡 ID' : 'Pack URL or puzzle ID'}
        <input value={source} onChange={e => { setSource(e.target.value); setRows([]); setStatus(''); setIssues([]) }} />
      </label>
      <button type="button" onClick={() => void run(openSource)}>{target?.kind === 'puzzle'
        ? (zh ? '导入此关' : 'Import puzzle') : (zh ? '读取这一页' : 'Read this page')}</button>
      {rows.length > 0 && <details><summary>{zh ? '查看本页关卡 ID' : 'Show puzzle IDs'}</summary>
        <ul>{rows.map(row => <li key={row.puzzleid}>{row.name} · {row.puzzleid}{row.guestlocked ? (zh ? ' · 需登录' : ' · Sign-in required') : ''}</li>)}</ul></details>}
      {rows.some(row => !row.guestlocked) && <button type="button" onClick={() => void run(importAvailable)}>{zh ? '导入本页公开关卡' : 'Import public puzzles on this page'}</button>}
      {bookmarkUrl && <div>
        <p>{zh ? '要导出已解锁的布局，把下面的书签拖到收藏栏。打开网站并登录后，点击收藏栏里的书签，然后在此选择下载的 JSON。'
          : 'Drag the bookmark to your bookmarks bar. Open the site, sign in and click the saved bookmark. Then load the downloaded JSON here.'}</p>
        <a ref={bookmark} draggable onClick={e => e.preventDefault()}>{zh ? '导出 Sokoban 布局' : 'Export Sokoban layouts'}</a>
        {' · '}<a href={siteUrl} target="_blank" rel="noreferrer">{zh ? '打开 Sokoban Online' : 'Open Sokoban Online'}</a>
        {' · '}<button type="button" onClick={async () => {
          try {
            await navigator.clipboard.writeText(bookmarkUrl)
            setStatus(zh ? '已复制。可在浏览器中新建收藏项，将它粘贴到网址栏。' : 'Copied. Create a bookmark and paste this into its URL field.')
          } catch { setShowBookmarkUrl(true) }
        }}>{zh ? '复制书签网址' : 'Copy bookmark URL'}</button>
        {showBookmarkUrl && <label>{zh ? '复制到新收藏项的网址栏' : 'Copy into the URL field of a new bookmark'}
          <input readOnly value={bookmarkUrl} onFocus={e => e.currentTarget.select()} /></label>}
      </div>}
      <label>{zh ? '选择布局 JSON 文件' : 'Load a layout JSON file'}
        <input type="file" accept=".json,.txt,application/json,text/plain" onChange={e => {
          const file = e.target.files?.[0]; e.target.value = ''
          if (file) void run(async () => {
            if (file.size > 2_000_000) throw Error(zh ? '文件不能大于 2 MB。' : 'Choose a file up to 2 MB.')
            await accept(importSokobanLayouts(await file.text()))
          })
        }} />
      </label>
      <label>{zh ? '或粘贴布局、网站 API 响应或导出的 JSON' : 'Or paste a layout, puzzle API response or exported JSON'}
        <textarea rows={4} value={raw} onChange={e => setRaw(e.target.value)} spellCheck={false} />
      </label>
      <button type="button" disabled={!raw.trim()} onClick={() => void run(() => accept(importSokobanLayouts(raw)))}>{zh ? '导入粘贴的布局' : 'Import pasted layouts'}</button>
    </fieldset>
    <p role="status">{busy ? (zh ? '正在读取…' : 'Loading…') : status}</p>
    {issues.length > 0 && <details><summary>{zh ? '跳过的关卡' : 'Skipped puzzles'}</summary><ul>{issues.map((issue, i) => <li key={i}>{issue}</li>)}</ul></details>}
  </details>
}

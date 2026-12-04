import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createEnhancedState, enhancedObjects, enhancedPinned, enhancedTiles, isEnhancedSolved } from '../shared/enhancedWarehouse'
import type { solveEnhancedWarehouse } from '../shared/enhancedWarehouseSolver'
import type { Locale } from '../shared/types'
import type { WarehouseSearchMode } from '../shared/warehouseSolver'
import { enhancedCells, joinEnhancedCells, paintEnhancedCell, readEnhancedDrawing, type EnhancedLayout } from './enhancedWarehouseDesign'
import { EnhancedWarehouseTile, enhancedCellLabel, enhancedTokenLabel } from './EnhancedWarehouseTile'
import './warehouse-editor.css'

type Layer = 'terrain' | 'object'
type Props = {
  locale: Locale
  initialLayout: EnhancedLayout
  verifiedActions?: number
  onChange: (layout: EnhancedLayout) => void
  onVerify: (design: string, signal: AbortSignal, search: WarehouseSearchMode, reference?: string) => Promise<ReturnType<typeof solveEnhancedWarehouse>>
}
const sizes = Array.from({ length: 20 }, (_, i) => i + 1)

export function EnhancedWarehouseEditor({ locale, initialLayout, verifiedActions, onChange, onVerify }: Props) {
  const zh = locale === 'zh', t = (ch: string, en: string) => zh ? ch : en
  const [layout, setLayout] = useState(initialLayout)
  const [history, setHistory] = useState<EnhancedLayout[]>([])
  const [layer, setLayer] = useState<Layer>('terrain')
  const [terrain, setTerrain] = useState('##'), [object, setObject] = useState('$H')
  const solvedText = (actions: number) => t('已验关，共 ', 'Playcheck passed in ') + actions + t(' 次操作。', ' actions.')
  const [raw, setRaw] = useState(layout.design), [result, setResult] = useState(verifiedActions === undefined ? '' : solvedText(verifiedActions))
  const [busy, setBusy] = useState(false), [wider, setWider] = useState(false)
  const search = useRef<AbortController | undefined>(undefined)
  const fileRead = useRef(0)
  useEffect(() => () => { search.current?.abort(); fileRead.current++ }, [])
  const rows = enhancedCells(layout.design), h = rows.length, w = rows[0].length
  const twoPlayers = rows.some(row => row.some(cell => cell.slice(2) === '@2'))
  const floor = { tiles: rows.flatMap(row => row.map(cell => cell.slice(0, 2))), width: w }
  function stop() { search.current?.abort(); search.current = undefined; setBusy(false) }
  function replace(next: EnhancedLayout, remember = true) {
    fileRead.current++
    stop(); setWider(false); setResult(''); onChange(next)
    if (remember) setHistory(old => [...old.slice(-39), layout])
    setLayout(next); setRaw(next.design)
  }
  function resize(width: number, height: number) {
    replace({ design: joinEnhancedCells(Array.from({ length: height }, (_, y) =>
      Array.from({ length: width }, (_, x) => rows[y]?.[x] ?? '____'))) })
  }
  function load(value: string) {
    try { replace(readEnhancedDrawing(value)) }
    catch (error) { setResult(t('导入失败，请检查每格的四字符编码和箱子配置。', 'Import failed. Check the four-character cells and crate layout.') + ' ' + (error instanceof Error ? error.message : '')) }
  }
  async function verify() {
    stop(); setResult('')
    const controller = new AbortController()
    search.current = controller
    setBusy(true)
    try {
      const state = createEnhancedState(layout.design)
      if (isEnhancedSolved(state)) { setResult(t('所有货位已经填好。请先移走一只货箱。', 'All bays are already filled. Move a crate off a bay first.')); return }
      const solution = await onVerify(layout.design, controller.signal, wider ? 'expanded' : 'standard', layout.solution)
      controller.signal.throwIfAborted()
      if (solution.status === 'solved') setResult(solvedText(solution.actions.length))
      else if (solution.status === 'unsolvable') setResult(t('这张地图没有通关路线。', 'This map has no winning route.'))
      else { setWider(true); setResult(t('搜索达到上限，可以扩大搜索或修改地图。', 'Search reached its limit. Try a wider search or edit the map.')) }
    } catch (error) {
      if (!controller.signal.aborted) setResult(t('验关未通过。', 'Playcheck failed. ') + (error instanceof Error ? error.message : ''))
    } finally { if (search.current === controller) { search.current = undefined; setBusy(false) } }
  }
  const token = layer === 'terrain' ? terrain : object
  return <section className="warehouse-editor" aria-label={t('增强仓库画板', 'Enhanced warehouse editor')}>
    <div className="warehouse-editor__header"><h3>{t('绘制增强仓库', 'Draw an enhanced warehouse')}</h3>
      <div className="warehouse-editor__dimensions">{([['width', w], ['height', h]] as const).map(([axis, value]) =>
        <label key={axis}>{axis === 'width' ? t('宽度', 'Width') : t('高度', 'Height')}<select value={value} onChange={e =>
          axis === 'width' ? resize(+e.target.value, h) : resize(w, +e.target.value)}>
          {sizes.map(s => <option key={s}>{s}</option>)}</select></label>)}</div></div>
    <div className="creator-columns"><label>{t('图层', 'Layer')}<select aria-label={t('图层', 'Layer')} value={layer} onChange={e => setLayer(e.target.value as Layer)}>
      <option value="terrain">{t('地形与机关', 'Terrain and mechanisms')}</option><option value="object">{t('玩家、箱子与物体', 'Players, crates and objects')}</option>
    </select></label><label>{t('画笔', 'Brush')}<span className="enh-brush">
      <span className="enh-brush-swatch" aria-hidden="true"><EnhancedWarehouseTile terrain={layer === 'terrain' ? token : '__'}
        object={layer === 'object' ? token : null} locale={locale} showPlayerNumber /></span>
      <select aria-label={t('画笔', 'Brush')} value={token} onChange={e => layer === 'terrain' ? setTerrain(e.target.value) : setObject(e.target.value)}>
      {(layer === 'terrain' ? enhancedTiles : enhancedObjects).map(code => <option key={code} value={code}>{enhancedTokenLabel(code, layer, locale)} · {code}</option>)}
    </select></span></label></div>
    <div className="warehouse-editor__viewport"><div className="warehouse-editor__board enhanced-editor-board" data-pan="true"
      style={{ '--warehouse-columns': w } as CSSProperties}>
      {rows.map((row, y) => row.map((cell, x) => {
        const tile = cell.slice(0, 2), obj = cell.slice(2), pinned = enhancedPinned(floor, y * w + x)
        const desc = (x + 1) + ', ' + (y + 1) + ' · ' + enhancedCellLabel(tile, obj, undefined, locale, pinned)
        return <button type="button" key={x + ',' + y} title={desc} aria-label={desc} data-terrain={tile} data-object={obj}
          onClick={() => { const next = paintEnhancedCell(rows, x, y, layer, token); if (next !== rows) replace({ design: joinEnhancedCells(next) }) }}>
          <EnhancedWarehouseTile terrain={tile} object={obj} active={obj === '@1'} locale={locale} showPlayerNumber={twoPlayers} pinned={pinned} />
        </button>
      }))}</div></div>
    <div className="warehouse-editor__edit-actions"><button type="button" className="subtle-button" disabled={!history.length} onClick={() => {
      replace(history[history.length - 1], false); setHistory(history.slice(0, -1))
    }}>{t('撤销', 'Undo')}</button></div>
    <details><summary>{t('导入地图或复制布局', 'Import or copy a layout')}</summary>
      <label>{t('布局编码或关卡 JSON', 'Layout text or level JSON')}<textarea rows={5} value={raw} spellCheck={false} onChange={e => setRaw(e.target.value)} /></label>
      <div className="creator-actions"><button type="button" className="subtle-button" onClick={() => load(raw)}>{t('应用布局', 'Apply layout')}</button>
        <label>{t('打开地图文件', 'Open a map file')}<input type="file" accept=".txt,.json,text/plain,application/json" onChange={async e => {
          const file = e.target.files?.[0]; e.target.value = ''
          if (!file) return
          const requestId = ++fileRead.current
          if (file.size > 256 * 1024) { setResult(t('文件超过 256 KB。', 'The file exceeds 256 KB.')); return }
          try { const value = await file.text(); if (requestId === fileRead.current) load(value) }
          catch { if (requestId === fileRead.current) setResult(t('无法读取文件。', 'Could not read the file.')) }
        }} /></label></div>
    </details>
    <div className="warehouse-editor__verify"><button type="button" className="primary-button" disabled={busy} onClick={() => void verify()}>
      {wider ? t('扩大搜索并验关', 'Run a wider playcheck') : t('求解并验关', 'Solve and playcheck')}</button>
      {busy && <button type="button" className="subtle-button" onClick={stop}>{t('取消', 'Cancel')}</button>}
      <p role="status">{busy ? t('正在搜索通关路线…', 'Searching for a winning route…') : result}</p></div>
  </section>
}

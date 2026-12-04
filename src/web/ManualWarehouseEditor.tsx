import type { WarehousePaint } from '../shared/warehouseDrawingTile'
import type { WarehouseSearchMode } from '../shared/warehouseSolver'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import type { Locale, Position } from '../shared/types'
import { DrawingCargo, drawingTileLabel } from './WarehouseTiles'
import { tr } from './text'
import {
  colorWarehouseDrawing, firstWarehouseDrawing, inspectWarehouseDrawing, maxWarehouseSide, minWarehouseSide, paintWarehouseCell,
  resizeWarehouseDrawing, warehouseDrawing, type ManualVerification, type ManualWarehouseBoard, type WarehouseBrush,
} from './warehouseEditorBoard'
import './warehouse-editor.css'

type Props = {
  locale: Locale
  initialBoard?: ManualWarehouseBoard
  initialDrawing?: string[]
  initialResult?: ManualVerification
  onVerify: (board: ManualWarehouseBoard, signal: AbortSignal, search: WarehouseSearchMode) => Promise<ManualVerification>
  onChange: (rows: string[]) => void
}

const brushes: { id: WarehouseBrush; tile: string; zh: string; en: string }[] = [
  { id: 'wall', tile: '#', zh: '墙', en: 'Wall' }, { id: 'floor', tile: ' ', zh: '地板', en: 'Floor' },
  { id: 'box', tile: '$', zh: '货箱', en: 'Cargo crate' }, { id: 'target', tile: '.', zh: '货位', en: 'Bay' },
  { id: 'blocker', tile: '?', zh: '灰色障碍箱', en: 'Gray blocker' },
  { id: 'start', tile: '@', zh: '起点', en: 'Start' }, { id: 'erase', tile: 'erase', zh: '橡皮', en: 'Eraser' },
]
const tileNames: Record<string, [string, string]> = {
  '#': ['墙', 'Wall'], ' ': ['地板', 'Floor'], '$': ['箱子', 'Crate'], '.': ['货位', 'Bay'],
  '*': ['货位上的箱子', 'Parked crate'], '@': ['芽芽的起点', 'Start'], '+': ['货位上的起点', 'Start on a bay'],
}
const issueText = {
  start: ['给芽芽放一个起点。', 'Place a start for Sprout.'], box: ['放一只要送到货位的货箱。', 'Place a cargo crate to deliver.'],
  target: ['给货箱放一个货位。', 'Place a bay for the cargo crate.'],
  count: ['每只货箱需要一个货位。', 'Give each cargo crate one bay.'],
  colors: ['请为每种颜色配齐相同数量的箱子和货位。', 'Match the crate and bay counts for each color.'],
  max: ['每张地图最多放 32 只箱子。', 'A map can hold up to 32 crates.'],
  parked: ['货箱都已归位。挪出一只，让芽芽有货可送。', 'All cargo is parked. Move a cargo crate off its bay to make a puzzle.'],
} satisfies Record<string, [string, string]>
const resultText = {
  unsolvable: ['这张地图没有解，试着挪动箱子或打开一条通道。', 'This map has no solution. Try moving a crate or opening a passage.'],
  limit: ['暂时没找到路线，可以扩大搜索范围再试一次。', 'No route found yet. You can try a wider search once.'],
  'expanded-limit': ['扩大搜索后仍没找到路线。你可以调整地图再验关。', 'The wider search finished without finding a route. Edit the map to try again.'],
  'too-long': ['找到了路线，但超出关卡的指令容量。请缩短路线再验关。', 'A route was found, but it exceeds the level’s instruction limit. Try a shorter route.'],
  error: ['验关未完成，请再试一次。', 'The playcheck could not finish. Please try again.'],
} satisfies Record<string, [string, string]>

function TileArt({ tile }: { tile: string }) {
  return <>
    <DrawingCargo symbol={tile} />
    {tile === 'erase' && <span className="warehouse-editor__rubber" aria-hidden="true">⌫</span>}
  </>
}

const sizes = Array.from({ length: maxWarehouseSide - minWarehouseSide + 1 }, (_, i) => i + minWarehouseSide)
type Stroke = { id: number; before: string[]; last?: Position; recorded: boolean }

export function ManualWarehouseEditor({ locale, initialBoard, initialDrawing, initialResult, onChange, onVerify }: Props) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const [rows, setRows] = useState(() => initialDrawing ?? (initialBoard ? warehouseDrawing(initialBoard) : firstWarehouseDrawing))
  const current = useRef(rows)
  const [history, setHistory] = useState<string[][]>([])
  const [brush, setBrush] = useState<WarehouseBrush>('wall')
  const [paint, setPaint] = useState<WarehousePaint>('plain')
  const [pan, setPan] = useState(false)
  const [focusCell, setFocusCell] = useState<Position>({ x: 1, y: 1 })
  const stroke = useRef<Stroke | undefined>(undefined)
  const panGesture = useRef<{ id: number; left: number; x: number } | undefined>(undefined)
  const controller = useRef<AbortController | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ManualVerification | undefined>(initialResult)
  const canExpand = result?.status === 'limit'
  const checkedLayout = result?.status === 'solved' || result?.status === 'expanded-limit' || result?.status === 'unsolvable'
  const inspection = useMemo(() => inspectWarehouseDrawing(rows), [rows])
  const width = rows[0].length, height = rows.length
  const scrollMap = pan && width >= 9
  useEffect(() => () => controller.current?.abort(), [])

  function cancel() {
    controller.current?.abort()
    controller.current = undefined
    setBusy(false)
  }
  function commit(next: string[], remember = true) {
    const before = current.current
    if (before === next || (before.length === next.length && before.every((row, i) => next[i] === row))) return false
    if (remember) setHistory(previous => [...previous.slice(-79), before])
    cancel()
    setResult(undefined)
    current.current = next
    setRows(next)
    onChange(next)
    return true
  }
  function undo() {
    const previous = history.at(-1)
    if (previous) {
      setHistory(history.slice(0, -1))
      commit(previous, false)
    }
  }
  async function verify() {
    if (!inspection.board || controller.current || checkedLayout) return
    const pending = new AbortController()
    controller.current = pending
    setBusy(true)
    try {
      const checked = await onVerify(inspection.board, pending.signal, canExpand ? 'expanded' : 'standard')
      if (!pending.signal.aborted) setResult(checked)
    } catch {
      if (!pending.signal.aborted) setResult({ status: 'error' })
    } finally {
      if (controller.current === pending) { controller.current = undefined; setBusy(false) }
    }
  }

  function cellAt(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.floor((event.clientX - rect.left) * width / rect.width)
    const y = Math.floor((event.clientY - rect.top) * height / rect.height)
    return x >= 0 && x < width && y >= 0 && y < height ? { x, y } : undefined
  }
  function paintStroke(at: Position, active: Stroke) {
    const previous = active.last ?? at
    if (active.last && at.x === previous.x && at.y === previous.y) return
    let next = current.current
    if (brush === 'start') {
      if (at.x < 1 || at.y < 1 || at.x >= width - 1 || at.y >= height - 1) return
      next = paintWarehouseCell(active.before, brush, at)
    } else {
      // Touch events can skip an intermediate cell during a quick stroke.
      const steps = Math.max(1, Math.abs(at.x - previous.x), Math.abs(at.y - previous.y))
      for (let i = 1; i <= steps; i++) {
        next = paintWarehouseCell(next, brush, {
          x: Math.round(previous.x + (at.x - previous.x) * i / steps),
          y: Math.round(previous.y + (at.y - previous.y) * i / steps),
        }, paint)
      }
    }
    active.last = at
    if (commit(next, !active.recorded)) active.recorded = true
  }
  function begin(event: PointerEvent<HTMLDivElement>) {
    if (!event.isPrimary || event.button !== 0 || stroke.current) return
    if (scrollMap) {
      if (event.pointerType === 'mouse' && event.currentTarget.parentElement) {
        panGesture.current = { id: event.pointerId, left: event.currentTarget.parentElement.scrollLeft, x: event.clientX }
        event.currentTarget.setPointerCapture(event.pointerId)
      }
      return
    }
    const at = cellAt(event)
    if (!at || at.x <= 0 || at.y <= 0 || at.x === width - 1 || at.y === height - 1) return
    const active: Stroke = { id: event.pointerId, before: current.current, recorded: false }
    stroke.current = active
    event.currentTarget.setPointerCapture(event.pointerId)
    paintStroke(at, active)
  }
  function drag(event: PointerEvent<HTMLDivElement>) {
    const slide = panGesture.current
    if (slide?.id === event.pointerId && event.currentTarget.parentElement) {
      event.currentTarget.parentElement.scrollLeft = slide.left - (event.clientX - slide.x)
      return
    }
    const active = stroke.current
    if (!active || active.id !== event.pointerId) return
    const at = cellAt(event)
    if (at) paintStroke(at, active)
    else active.last = undefined
  }
  function end(event: PointerEvent<HTMLDivElement>) {
    if (stroke.current?.id === event.pointerId) stroke.current = undefined
    if (panGesture.current?.id === event.pointerId) panGesture.current = undefined
  }
  function arrow(event: KeyboardEvent<HTMLButtonElement>, x: number, y: number) {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    const destX = Math.max(1, Math.min(width - 2, x + Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft')))
    const destY = Math.max(1, Math.min(height - 2, y + Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp')))
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`[data-x="${destX}"][data-y="${destY}"]`)?.focus()
  }
  const status = busy && canExpand ? t('正在扩大范围寻找路线…', 'Searching a wider range of moves…')
    : busy ? t('正在寻找解法并试跑…', 'Finding a route and playchecking…')
    : inspection.issue ? t(...issueText[inspection.issue])
    : result?.status === 'solved' ? t(`找到解法，共 ${result.steps} 步，推箱 ${result.pushes} 次。`, `Solution found in ${result.steps} steps with ${result.pushes} pushes.`)
    : result ? t(...resultText[result.status]) : t('等待求解', 'Ready to solve')

  return <section className="warehouse-editor" aria-label={t('推箱子地图编辑器', 'Sokoban map editor')} data-testid="manual-warehouse-editor">
    <div className="warehouse-editor__header">
      <h3>{t('仓库布局', 'Warehouse layout')}</h3>
      <div className="warehouse-editor__dimensions">
        <label>{t('宽', 'Width')} <select data-testid="warehouse-width" value={width}
          onChange={event => commit(resizeWarehouseDrawing(rows, Number(event.target.value), height))}>
          {sizes.map(n => <option key={n}>{n}</option>)}</select></label>
        <label>{t('高', 'Height')} <select data-testid="warehouse-height" value={height}
          onChange={event => commit(resizeWarehouseDrawing(rows, width, Number(event.target.value)))}>
          {sizes.map(n => <option key={n}>{n}</option>)}</select></label>
      </div>
    </div>
    <div className="warehouse-editor__tools" role="group" aria-label={t('绘图工具', 'Drawing tools')}>
      {brushes.map(tool => <button type="button" key={tool.id} data-tool={tool.id}
        aria-pressed={!scrollMap && brush === tool.id} onClick={() => { setBrush(tool.id); setPan(false) }}>
        <span className="warehouse-editor__swatch" data-tile={tool.tile} aria-hidden="true"><TileArt tile={tool.tile} /></span>
        {tool[locale]}</button>)}
      {width >= 9 && <button type="button" aria-pressed={scrollMap} onClick={() => setPan(!pan)}>
        <span className="warehouse-editor__pan-icon" aria-hidden="true">↔</span>{t('平移', 'Pan')}</button>}
    </div>
    {(brush === 'box' || brush === 'target') && <div className="warehouse-editor__tools" role="group" aria-label={t('配对颜色', 'Matching color')}>
      {(['plain', 'red', 'blue'] as const).map(color => <button type="button" key={color} data-paint={color}
        aria-pressed={paint === color} onClick={() => setPaint(color)}>
        {color === 'red' ? t('▲ 红色', '▲ Red') : color === 'blue' ? t('● 蓝色', '● Blue') : t('普通', 'Plain')}
      </button>)}
    </div>}
    <div className="warehouse-editor__viewport">
      <div className="warehouse-editor__board" data-pan={scrollMap || undefined} role="group" aria-label={t('仓库格子', 'Warehouse squares')}
        style={{ '--warehouse-columns': width } as CSSProperties}
        onPointerDown={begin} onPointerMove={drag} onLostPointerCapture={end} onPointerUp={end} onPointerCancel={end}>
        {rows.flatMap((row, y) => [...row].map((tile, x) => {
          const edge = x === 0 || y === 0 || x === width - 1 || y === height - 1
          const label = edge ? t('固定外墙', 'Fixed border') : tileNames[tile] ? t(...tileNames[tile]) : drawingTileLabel(tile, locale)
          return <button type="button" key={y * width + x} disabled={edge} data-tile={tile} data-x={x} data-y={y}
            tabIndex={x === Math.min(focusCell.x, width - 2) && y === Math.min(focusCell.y, height - 2) ? 0 : -1}
            aria-label={t(`第 ${y + 1} 行第 ${x + 1} 列，${label}`, `Row ${y + 1}, column ${x + 1}, ${label}`)}
            onFocus={() => setFocusCell({ x, y })} onKeyDown={event => arrow(event, x, y)}
            onClick={event => { if (!scrollMap && event.detail === 0) commit(paintWarehouseCell(current.current, brush, { x, y }, paint)) }}>
            <TileArt tile={tile} />
          </button>
        }))}
      </div>
    </div>
    <div className="warehouse-editor__edit-actions">
      <span>{t(`${inspection.cargo} 货箱 · ${inspection.targets} 货位`, `Cargo ${inspection.cargo} · Bays ${inspection.targets}`)}
        {inspection.blockers > 0 && t(` · ${inspection.blockers} 障碍箱`, ` · Blockers ${inspection.blockers}`)}</span>
      <button type="button" className="subtle-button" data-testid="warehouse-undo" onClick={undo} disabled={!history.length}>{t('撤销', 'Undo')}</button>
      <button type="button" className="subtle-button" onClick={() => commit(colorWarehouseDrawing)}>
        {t('载入红蓝配对示例', 'Load red and blue example')}</button>
      <button type="button" className="subtle-button" data-testid="warehouse-clear" onClick={() => commit(resizeWarehouseDrawing([], width, height))}>
        {t('清空内部', 'Clear interior')}</button>
    </div>
    <div className="warehouse-editor__verify">
      <button type="button" className="primary-button" data-testid="warehouse-verify"
        onClick={() => void verify()} disabled={!inspection.board || busy || checkedLayout}>
        {canExpand ? t('扩大搜索范围', 'Expand search') : t('自动求解并验关', 'Solve and playcheck')}</button>
      {busy && <button type="button" className="subtle-button" onClick={cancel}>{t('取消求解', 'Cancel search')}</button>}
      <p role="status" data-testid="warehouse-editor-status" data-result={busy ? undefined : result?.status}>{status}</p>
    </div>
  </section>
}

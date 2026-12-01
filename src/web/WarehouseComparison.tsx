import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type UIEvent } from 'react'
import type { Locale, Position } from '../shared/types'
import type { WarehouseSimilarity } from '../shared/warehouseSimilarity'
import { CargoGlyph, LoadingPadGlyph } from './WarehouseTiles'
import { tr } from './text'
import './warehouse-comparison.css'

const tileNames: Record<string, [string, string]> = {
  '#': ['墙', 'Wall'], ' ': ['地板', 'Floor'], '.': ['空货位', 'Empty bay'],
  '$': ['箱子', 'Crate'], '*': ['货位上的箱子', 'Crate on a bay'],
  '@': ['芽芽的起点', 'Sprout’s start'], '+': ['货位上的起点', 'Start on a bay'],
}

function changeLabel(match: WarehouseSimilarity, locale: Locale) {
  if (match.kind === 'box') return tr(locale, '一只箱子换了位置', 'One crate moved')
  if (match.kind === 'start') return tr(locale, '芽芽的起点换了位置', 'Sprout’s start moved')
  if (match.changed.length === 2) return tr(locale, '一面墙换了位置', 'One wall moved')
  const { x, y } = match.changed[0]
  return match.draft[y][x] === '#' ? tr(locale, '多了一面墙', 'One wall added') : tr(locale, '少了一面墙', 'One wall removed')
}

function positionLabel({ x, y }: Position, locale: Locale) {
  return tr(locale, `第 ${y + 1} 行，第 ${x + 1} 列`, `Row ${y + 1}, column ${x + 1}`)
}

export function WarehouseComparison({ match, locale, source }: {
  match: WarehouseSimilarity; locale: Locale; source: 'shelf' | 'catalog'
}) {
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const titleId = useId()
  const [zoom, setZoom] = useState(false)
  const scrollers = useRef<(HTMLDivElement | null)[]>([])
  const columns = match.draft[0].length
  const zoomed = zoom && columns > 6

  useLayoutEffect(() => {
    for (const scroller of scrollers.current) {
      if (!scroller) continue
      // Both boards use the same scale and aligned origin, including after a new import.
      const first = match.changed[0].x + .5
      scroller.scrollLeft = zoomed ? first * scroller.scrollWidth / columns - scroller.clientWidth / 2 : 0
    }
  }, [zoomed, columns, match])

  function panBoth(event: UIEvent<HTMLDivElement>, side: number) {
    const other = scrollers.current[1 - side]
    if (other && other.scrollLeft !== event.currentTarget.scrollLeft) other.scrollLeft = event.currentTarget.scrollLeft
  }

  return <section className="warehouse-comparison" data-testid="warehouse-comparison" aria-labelledby={titleId}>
    <header className="warehouse-comparison__header">
      <h3 id={titleId}>{t('最相似的关卡', 'Closest match')} <strong>{match.title[locale]}</strong></h3>
      <span>{source === 'catalog' ? t('内置挑战', 'Built-in challenge') : t('我的作品', 'Saved creation')}</span>
    </header>
    <div className="warehouse-comparison__description">
      <p>{changeLabel(match, locale)}{match.scenarioIndex > 0 && <> · {t(`地图 ${match.scenarioIndex + 1}`, `Map ${match.scenarioIndex + 1}`)}</>}</p>
      {columns > 6 && <button type="button" className="subtle-button" aria-pressed={zoomed} onClick={() => setZoom(!zoomed)}>
        {zoomed ? t('适应宽度', 'Fit to width') : t('放大对比', 'Enlarge maps')}
      </button>}
    </div>
    <div className="warehouse-comparison__pair" data-zoom={zoomed || undefined}>
      {([match.original, match.draft] as const).map((board, side) => {
        const label = side === 0 ? t('原关地图', 'Original map') : t('我的地图', 'My map')
        return <figure key={side}>
          <figcaption>{label}</figcaption>
          <div className="warehouse-comparison__scroll" ref={node => { scrollers.current[side] = node }}
            onScroll={event => panBoth(event, side)} tabIndex={zoomed ? 0 : undefined}
            role={zoomed ? 'region' : undefined} aria-label={zoomed ? label : undefined}>
            <div className="warehouse-comparison__board" data-board={side === 0 ? 'original' : 'draft'} role="img"
              aria-label={label} style={{ '--columns': columns } as CSSProperties}>
              {board.flatMap((row, y) => Array.from(row, (tile, x) => {
                const marker = match.changed.findIndex(pos => pos.x === x && pos.y === y)
                return <span key={y * columns + x} className="warehouse-comparison__cell" data-tile={tile} data-x={x} data-y={y}
                  data-changed={marker >= 0 || undefined} aria-hidden="true">
                  {'.*+'.includes(tile) && <LoadingPadGlyph />}
                  {'$*'.includes(tile) && <CargoGlyph parked={tile === '*'} />}
                  {'@+'.includes(tile) && <span className="pixel-bot" />}
                  {marker >= 0 && <b>{marker === 0 ? 'A' : 'B'}</b>}
                </span>
              }))}
            </div>
          </div>
        </figure>
      })}
    </div>
    <p className="warehouse-comparison__legend">{t('对齐后的差异格', 'Changed squares on the aligned maps')}</p>
    <ul className="warehouse-comparison__changes" aria-label={t('对齐后的差异格', 'Changed squares on the aligned maps')}>
      {match.changed.map((pos, index) => <li key={index}>
        <b aria-hidden="true">{index === 0 ? 'A' : 'B'}</b>
        <span>{positionLabel(pos, locale)}</span>
        <strong>{t(...tileNames[match.original[pos.y][pos.x]])} <span aria-hidden="true">→</span>
          <span className="sr-only"> {t('变为', 'became')} </span> {t(...tileNames[match.draft[pos.y][pos.x]])}</strong>
      </li>)}
    </ul>
  </section>
}

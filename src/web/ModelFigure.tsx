import { useId } from 'react'
import type { ModelFrame } from '../shared/modelLab'
import type { Locale } from '../shared/types'
import { tr } from './text'

type Figure = NonNullable<ModelFrame['figure']>

function LossCurve({ figure, locale }: { figure: Extract<Figure, { kind: 'curve' }>; locale: Locale }) {
  const points = [...figure.points, ...figure.markers.map(({ x, y }): [number, number] => [x, y])]
  if (!points.length) return null
  const xs = points.map(p => p[0]), ys = points.map(p => p[1])
  const left = Math.min(...xs), right = Math.max(...xs), bottom = Math.min(0, ...ys), top = Math.max(...ys)
  const x = (value: number) => 38 + 304 * (value - left) / (right - left || 1)
  const y = (value: number) => 108 - 94 * (value - bottom) / (top - bottom || 1)
  return <figure className="model-figure model-curve">
    <svg viewBox="0 0 360 134" role="img" aria-label={tr(locale, '损失随参数变化的曲线', 'Loss as the parameter changes')}>
      <path className="model-axis" d="M38 12 V108 H344" />
      <text x="34" y="19" textAnchor="end">{Number(top.toFixed(2))}</text>
      <text x="34" y="109" textAnchor="end">{bottom}</text>
      <text x="38" y="127">{left}</text><text x="344" y="127" textAnchor="end">{right}</text>
      <text x="190" y="127" textAnchor="middle">{tr(locale, '参数', 'Parameter')}</text>
      <polyline className="model-curve-line" points={figure.points.map(p => x(p[0]) + ',' + y(p[1])).join(' ')} />
      {figure.markers.map((marker, i) => <circle key={i} className="model-curve-point" data-end={i > 0}
        cx={x(marker.x)} cy={y(marker.y)} r={i ? 4.5 : 6.5}><title>{marker.label[locale]} ({marker.x}, {marker.y})</title></circle>)}
    </svg>
    <figcaption>{figure.markers.map((m, i) => <span key={i} data-end={i > 0}>{m.label[locale]} ({m.x}, {m.y})</span>)}</figcaption>
  </figure>
}

function SeriesFigure({ figure, locale }: { figure: Extract<Figure, { kind: 'series' }>; locale: Locale }) {
  const points = figure.series.flatMap(series => series.points)
  if (!points.length) return null
  const lo = Math.min(...points.map(([x]) => x)), hi = Math.max(...points.map(([x]) => x))
  const bottom = Math.min(0, ...points.map(([, y]) => y)), top = Math.max(...points.map(([, y]) => y))
  const x = (value: number) => 42 + 287 * (value - lo) / (hi - lo || 1)
  const y = (value: number) => 113 - 80 * (value - bottom) / (top - bottom || 1)
  return <figure className="model-figure model-series">
    <svg viewBox="0 0 360 138" role="img" aria-label={figure.yLabel[locale] + ' / ' + figure.xLabel[locale]}>
      <text x="42" y="16">{figure.yLabel[locale]}</text>
      <path className="model-axis" d="M42 30 V113 H331" />
      <text x="37" y="37" textAnchor="end">{Number(top.toFixed(2))}</text>
      <text x="37" y="115" textAnchor="end">{bottom}</text>
      <text x="42" y="131">{lo}</text><text x="329" y="131" textAnchor="end">{hi}</text>
      <text x="185" y="131" textAnchor="middle">{figure.xLabel[locale]}</text>
      <line className="model-series-cursor" x1={x(figure.cursorX)} x2={x(figure.cursorX)} y1="29" y2="113" />
      {figure.series.map((series, i) => <g key={series.label.en} data-series={i}>
        <polyline points={series.points.map(([a, b]) => x(a) + ',' + y(b)).join(' ')} />
        {series.points.filter(([a]) => a === figure.cursorX).map(([a, b]) => <circle key={a} cx={x(a)} cy={y(b)} r="4" />)}
      </g>)}
    </svg>
    <figcaption><span>{figure.xLabel[locale]} {figure.cursorX}</span>
      {figure.series.map((series, i) => <span key={series.label.en} data-series={i}>{series.label[locale]}{' '}
        <b>{series.points.find(([x]) => x === figure.cursorX)?.[1].toLocaleString(locale, { maximumFractionDigits: 3 }) ?? '—'}</b></span>)}</figcaption>
  </figure>
}

export function ModelFigure({ figure, locale }: { figure: Figure; locale: Locale }) {
  const marker = useId()
  if (figure.kind === 'curve') return <LossCurve figure={figure} locale={locale} />
  if (figure.kind === 'series') return <SeriesFigure figure={figure} locale={locale} />
  const { layers, direction } = figure
  const xy = (column: number, row: number) => ({
    x: 35 + column * 290 / Math.max(1, layers.length - 1), y: (row + .5) * 132 / layers[column].length,
  })
  return <figure className="model-figure"><svg viewBox="0 0 360 150" role="img" aria-label={direction === 'backward'
    ? tr(locale, '梯度从输出层传回输入侧', 'Gradients travel back from the output layer')
    : tr(locale, '信号逐层传向输出', 'Signals move through the layers to the output')}>
    <defs><marker id={marker} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0 0 L8 4 L0 8 z" fill="#80c7bb" />
    </marker></defs>
    {layers.slice(1).map((layer, c) => layer.map((_, row) => layers[c].map((_, prev) => {
      const from = xy(c, prev), to = xy(c + 1, row)
      const gap = 19 / Math.hypot(to.x - from.x, to.y - from.y)
      const dx = (to.x - from.x) * gap, dy = (to.y - from.y) * gap
      const a = [from.x + dx, from.y + dy], b = [to.x - dx, to.y - dy]
      return <polyline key={c + '-' + row + '-' + prev} className="model-edge"
        points={(direction === 'backward' ? [b, a] : [a, b]).map(p => p.join(',')).join(' ')} markerEnd={'url(#' + marker + ')'} />
    })))}
    {layers.map((layer, c) => layer.map((node, i) => {
      const at = xy(c, i)
      return <g key={c + '-' + i} transform={'translate(' + at.x + ',' + at.y + ')'} data-active={node.active || undefined}>
        <circle r="17" /><text className="model-node-value" textAnchor="middle" y="4">{node.value}</text>
        <text textAnchor="middle" y="30">{node.label[locale]}</text>
      </g>
    }))}
  </svg></figure>
}

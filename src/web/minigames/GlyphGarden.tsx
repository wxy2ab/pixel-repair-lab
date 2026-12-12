import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import type { Locale } from '../../shared/types'
import { playGameSound } from '../challengeSound'
import { tr } from '../text'
import {
  GARDEN_SIZE, gardenHint, gardenItemCells, gardenNeighbors, gardenNextMilestone, gardenOrderFlower, gardenOrderLength, gardenSpecies,
  settleGarden, startGarden, swapFlowers, useGardenItem, type GardenItem, type GardenState,
} from './glyph-garden-rules'
import './glyph-garden.css'

const flowers = [
  { zh: '粉色玫瑰', en: 'Pink rose', mark: '●' }, { zh: '蓝色铃花', en: 'Blue bell', mark: '◆' },
  { zh: '金色花', en: 'Golden bloom', mark: '✦' }, { zh: '薄荷花', en: 'Mint blossom', mark: '▲' },
  { zh: '月兰', en: 'Moon orchid', mark: '☾' }, { zh: '朱槿', en: 'Scarlet hibiscus', mark: '♥' },
  { zh: '冰莲', en: 'Ice lotus', mark: '❖' },
]
function flowerStyle(kind: number): CSSProperties {
  return { '--petal-x': (kind >= 5 ? (kind - 5) * 100 : kind * 25) + '%' } as CSSProperties
}
const middle = 24
const gardenTools: { kind: GardenItem; name: [string, string]; symbol: string; recipe: [string, string]; effect: [string, string] }[] = [
  { kind: 'bomb', name: ['炸弹', 'Bomb'], symbol: '✹', recipe: ['一条五连或更长', 'A line of 5+'], effect: ['消除选中格周围 3×3 的花。', 'Clear a 3×3 area around the chosen flower.'] },
  { kind: 'laser', name: ['十字激光', 'Cross laser'], symbol: '✛', recipe: ['三连 + 三连', '3 + 3'], effect: ['消除选中格所在的整行和整列。', 'Clear the entire row and column of the chosen flower.'] },
  { kind: 'vortex', name: ['旋涡', 'Vortex'], symbol: '◎', recipe: ['三连 + 四连', '3 + 4'], effect: ['消除全场与选中花朵同色的花。', 'Clear every flower of the chosen color.'] },
  { kind: 'steps', name: ['加步', 'Moves'], symbol: '+2', recipe: ['三连 + 五连', '3 + 5'], effect: ['增加两步。步数用尽仍未达标时，自动使用一份。', 'Gain two moves. One is used automatically if you run out before meeting the goals.'] },
]
type Mode = 'ready' | 'play' | 'paused' | 'restart'
type FlowerPair = { kind: 'rejected' | 'swapped'; cells: [number, number] }
  | ({ kind: 'hint' } & NonNullable<ReturnType<typeof gardenHint>>)
  | { kind: 'frozen'; cells: [number] }

export default function GlyphGarden({ locale, level, nextHref, onComplete }: { locale: Locale; level?: number; nextHref?: string; onComplete?: () => void }) {
  const [state, setState] = useState(() => startGarden(Math.random, level))
  const [rewind, setRewind] = useState<GardenState | 'spent' | null>(null)
  const [mode, setMode] = useState<Mode>('ready')
  const [cursor, setCursor] = useState(middle)
  const [selected, select] = useState<number | null>(null)
  const [pair, setPair] = useState<FlowerPair | null>(null)
  const [aiming, setAiming] = useState<Exclude<GardenItem, 'steps'> | null>(null)
  const [aimCell, setAimCell] = useState<number | null>(null)
  const [addedMoves, setAddedMoves] = useState(false)
  const field = useRef<HTMLDivElement>(null)
  const resume = useRef<HTMLButtonElement>(null)
  const nextLevel = useRef<HTMLAnchorElement>(null)
  const gesture = useRef<{ id: number; from: number; x: number; y: number } | undefined>(undefined)
  const swiped = useRef(false)
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const ongoing = mode === 'play' && state.status === 'playing'
  const resolving = state.matched.length > 0
  const phase = state.status !== 'playing' ? state.status : mode
  const target = aimCell ?? cursor
  const preview = ongoing && aiming ? gardenItemCells(state.board, aiming, target) : []
  const { course } = state
  const species = gardenSpecies(state)
  const milestone = gardenNextMilestone(state)
  const changes: string[] = []
  if (milestone?.species) {
    const flower = flowers[milestone.species - 1]
    changes.push(t(`${flower.zh}加入补花`, `${flower.en} joins refills`))
  }
  if (milestone?.frost) {
    const tiles = milestone.frost === 1 ? 'tile' : 'tiles'
    changes.push(milestone.layers === 2
      ? t(`最多 ${milestone.frost} 格结霜，其中 1 格可结双层霜`, `frost can form on up to ${milestone.frost} ${tiles}, with a second layer on one tile`)
      : t(`最多 ${milestone.frost} 格结一层霜`, `a single frost layer can form on up to ${milestone.frost} ${tiles}`))
  }
  const orderOpen = state.ordersFilled < course.orders
  const spareMoves = state.moves + 2 * state.inventory.steps - (course.orders - state.ordersFilled)
  const choices = new Map<number, 'order' | 'match'>()
  if (ongoing && !resolving && selected !== null) {
    for (const cell of [selected - GARDEN_SIZE, selected + GARDEN_SIZE, selected - 1, selected + 1]) {
      const swap = swapFlowers(state, selected, cell)
      if (swap !== state) choices.set(cell, swap.ordersFilled > state.ordersFilled ? 'order' : 'match')
    }
  }
  const bedsDone = course.beds.length - state.bedsLeft.length
  const undoAvailable = rewind && rewind !== 'spent' && !resolving
  const orderKind = gardenOrderFlower(course, state.ordersFilled)
  const orderLength = gardenOrderLength(course, state.ordersFilled)
  const nextFlower = flowers[orderKind]
  const orderName = orderLength === 4 ? t(`${nextFlower.zh}四连`, `${nextFlower.en} (4 in a line)`) : nextFlower[locale]
  const goals = [t(`起始 ${course.moves} 步，目标 ${course.target.toLocaleString(locale)} 分。`, `Start with ${course.moves} moves and score ${course.target.toLocaleString(locale)} points.`)]
  if (course.orders) goals.push(t(`按顺序交齐 ${course.orders} 份花单。每次交换最多交一单，花色以第一轮消除为准。`,
    `Fill ${course.orders} flower orders in sequence. Each swap can fill one order with its first match.`))
  if (course.fourOrders.length) goals.push(t('标有「4」的花单要亲手将至少四朵指定颜色的花连成一条直线。',
    'For orders marked 4, swap to form a straight line of at least four flowers of the requested color.'))
  if (course.harvest) goals.push(t(`消除 ${course.harvest} 朵${flowers[course.flower].zh}。`, `Collect ${course.harvest} × ${flowers[course.flower].en}.`))
  if (course.bedGoal) goals.push(t(`在 ${course.bedGoal} 个不同的金框内消花。`, `Bloom on ${course.bedGoal} different gold tiles.`))

  useEffect(() => {
    if (!ongoing || !resolving) return
    const minimal = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(() => {
      const next = settleGarden(state)
      setPair(null)
      setState(next)
      if (next.status === 'won') onComplete?.()
      playGameSound(next.status === 'won' ? 'win' : next.status === 'lost' ? 'lose' : 'pick')
    }, minimal ? 75 : 400)
    return () => window.clearTimeout(timer)
  }, [ongoing, resolving, state, onComplete])

  useLayoutEffect(() => {
    if (!ongoing || !pair || pair.kind === 'hint' || pair.kind === 'frozen' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const [a, b] = pair.cells.map(i => field.current?.querySelector<HTMLElement>(`[data-flower-cell="${i}"] .glyph-flower`))
    if (!a || !b || !a.animate) return
    const from = a.getBoundingClientRect(), to = b.getBoundingClientRect()
    const dx = to.left - from.left, dy = to.top - from.top
    const motions = [a, b].map((flower, index) => {
      const sign = index === 0 ? 1 : -1
      const offset = { transform: `translate(${sign * dx}px, ${sign * dy}px)` }
      const home = { transform: 'translate(0, 0)' }
      // Successful swaps already show the destination flowers; start each one at its previous cell.
      return pair.kind === 'swapped' ? flower.animate([offset, home], { duration: 170, easing: 'ease-out' })
        : flower.animate([home, offset, home], { duration: 300, easing: 'ease-in-out' })
    })
    return () => motions.forEach(motion => motion.cancel())
  }, [ongoing, pair])

  useEffect(() => {
    const hidden = () => { if (document.hidden && ongoing) setMode('paused') }
    document.addEventListener('visibilitychange', hidden)
    return () => document.removeEventListener('visibilitychange', hidden)
  }, [ongoing])

  useEffect(() => {
    if (mode === 'paused' || mode === 'restart' || state.status !== 'playing') (nextLevel.current ?? resume.current)?.focus({ preventScroll: true })
  }, [mode, state.status])

  function focusFlower(i: number) {
    setAimCell(null)
    setCursor(i)
    field.current?.querySelector<HTMLButtonElement>(`[data-flower-cell="${i}"]`)?.focus({ preventScroll: true })
  }
  function begin(fresh: boolean) {
    const nextCursor = fresh ? middle : cursor
    if (fresh) { setState(startGarden(Math.random, level)); setRewind(null); select(null); setPair(null) }
    if (fresh) setAddedMoves(false)
    setAiming(null)
    gesture.current = undefined
    swiped.current = false
    setMode('play')
    focusFlower(nextCursor)
  }
  function restart() {
    if (state.status === 'playing' && state.turnsPlayed > 0) {
      gesture.current = undefined
      setMode('restart')
    } else begin(true)
  }
  function commit(next: GardenState) {
    if (rewind !== 'spent') setRewind(state)
    setState(next)
  }
  function undo() {
    if (!undoAvailable) return
    setState(rewind)
    setRewind('spent')
    select(null); setPair(null); setAddedMoves(false)
    begin(false)
    playGameSound('undo')
  }
  function exchange(from: number, to: number) {
    if (!ongoing || resolving || aiming) return
    setAddedMoves(false)
    if (state.frost[from] || state.frost[to]) {
      blockFrost(state.frost[from] ? from : to)
      return
    }
    const next = swapFlowers(state, from, to)
    setPair({ kind: next === state ? 'rejected' : 'swapped', cells: [from, to] })
    select(null)
    if (next === state) playGameSound('blocked')
    else commit(next)
  }
  function pick(i: number) {
    if (!ongoing || resolving) return
    if (aiming) { useItem(aiming, i); return }
    if (state.frost[i]) { blockFrost(i); return }
    if (selected !== null && gardenNeighbors(selected, i)) exchange(selected, i)
    else {
      if (pair?.kind !== 'hint' || !pair.cells.includes(i)) setPair(null)
      select(i === selected ? null : i)
    }
  }
  function blockFrost(i: number) {
    select(null)
    setAddedMoves(false)
    setPair({ kind: 'frozen', cells: [i] })
    playGameSound('blocked')
  }
  function useItem(item: GardenItem, cell?: number) {
    if (!ongoing || resolving) return
    const next = useGardenItem(state, item, cell)
    if (next === state) return
    commit(next)
    select(null)
    setPair(null)
    setAiming(null)
    setAimCell(null)
    setAddedMoves(item === 'steps')
    playGameSound('pick')
  }
  function chooseItem(item: GardenItem, keyboard: boolean) {
    if (!ongoing || resolving || state.inventory[item] < 1) return
    if (item === 'steps') { useItem(item); return }
    select(null)
    setPair(null)
    setAddedMoves(false)
    setAiming(aiming === item ? null : item)
    setAimCell(null)
    if (keyboard && aiming !== item) focusFlower(cursor)
  }
  function hint() {
    setAiming(null)
    setAimCell(null)
    setAddedMoves(false)
    const move = gardenHint(state)
    if (move) { select(null); setPair({ kind: 'hint', ...move }) }
  }
  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const key = event.key.toLowerCase()
    if (mode === 'restart') {
      if (key === 'escape') { event.preventDefault(); begin(false) }
      return
    }
    if (key === 'escape' && ongoing && aiming) {
      event.preventDefault()
      setAiming(null)
      return
    }
    if ((key === 'escape' || key === 'p') && (ongoing || mode === 'paused')) {
      event.preventDefault()
      if (ongoing) setMode('paused')
      else begin(false)
    } else if (key === 'r') {
      event.preventDefault()
      if (!event.repeat) restart()
    } else if (ongoing && field.current?.contains(event.target as Node)) {
      const row = Math.floor(cursor / GARDEN_SIZE), col = cursor % GARDEN_SIZE
      let to = cursor
      if (key === 'arrowup' || key === 'w') to -= row > 0 ? GARDEN_SIZE : 0
      else if (key === 'arrowdown' || key === 's') to += row + 1 < GARDEN_SIZE ? GARDEN_SIZE : 0
      else if (key === 'arrowleft' || key === 'a') to -= col > 0 ? 1 : 0
      else if (key === 'arrowright' || key === 'd') to += col + 1 < GARDEN_SIZE ? 1 : 0
      else return // Native buttons handle Enter and Space, including assistive technology activation.
      event.preventDefault()
      focusFlower(to)
    }
  }
  function release(event: PointerEvent<HTMLButtonElement>) {
    const start = gesture.current
    if (!start || start.id !== event.pointerId) return
    gesture.current = undefined
    // Pointer capture keeps currentTarget on the starting flower, even over a neighbor.
    const hit = event.currentTarget.ownerDocument.elementFromPoint(event.clientX, event.clientY)
    if (!hit || !field.current?.contains(hit)) { swiped.current = true; return }
    const cell = hit.closest<HTMLElement>('[data-flower-cell]')
    const landed = cell ? Number(cell.dataset.flowerCell) : undefined
    if (aiming) {
      swiped.current = true
      if (landed !== undefined) {
        focusFlower(landed)
        useItem(aiming, landed)
      }
      return
    }
    const dx = event.clientX - start.x, dy = event.clientY - start.y
    const threshold = Math.max(10, event.currentTarget.clientWidth * .32)
    let target = landed
    if (target === undefined || !gardenNeighbors(start.from, target)) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return
      // In a gap use the edge of the starting tile that the finger crossed.
      const rect = event.currentTarget.getBoundingClientRect()
      const horizontal = cell ? dx : event.clientX - (rect.left + rect.width / 2)
      const vertical = cell ? dy : event.clientY - (rect.top + rect.height / 2)
      target = start.from + (Math.abs(horizontal) > Math.abs(vertical) ? Math.sign(horizontal) : Math.sign(vertical) * GARDEN_SIZE)
    }
    swiped.current = true
    if (gardenNeighbors(start.from, target)) {
      focusFlower(target)
      exchange(start.from, target)
    }
  }
  function cancelGesture(event: PointerEvent<HTMLButtonElement>) {
    if (gesture.current?.id !== event.pointerId) return
    gesture.current = undefined
    swiped.current = true
  }

  const itemInUse = gardenTools.find(tool => tool.kind === (aiming ?? state.activeItem))
  const earned = gardenTools.flatMap(tool => {
    const count = state.rewards.filter(item => item === tool.kind).length
    return count ? [t(...tool.name) + (count > 1 ? ` ×${count}` : '')] : []
  })
  const feedback = ongoing && aiming && itemInUse ? t(`选一朵花使用${itemInUse.name[0]}。再点道具可取消。`, `Choose a flower to use the ${itemInUse.name[1].toLowerCase()}. Select the tool again to cancel.`)
    : state.activeItem && itemInUse ? t(`${itemInUse.name[0]}消除 ${state.matched.length} 朵花`, `${itemInUse.name[1]} clears ${state.matched.length} flowers`)
    : addedMoves ? t('已使用加步，剩余步数 +2。', 'Used a move token. Two moves added.')
    : pair?.kind === 'frozen' ? t('霜格里的花无法交换。消除本格或上下左右的花可融一层霜，步数已保留。',
      'Frost holds this flower in place. Clear it or a flower directly beside it to melt one layer. Your move was kept.')
    : pair?.kind === 'rejected' ? t('这两朵换位后没有连成三朵同色花，步数已保留。', 'These flowers would not make a line of three. Your move was kept.')
    : selected !== null && !resolving ? choices.size
      ? t('点有标记的邻花可消除。', 'Tap a marked neighbor to match.') + (orderOpen ? t('金色星标还能交当前花单。', ' A gold star also fills the current order.') : '')
      : t('这朵花和邻花交换都不能消除。再点它取消，换一朵试试。', 'No match from here. Tap again to deselect and try another flower.')
    : pair?.kind === 'hint' && orderOpen ? (pair.fillsOrder
      ? t(`交换描边的两朵花，可以交付${orderName}花单。`, 'Swap the outlined flowers to fill the current order.')
      : t(`当前没有能直接完成${orderName}花单的交换。可以先交换描边的两朵花，调整花圃。`, 'There is no direct match for this order. Swap the outlined flowers to rearrange the garden.'))
    : pair?.kind === 'hint' ? t(`交换描边的两朵花，第一轮可消除 ${pair.blooms} 朵花。`, `Swap the outlined flowers to clear ${pair.blooms} flowers in the first bloom.`)
    : state.reshuffled ? t('花圃已重新排列，可以继续交换。', 'The garden was reshuffled. A new swap is available.')
    : resolving ? t(`正在绽放 · 连锁 ×${state.chain}`, `Blooming · cascade ×${state.chain}`)
    : state.turnGain > 0 ? t(`这一步共得 ${state.turnGain} 分`, `Last move +${state.turnGain} points`)
    : t('每朵花 40 分，连锁第 2 层按 2 倍、第 3 层按 3 倍计分。', 'Each bloom earns 40 points times its cascade depth.')

  const remainingGoals = [
    state.score < course.target && t(`${course.target - state.score} 分`, `${course.target - state.score} points`),
    orderOpen && t(`${course.orders - state.ordersFilled} 份花单`, `${course.orders - state.ordersFilled} orders`),
    state.harvested < course.harvest && t(`${course.harvest - state.harvested} 朵${flowers[course.flower].zh}`, `${course.harvest - state.harvested} × ${flowers[course.flower].en}`),
    bedsDone < course.bedGoal && t(`${course.bedGoal - bedsDone} 个金框`, `${course.bedGoal - bedsDone} gold tiles`),
  ].filter(Boolean)

  return <section className="glyph-garden" data-testid="glyph-garden" data-phase={phase} onKeyDown={handleKeys}
    aria-label={t('符花庭园', 'Glyph Garden play area')}>
    <div className="glyph-landscape">
      <div className="glyph-ledger">
        <div className="glyph-chapter" aria-live="polite" aria-atomic="true"><i aria-hidden="true">✦</i>{t(['第一章 · 初绽', '第二章 · 月兰', '第三章 · 朱槿', '第四章 · 冰莲'][species - 4],
          ['I · First blooms', 'II · Moon orchids', 'III · Scarlet hibiscus', 'IV · Ice lotus'][species - 4])}</div>
        <dl className="glyph-counts">
          <div><dt>{t('花园得分', 'Bloom score')}</dt><dd data-stat="score">{state.score.toLocaleString(locale)}</dd></div>
          <div><dt>{t('剩余步数', 'Moves left')}</dt><dd data-stat="moves">{state.moves}</dd></div>
          <div><dt>{t('连锁', 'Cascade')}</dt><dd>×{Math.max(1, state.chain)}</dd></div>
        </dl>
        <div className="glyph-progress"><span>{t('唤醒花园', 'Awaken the garden')}</span><b>{course.target.toLocaleString(locale)}</b></div>
        <progress aria-label={t('目标得分', 'Score target')} max={course.target} value={Math.min(course.target, state.score)} />
        {course.orders > 0 && <div className="glyph-orders">
          <div className="glyph-orders-heading">
            <strong>{orderOpen ? t(`花单 · 轮到${orderName}`, `Order · Match ${orderName}`) : t('花单已完成', 'Orders complete')}</strong>
            <span data-stat="orders">{state.ordersFilled} / {course.orders}</span>
          </div>
          {orderOpen && <p className="glyph-budget" data-tight={spareMoves <= 2 || undefined}>
            {spareMoves < 0 ? t(`交齐花单还缺 ${-spareMoves} 步，试着用三连和五连赚取加步。`, `Short by ${-spareMoves} moves. Combine a line of 3 with a line of 5 to earn moves.`)
              : spareMoves === 0 ? t('余下每一步都要交单。', 'Every remaining swap must fill an order.')
              : t(`还能用 ${spareMoves} 步调整花圃。`, `${spareMoves} moves to spare for rearranging.`)}
          </p>}
          {orderOpen && <ol aria-label={t('接下来的花单', 'Upcoming flower orders')} start={state.ordersFilled + 1}>{Array.from({ length: Math.min(5, course.orders - state.ordersFilled) }, (_, offset) => {
            const i = state.ordersFilled + offset
            const kind = gardenOrderFlower(course, i)
            const length = gardenOrderLength(course, i)
            const label = t(`第 ${i + 1} 单，${flowers[kind].zh}${length}连`, `Order ${i + 1}, ${length} ${flowers[kind].en} in a line`)
            return <li key={i} aria-current={offset === 0 ? 'step' : undefined} aria-label={label} title={label}>
              <span className="glyph-petal" data-late={kind >= 5 || undefined} aria-hidden="true" style={flowerStyle(kind)} />
              {length === 4 && <small aria-hidden="true">4</small>}
            </li>
          })}</ol>}
        </div>}
        {course.harvest > 0 && <p className="glyph-unlock">{flowers[course.flower][locale]} · {Math.min(state.harvested, course.harvest)} / {course.harvest}</p>}
        {course.bedGoal > 0 && <p className="glyph-unlock">{t('在金框内消花', 'Bloom on gold tiles')} · {Math.min(course.bedGoal, bedsDone)} / {course.bedGoal}</p>}
        <div className="glyph-season">
          <div className="glyph-season-counts">
            <span>{t('有效交换', 'Successful swaps')} <b data-stat="turns">{state.turnsPlayed}</b></span>
            <span>{t('花色', 'Flower colors')} <b data-stat="species">{species}</b> / 7</span>
          </div>
          {milestone && <p data-milestone={milestone.turn}>{t(`第 ${milestone.turn} 次交换后，`, `After swap ${milestone.turn}, `)}{changes.join(t('，', ' · '))}</p>}
          {species <= 5 && <p className="glyph-unlock">{species === 5 ? t('月兰已经加入补花。', 'Moon orchids now grow in the garden.')
            : t(`达到 ${course.orchidScore} 分也可提前唤醒月兰。`, `Reach ${course.orchidScore} points to awaken moon orchids early.`)}</p>}
        </div>
      </div>
      <div className="glyph-frame">
        <div ref={field} className="glyph-board" role="group" data-aiming={ongoing && aiming || undefined}
          onPointerLeave={() => setAimCell(null)} aria-label={t('七行七列花圃', 'Seven by seven flower bed')}>
          {state.board.map((kind, i) => {
            const row = Math.floor(i / GARDEN_SIZE), col = i % GARDEN_SIZE
            const bloom = flowers[kind]
            const marked = state.bedsLeft.includes(i)
            const layers = state.frost[i]
            const thawed = state.thawed.includes(i)
            const pairKind = pair?.cells.includes(i) ? pair.kind : undefined
            const blooming = state.matched.includes(i)
            const choice = choices.get(i)
            return <button key={i} type="button" data-flower-cell={i} data-kind={kind} data-bloom={blooming || undefined} data-bed={marked || undefined}
              data-frost={layers || undefined} data-thawed={thawed || undefined} data-new-frost={state.frostAdded.includes(i) || undefined}
              data-frost-blocked={pairKind === 'frozen' || undefined}
              data-item-preview={preview.includes(i) ? aiming : undefined} data-item-target={ongoing && aiming && target === i || undefined}
              data-item-effect={blooming && state.activeItem || undefined}
              data-rejected={pairKind === 'rejected' || undefined} data-hint={pairKind === 'hint' || undefined}
              data-swap={choice}
              style={flowerStyle(kind)} aria-pressed={selected === i}
              aria-disabled={!ongoing || resolving} tabIndex={ongoing && i === cursor ? 0 : -1}
              aria-label={t(`第 ${row + 1} 行第 ${col + 1} 列，${bloom.zh}`, `Row ${row + 1}, column ${col + 1}, ${bloom.en}`) + (marked ? t('，金框', ', gold tile') : '')
                + (layers ? t(`，${layers} 层霜，无法交换`, `, ${layers === 2 ? 'double' : 'single'} frost, cannot swap`) : '')
                + (choice === 'order' ? t('，换位可交单', ', swap to fill the order') : choice ? t('，换位可消除', ', swap to match') : '')
                + (pairKind === 'hint' ? t('，建议交换', ', suggested swap') : '')}
              onFocus={() => setCursor(i)}
              onPointerEnter={event => { if (aiming && event.pointerType !== 'touch') setAimCell(i) }}
              onPointerMove={event => {
                if (!aiming || gesture.current?.id !== event.pointerId) return
                const hit = event.currentTarget.ownerDocument.elementFromPoint(event.clientX, event.clientY)
                const cell = hit?.closest<HTMLElement>('[data-flower-cell]')
                if (cell && field.current?.contains(cell)) setAimCell(Number(cell.dataset.flowerCell))
              }}
              onPointerDown={event => {
                if (!event.isPrimary || event.button !== 0 || !ongoing || resolving) return
                if (aiming) setAimCell(i)
                swiped.current = false
                gesture.current = { id: event.pointerId, from: i, x: event.clientX, y: event.clientY }
                event.currentTarget.setPointerCapture(event.pointerId)
              }} onPointerUp={release} onLostPointerCapture={cancelGesture} onPointerCancel={cancelGesture}
              onClick={event => {
                if (swiped.current && event.detail) { swiped.current = false; return }
                if (ongoing) { setCursor(i); pick(i) }
              }}>
              <span className="glyph-flower" aria-hidden="true">
                <span key={state.score} className="glyph-petal" data-late={kind >= 5 || undefined} data-fall={Boolean(state.falls[i]) || undefined} />
                <i className="glyph-mark">{bloom.mark}</i>
              </span>
              {(layers > 0 || thawed) && <span className="glyph-frost-tag" aria-hidden="true">{layers > 0 ? `❄${layers}` : '❄✓'}</span>}
              {choice && <span className="glyph-choice" aria-hidden="true">{choice === 'order' ? '★' :
                selected === i - 1 ? '←' : selected === i + 1 ? '→' : selected === i - GARDEN_SIZE ? '↑' : '↓'}</span>}
            </button>
          })}
        </div>
        {resolving && ongoing && <div className="glyph-bonus" aria-hidden="true" key={state.refills}>
          ×{state.chain} · +{state.matched.length * 40 * state.chain}
        </div>}
        {phase !== 'play' && <div className="glyph-overlay">
          <div className="glyph-menu">
            <span className="glyph-moon" aria-hidden="true">☾</span>
            <h2>{phase === 'ready' ? t('唤醒月下花园', 'Awaken the moon garden')
              : phase === 'restart' ? t('放弃这局花圃？', 'Restart this garden?')
              : phase === 'paused' ? t('花园已暂停', 'Garden paused') : phase === 'won' && level ? t(`第 ${level} 关已通关`, `Level ${level} cleared`)
              : phase === 'won' ? t('月下花园苏醒了', 'The moon garden awakens') : t('再待一个春天', 'Another spring awaits')}</h2>
            <p>{phase === 'ready' ? goals.join(locale === 'zh' ? '' : ' ') : phase === 'restart'
              ? t(`将清空本局的 ${state.score} 分和已获得的道具。`, `Restarting clears your ${state.score} points and your tools for this game.`)
              : phase === 'paused'
              ? t('继续后从当前花圃接着玩。', 'Resume from the same flower bed.')
              : t(`最终得分 ${state.score.toLocaleString(locale)} · 剩余 ${state.moves} 步`, `Final score ${state.score.toLocaleString(locale)} · ${state.moves} moves left`)
                + (course.orders ? t(` · 花单 ${state.ordersFilled} / ${course.orders}`, ` · Orders ${state.ordersFilled} / ${course.orders}`) : '')}</p>
            {phase === 'lost' && <p className="glyph-missing">{t('还差', 'Still needed ')}{remainingGoals.join(t('、', ', '))}</p>}
            {(phase === 'won' || phase === 'lost') && <p>{t('最长连锁', 'Best cascade')} ×{state.longest}</p>}
            <div className="glyph-menu-actions">
              {phase === 'lost' && undoAvailable && <button type="button" className="glyph-replay" onClick={undo}>{t('撤回最后一步', 'Undo last move')}</button>}
              {phase === 'won' && level && <a className="glyph-primary" href={nextHref ?? '#minigames'} ref={nextLevel}>
                {nextHref ? t('下一关', 'Next level') : t('返回小游戏', 'All mini games')}<span aria-hidden="true"> →</span></a>}
              <button className={phase === 'won' && level ? 'glyph-replay' : 'glyph-primary'} type="button" ref={resume}
                onClick={() => begin(phase === 'won' || phase === 'lost')}>
                {phase === 'ready' ? t('开始游戏', 'Start game') : phase === 'paused' || phase === 'restart' ? t('继续游戏', 'Resume')
                  : level ? t('重玩本关', 'Replay level') : t('再玩一局', 'Play again')}
              </button>
              {phase === 'restart' && <button type="button" className="glyph-replay" onClick={() => begin(true)}>{t('确认重新开始', 'Confirm restart')}</button>}
            </div>
          </div>
        </div>}
      </div>
      <div className="glyph-tools">
        {(phase === 'play' || phase === 'paused') && <div className="glyph-items" role="group" aria-label={t('花园道具', 'Garden tools')}>
          {gardenTools.map(tool => {
            const count = state.inventory[tool.kind]
            return <button type="button" key={tool.kind} data-item={tool.kind} data-count={count}
              data-earned={state.lastReward === tool.kind || undefined} aria-pressed={ongoing && aiming === tool.kind}
              disabled={!ongoing || resolving || !count} title={t(...tool.effect)}
              aria-label={t(`${tool.name[0]}，剩余 ${count} 个`, `${tool.name[1]}, ${count} available`)}
              onClick={event => chooseItem(tool.kind, event.detail === 0)}>
              <span className="glyph-item-top" aria-hidden="true"><i>{tool.symbol}</i><small>×{count}</small></span>
              <span>{t(...tool.name)}</span>
            </button>
          })}
        </div>}
        {phase === 'play' && <button type="button" onClick={hint} disabled={resolving}>{t('提示一步', 'Show a move')}</button>}
        {phase === 'play' && <button type="button" onClick={undo} disabled={!undoAvailable}
          title={t('每局可以撤回一次交换或道具。', 'Undo one swap or tool use per game.')}>
          {t('撤回','Undo')} ×{rewind === 'spent' ? 0 : 1}</button>}
        {phase === 'play' && <button type="button" onClick={() => setMode('paused')}>{t('暂停', 'Pause')}</button>}
        {(phase === 'play' || phase === 'paused') && <button type="button" onClick={restart}>{t('重新开始', 'Restart')}</button>}
      </div>
    </div>
    <div className="glyph-foot"><p className="glyph-status" role="status" aria-live="polite">{feedback}
      {pair?.kind === 'hint' && pair.beds > 0 && <strong> · {t(`金框 +${pair.beds}`, `Gold tiles +${pair.beds}`)}</strong>}
      {pair?.kind === 'hint' && pair.flowers > 0 && <strong> · {t(`采花 +${pair.flowers}`, `Harvest +${pair.flowers}`)}</strong>}
      {earned.length > 0 && <strong> · {t('获得', 'Earned')} {earned.join(t('、', ', '))}</strong>}
      {state.stepsRescued && <strong> · {t('已自动使用加步，续行 2 步。', 'A move token was used automatically for two more moves.')}</strong>}
      {state.thawed.length > 0 && <strong> · {t(`${state.thawed.length} 格融去一层霜`, `One frost layer melted on ${state.thawed.length} ${state.thawed.length === 1 ? 'tile' : 'tiles'}`)}</strong>}
      {state.frostAdded.length > 0 && <strong> · {t(`${state.frostAdded.length} 格新结了霜`, `${state.frostAdded.length} ${state.frostAdded.length === 1 ? 'tile gained' : 'tiles gained'} frost`)}</strong>}
    </p>
      <p>{t('交换相邻两朵花，横向或纵向连成三朵即可消除。可依次点选、滑动，或用方向键移光标并按空格或回车选花。',
        'Swap adjacent flowers to line up three or more in a row or column. Tap two flowers, swipe, or use the arrow keys and press Space or Enter to select.')}</p>
      {state.frost.some(Boolean) && <p className="glyph-frost-rule">{t('❄1 和 ❄2 是霜的层数。消除本格或上下左右任一格，每轮融一层。连锁和道具同样有效。霜融尽后才能交换。',
        '❄1 and ❄2 show frost layers. Clear the tile or an orthogonal neighbor to melt one layer per bloom. Cascades and tools also melt frost. Thawed flowers can swap again.')}</p>}
    </div>
    <details className="glyph-recipes">
      <summary>{t('道具配方与用法', 'Tool recipes and effects')}</summary>
      <p>{t('配方里的数字是每条线至少需要的花朵数。两条线要在同一轮消除，可以交叉，也可以分开。每轮只获得符合条件的最高档道具，补花引发的连锁也能获得。', 'Each number is the minimum length of one line. Make both lines in the same bloom. They can cross or be separate. Each bloom earns its highest qualifying tool, including refill cascades.')}</p>
      <dl>{gardenTools.map(tool => <div key={tool.kind}><dt>{t(...tool.recipe)} → {t(...tool.name)}</dt><dd>{t(...tool.effect)}</dd></div>)}</dl>
      <p>{t('点选道具再点花朵，或用方向键选格后按回车。使用道具不耗步数，清出的花计入采花和金框目标。花单仍需通过交换交付。',
        'Choose a tool, then tap a flower or use the arrow keys and Enter. Tools cost no moves and count toward harvests and gold tiles. Fill flower orders with swaps.')}</p>
    </details>
  </section>
}

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import type { Locale } from '../../shared/types'
import { playGameSound } from '../challengeSound'
import { ContinueCampaign } from './MiniGameScreen'
import { tr } from '../text'
import { cageMatches, kenkenPuzzles, mergeItemCosts, mergeStatus, puzzleMistakes, redeemMergeItem, slideTiles, sudokuPuzzles, type MergeItem, type NumberPuzzle, type SlideDirection } from './numberPuzzles'
import { advanceRun, cageFillings, candidateMask, emptyDraft, lastFreePuzzle, loadDraft, loadRun, newRun, runKey, saveNumberSession, saveRun, sharesUnit, type MergeRun, type PuzzleDraft } from './numberSession'
import './number-games.css'

type Game = '1024' | 'kenken' | 'sudoku'
const directions = {
  up: { key: 'ArrowUp', icon: '↑', zh: '向上', en: 'Up' },
  left: { key: 'ArrowLeft', icon: '←', zh: '向左', en: 'Left' },
  down: { key: 'ArrowDown', icon: '↓', zh: '向下', en: 'Down' },
  right: { key: 'ArrowRight', icon: '→', zh: '向右', en: 'Right' },
} as const
const directionNames = Object.keys(directions) as SlideDirection[]
const mergeItemNames = {
  sort: { zh: '从大到小重排', en: 'Sort largest first' },
  sortBottomRight: { zh: '右下角蛇形降序重排', en: 'Snake from bottom right, largest first' },
  planBottomRight: { zh: '右下角最优合并', en: 'Plan bottom-right merges' },
  clear: { zh: '清除小于 64 的方块', en: 'Clear tiles below 64' },
} satisfies Record<MergeItem, Record<Locale, string>>
const mergeItems = Object.keys(mergeItemNames) as MergeItem[]
const formatNumber = (value: number, locale: Locale) => value.toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-US')

function MergeClearNotice({ locale }: { locale: Locale }) {
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    playGameSound('win')
    const timer = window.setTimeout(() => setVisible(false), 2400)
    return () => window.clearTimeout(timer)
  }, [])
  return visible ? <span className="merge-clear-notice" role="status">
    {tr(locale, '合成 1024，通关！', 'You made 1024!')}
  </span> : null
}

function TileGame({ locale }: { locale: Locale }) {
  const [run, setRun] = useState(loadRun)
  const latest = useRef(run)
  const { board, best, earned, streak, longest, lastGain: gain } = run
  const boardRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null)
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const status = mergeStatus(board.cells)
  const highest = Math.max(...board.cells)
  const offers = useMemo(() => mergeItems.map(item => {
    const next = redeemMergeItem(board, item)
    return { item, available: next !== board && mergeStatus(next.cells) === 'playing' }
  }), [board])
  const canRescue = status === 'lost' && offers.some(offer => offer.available)
  const previousBoard = useRef(board)
  useEffect(() => {
    saveRun(latest.current)
    function sync(event: StorageEvent) {
      if (event.key !== runKey && event.key !== null) return
      const restored = loadRun()
      gesture.current = null
      previousBoard.current = restored.board
      latest.current = restored
      setRun(restored)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  // Persist in the input handler so an immediate reload cannot discard the last swipe.
  function commit(next: MergeRun) {
    if (next === latest.current) return
    latest.current = next
    saveRun(next)
    setRun(next)
  }
  useEffect(() => {
    if (board.moves > previousBoard.current.moves) {
      playGameSound(status === 'lost' && !canRescue ? 'lose' : gain ? 'pick' : 'walk')
    } else if (board.score < previousBoard.current.score && board.moves) playGameSound('activate')
    previousBoard.current = board
  }, [board, gain, status, canRescue])
  const slide = (direction: SlideDirection) => {
    const current = latest.current
    commit(advanceRun(current, slideTiles(current.board, direction, Math.random(), Math.random())))
  }
  function keyDown(event: KeyboardEvent) {
    const direction = directionNames.find(name => directions[name].key === event.key)
    if (!direction || event.altKey || event.metaKey || event.ctrlKey) return
    event.preventDefault()
    slide(direction)
  }
  function release(event: PointerEvent<HTMLDivElement>) {
    const start = gesture.current
    if (!start || start.id !== event.pointerId) return
    gesture.current = null
    const dx = event.clientX - start.x, dy = event.clientY - start.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return
    slide(Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'))
  }
  const restart = () => {
    gesture.current = null
    const current = latest.current
    const beforeRestart = current.board.moves ? { ...current, celebrate: false } : current.beforeRestart
    commit({ ...newRun(current.best), beforeRestart })
    boardRef.current?.focus({ preventScroll: true })
  }
  return <section className="number-game number-merge" onKeyDown={keyDown} aria-label={t('1024 游戏', '1024 game')}>
    <div className="number-game-main">
      <div className="number-metrics">
        <span aria-live="polite">{t('可用积分', 'Available points')} <strong>{formatNumber(board.score, locale)}</strong></span>
        <span>{t('最高方块', 'Highest tile')} <strong>{highest}</strong></span>
      </div>
      <div className="merge-field" ref={boardRef} tabIndex={0} role="group" aria-label={t('1024 棋盘，可用方向键移动', '1024 board, use arrow keys to slide')}
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return
          gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
          event.currentTarget.setPointerCapture(event.pointerId)
          event.currentTarget.focus({ preventScroll: true })
        }} onPointerUp={release} onPointerCancel={() => { gesture.current = null }}>
        {board.cells.map((value, index) => <span key={index} className="merge-slot">
          {value > 0 && <span key={board.moves} data-value={value} data-large={value >= 1024 || undefined} className={'merge-tile' +
            (board.merged.includes(index) ? ' merge-fusion' : board.spawned === index ? ' merge-drop' : '')}>{value}</span>}
        </span>)}
        {run.celebrate && <MergeClearNotice locale={locale} />}
      </div>
      <div className="merge-record">
        <span>{t('本局总分', 'Total score')} <b>{formatNumber(earned, locale)}</b></span>
        <span>{t('历史最高', 'Best score')} <b>{formatNumber(best, locale)}</b></span>
        <span>{t('最长连续合并', 'Best streak')} <b>{longest}</b></span>
      </div>
      <div className="merge-rally" aria-live="polite">
        {canRescue ? <strong>{t('无路可走。下方亮起的道具可以解围。', 'No moves left. Use a highlighted item below to continue.')}</strong>
          : status === 'lost' ? <strong>{t(`本局结束 · ${board.moves} 步 · 最高方块 ${highest}`, `Game over · ${board.moves} moves · Highest tile ${highest}`)}</strong>
          : gain > 0 ? <strong key={board.moves}>+{formatNumber(gain, locale)} {streak > 1 && t(` · 连续 ${streak} 步合并`, ` · ${streak}-move streak`)}</strong>
          : t('连续几步都合并，试试能坚持多久。', 'Keep merging on consecutive moves to build a streak.')}
      </div>
    </div>
    <aside className="number-controls">
      <h2>{t('合成 1024', 'Make 1024')}</h2>
      <p>{t('合并相同方块，按新数值计分。每块每步只能合并一次。买道具只扣可用积分，并中断连续合并。', 'Merge matching tiles for their combined value. Each tile merges once per move. Items spend your balance and break a streak, but keep your score.')}</p>
      <div className="merge-arrows" role="group" aria-label={t('移动方向', 'Slide direction')}>
        {directionNames.map(direction => <button key={direction} type="button" className={'merge-dir-' + direction}
          aria-label={directions[direction][locale]} disabled={status !== 'playing'} onClick={() => slide(direction)}>{directions[direction].icon}</button>)}
      </div>
      <p className="number-small">{t('触屏滑动，也可点击方向键。使用键盘时先点棋盘。', 'Swipe or tap an arrow. To use the keyboard, select the board first.')}</p>
      <fieldset className="merge-items" data-rescue={canRescue || undefined}>
        <legend>{t('积分换道具', 'Spend points')}</legend>
        {offers.map(({ item, available }) => <button key={item} type="button" className="number-action"
          disabled={!available} onClick={() => {
            const current = latest.current
            commit(advanceRun(current, redeemMergeItem(current.board, item)))
            boardRef.current?.focus({ preventScroll: true })
          }}>
          {mergeItemNames[item][locale]} <span>{mergeItemCosts[item]} {t('分', 'pts')}</span>
        </button>)}
      </fieldset>
      <p className="number-small">{t('使用最优合并后，向右滑到不能动，再向下滑到不能动。', 'After planning merges, keep sliding right until blocked, then slide down until blocked.')}</p>
      <p role="status" className="number-feedback" data-tone={status === 'lost' ? 'error' : undefined}>
        {canRescue ? t('棋盘已满，可使用道具继续。', 'No moves left. Use an item to keep playing.')
          : status === 'lost' ? t('棋盘已满且无法合并，本局结束。', 'Game over. The board is full and no tiles can merge.')
          : !board.cells.some(Boolean) ? t('棋盘已清空，向任意方向移动即可放入新方块。', 'Board cleared. Slide in any direction to place a new tile.')
          : t(`已移动 ${board.moves} 步`, `${board.moves} moves`)}
      </p>
      <div className="number-actions">
        <button className="number-action" type="button" onClick={restart}>{t('重新开始', 'Restart')}</button>
        {run.beforeRestart && <button className="number-action number-next" type="button" onClick={() => {
          const previous = latest.current.beforeRestart
          if (!previous) return
          previousBoard.current = previous.board
          commit(previous)
          boardRef.current?.focus({ preventScroll: true })
        }}>{t('撤回重开', 'Undo restart')}</button>}
      </div>
    </aside>
  </section>
}

function PuzzleBoard({ game, puzzle, index, locale, next, onComplete }: { game: 'sudoku' | 'kenken'; puzzle: NumberPuzzle; index: number; locale: Locale; next?: () => void; onComplete?: () => void }) {
  const { size, givens, cages, solution } = puzzle
  const key = game + (next ? ':free:' : ':level:') + index
  const [history, setHistory] = useState(() => [loadDraft(key, puzzle)])
  const draft = history[history.length - 1]
  const { values, notes } = draft
  const [selected, setSelected] = useState(draft.selected)
  const [pencil, setPencil] = useState(false)
  const [noCandidate, setNoCandidate] = useState<number>()
  const [checked, setChecked] = useState(false)
  const field = useRef<HTMLDivElement>(null)
  const t = (zh: string, en: string) => tr(locale, zh, en)
  const mistakes = game === 'sudoku' || checked ? puzzleMistakes(puzzle, values) : []
  const filled = values.filter(Boolean).length
  const won = values.every((value, i) => value === solution[i])
  const inProgress = !won && (values.some((value, i) => value !== givens[i]) || notes.some(Boolean))
  useEffect(() => { if (won) { playGameSound('win'); onComplete?.() } }, [won, onComplete])
  useEffect(() => { saveNumberSession(key, inProgress ? draft : null) }, [key, draft, inProgress])
  const complete = filled === values.length
  const currentCage = cages?.find(cage => cage.cells.includes(selected))
  const combinations = useMemo(() => {
    if (!currentCage?.operation) return []
    return [...new Set(cageFillings(puzzle, values, currentCage)
      .map(option => option.sort((a, b) => b - a).join(' ' + currentCage.operation + ' ')))]
  }, [currentCage, puzzle, values])
  const conflicts = (i: number) => i !== selected && values[i] && values[i] === values[selected] && sharesUnit(puzzle, i, selected)
  const duplicate = values.findIndex((_, i) => conflicts(i))
  const focusCell = (cell: number) => {
    setSelected(cell)
    field.current?.querySelector<HTMLButtonElement>(`[data-cell="${cell}"]`)?.focus({ preventScroll: true })
  }
  function record(entry: PuzzleDraft) {
    playGameSound('action')
    setHistory(old => [...old.slice(-120), entry])
    setChecked(false)
    setNoCandidate(undefined)
  }
  function undo() {
    if (won || history.length <= 1) return
    playGameSound('undo')
    setHistory(history.slice(0, -1))
    setChecked(false)
    setNoCandidate(undefined)
    focusCell(draft.selected)
  }
  function mark(mask: number) {
    if (values[selected] || won) return
    if (mask !== notes[selected]) record({ selected, values, notes: notes.map((value, i) => i === selected ? mask : value) })
    focusCell(selected)
  }
  function write(digit: number) {
    if (won || givens[selected]) return
    if (pencil && digit) { mark(notes[selected] ^ (1 << (digit - 1))); return }
    if (values[selected] === digit && !notes[selected]) return
    // An immediately marked Sudoku typo must not delete valid notes, even in the edited cell.
    const typo = game === 'sudoku' && digit && digit !== solution[selected]
    record({ selected, values: values.map((value, i) => i === selected ? digit : value),
      notes: notes.map((mask, i) => {
        if (typo || !mask) return mask
        if (i === selected) return !digit && values[i] ? mask : 0
        return digit && sharesUnit(puzzle, i, selected) ? mask & ~(1 << (digit - 1)) : mask
      }) })
  }
  function keyDown(event: KeyboardEvent<HTMLDivElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) { event.preventDefault(); undo(); return }
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key.toLowerCase() === 'n' && !won) { event.preventDefault(); setPencil(!pencil); return }
    const numericKey = /^[0-9]$/.test(event.key) ? Number(event.key) : undefined
    if ((numericKey !== undefined && numericKey <= size) || ['Backspace', 'Delete'].includes(event.key)) {
      event.preventDefault()
      write(numericKey ?? 0)
      return
    }
    const rowStart = Math.floor(selected / size) * size
    const adjacent: Record<string, number> = {
      ArrowLeft: Math.max(rowStart, selected - 1), ArrowRight: Math.min(rowStart + size - 1, selected + 1),
      ArrowUp: Math.max(selected % size, selected - size), ArrowDown: Math.min(values.length - size + selected % size, selected + size),
    }
    if (event.key in adjacent) {
      event.preventDefault()
      focusCell(adjacent[event.key])
    }
  }
  const boardName = game === 'sudoku' ? t('数独棋盘', 'Sudoku board') : t('聪明格棋盘', 'KenKen board')
  const digits = Array.from({ length: size }, (_, i) => i + 1)
  return <section className="number-game number-puzzle" aria-label={boardName}>
    <div className="number-game-main">
      <div className="number-metrics"><span>{t('题目', 'Puzzle')} <strong>{String(index + 1).padStart(2, '0')}</strong></span>
        <span>{t('已填', 'Filled')} <strong>{filled} / {values.length}</strong></span></div>
      <div ref={field} className={'number-grid ' + game + '-grid'} data-won={won || undefined} style={{ '--number-size': size } as CSSProperties}
        role="group" aria-label={boardName} onKeyDown={keyDown}>
        {values.map((value, i) => {
          const row = Math.floor(i / size), col = i % size
          const cage = cages?.find(group => group.cells.includes(i))
          const cageLabel = cage && `${cage.target}${cage.operation}`
          const marked = !value && notes[i] ? digits.filter(n => notes[i] & (1 << (n - 1))) : []
          const label = t(`第${row + 1}行第${col + 1}列`, `Row ${row + 1}, column ${col + 1}`) + ' · ' +
            (value || t('空格', 'empty')) + (givens[i] ? ' · ' + t('给定', 'given') : '') + (cage ? ' · ' + t('算笼', 'cage') + ' ' + cageLabel : '')
            + (marked.length ? t(' · 笔记 ', ' · Notes ') + marked.join(', ') : '')
          const topBoundary = row > 0 && (cage ? !cage.cells.includes(i - size) : row % 3 === 0)
          const leftBoundary = col > 0 && (cage ? !cage.cells.includes(i - 1) : col % 3 === 0)
          return <button key={i} type="button" className="number-square" data-cell={i} tabIndex={selected === i ? 0 : -1}
            data-fixed={Boolean(givens[i]) || undefined} data-top={topBoundary || undefined} data-left={leftBoundary || undefined}
            data-related={(cage ? cage === currentCage : sharesUnit(puzzle, selected, i)) || undefined}
            data-match={Boolean(value && values[selected] === value && selected !== i) || undefined}
            data-conflict={conflicts(i) || undefined}
            data-error={mistakes.includes(i) || undefined} aria-invalid={mistakes.includes(i) || undefined} aria-label={label} aria-pressed={i === selected}
            onFocus={() => setSelected(i)} onClick={() => setSelected(i)}>
            {cage?.cells[0] === i && <small aria-hidden="true">{cageLabel}</small>}
            {marked.length ? <span className="number-notes" aria-hidden="true">{digits.map(n =>
              <i key={n} data-match={values[selected] === n && marked.includes(n) || undefined}>{marked.includes(n) ? n : ''}</i>)}</span>
              : <span aria-hidden="true">{value || ''}</span>}
          </button>
        })}
      </div>
    </div>
    <aside className="number-controls">
      <h2>{game === 'sudoku' ? t('填写数字', 'Fill the grid') : t('算笼目标', 'Cage targets')}</h2>
      <p>{game === 'sudoku' ? t('每行、每列和每个 3 × 3 宫都要填入 1–9，各一次。深色数字为给定线索。', 'Use 1–9 once per row, column and 3 × 3 box. Dark digits are given clues.')
        : t(`每行、每列各填一次 1–${size}。粗线圈出的格子按标记运算得到目标。相减、相除时用大数在前。`, `Use 1–${size} once per row and column. The numbers in each outlined cage must make its target. For subtraction or division, put the larger number first.`)}</p>
      <div className="number-entry-label">{t(`第 ${Math.floor(selected / size) + 1} 行 · 第 ${selected % size + 1} 列`, `Row ${Math.floor(selected / size) + 1} · Column ${selected % size + 1}`)}
        {currentCage && <strong>{currentCage.target}{currentCage.operation}{cageMatches(currentCage, currentCage.cells.map(i => values[i])) ? ' ✓' : ''}</strong>}
        {givens[selected] > 0 && <strong>{t('给定', 'Given')}</strong>}
      </div>
      {currentCage?.operation && <details className="kenken-equations">
        <summary>{combinations.length ? t(`算笼可行组合 · ${combinations.length} 种`, `Cage combinations · ${combinations.length}`)
          : t('没有可行组合，检查本笼和同行同列。', 'No combination fits. Check this cage, its rows and columns.')}</summary>
        {combinations.map(option => <div key={option}>{option} = {currentCage.target}</div>)}
        {combinations.length > 0 && <small>{t('算式只列出数字，位置要根据行列判断。', 'Use the rows and columns to decide where each digit goes.')}</small>}
      </details>}
      <div className={'number-keypad ' + (size === 9 ? 'nine-digits' : '')} role="group" aria-label={t('数字键盘', 'Number pad')}>
        {digits.map(n => <button key={n} type="button" disabled={Boolean(givens[selected] || (pencil && values[selected])) || won}
          aria-pressed={pencil ? Boolean(notes[selected] & (1 << (n - 1))) : undefined}
          onClick={() => { write(n); focusCell(selected) }}>{n}</button>)}
      </div>
      <div className="number-actions">
        <button className="number-action" type="button" disabled={won} aria-pressed={pencil} onClick={() => { setPencil(!pencil); focusCell(selected) }}>{t('笔记', 'Notes')}</button>
        <button className="number-action" type="button" disabled={Boolean(values[selected]) || won} onClick={() => {
          const candidates = candidateMask(puzzle, values, selected)
          if (candidates) mark(candidates)
          else setNoCandidate(selected)
        }}>{t('标出候选数', 'Find candidates')}</button>
        <button className="number-action" type="button" disabled={won || history.length <= 1} onClick={undo}>{t('撤销', 'Undo')}</button>
        <button className="number-action" type="button" disabled={Boolean(givens[selected]) || (!values[selected] && !notes[selected]) || won} onClick={() => { write(0); focusCell(selected) }}>{t('擦除', 'Erase')}</button>
        <button className="number-action" type="button" disabled={won} onClick={() => setChecked(true)}>{t('检查', 'Check')}</button>
        <button className="number-action" type="button" onClick={() => {
          setHistory([emptyDraft(puzzle)]); setSelected(givens.indexOf(0)); setChecked(false); setPencil(false); setNoCandidate(undefined)
        }}>{t('重做本题', 'Restart puzzle')}</button>
        {next && <button className="number-action number-next" type="button" onClick={next}>{t('下一题', 'Next puzzle')} →</button>}
      </div>
      <p className="number-feedback" role="status" data-tone={won ? 'win' : mistakes.length || complete ? 'error' : undefined}>
        {duplicate >= 0 && <b className="number-duplicate">{t(
          `数字 ${values[selected]} 与第 ${Math.floor(duplicate / size) + 1} 行第 ${duplicate % size + 1} 列重复。`,
          `Duplicate ${values[selected]} in row ${Math.floor(duplicate / size) + 1}, column ${duplicate % size + 1}.`)}</b>}
        {won ? t('全部正确，解开了！', 'Solved! Every cell is correct.') : mistakes.length > 0
          ? t(`有 ${mistakes.length} 格需要修改，已用红框标出。`, `Check the ${mistakes.length} marked cells.`)
          : noCandidate === selected ? t('这里没有候选数，请检查已填数字。', 'No digits fit here. Check your entries.')
          : complete ? t('已填满，点击检查找出要修改的格子。', 'The grid is full. Select Check to find the entries to change.')
          : checked ? t('已填数字都正确，继续填写。', 'Your entries are correct so far.')
          : pencil ? t('笔记模式 · 点数字添加或移除候选数，再按笔记恢复填写。', 'Notes on · Tap digits to add or remove candidates. Tap Notes again to enter answers.')
          : inProgress && history.length === 1 ? t('已恢复上次填写的数字和笔记。', 'Your previous entries and notes have been restored.')
          : t('选中空格，再点数字或用键盘输入。', 'Select a square, then tap a digit or use the keyboard.')}
      </p>
      {won && <ContinueCampaign />}
    </aside>
  </section>
}

type CampaignProps = { level?: number; onComplete?: () => void }
function GridGame({ game, locale, level, onComplete }: { game: 'sudoku' | 'kenken'; locale: Locale } & CampaignProps) {
  const puzzles = game === 'sudoku' ? sudokuPuzzles : kenkenPuzzles
  const [index, setIndex] = useState(() => lastFreePuzzle(game, puzzles.length))
  useEffect(() => { if (level === undefined) saveNumberSession(game + ':free-index', index) }, [game, index, level])
  const current = level === undefined ? index : level - 1
  return <PuzzleBoard key={current} game={game} puzzle={puzzles[current]} index={current} locale={locale} onComplete={onComplete}
    next={level === undefined ? () => setIndex(previous => (previous + 1) % puzzles.length) : undefined} />
}

export default function NumberGames({ game, locale, ...campaign }: { game: Game; locale: Locale } & CampaignProps) {
  return game === '1024' ? <TileGame locale={locale} /> : <GridGame key={game} game={game} locale={locale} {...campaign} />
}

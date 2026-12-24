import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Icon } from '../../icons'
import { GridArcade, type GameProps } from './GridArcade'
import { createField, reveal, toggleFlag, type Field } from './mines'

function Elapsed({ status }: { status: Field['status'] }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (status === 'ready') setSeconds(0)
    if (status !== 'playing') return
    const start = performance.now()
    const timer = window.setInterval(() => setSeconds(Math.floor((performance.now() - start) / 1000)), 250)
    return () => window.clearInterval(timer)
  }, [status])
  return <b>{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</b>
}

function Mine() {
  return <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 2v28M2 16h28M6 6l20 20M6 26 26 6" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
    <circle cx="16" cy="16" r="10" fill="currentColor" /><circle cx="13" cy="12" r="2.6" fill="white" />
  </svg>
}

export default function Minesweeper({ locale, level, onComplete }: GameProps) {
  const zh = locale === 'zh'
  const [difficulty, setDifficulty] = useState(21)
  const newField = (pick: number) => level ? createField(level) : createField(pick, Math.floor(Math.random() * 2 ** 32))
  const [field, setField] = useState(() => newField(difficulty))
  const [flagMode, setFlagMode] = useState(false)
  const [focus, setFocus] = useState(0)
  const press = useRef<{ x: number; y: number; id: number; timer: number } | null>(null)
  const skipTap = useRef(false)
  const { size, status, mineCount, cells, exploded } = field
  const remaining = mineCount - cells.filter(cell => cell.flag).length
  const safe = size * size - mineCount
  const opened = cells.filter(cell => cell.open && !cell.mine).length
  function cancelPress() {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
  }
  useEffect(() => cancelPress, [])
  function restart(pick = difficulty) {
    cancelPress()
    setFlagMode(false)
    setFocus(0)
    setDifficulty(pick)
    setField(newField(pick))
  }
  function flag(i: number) { setField(old => toggleFlag(old, i)) }
  function hold(event: PointerEvent, i: number) {
    if (!event.isPrimary) return
    cancelPress()
    skipTap.current = false
    if (event.button !== 0 || event.pointerType === 'mouse' || cells[i].open) return
    press.current = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      timer: window.setTimeout(() => {
        skipTap.current = true
        flag(i)
        press.current = null
      }, 440),
    }
  }
  function keyDown(event: KeyboardEvent<HTMLButtonElement>, i: number) {
    if (event.altKey || event.metaKey || event.ctrlKey) return
    if (event.key.toLowerCase() === 'f') {
      event.preventDefault()
      if (!event.repeat) flag(i)
      return
    }
    const targets: Record<string, number> = { ArrowUp: i - size, ArrowDown: i + size,
      ArrowLeft: i % size ? i - 1 : i, ArrowRight: (i + 1) % size ? i + 1 : i }
    const target = targets[event.key]
    if (target === undefined) return
    event.preventDefault()
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>('[data-cell="' + target + '"]')?.focus()
  }
  const message = status === 'won' ? (zh ? '所有安全格都已翻开！' : 'All safe tiles uncovered!')
    : status === 'lost' ? (zh ? '踩雷了，红色格是触雷位置。' : 'Mine hit! The red tile shows where.')
    : flagMode ? (remaining ? (zh ? '点格子插旗，再点拔旗。' : 'Tap to add or remove a flag.') : (zh ? '旗子用完了，点旗子可收回。' : 'Out of flags. Tap one to take it back.'))
    : status === 'ready' ? (zh ? '任选一格开始，第一步安全。' : 'Start anywhere. Your first tap is safe.')
    : (zh ? '翻开所有没有地雷的格子。' : 'Uncover every tile without a mine.')

  return <GridArcade game="minesweeper" locale={locale} cols={size} rows={size} phase={status}
    hit={exploded} colors={cells.map(cell => cell.open || (status === 'lost' && cell.mine && !cell.flag) ? null : cell.flag ? '#ffc875' : '#7cd9ca')}
    onComplete={onComplete} restart={() => restart()} message={message}
    tools={!level && <select value={difficulty} aria-label={zh ? '雷区大小' : 'Field size'} onChange={e => restart(Number(e.target.value))}>
      <option value={1}>6 × 6</option><option value={21}>8 × 8</option><option value={50}>12 × 12</option>
    </select>}
    stats={<>
      <span>{zh ? '剩余旗子' : 'Flags left'}<b>{remaining}</b></span>
      <span>{zh ? '安全格' : 'Safe tiles'}<b>{opened} / {safe}</b></span>
      <span>{zh ? '用时' : 'Time'}<Elapsed status={status} /></span>
    </>}
    controls={<>
      <button type="button" aria-pressed={!flagMode} onClick={() => setFlagMode(false)}>
        <Icon name="preview" size={21} />{zh ? '翻开' : 'Reveal'}
      </button>
      <button type="button" className="mine-flag-mode" aria-pressed={flagMode} onClick={() => setFlagMode(true)}>
        <Icon name="challenge" size={21} />{zh ? '插旗' : 'Flag'}
      </button>
    </>}
    help={<>
      <p>{zh ? '数字表示周围八格的雷数。旗数与数字相等时，点数字可翻开其余邻格。' : 'Numbers count adjacent mines. When the flag count matches, tap the number to open its other neighbors.'}</p>
      <p>{zh ? '长按、右键或按 F 插旗。标错旗也可能踩雷。' : 'Hold, right-click or press F to flag. A misplaced flag can lead to a mine.'}</p>
    </>}
    boardProps={{ role: 'group', 'aria-label': zh ? '雷区' : 'Minefield', onContextMenu: e => e.preventDefault(),
      onPointerMove: e => {
        const p = press.current
        if (p && p.id === e.pointerId && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) {
          skipTap.current = true
          cancelPress()
        }
      }, onPointerUp: cancelPress, onPointerCancel: cancelPress }}>
    {cells.map((cell, i) => {
      const mine = status === 'lost' && cell.mine && !cell.flag
      const wrong = status === 'lost' && !cell.mine && cell.flag
      const label = wrong ? (zh ? '错旗' : 'Incorrect flag') : mine ? (zh ? '地雷' : 'Mine')
        : cell.flag ? (zh ? '已插旗' : 'Flagged') : cell.open ? cell.count || (zh ? '空地' : 'Empty') : (zh ? '未翻开' : 'Covered')
      const row = Math.floor(i / size) + 1, col = i % size + 1
      return <button type="button" key={i} className="mine-cell" data-cell={i}
        data-open={cell.open || mine || undefined} data-count={cell.open && !mine ? cell.count : undefined}
        data-flag={cell.flag || undefined} data-hit={exploded === i || undefined} data-wrong={wrong || undefined}
        aria-label={(zh ? row + ' 行 ' + col + ' 列，' : 'Row ' + row + ', column ' + col + ', ') + label}
        tabIndex={i === focus ? 0 : -1} onFocus={() => setFocus(i)} onKeyDown={e => keyDown(e, i)}
        onPointerDown={e => hold(e, i)}
        onContextMenu={e => {
          e.preventDefault()
          if (!press.current && !skipTap.current) flag(i)
        }}
        onClick={e => {
          if (e.detail && skipTap.current) return
          if (flagMode && !cell.open) flag(i)
          else setField(old => reveal(old, i))
        }}>
        {mine ? <Mine /> : cell.flag ? <Icon name="challenge" /> : cell.open && cell.count ? <span>{cell.count}</span> : null}
      </button>
    })}
  </GridArcade>
}

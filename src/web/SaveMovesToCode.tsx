import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Locale } from '../shared/types'
import { tr } from './text'
import './saved-moves.css'

export function SaveMovesToCode({ locale, disabled, draft, getCode, onSave, onOpen }: {
  locale: Locale; disabled?: boolean; draft?: string; getCode: () => string; onSave: (source: string) => void; onOpen: () => void
}) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [receipt, setReceipt] = useState(0)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!receipt || focused) return
    const timer = window.setTimeout(() => setReceipt(0), 8000)
    return () => window.clearTimeout(timer)
  }, [receipt, focused])
  function save() {
    const source = getCode()
    if (draft?.trim() && draft !== source && !window.confirm(tr(locale,
      '用这些步骤替换当前 Python 草稿？', 'Replace the current Python draft with these moves?'))) return
    onSave(source)
    setReceipt(n => n + 1)
  }

  const host = trigger.current?.closest('.arena-map-workspace, .runner-game')
  return <>
    <button ref={trigger} type="button" className="subtle-button" disabled={disabled} onClick={save}>
      {tr(locale, '保存步骤到代码', 'Save moves to code')}
    </button>
    {receipt > 0 && createPortal(<div className="saved-moves-notice" role="status">
      <button type="button" aria-label={tr(locale, '查看代码', 'View code')} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        onClick={() => { setReceipt(0); setFocused(false); onOpen() }}>
        <span aria-hidden="true">✓</span> {tr(locale, '步骤已保存', 'Moves saved')} <strong>{tr(locale, '查看代码', 'View code')} ›</strong>
      </button>
    </div>, host ?? document.fullscreenElement ?? document.body)}
  </>
}

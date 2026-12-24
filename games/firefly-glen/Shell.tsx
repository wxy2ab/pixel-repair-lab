import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../../src/web/minigames/firefly-glen/icons'
import type { Locale } from '../../src/web/minigames/firefly-glen/words'

export function Sheet({ title, close, children, wide, locale }: {
  title: string; close(): void; children: ReactNode; wide?: boolean; locale: Locale
}) {
  const modal = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = modal.current!
    d.showModal()
    return () => d.close()
  }, [])
  return createPortal(<dialog ref={modal} className="wind-paper" data-wide={wide} aria-label={title}
    onCancel={e=>{ e.preventDefault(); close() }} onClick={e=>{ if (e.target === modal.current) close() }}>
    <div><header><h2>{title}</h2><button onClick={close} aria-label={locale === 'zh' ? '关闭' : 'Close'}><Icon name="close"/></button></header>
    {children}</div></dialog>, document.body)
}
export const ends = [12,20,28,36,43,50]
export const year = (n: number) => ends.findIndex(x=>x>=n)
export const yearTitle = (y: number, l: Locale) => l === 'zh' ? '第' + '一二三四五六'[y] + '年' : 'Year ' + (y + 1)
export const label = (n: number, l: Locale) => l === 'zh' ? '第 ' + n + ' 章' : 'Chapter ' + n

// The beginning of a chapter, told in front of the stars, and its end once it has been reached.
import { useEffect, useRef, useState } from 'react'
import type { Locale } from '../../../src/shared/types'
import { raceById } from '../../../src/web/minigames/star-claw/content'
import { getLevel } from '../../../src/web/minigames/star-claw/levels'
import { words } from '../route'
import { Button, RaceMark, TINT } from '../ui'
import { CHAPTERS, endingOf, openingOf, type ChapterId } from './stories'

export function Tale({ chapter, locale, ended, calm, onClose }: { chapter: ChapterId; locale: Locale; ended: boolean; calm: boolean; onClose: () => void }) {
  const s = words(locale), node = useRef<HTMLDialogElement>(null), go = useRef<HTMLButtonElement>(null), [end, setEnd] = useState(false), { race, name, to } = CHAPTERS.find(c => c.id === chapter)!, close = getLevel(to).end
  useEffect(() => { const dialog = node.current; dialog?.showModal(); go.current?.focus({ preventScroll: true }); return () => dialog?.close() }, [])
  const lines = end ? [...close ? [close] : [], ...endingOf(chapter)] : openingOf(chapter)
  return <dialog ref={node} className="sm-tale" data-calm={calm || undefined} aria-label={name[locale]} style={{ '--tint': TINT[race] } as React.CSSProperties} onCancel={event => { event.preventDefault(); onClose() }} onKeyDown={event => event.stopPropagation()} onClick={event => { if (event.target === node.current) onClose() }}>
    <div><p className="sm-who">{chapter !== 'training' && <><RaceMark race={race} size={26} />{raceById.get(race)!.name[locale]}</>}</p><h2>{name[locale]}</h2>
      <div className="sm-lines" key={String(end)}>{lines.map((line, k) => <p key={k} style={{ '--k': k } as React.CSSProperties}>{line[locale]}</p>)}</div>
      <div className="sl-ways"><button ref={go} type="button" className="sl-button" data-kind="gold" onClick={onClose}>{end ? s('回到星图', 'Back to the chart') : s('出发', 'Set out')}</button>{ended && <Button onClick={() => setEnd(!end)}>{end ? s('重读开场', 'Read the beginning') : s('重读结局', 'Read the end')}</Button>}</div></div>
  </dialog>
}

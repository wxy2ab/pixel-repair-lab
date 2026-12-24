import { useState } from 'react'
import type { Desk } from './panels'
import { nameOf, tellEntry } from './core'
import { remembered, type Stamp } from './corners'
import { Icon } from './icons'
import { storyById, type StoryId } from './tales'
import { fill, SEASONS, UI, type Locale } from './words'
import { LANDMARKS } from './world'

export function dateOf(s: Stamp, locale: Locale) {
  const place = s.chapter ? fill(UI.chapter, locale, { n: s.chapter }) : locale === 'zh' ? '第 ' + s.year + ' 年' : 'Year ' + s.year
  return [place, SEASONS[s.season][locale], fill(UI.day, locale, { n: s.day })].join(' · ')
}

export function Names({ desk, stamps }: { desk: Desk; stamps: Stamp[] }) {
  const { g, locale } = desk
  const present = stamps.filter((s, i) => remembered(g, s) && !stamps.slice(0, i).some(t => t.person === s.person))
  return present.length ? <div className="fg-row">{present.map(s =>
    <button key={s.person} type="button" className="fg-soft" onClick={() => desk.read(remembered(g, s)!.id)}>
      <Icon name="years" size={18} />{nameOf(s, locale)}
    </button>)}</div> : null
}

export function PromiseNote({ desk, id }: { desk: Desk; id: StoryId }) {
  const { g, locale } = desk, zh = locale === 'zh'
  const [reply, setReply] = useState<ReturnType<NonNullable<Desk['revisitBench']>>>()
  if (id !== 'bench' && id !== 'sunring') return null
  const pair = g.corners?.[id]
  if (!pair) return null
  const names = { a: nameOf(pair[0], locale), b: nameOf(pair[1], locale) }
  const posts = g.journey?.leaves.filter(m => m.key === 'life:benchPost' || m.key === 'life:benchAgain') ?? []
  const invite = () => {
    const result = desk.revisitBench?.()
    setReply(result)
    if (result === 'together') desk.focusCorner?.(LANDMARKS.bench)
  }
  return <>
    <h4>{names.a} · {names.b}</h4>
    <p className="fg-quiet">{dateOf(pair[0], locale)}</p>
    <ol className="fg-notes">{storyById.get(id)!.steps.map((step, i) =>
      <li key={i}><small>{i+1}</small>{fill(step.done, locale, names)}</li>)}
      {id === 'bench' && posts.map(m => <li key={m.key} data-big>{tellEntry(m, locale)}</li>)}</ol>
    <Names desk={desk} stamps={pair} />
    {id === 'bench' && desk.revisitBench && <button type="button" className="fg-soft" onClick={invite}>
      <Icon name="promise" size={19} />{zh ? '再约一次河边见' : 'Invite them back to the river'}</button>}
    {reply && <p role="status" className="fg-quiet">{reply === 'busy' ? zh ? '这会儿没空。等两人白天都得闲了再来吧。' : 'Try again when both have a moment during the day.'
      : reply === 'together' ? zh ? '两人约好出发了。去长椅边等一等吧。' : 'They are on their way. Wait by the bench.'
      : reply === 'letter' ? zh ? '长椅的故事里夹着一封远方的信。' : 'There is a letter tucked in this story.'
      : zh ? '这一页没能找到两个人，先替他们留个座吧。' : 'We cannot find them both on this page. Save their seats for now.'}</p>}
  </>
}
